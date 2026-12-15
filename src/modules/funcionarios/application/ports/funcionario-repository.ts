import type { Funcionario, FuncionarioData } from "../../domain/funcionario.entity";
import type {
  DirecaoOrdenacao,
  FuncionarioOrdenacao,
} from "../dto/funcionario.dto";

/**
 * Filtros já normalizados aceitos pela listagem.
 *
 * `admissaoDe`/`admissaoAte` são datas de calendário (`YYYY-MM-DD`) inclusivas.
 * `page`, `limit`, `ordenarPor` e `ordem` sempre chegam resolvidos (o caso de
 * uso aplica os padrões do contrato).
 */
export interface FuncionarioFiltros {
  busca?: string;
  ativo?: boolean;
  cargo?: string;
  admissaoDe?: string;
  admissaoAte?: string;
  page: number;
  limit: number;
  ordenarPor: FuncionarioOrdenacao;
  ordem: DirecaoOrdenacao;
}

/** Página de funcionários mais o total antes da paginação. */
export interface FuncionarioPaginado {
  itens: Funcionario[];
  total: number;
}

/**
 * Dados já validados e normalizados para criar um funcionário.
 *
 * `ativo` nasce `true` e `desligamento` nasce `null` (o contrato não os aceita
 * no `POST`). `id`, `userId` e os timestamps são gerados pela persistência.
 */
export interface FuncionarioCriacao {
  nome: string;
  cpf: FuncionarioData["cpf"];
  cargo: FuncionarioData["cargo"];
  telefone: FuncionarioData["telefone"];
  comissao: string;
  admissao: FuncionarioData["admissao"];
  ativo: boolean;
}

/**
 * Alteração parcial: chave ausente = não alterar; `null` limpa o campo.
 *
 * `ativo` não entra aqui (a situação tem rota própria) e `desligamento` só
 * existe neste tipo: é o único caminho para gravar a data (decisão D2).
 */
export type FuncionarioAtualizacao = Partial<
  Omit<FuncionarioCriacao, "ativo">
> & {
  desligamento?: FuncionarioData["desligamento"];
};

/**
 * Porta de persistência do módulo Funcionários.
 *
 * Substitui, para esta superfície HTTP, a porta
 * `src/domain/ports/funcionario-repository` (que continua atendendo os serviços
 * do agregado clássico, com `id` textual e sem listagem).
 */
export interface FuncionarioRepository {
  listar(filtros: FuncionarioFiltros): Promise<FuncionarioPaginado>;
  buscarPorId(id: number): Promise<Funcionario | null>;
  criar(dados: FuncionarioCriacao): Promise<Funcionario>;
  /** Devolve `null` quando o funcionário não existe. */
  atualizar(
    id: number,
    dados: FuncionarioAtualizacao,
  ): Promise<Funcionario | null>;
  /** Idempotente: repetir o estado atual não altera `updatedAt`. */
  alterarStatus(id: number, ativo: boolean): Promise<Funcionario | null>;
}
