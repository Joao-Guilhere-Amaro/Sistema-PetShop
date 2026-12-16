import type { Fornecedor } from "../../domain/fornecedor.entity";

/** Ordenações aceitas pela listagem. */
export type FornecedorOrdenacao = "razaoSocial" | "createdAt";

/** Direção da ordenação. */
export type DirecaoOrdenacao = "asc" | "desc";

/**
 * Corpo aceito por `POST /fornecedores`.
 *
 * Os campos opcionais aceitam `null` para representar ausência. A validação
 * semântica (CPF/CNPJ, e-mail, telefone, UF, CEP e `razaoSocial`) fica no
 * domain; aqui só se descreve a forma que a borda HTTP entrega à aplicação.
 *
 * `documento` é o nome do wire; a coluna Prisma se chama `cnpj` (decisão D1).
 */
export interface CriarFornecedorInput {
  razaoSocial: string;
  nomeFantasia?: string | null;
  documento?: string | null;
  inscricaoEstadual?: string | null;
  email?: string | null;
  telefone?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
  observacoes?: string | null;
}

/**
 * Corpo aceito por `PATCH /fornecedores/:id`.
 *
 * Campo omitido não é alterado; `null` limpa o campo opcional. `razaoSocial`
 * não aceita `null`.
 */
export type AtualizarFornecedorInput = Partial<CriarFornecedorInput>;

/** Corpo aceito por `PATCH /fornecedores/:id/status`. */
export interface AlterarStatusFornecedorInput {
  ativo: boolean;
}

/**
 * Query aceita por `GET /fornecedores`.
 *
 * Os padrões e as faixas (`page >= 1`, `limit` em `1..100`) são aplicados pelo
 * use case, mesmo que a borda HTTP já os tenha validado.
 */
export interface ListarFornecedoresInput {
  busca?: string;
  ativo?: boolean;
  uf?: string;
  cidade?: string;
  criadoDe?: string;
  criadoAte?: string;
  page?: number;
  limit?: number;
  ordenarPor?: FornecedorOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/** Fornecedor no formato do contrato (seção 2 de `docs/contratos/fornecedores.md`). */
export interface FornecedorSaida {
  id: number;
  razaoSocial: string;
  nomeFantasia: string | null;
  documento: string | null;
  inscricaoEstadual: string | null;
  email: string | null;
  telefone: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  observacoes: string | null;
  ativo: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Metadados de paginação do contrato. */
export interface MetaPaginacao {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Resultado de `GET /fornecedores`. */
export interface ListarFornecedoresSaida {
  itens: FornecedorSaida[];
  meta: MetaPaginacao;
}

/** Resultado de `PATCH /fornecedores/:id/status`. */
export interface AlterarStatusFornecedorSaida {
  id: number;
  ativo: boolean;
  updatedAt: string;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/**
 * A API aceita CEP só com dígitos e devolve no formato `00000-000`.
 * Valores fora desse formato são devolvidos como vieram (defensivo).
 */
export function formatarCep(valor: string | null): string | null {
  if (valor === null) return null;

  const digitos = valor.replace(/\D/g, "");
  if (digitos.length !== 8) return valor;

  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

/**
 * Projeta a entidade de persistência no DTO de saída do contrato.
 *
 * Aqui acontece a tradução `cnpj` (coluna) → `documento` (wire).
 */
export function paraFornecedorSaida(fornecedor: Fornecedor): FornecedorSaida {
  return {
    id: fornecedor.id,
    razaoSocial: fornecedor.razaoSocial,
    nomeFantasia: fornecedor.nomeFantasia,
    documento: fornecedor.documento,
    inscricaoEstadual: fornecedor.inscricaoEstadual,
    email: fornecedor.email,
    telefone: fornecedor.telefone,
    logradouro: fornecedor.logradouro,
    numero: fornecedor.numero,
    complemento: fornecedor.complemento,
    bairro: fornecedor.bairro,
    cidade: fornecedor.cidade,
    uf: fornecedor.uf,
    cep: formatarCep(fornecedor.cep),
    observacoes: fornecedor.observacoes,
    ativo: fornecedor.ativo,
    createdAt: paraDataIso(fornecedor.createdAt),
    updatedAt: paraDataIso(fornecedor.updatedAt),
  };
}
