import type { Funcionario } from "../../domain/funcionario.entity";

/** Ordenações aceitas pela listagem. */
export type FuncionarioOrdenacao = "nome" | "admissao" | "createdAt";

/** Direção da ordenação. */
export type DirecaoOrdenacao = "asc" | "desc";

/**
 * Opções de projeção do wire.
 *
 * `incluirDadosSensiveis: false` omite `cpf` e `comissao` da resposta — é a
 * visão do papel `ATENDENTE` (decisão aprovada). O DTO nunca expõe `userId`;
 * só o booleano `possuiUsuario`.
 */
export interface OpcoesDeProjecao {
  incluirDadosSensiveis?: boolean;
}

/**
 * Corpo aceito por `POST /funcionarios`.
 *
 * A validação semântica (CPF, telefone, nome, cargo, comissão e datas) fica no
 * domain; aqui só se descreve a forma que a borda HTTP entrega à aplicação.
 * `email`, `ativo`, `desligamento` e `userId` não são aceitos.
 */
export interface CriarFuncionarioInput {
  nome: string;
  cpf?: string | null;
  cargo?: string | null;
  telefone?: string | null;
  comissao?: string | null;
  admissao?: string | null;
}

/**
 * Corpo aceito por `PATCH /funcionarios/:id`.
 *
 * Campo omitido não é alterado; `null` limpa o campo opcional. `nome` não aceita
 * `null` e `comissao` também não (a coluna é `NOT NULL` com default). Este é o
 * único corpo que aceita `desligamento`.
 */
export type AtualizarFuncionarioInput = Partial<CriarFuncionarioInput> & {
  desligamento?: string | null;
};

/** Corpo aceito por `PATCH /funcionarios/:id/status`. */
export interface AlterarStatusFuncionarioInput {
  ativo: boolean;
}

/**
 * Query aceita por `GET /funcionarios`.
 *
 * Os padrões e as faixas (`page >= 1`, `limit` em `1..100`) são aplicados pelo
 * caso de uso, mesmo que a borda HTTP já os tenha validado.
 */
export interface ListarFuncionariosInput {
  busca?: string;
  ativo?: boolean;
  cargo?: string;
  admissaoDe?: string;
  admissaoAte?: string;
  page?: number;
  limit?: number;
  ordenarPor?: FuncionarioOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/**
 * Funcionário no formato do contrato (seção 2 de
 * `docs/contratos/funcionarios.md`).
 *
 * `cpf` e `comissao` são opcionais porque são omitidos para o papel
 * `ATENDENTE`.
 */
export interface FuncionarioSaida {
  id: number;
  nome: string;
  cpf?: string | null;
  cargo: string | null;
  telefone: string | null;
  comissao?: string;
  admissao: string | null;
  desligamento: string | null;
  ativo: boolean;
  possuiUsuario: boolean;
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

/** Resultado de `GET /funcionarios`. */
export interface ListarFuncionariosSaida {
  itens: FuncionarioSaida[];
  meta: MetaPaginacao;
}

/** Resultado de `PATCH /funcionarios/:id/status`. */
export interface AlterarStatusFuncionarioSaida {
  id: number;
  ativo: boolean;
  updatedAt: string;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/** Projeta a entidade de persistência no DTO de saída do contrato. */
export function paraFuncionarioSaida(
  funcionario: Funcionario,
  opcoes: OpcoesDeProjecao = {},
): FuncionarioSaida {
  const incluirSensiveis = opcoes.incluirDadosSensiveis !== false;

  return {
    id: funcionario.id,
    nome: funcionario.nome,
    ...(incluirSensiveis
      ? { cpf: funcionario.cpf, comissao: funcionario.comissao }
      : {}),
    cargo: funcionario.cargo,
    telefone: funcionario.telefone,
    admissao: funcionario.admissao,
    desligamento: funcionario.desligamento,
    ativo: funcionario.ativo,
    possuiUsuario: funcionario.userId !== null,
    createdAt: paraDataIso(funcionario.createdAt),
    updatedAt: paraDataIso(funcionario.updatedAt),
  };
}
