import {
  AnimalDeOutroClienteError,
  AnimalInativoError,
  AnimalNaoEncontradoError,
} from "../../../../domain/animal/errors";
import {
  ClienteInativoError,
  ClienteNaoEncontradoError,
} from "../../../../domain/cliente/errors";
import {
  FuncionarioDesligadoError,
  FuncionarioNaoEncontradoError,
} from "../../../../domain/funcionario/errors";
import {
  ServicoInativoError,
  ServicoNaoEncontradoError,
} from "../../../../domain/servico/errors";
import { textoOpcional } from "../../../../domain/shared/validacao";
import {
  calcularFim,
  interpretarData,
  montarItensDosServicos,
  validarListaDeServicos,
} from "../../domain/agendamento.validacao";
import type {
  CriarAgendamentoInput,
  AgendamentoSaida,
} from "../dto/agendamento.dto";
import { paraAgendamentoSaida } from "../dto/agendamento.dto";
import { garantirHorarioLivre } from "../conflito";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import type { BloqueioAgendaRepository } from "../ports/bloqueio-agenda-repository";
import type { ConfiguracaoDaAgendaRepository } from "../ports/configuracao-da-agenda-repository";
import type { ReferenciasDoAgendamentoRepository } from "../ports/referencias-do-agendamento-repository";
import { validarIdPositivo } from "../validacao";

/**
 * `POST /agendamentos`.
 *
 * Valida as referências no domínio, congela preços/durações dos serviços,
 * calcula `fim` no servidor e nasce sempre `AGENDADO` (D8).
 */
export class CriarAgendamento {
  constructor(
    private readonly agendamentos: AgendamentoRepository,
    private readonly referencias: ReferenciasDoAgendamentoRepository,
    private readonly configuracao: ConfiguracaoDaAgendaRepository,
    private readonly bloqueios: BloqueioAgendaRepository,
  ) {}

  async executar(input: CriarAgendamentoInput): Promise<AgendamentoSaida> {
    validarIdPositivo(input.clienteId, "clienteId");
    validarIdPositivo(input.animalId, "animalId");
    const funcionarioId = input.funcionarioId ?? null;
    if (funcionarioId !== null) {
      validarIdPositivo(funcionarioId, "funcionarioId");
    }
    const servicoIds = validarListaDeServicos(input.servicoIds);
    const inicio = interpretarData(input.inicio, "inicio");
    const observacoes = textoOpcional(input.observacoes ?? null, "observacoes");

    const cliente = await this.referencias.buscarCliente(input.clienteId);
    if (!cliente) {
      throw new ClienteNaoEncontradoError(String(input.clienteId));
    }
    if (!cliente.ativo) throw new ClienteInativoError();

    const animal = await this.referencias.buscarAnimal(input.animalId);
    if (!animal) throw new AnimalNaoEncontradoError(String(input.animalId));
    if (!animal.ativo) throw new AnimalInativoError();
    if (animal.clienteId !== input.clienteId) {
      throw new AnimalDeOutroClienteError(
        String(animal.id),
        String(input.clienteId),
      );
    }

    if (funcionarioId !== null) {
      const funcionario =
        await this.referencias.buscarFuncionario(funcionarioId);
      if (!funcionario) {
        throw new FuncionarioNaoEncontradoError(String(funcionarioId));
      }
      if (!funcionario.ativo) throw new FuncionarioDesligadoError();
    }

    const servicosEncontrados = await this.referencias.buscarServicos(
      servicoIds,
    );
    const porId = new Map(
      servicosEncontrados.map((servico) => [servico.id, servico]),
    );
    const servicos = servicoIds.map((servicoId) => {
      const servico = porId.get(servicoId);
      if (!servico) throw new ServicoNaoEncontradoError(String(servicoId));
      if (!servico.ativo) throw new ServicoInativoError();
      return servico;
    });

    const itens = montarItensDosServicos(servicos);
    const fim = calcularFim(inicio, itens);

    await garantirHorarioLivre({
      agendamentos: this.agendamentos,
      bloqueios: this.bloqueios,
      configuracao: this.configuracao,
      funcionarioId,
      inicio,
      fim,
    });

    const agendamento = await this.agendamentos.criar({
      clienteId: input.clienteId,
      animalId: input.animalId,
      funcionarioId,
      inicio,
      fim,
      status: "AGENDADO",
      observacoes,
      itens,
    });

    return paraAgendamentoSaida(agendamento);
  }
}
