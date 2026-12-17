import type { Models } from "../../../../prisma/contract";
import type { BloqueioAgenda } from "../domain/bloqueio-agenda.entity";
import type { BloqueioAgendaCriacao } from "../application/ports/bloqueio-agenda-repository";

export type BloqueioAgendaLinha = Pick<
  Models.public_BloqueioAgenda,
  | "id"
  | "funcionarioId"
  | "inicio"
  | "fim"
  | "motivo"
  | "createdAt"
  | "updatedAt"
>;

export function paraEntidade(linha: BloqueioAgendaLinha): BloqueioAgenda {
  return {
    id: linha.id,
    funcionarioId: linha.funcionarioId,
    inicio: linha.inicio,
    fim: linha.fim,
    motivo: linha.motivo,
    createdAt: linha.createdAt,
    updatedAt: linha.updatedAt,
  };
}

export function paraCriacao(dados: BloqueioAgendaCriacao) {
  return {
    funcionarioId: dados.funcionarioId,
    inicio: dados.inicio,
    fim: dados.fim,
    motivo: dados.motivo,
  };
}
