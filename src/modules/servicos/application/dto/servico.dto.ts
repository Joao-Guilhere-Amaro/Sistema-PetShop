import type { Servico, ServicoData } from "../../domain/servico.entity";

/**
 * Campos aceitos na ordenação da listagem.
 *
 * `preco` é aceito pelo contrato (seção 3.1 de `docs/contratos/servicos.md`);
 * em todos os casos o `id` desempata.
 */
export type ServicoOrdenacao = "nome" | "preco" | "duracaoMinutos" | "createdAt";

export type DirecaoOrdenacao = "asc" | "desc";

/** Corpo de `POST /servicos`. */
export interface CriarServicoInput {
  nome: string;
  /** Obrigatória na entrada (3..500), apesar de a coluna ser nula. */
  descricao: string;
  /** String decimal com ponto e até 2 casas (ex.: `"90.00"`). */
  preco: string;
  duracaoMinutos: number;
}

/** Corpo de `PATCH /servicos/:id`; `ativo` não entra (rota própria). */
export type AtualizarServicoInput = Partial<CriarServicoInput>;

/** Corpo de `PATCH /servicos/:id/status`. */
export interface AlterarStatusServicoInput {
  ativo: boolean;
}

/** Query de `GET /servicos`. */
export interface ListarServicosInput {
  busca?: string;
  ativo?: boolean;
  page?: number;
  limit?: number;
  ordenarPor?: ServicoOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/** Serviço no formato do contrato (seção 2 de `docs/contratos/servicos.md`). */
export interface ServicoSaida {
  id: number;
  nome: string;
  /** A saída aceita `null` (coluna nula), embora o `POST` exija o campo. */
  descricao: string | null;
  preco: string;
  duracaoMinutos: number;
  ativo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MetaPaginacao {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListarServicosSaida {
  itens: ServicoSaida[];
  meta: MetaPaginacao;
}

export interface AlterarStatusServicoSaida {
  id: number;
  ativo: boolean;
  updatedAt: string;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/** Projeta a entidade no DTO de saída do contrato. */
export function paraServicoSaida(servico: Servico): ServicoSaida {
  return {
    id: servico.id,
    nome: servico.nome,
    descricao: servico.descricao as ServicoData["descricao"],
    preco: servico.preco as string,
    duracaoMinutos: servico.duracaoMinutos,
    ativo: servico.ativo,
    createdAt: paraDataIso(servico.createdAt),
    updatedAt: paraDataIso(servico.updatedAt),
  };
}
