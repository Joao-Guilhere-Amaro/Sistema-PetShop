import type { BloqueioAgenda } from "../../domain/bloqueio-agenda.entity";

export interface BloqueioAgendaFiltros {
  de?: Date;
  ate?: Date;
  funcionarioId?: number;
  page: number;
  limit: number;
}

export interface BloqueioAgendaPaginado {
  itens: BloqueioAgenda[];
  total: number;
}

export interface BloqueioAgendaCriacao {
  funcionarioId: number;
  inicio: Date;
  fim: Date;
  motivo: string;
}

/**
 * Porta de persistência dos bloqueios de agenda (model aprovado em D1, ainda
 * sem implementação Prisma).
 */
export interface BloqueioAgendaRepository {
  listar(filtros: BloqueioAgendaFiltros): Promise<BloqueioAgendaPaginado>;
  buscarPorId(id: number): Promise<BloqueioAgenda | null>;
  listarNoIntervalo(
    inicio: Date,
    fim: Date,
    funcionarioId?: number,
  ): Promise<BloqueioAgenda[]>;
  criar(dados: BloqueioAgendaCriacao): Promise<BloqueioAgenda>;
  remover(id: number): Promise<boolean>;
}
