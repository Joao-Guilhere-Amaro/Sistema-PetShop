import { DomainError } from "../shared/domain-error";

export class VendaSemItensError extends DomainError {
  constructor() {
    super("A venda deve possuir pelo menos um item.");
  }
}

export class ItemVendaInvalidoError extends DomainError {
  constructor(motivo: string) {
    super(`Item de venda inválido: ${motivo}`);
  }
}

export class ItemVendaProdutoOuServicoError extends DomainError {
  constructor() {
    super("O item deve representar um produto ou um serviço, nunca os dois.");
  }
}

export class DescontoVendaInvalidoError extends DomainError {
  constructor() {
    super("O desconto da venda não pode ser maior que o subtotal dos itens.");
  }
}

export class VendaCanceladaNaoPodeSerFinalizadaError extends DomainError {
  constructor() {
    super("Venda cancelada não pode ser finalizada.");
  }
}

export class VendaJaConcluidaError extends DomainError {
  constructor() {
    super("A venda já está concluída.");
  }
}

export class VendaConcluidaNaoPodeSerCanceladaError extends DomainError {
  constructor() {
    super("Venda concluída não pode ser cancelada.");
  }
}

export class VendaJaCanceladaError extends DomainError {
  constructor() {
    super("A venda já está cancelada.");
  }
}

export class TransicaoStatusVendaInvalidaError extends DomainError {
  constructor(de: string, para: string) {
    super(`Transição de status da venda inválida: ${de} → ${para}.`);
  }
}

export class VendaNaoEncontradaError extends DomainError {
  constructor(id: string) {
    super(`Venda "${id}" não encontrada.`);
  }
}
