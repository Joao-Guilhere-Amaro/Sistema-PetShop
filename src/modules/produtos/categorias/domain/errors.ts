import { DomainError } from "../../../../domain/shared/domain-error";

/** Categoria inexistente. */
export class CategoriaProdutoNaoEncontradaError extends DomainError {
  constructor() {
    super("Categoria não encontrada.");
  }
}

/** Categoria inativa usada como referência de produto. */
export class CategoriaProdutoInativaError extends DomainError {
  constructor() {
    super("Categoria inativa.");
  }
}

/** Nome já usado por outra categoria (inclusive inativa). */
export class CategoriaProdutoNomeDuplicadoError extends DomainError {
  readonly nome: string;

  constructor(nome: string) {
    super(`Já existe uma categoria com o nome "${nome}".`);
    this.nome = nome;
  }
}
