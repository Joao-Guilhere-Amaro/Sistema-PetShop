import type { Cliente } from "../../domain/cliente.entity";

/** Ordenações aceitas pela listagem. */
export type ClienteOrdenacao = "nome" | "createdAt";

/** Direção da ordenação. */
export type DirecaoOrdenacao = "asc" | "desc";

/**
 * Corpo aceito por `POST /clientes`.
 *
 * Os campos opcionais aceitam `null` para representar ausência. A validação
 * semântica (CPF/CNPJ, e-mail, telefone, UF e CEP) fica no domain; aqui só se
 * descreve a forma que a borda HTTP entrega à aplicação.
 */
export interface CriarClienteInput {
  nome: string;
  telefone: string;
  cpfCnpj?: string | null;
  email?: string | null;
  whatsapp?: boolean;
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
 * Corpo aceito por `PATCH /clientes/:id`.
 *
 * Campo omitido não é alterado; `null` limpa o campo opcional. `nome` e
 * `telefone` não aceitam `null`.
 */
export type AtualizarClienteInput = Partial<CriarClienteInput>;

/** Corpo aceito por `PATCH /clientes/:id/status`. */
export interface AlterarStatusClienteInput {
  ativo: boolean;
}

/**
 * Query aceita por `GET /clientes`.
 *
 * Os padrões e as faixas (`page >= 1`, `limit` em `1..100`) são aplicados pelo
 * use case, mesmo que a borda HTTP já os tenha validado.
 */
export interface ListarClientesInput {
  busca?: string;
  ativo?: boolean;
  uf?: string;
  cidade?: string;
  criadoDe?: string;
  criadoAte?: string;
  page?: number;
  limit?: number;
  ordenarPor?: ClienteOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/** Cliente no formato do contrato (seção 2 de `docs/contratos/clientes.md`). */
export interface ClienteSaida {
  id: number;
  nome: string;
  cpfCnpj: string | null;
  email: string | null;
  telefone: string;
  whatsapp: boolean;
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

/** Resultado de `GET /clientes`. */
export interface ListarClientesSaida {
  itens: ClienteSaida[];
  meta: MetaPaginacao;
}

/** Resultado de `PATCH /clientes/:id/status`. */
export interface AlterarStatusClienteSaida {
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

/** Projeta a entidade de persistência no DTO de saída do contrato. */
export function paraClienteSaida(cliente: Cliente): ClienteSaida {
  return {
    id: cliente.id,
    nome: cliente.nome,
    cpfCnpj: cliente.cpfCnpj,
    email: cliente.email,
    telefone: cliente.telefone,
    whatsapp: cliente.whatsapp,
    logradouro: cliente.logradouro,
    numero: cliente.numero,
    complemento: cliente.complemento,
    bairro: cliente.bairro,
    cidade: cliente.cidade,
    uf: cliente.uf,
    cep: formatarCep(cliente.cep),
    observacoes: cliente.observacoes,
    ativo: cliente.ativo,
    createdAt: paraDataIso(cliente.createdAt),
    updatedAt: paraDataIso(cliente.updatedAt),
  };
}
