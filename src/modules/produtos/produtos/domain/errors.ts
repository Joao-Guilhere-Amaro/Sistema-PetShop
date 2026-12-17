import { DomainError } from "../../../../domain/shared/domain-error";

/** SKU já usado por outro produto (inclusive inativo). */
export class ProdutoSkuDuplicadoError extends DomainError {
  constructor() {
    super("Já existe um produto com este SKU.");
  }
}

/** Código de barras já usado por outro produto (inclusive inativo). */
export class ProdutoCodigoBarrasDuplicadoError extends DomainError {
  constructor() {
    super("Já existe um produto com este código de barras.");
  }
}

/** Produto inexistente, reaproveitando o erro do agregado clássico. */
export { ProdutoNaoEncontradoError } from "../../../../domain/produto/errors";
