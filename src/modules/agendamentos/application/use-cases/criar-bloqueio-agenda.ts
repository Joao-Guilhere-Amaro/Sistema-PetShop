import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import {
  FuncionarioDesligadoError,
  FuncionarioNaoEncontradoError,
} from "../../../../domain/funcionario/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { motivoObrigatorio } from "../../../../domain/shared/validacao";
import {
  interpretarData,
  statusOcupaAgenda,
} from "../../domain/agendamento.validacao";
import { BloqueioAgendaConflitoHorarioError } from "../../domain/errors";
import type {
  BloqueioAgendaSaida,
  CriarBloqueioInput,
} from "../dto/agendamento.dto";
import { paraBloqueioSaida } from "../dto/agendamento.dto";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import type { BloqueioAgendaRepository } from "../ports/bloqueio-agenda-repository";
import type { ReferenciasDoAgendamentoRepository } from "../ports/referencias-do-agendamento-repository";
import { validarIdPositivo } from "../validacao";

/** `POST /bloqueios-agenda` (D1). */
export class CriarBloqueioAgenda {
  constructor(
    private readonly bloqueios: BloqueioAgendaRepository,
    private readonly agendamentos: AgendamentoRepository,
    private readonly referencias: ReferenciasDoAgendamentoRepository,
  ) {}

  async executar(input: CriarBloqueioInput): Promise<BloqueioAgendaSaida> {
    validarIdPositivo(input.funcionarioId, "funcionarioId");
    const inicio = interpretarData(input.inicio, "inicio");
    const fim = interpretarData(input.fim, "fim");
    if (fim.getTime() <= inicio.getTime()) {
      throw new ValorInvalidoError("fim");
    }
    const motivo = motivoObrigatorio(input.motivo, "motivo");

    const funcionario = await this.referencias.buscarFuncionario(
      input.funcionarioId,
    );
    if (!funcionario) {
      throw new FuncionarioNaoEncontradoError(String(input.funcionarioId));
    }
    if (!funcionario.ativo) throw new FuncionarioDesligadoError();

    const agendamentos = await this.agendamentos.listarNoIntervalo(
      inicio,
      fim,
      input.funcionarioId,
    );
    if (
      agendamentos.some((agendamento) =>
        statusOcupaAgenda(agendamento.status as StatusAgendamento),
      )
    ) {
      throw new BloqueioAgendaConflitoHorarioError();
    }

    const existentes = await this.bloqueios.listarNoIntervalo(
      inicio,
      fim,
      input.funcionarioId,
    );
    if (existentes.length > 0) {
      throw new BloqueioAgendaConflitoHorarioError();
    }

    const bloqueio = await this.bloqueios.criar({
      funcionarioId: input.funcionarioId,
      inicio,
      fim,
      motivo,
    });
    return paraBloqueioSaida(bloqueio);
  }
}
