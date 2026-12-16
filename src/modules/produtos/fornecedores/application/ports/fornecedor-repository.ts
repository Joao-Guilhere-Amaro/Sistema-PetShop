import type { Fornecedor } from "../../domain/fornecedor.entity";
import type {
  DirecaoOrdenacao,
  FornecedorOrdenacao,
} from "../dto/fornecedor.dto";

/**
 * Filtros já normalizados aceitos pela listagem.
 *
 * `page`, `limit`, `ordenarPor` e `ordem` sempre chegam resolvidos (o use case
 * aplica os padrões do contrato).
 */
export interface FornecedorFiltros {
  busca?: string;
  ativo?: boolean;
  uf?: string;
  cidade?: string;
  criadoDe?: Date;
  criadoAte?: Date;
  page: number;
  limit: number;
  ordenarPor: FornecedorOrdenacao;
  ordem: DirecaoOrdenacao;
}

/** Página de fornecedores mais o total antes da paginação. */
export interface FornecedorPaginado {
  itens: Fornecedor[];
  total: number;
}

/**
 * Dados já validados e normalizados para criar um fornecedor.
 *
 * `documento` é o nome de domínio; o mapper de persistência grava na coluna
 * `cnpj`. `ativo` nasce `true` (o contrato não aceita `ativo` no `POST`). `id` e
 * as datas são gerados pela persistência.
 */
export interface FornecedorCriacao {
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
  uf: Fornecedor["uf"];
  cep: Fornecedor["cep"];
  observacoes: string | null;
  ativo: boolean;
}

/**
 * Alteração parcial: chave ausente = não alterar; `null` limpa o campo.
 *
 * `ativo` não entra aqui: a situação tem rota própria
 * (`PATCH /fornecedores/:id/status`).
 */
export type FornecedorAtualizacao = Partial<Omit<FornecedorCriacao, "ativo">>;

/**
 * Porta de persistência do módulo Fornecedores.
 *
 * Não reaproveita `src/domain/ports/fornecedor-repository.ts` (que usa `id`
 * textual e atende o agregado clássico consumido por Compras e Produtos).
 * `Fornecedor` não tem exclusão lógica: não existe `deletedAt` a filtrar.
 */
export interface FornecedorRepository {
  listar(filtros: FornecedorFiltros): Promise<FornecedorPaginado>;
  buscarPorId(id: number): Promise<Fornecedor | null>;
  criar(dados: FornecedorCriacao): Promise<Fornecedor>;
  /** Devolve `null` quando o fornecedor não existe. */
  atualizar(
    id: number,
    dados: FornecedorAtualizacao,
  ): Promise<Fornecedor | null>;
  /** Idempotente: repetir o estado atual não altera `updatedAt`. */
  alterarStatus(id: number, ativo: boolean): Promise<Fornecedor | null>;
}
