import { DomainError } from "../shared/domain-error";

export class FornecedorInativoError extends DomainError {
  constructor() {
    super("Fornecedor inativo não pode ser utilizado em novas compras.");
  }
}

export class FornecedorJaInativoError extends DomainError {
  constructor() {
    super("O fornecedor já está inativo.");
  }
}

export class FornecedorJaAtivoError extends DomainError {
  constructor() {
    super("O fornecedor já está ativo.");
  }
}

export class FornecedorNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Fornecedor "${id}" não encontrado.`);
  }
}
