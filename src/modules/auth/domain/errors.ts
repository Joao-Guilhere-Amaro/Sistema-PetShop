/**
 * Erros de autenticação/autorização.
 *
 * A borda traduz estes erros para os códigos estáveis do contrato:
 * `NAO_AUTENTICADO` (401), `SEM_PERMISSAO` (403), `ULTIMO_ADMIN` (409) e
 * `FUNCIONARIO_JA_VINCULADO` (409). Ver `mapearErroDeAutorizacao`.
 */

/** Credencial ausente, inválida, expirada ou resolvida para usuário inativo. */
export class NaoAutenticadoError extends Error {
  constructor(message = "Credencial ausente ou inválida.") {
    super(message);
    this.name = "NaoAutenticadoError";
  }
}

/** Papel/ator sem permissão para a operação (inclui restrição de alvo). */
export class SemPermissaoError extends Error {
  constructor(message = "Seu perfil não tem permissão para esta operação.") {
    super(message);
    this.name = "SemPermissaoError";
  }
}

/**
 * O próprio usuário tentou alterar o próprio papel ou desativar a si mesmo.
 *
 * É uma negação de autorização (403), não um erro de validação do corpo.
 */
export class AutoAlteracaoNaoPermitidaError extends SemPermissaoError {
  constructor() {
    super(
      "Um usuário não pode alterar o próprio papel nem desativar a si mesmo.",
    );
    this.name = "AutoAlteracaoNaoPermitidaError";
  }
}

/** A operação deixaria a instalação sem nenhum ADMIN ativo (409). */
export class UltimoAdminError extends Error {
  readonly operacao: "rebaixar" | "desativar";

  constructor(operacao: "rebaixar" | "desativar") {
    super(
      operacao === "rebaixar"
        ? "Não é possível rebaixar o último ADMIN ativo."
        : "Não é possível desativar o último ADMIN ativo.",
    );
    this.name = "UltimoAdminError";
    this.operacao = operacao;
  }
}

/** Funcionário já vinculado a um usuário; o vínculo é 1:1 (409). */
export class FuncionarioJaVinculadoError extends Error {
  constructor() {
    super("Este funcionário já está vinculado a um usuário.");
    this.name = "FuncionarioJaVinculadoError";
  }
}
