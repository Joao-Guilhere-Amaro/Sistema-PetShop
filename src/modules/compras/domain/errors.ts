import { DomainError } from "../../../domain/shared/domain-error";

/** A compra só pode ser editada enquanto está PENDENTE. */
export class CompraNaoEditavelError extends DomainError {
  constructor(status: string) {
    super(`Compra em status ${status} não pode ser editada.`);
  }
}

/** Depois do primeiro recebimento, itens e valores financeiros ficam travados. */
export class CompraComRecebimentoNaoEditavelError extends DomainError {
  constructor() {
    super(
      "Após o primeiro recebimento, itens, quantidades, custos, desconto e acréscimo não podem ser alterados.",
    );
  }
}

/** Compra com recebimento parcial não pode ser cancelada nesta versão. */
export class CompraComRecebimentoNaoCancelavelError extends DomainError {
  constructor() {
    super("Compra com recebimento registrado não pode ser cancelada.");
  }
}

/** Recebimento sem nenhum item informado. */
export class RecebimentoSemItensError extends DomainError {
  constructor() {
    super("O recebimento deve possuir pelo menos um item.");
  }
}

/** O mesmo item da compra apareceu duas vezes na mesma requisição. */
export class RecebimentoItemDuplicadoError extends DomainError {
  constructor(itemCompraId: number) {
    super(`O item da compra ${itemCompraId} foi informado mais de uma vez.`);
  }
}

/** O item do recebimento não pertence à compra informada. */
export class ItemCompraNaoPertenceACompraError extends DomainError {
  constructor(itemCompraId: number) {
    super(`O item de compra ${itemCompraId} não pertence a esta compra.`);
  }
}

/** A quantidade recebida ultrapassa o saldo ainda pendente do item. */
export class QuantidadeRecebidaExcedeCompraError extends DomainError {
  constructor(itemCompraId: number) {
    super(
      `A quantidade recebida do item ${itemCompraId} excede a quantidade comprada.`,
    );
  }
}

/** Produto inativo não entra em compra nova nem em edição. */
export class ProdutoInativoCompraError extends DomainError {
  constructor() {
    super("Produto inativo não pode ser adicionado a uma compra.");
  }
}

/** `numero` da compra já usado por outra compra. */
export class NumeroCompraDuplicadoError extends DomainError {
  constructor() {
    super("Já existe uma compra com este número.");
  }
}

/** A mesma chave de idempotência foi usada com outra requisição. */
export class IdempotenciaConflitoError extends DomainError {
  constructor() {
    super("A chave de idempotência já foi usada com um conteúdo diferente.");
  }
}
