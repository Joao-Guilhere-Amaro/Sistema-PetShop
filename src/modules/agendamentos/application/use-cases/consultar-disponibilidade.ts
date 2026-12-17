import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type { Clock } from "../../../../domain/shared/clock";
import {
  FuncionarioDesligadoError,
  FuncionarioNaoEncontradoError,
} from "../../../../domain/funcionario/errors";
import {
  ServicoInativoError,
  ServicoNaoEncontradoError,
} from "../../../../domain/servico/errors";
import { statusOcupaAgenda } from "../../domain/agendamento.validacao";
import {
  CONFIGURACAO_AGENDAMENTO_PADRAO,
  FUSO_HORARIO_PADRAO,
  calcularHorariosDisponiveis,
  intervaloDoDia,
  type OcupacaoDisponibilidade,
} from "../../domain/disponibilidade";
import type {
  ConsultarDisponibilidadeInput,
  HorarioDisponivelSaida,
} from "../dto/agendamento.dto";
import { paraDataIso } from "../dto/agendamento.dto";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import type { BloqueioAgendaRepository } from "../ports/bloqueio-agenda-repository";
import type { ConfiguracaoDaAgendaRepository } from "../ports/configuracao-da-agenda-repository";
import type { ReferenciasDoAgendamentoRepository } from "../ports/referencias-do-agendamento-repository";
import { validarIdPositivo } from "../validacao";

/** `GET /agendamentos/disponibilidade`. */
export class ConsultarDisponibilidade {
  constructor(
    private readonly agendamentos: AgendamentoRepository,
    private readonly referencias: ReferenciasDoAgendamentoRepository,
    private readonly configuracao: ConfiguracaoDaAgendaRepository,
    private readonly bloqueios: BloqueioAgendaRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    input: ConsultarDisponibilidadeInput,
  ): Promise<HorarioDisponivelSaida[]> {
    const contexto = await this.configuracao.obterContexto();
    const fusoHorario = contexto.fusoHorario ?? FUSO_HORARIO_PADRAO;
    const config = {
      ...CONFIGURACAO_AGENDAMENTO_PADRAO,
      ...(contexto.configuracao ?? {}),
    };

    const { inicio: inicioDia, fim: fimDia } = intervaloDoDia(
      input.data,
      fusoHorario,
    );

    let duracaoMinutos = input.duracaoMinutos;

    if (input.servicoId !== undefined) {
      validarIdPositivo(input.servicoId, "servicoId");
      const servicos = await this.referencias.buscarServicos([
        input.servicoId,
      ]);
      const servico = servicos.find((item) => item.id === input.servicoId);
      if (!servico) {
        throw new ServicoNaoEncontradoError(String(input.servicoId));
      }
      if (!servico.ativo) throw new ServicoInativoError();
      if (duracaoMinutos === undefined) {
        duracaoMinutos = servico.duracaoMinutos;
      }
    }

    let funcionarioSelecionado: number | null = null;
    let funcionariosAtivos: number[] = [];

    if (input.funcionarioId !== undefined) {
      validarIdPositivo(input.funcionarioId, "funcionarioId");
      const funcionario = await this.referencias.buscarFuncionario(
        input.funcionarioId,
      );
      if (!funcionario) {
        throw new FuncionarioNaoEncontradoError(String(input.funcionarioId));
      }
      if (!funcionario.ativo) throw new FuncionarioDesligadoError();
      funcionarioSelecionado = funcionario.id;
    } else {
      const ativos = await this.referencias.listarFuncionariosAtivos();
      funcionariosAtivos = ativos
        .filter((funcionario) => funcionario.ativo)
        .map((funcionario) => funcionario.id);
    }

    if (duracaoMinutos === undefined) {
      duracaoMinutos = config.duracaoPadraoMinutos;
    }
    if (
      !Number.isInteger(duracaoMinutos) ||
      duracaoMinutos < 1 ||
      duracaoMinutos > 1440
    ) {
      throw new ValorInvalidoError("duracaoMinutos");
    }

    const agendamentos = await this.agendamentos.listarNoIntervalo(
      inicioDia,
      fimDia,
      funcionarioSelecionado ?? undefined,
    );
    const bloqueios = await this.bloqueios.listarNoIntervalo(
      inicioDia,
      fimDia,
      funcionarioSelecionado ?? undefined,
    );

    const ocupacoes: OcupacaoDisponibilidade[] = [
      ...agendamentos
        .filter(
          (agendamento) =>
            agendamento.funcionarioId !== null &&
            statusOcupaAgenda(agendamento.status as StatusAgendamento),
        )
        .map((agendamento) => ({
          funcionarioId: agendamento.funcionarioId as number,
          inicio: agendamento.inicio,
          fim: agendamento.fim,
        })),
      ...bloqueios.map((bloqueio) => ({
        funcionarioId: bloqueio.funcionarioId,
        inicio: bloqueio.inicio,
        fim: bloqueio.fim,
      })),
    ];

    const horarios = calcularHorariosDisponiveis({
      data: input.data,
      duracaoMinutos,
      fusoHorario,
      configuracao: config,
      horarios: contexto.horarios,
      funcionariosAtivos,
      funcionarioSelecionado,
      ocupacoes,
      agora: this.clock.agora(),
    });

    return horarios.map((horario) => ({
      inicio: paraDataIso(horario.inicio),
      fim: paraDataIso(horario.fim),
    }));
  }
}
