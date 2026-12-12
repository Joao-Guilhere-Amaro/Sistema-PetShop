import { DomainError } from "../shared/domain-error";

export class PapelInvalidoError extends DomainError {
  constructor() {
    super("O papel informado não é permitido pelo sistema.");
  }
}

export class UsuarioInativoError extends DomainError {
  constructor() {
    super("Usuário inativo não pode realizar operações de negócio.");
  }
}

export class UsuarioJaInativoError extends DomainError {
  constructor() {
    super("O usuário já está inativo.");
  }
}

export class UsuarioJaAtivoError extends DomainError {
  constructor() {
    super("O usuário já está ativo.");
  }
}

export class UsuarioNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Usuário "${id}" não encontrado.`);
  }
}
