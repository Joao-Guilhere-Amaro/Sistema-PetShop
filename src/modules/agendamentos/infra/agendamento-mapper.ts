import type { AgendamentoData } from "../../servicos/domain/agendamento.entity";
import type { AgendamentoServicoData } from "../../servicos/domain/agendamento-servico.entity";
import type {
  AgendamentoAtualizacao,
  AgendamentoCriacao,
  AgendamentoItemCriacao,
} from "../application/ports/agendamento-repository";
import type { Agendamento, AgendamentoItem } from "../domain/agendamento.entity";

export type AgendamentoLinha = AgendamentoData;
export type AgendamentoItemLinha = AgendamentoServicoData;

export function paraEntidade(
  linha: AgendamentoLinha,
  itens: AgendamentoItemLinha[],
): Agendamento {
  return { ...linha, itens };
}

export function paraCriacao(dados: AgendamentoCriacao) {
  return {
    clienteId: dados.clienteId,
    animalId: dados.animalId,
    funcionarioId: dados.funcionarioId,
    inicio: dados.inicio,
    fim: dados.fim,
    status: dados.status,
    observacoes: dados.observacoes,
  };
}

export function paraItemCriacao(item: AgendamentoItemCriacao) {
  return {
    servicoId: item.servicoId,
    precoAplicado: item.precoAplicado,
    duracaoMinutos: item.duracaoMinutos,
  };
}

export function paraAtualizacao(dados: AgendamentoAtualizacao) {
  return {
    ...(dados.clienteId !== undefined ? { clienteId: dados.clienteId } : {}),
    ...(dados.animalId !== undefined ? { animalId: dados.animalId } : {}),
    ...(dados.funcionarioId !== undefined
      ? { funcionarioId: dados.funcionarioId }
      : {}),
    ...(dados.inicio !== undefined ? { inicio: dados.inicio } : {}),
    ...(dados.fim !== undefined ? { fim: dados.fim } : {}),
    ...(dados.observacoes !== undefined
      ? { observacoes: dados.observacoes }
      : {}),
  };
}

/** Converte um item de resposta de escrita para o tipo do domínio. */
export function itemParaEntidade(
  item: Omit<AgendamentoItemLinha, "agendamentoId"> & { agendamentoId: number },
): AgendamentoItem {
  return item as AgendamentoItem;
}
