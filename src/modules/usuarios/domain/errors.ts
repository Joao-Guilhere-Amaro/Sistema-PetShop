import { DomainError } from "../../../domain/shared/domain-error";

/**
 * Usuário inexistente para o identificador informado.
 *
 * A mensagem não revela e-mail, papel, situação nem qualquer outro dado da
 * conta: o cliente já conhece o `id` que pediu.
 */
export class UsuarioNaoEncontradoError extends DomainError {
  constructor(id: number | string) {
    super(`Usuário "${id}" não encontrado.`);
  }
}

/**
 * E-mail já pertence a outra conta.
 *
 * `User.email` é `@unique` global (`prisma/contract/20-usuarios.prisma:28`).
 * A mensagem não revela nome, `id`, papel ou situação da conta existente.
 */
export class EmailDuplicadoError extends DomainError {
  constructor() {
    super("Já existe um usuário com este e-mail.");
  }
}

/**
 * Senha fora da força mínima definida pelo domínio.
 *
 * A força mínima é 10 caracteres (decisão aprovada) e o limite superior é 128.
 * A senha recebida nunca entra na mensagem nem em log.
 */
export class SenhaFracaError extends DomainError {
  constructor() {
    super("A senha deve ter entre 10 e 128 caracteres.");
  }
}

/**
 * `funcionarioId` enviado no `POST` não corresponde a um funcionário existente.
 *
 * É uma referência semanticamente inválida no corpo (422), não um recurso da
 * URL: por isso não se responde 404 `FUNCIONARIO_NAO_ENCONTRADO`.
 */
export class FuncionarioDoVinculoNaoEncontradoError extends DomainError {
  constructor() {
    super("O funcionário informado não existe.");
  }
}
