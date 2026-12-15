import type { Papel } from "../../../../domain/usuario/papel";
import type { User } from "../../domain/user.entity";
import type {
  DirecaoOrdenacao,
  UsuarioOrdenacao,
} from "../dto/usuario.dto";

/**
 * Filtros já normalizados aceitos pela listagem.
 *
 * `page`, `limit`, `ordenarPor` e `ordem` sempre chegam resolvidos (o caso de
 * uso aplica os padrões do contrato).
 */
export interface UsuarioFiltros {
  busca?: string;
  papel?: Papel;
  ativo?: boolean;
  page: number;
  limit: number;
  ordenarPor: UsuarioOrdenacao;
  ordem: DirecaoOrdenacao;
}

/**
 * Usuário persistido mais a informação derivada do vínculo 1:1 com
 * `Funcionario`.
 *
 * `possuiFuncionario` evita expor `Funcionario.userId`/`id` no wire, seguindo a
 * mesma decisão do módulo Funcionários (`possuiUsuario`).
 */
export interface UsuarioRegistro {
  usuario: User;
  possuiFuncionario: boolean;
}

/** Página de usuários mais o total antes da paginação. */
export interface UsuarioPaginado {
  itens: UsuarioRegistro[];
  total: number;
}

/**
 * Dados já validados e normalizados para criar um usuário.
 *
 * `senhaHash` é o único campo derivado da senha: o texto puro não entra na
 * porta, nem no banco, nem em log. `id`, `username` e timestamps são gerados
 * pela persistência.
 */
export interface UsuarioCriacao {
  nome: string;
  email: string;
  senhaHash: string;
  papel: Papel;
  ativo: boolean;
  funcionarioId: number | null;
}

/** Alteração parcial dos dados cadastrais; chave ausente = não alterar. */
export interface UsuarioAtualizacao {
  nome?: string;
  email?: string;
}

/**
 * Verificação executada **dentro da transação** que altera papel ou situação.
 *
 * Recebe a conta alvo já lida e a contagem de ADMINs ativos no mesmo instante
 * (com as linhas bloqueadas), para que a política de último ADMIN e a
 * alteração sejam atômicas. A política em si fica na aplicação; a porta só
 * garante que ela roda sob o mesmo bloqueio da escrita.
 */
export type VerificadorDeAlteracao = (
  alvo: User,
  adminsAtivos: number,
) => void;

/**
 * Porta de persistência do módulo Usuários.
 *
 * Substitui, para esta superfície HTTP, a porta antiga
 * `src/domain/ports/usuario-repository.ts` (id textual, sem listagem).
 */
export interface UsuarioRepository {
  listar(filtros: UsuarioFiltros): Promise<UsuarioPaginado>;
  buscarPorId(id: number): Promise<UsuarioRegistro | null>;
  /**
   * Cria a conta e, quando `funcionarioId` é informado, grava o vínculo na
   * mesma transação. Pode lançar `EmailDuplicadoError`,
   * `FuncionarioDoVinculoNaoEncontradoError` ou `FuncionarioJaVinculadoError`.
   */
  criar(dados: UsuarioCriacao): Promise<UsuarioRegistro>;
  /** Devolve `null` quando o usuário não existe. */
  atualizar(
    id: number,
    dados: UsuarioAtualizacao,
  ): Promise<UsuarioRegistro | null>;
  /**
   * Altera o papel sob bloqueio dos ADMINs ativos. Devolve `null` quando o
   * usuário não existe; repetir o papel atual é no-op.
   */
  alterarPapel(
    id: number,
    novoPapel: Papel,
    verificar: VerificadorDeAlteracao,
  ): Promise<UsuarioRegistro | null>;
  /**
   * Altera a situação sob bloqueio dos ADMINs ativos. Idempotente: repetir o
   * estado atual devolve a conta sem regravar `updatedAt`.
   */
  alterarStatus(
    id: number,
    ativo: boolean,
    verificar: VerificadorDeAlteracao,
  ): Promise<UsuarioRegistro | null>;
}
