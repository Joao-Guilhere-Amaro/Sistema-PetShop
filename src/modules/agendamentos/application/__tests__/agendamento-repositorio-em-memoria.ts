import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import type { Clock } from "../../../../domain/shared/clock";
import type { Agendamento, AgendamentoItem } from "../../domain/agendamento.entity";
import {
  AgendamentoNaoEditavelError,
  AgendamentoStatusInvalidoError,
} from "../../domain/errors";
import type {
  AgendamentoAtualizacao,
  AgendamentoCriacao,
  AgendamentoFiltros,
  AgendamentoItemCriacao,
  AgendamentoPaginado,
  AgendamentoRepository,
  AgendamentoStatusAtualizacao,
} from "../ports/agendamento-repository";

function mesmoValor(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  return a === b;
}

/**
 * Repositório em memória dos casos de uso de Agendamentos.
 *
 * Reproduz autoincremento de agendamento/item, timestamps via `Clock`,
 * ordenação com desempate no id, paginação e substituição dos itens.
 */
export class AgendamentoRepositorioEmMemoria
  implements AgendamentoRepository
{
  private readonly agendamentos: Agendamento[] = [];
  private proximoId = 1;
  private proximoItemId = 1;

  constructor(private readonly clock: Clock) {}

  async listar(filtros: AgendamentoFiltros): Promise<AgendamentoPaginado> {
    const filtrados = this.agendamentos
      .filter(
        (agendamento) =>
          (filtros.de === undefined ||
            agendamento.inicio.getTime() >= filtros.de.getTime()) &&
          (filtros.ate === undefined ||
            agendamento.inicio.getTime() <= filtros.ate.getTime()) &&
          (filtros.funcionarioId === undefined ||
            agendamento.funcionarioId === filtros.funcionarioId) &&
          (filtros.status === undefined ||
            agendamento.status === filtros.status),
      )
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;
    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<Agendamento | null> {
    return this.agendamentos.find((agendamento) => agendamento.id === id) ?? null;
  }

  async criar(dados: AgendamentoCriacao): Promise<Agendamento> {
    const agora = this.clock.agora();
    const id = this.proximoId++;
    const agendamento: Agendamento = {
      id,
      clienteId: dados.clienteId,
      animalId: dados.animalId,
      funcionarioId: dados.funcionarioId,
      inicio: dados.inicio,
      fim: dados.fim,
      status: dados.status as Agendamento["status"],
      observacoes: dados.observacoes,
      canceladoEm: null,
      motivoCancelamento: null,
      createdAt: agora,
      updatedAt: agora,
      itens: this.montarItens(id, dados.itens, agora),
    };
    this.agendamentos.push(agendamento);
    return agendamento;
  }

  async atualizar(
    id: number,
    dados: AgendamentoAtualizacao,
  ): Promise<Agendamento | null> {
    const indice = this.agendamentos.findIndex(
      (agendamento) => agendamento.id === id,
    );
    if (indice === -1) return null;

    const atual = this.agendamentos[indice];
    if (atual.status !== "AGENDADO" && atual.status !== "CONFIRMADO") {
      throw new AgendamentoNaoEditavelError(atual.status);
    }
    const alterado = Object.entries(dados).some(([chave, valor]) =>
      chave === "itens"
        ? true
        : !mesmoValor((atual as unknown as Record<string, unknown>)[chave], valor),
    );
    if (!alterado) return atual;

    const agora = this.clock.agora();
    const atualizado: Agendamento = {
      ...atual,
      clienteId: dados.clienteId ?? atual.clienteId,
      animalId: dados.animalId ?? atual.animalId,
      funcionarioId:
        dados.funcionarioId !== undefined
          ? dados.funcionarioId
          : atual.funcionarioId,
      inicio: dados.inicio ?? atual.inicio,
      fim: dados.fim ?? atual.fim,
      observacoes:
        dados.observacoes !== undefined
          ? dados.observacoes
          : atual.observacoes,
      updatedAt: agora,
      itens:
        dados.itens !== undefined
          ? this.montarItens(id, dados.itens, agora)
          : atual.itens,
    };
    this.agendamentos[indice] = atualizado;
    return atualizado;
  }

  async alterarStatus(
    id: number,
    dados: AgendamentoStatusAtualizacao,
    statusEsperado: StatusAgendamento,
  ): Promise<Agendamento | null> {
    const indice = this.agendamentos.findIndex(
      (agendamento) => agendamento.id === id,
    );
    if (indice === -1) return null;

    const atual = this.agendamentos[indice];
    if (atual.status !== statusEsperado) {
      throw new AgendamentoStatusInvalidoError(
        atual.status,
        dados.status,
      );
    }
    const atualizado: Agendamento = {
      ...atual,
      status: dados.status as Agendamento["status"],
      canceladoEm:
        dados.canceladoEm !== undefined
          ? dados.canceladoEm
          : atual.canceladoEm,
      motivoCancelamento:
        dados.motivoCancelamento !== undefined
          ? dados.motivoCancelamento
          : atual.motivoCancelamento,
      observacoes:
        dados.observacoes !== undefined
          ? dados.observacoes
          : atual.observacoes,
      updatedAt: this.clock.agora(),
    };
    this.agendamentos[indice] = atualizado;
    return atualizado;
  }

  async listarNoIntervalo(
    inicio: Date,
    fim: Date,
    funcionarioId?: number,
  ): Promise<Agendamento[]> {
    return this.agendamentos.filter(
      (agendamento) =>
        agendamento.inicio.getTime() < fim.getTime() &&
        agendamento.fim.getTime() > inicio.getTime() &&
        (funcionarioId === undefined ||
          agendamento.funcionarioId === funcionarioId),
    );
  }

  private montarItens(
    agendamentoId: number,
    itens: readonly AgendamentoItemCriacao[],
    agora: Date,
  ): AgendamentoItem[] {
    return itens.map((item) => ({
      id: this.proximoItemId++,
      agendamentoId,
      servicoId: item.servicoId,
      precoAplicado: item.precoAplicado as AgendamentoItem["precoAplicado"],
      duracaoMinutos: item.duracaoMinutos,
      createdAt: agora,
      updatedAt: agora,
    }));
  }

  private comparar(
    a: Agendamento,
    b: Agendamento,
    filtros: AgendamentoFiltros,
  ): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;
    const resultado =
      filtros.ordenarPor === "createdAt"
        ? a.createdAt.getTime() - b.createdAt.getTime()
        : a.inicio.getTime() - b.inicio.getTime();
    if (resultado !== 0) return resultado * fator;
    return (a.id - b.id) * fator;
  }
}
