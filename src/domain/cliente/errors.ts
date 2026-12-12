import { DomainError } from "../shared/domain-error";

export class ClienteInativoError extends DomainError {
  constructor() {
    super("Cliente inativo não pode iniciar novas operações.");
  }
}

export class ClienteJaInativoError extends DomainError {
  constructor() {
    super("O cliente já está inativo.");
  }
}

export class ClienteJaAtivoError extends DomainError {
  constructor() {
    super("O cliente já está ativo.");
  }
}

export class ClienteNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Cliente "${id}" não encontrado.`);
  }
}
