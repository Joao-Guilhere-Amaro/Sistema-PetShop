import { DomainError } from "../shared/domain-error";

export class CompraSemFornecedorError extends DomainError {
  constructor() {
    super("A compra deve possuir um fornecedor.");
  }
}

export class CompraSemItensError extends DomainError {
  constructor() {
    super("A compra deve possuir pelo menos um item.");
  }
}

export class ItemCompraInvalidoError extends DomainError {
  constructor(motivo: string) {
    super(`Item de compra inválido: ${motivo}`);
  }
}

export class DescontoCompraInvalidoError extends DomainError {
  constructor() {
    super("O desconto da compra não pode ser maior que o subtotal dos itens.");
  }
}

export class CompraCanceladaNaoPodeSerRecebidaError extends DomainError {
  constructor() {
    super("Compra cancelada não pode ser recebida.");
  }
}

export class CompraJaRecebidaError extends DomainError {
  constructor() {
    super("A compra já foi recebida integralmente.");
  }
}

export class CompraRecebidaNaoPodeSerCanceladaError extends DomainError {
  constructor() {
    super("Compra recebida não pode ser cancelada.");
  }
}

export class CompraJaCanceladaError extends DomainError {
  constructor() {
    super("A compra já está cancelada.");
  }
}

export class DataRecebimentoInvalidaError extends DomainError {
  constructor() {
    super("A data de recebimento não pode ser anterior à data da compra.");
  }
}

export class TransicaoStatusCompraInvalidaError extends DomainError {
  constructor(de: string, para: string) {
    super(`Transição de status da compra inválida: ${de} → ${para}.`);
  }
}

export class CompraNaoEncontradaError extends DomainError {
  constructor(id: string) {
    super(`Compra "${id}" não encontrada.`);
  }
}
