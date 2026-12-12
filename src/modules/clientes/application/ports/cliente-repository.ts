import type { Cliente, ClienteData } from "../../domain/cliente.entity";
import type { ClienteOrdenacao, DirecaoOrdenacao } from "../dto/cliente.dto";

/**
 * Filtros já normalizados aceitos pela listagem.
 *
 * `page`, `limit`, `ordenarPor` e `ordem` sempre chegam resolvidos (o use case
 * aplica os padrões do contrato).
 */
export interface ClienteFiltros {
  busca?: string;
  ativo?: boolean;
  uf?: string;
  cidade?: string;
  criadoDe?: Date;
  criadoAte?: Date;
  page: number;
  limit: number;
  ordenarPor: ClienteOrdenacao;
  ordem: DirecaoOrdenacao;
}

/** Página de clientes mais o total antes da paginação. */
export interface ClientePaginado {
  itens: Cliente[];
  total: number;
}

/**
 * Dados já validados e normalizados para criar um cliente.
 *
 * `ativo` nasce `true` (o contrato não aceita `ativo` no `POST`). `id` e as
 * datas são gerados pela persistência.
 */
export interface ClienteCriacao {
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
  uf: ClienteData["uf"];
  cep: ClienteData["cep"];
  observacoes: string | null;
  ativo: boolean;
}

/**
 * Alteração parcial: chave ausente = não alterar; `null` limpa o campo.
 *
 * `ativo` não entra aqui: a situação tem rota própria
 * (`PATCH /clientes/:id/status`).
 */
export type ClienteAtualizacao = Partial<Omit<ClienteCriacao, "ativo">>;

/**
 * Porta de persistência do módulo Clientes.
 *
 * Substitui, para esta superfície HTTP, a porta `src/domain/ports/cliente-repository`
 * (que continua atendendo os serviços do agregado clássico, com `id` textual).
 */
export interface ClienteRepository {
  listar(filtros: ClienteFiltros): Promise<ClientePaginado>;
  buscarPorId(id: number): Promise<Cliente | null>;
  criar(dados: ClienteCriacao): Promise<Cliente>;
  /** Devolve `null` quando o cliente não existe (ou está excluído). */
  atualizar(id: number, dados: ClienteAtualizacao): Promise<Cliente | null>;
  /** Idempotente: repetir o estado atual não altera `updatedAt`. */
  alterarStatus(id: number, ativo: boolean): Promise<Cliente | null>;
}
