import { DomainError } from "../shared/domain-error";

export class UnidadeMedidaInvalidaError extends DomainError {
  constructor() {
    super("A unidade de medida informada não é válida.");
  }
}

export class QuantidadeInvalidaError extends DomainError {
  constructor(motivo: string) {
    super(`Quantidade inválida: ${motivo}`);
  }
}

export class ProdutoInativoError extends DomainError {
  constructor() {
    super("Produto inativo não pode ser vendido.");
  }
}

export class ProdutoJaInativoError extends DomainError {
  constructor() {
    super("O produto já está inativo.");
  }
}

export class ProdutoJaAtivoError extends DomainError {
  constructor() {
    super("O produto já está ativo.");
  }
}

export class ProdutoNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Produto "${id}" não encontrado.`);
  }
}
