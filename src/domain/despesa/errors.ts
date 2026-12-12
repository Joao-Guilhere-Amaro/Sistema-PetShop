import { DomainError } from "../shared/domain-error";

export class CategoriaDespesaInvalidaError extends DomainError {
  constructor() {
    super("A categoria da despesa informada não é válida.");
  }
}

export class DescricaoDespesaInvalidaError extends DomainError {
  constructor() {
    super("A descrição da despesa deve ter entre 3 e 500 caracteres.");
  }
}

export class ValorDespesaInvalidoError extends DomainError {
  constructor() {
    super("O valor da despesa deve ser maior que zero.");
  }
}

export class DespesaSemParcelasError extends DomainError {
  constructor() {
    super("A despesa deve possuir pelo menos uma parcela.");
  }
}

export class ParcelaDespesaInvalidaError extends DomainError {
  constructor(motivo: string) {
    super(`Parcela de despesa inválida: ${motivo}`);
  }
}

export class TotalParcelasIncompativelError extends DomainError {
  constructor() {
    super("O total das parcelas deve corresponder ao valor da despesa.");
  }
}

export class ParcelaJaPagaError extends DomainError {
  constructor() {
    super("A parcela já está paga.");
  }
}

export class ParcelaDespesaNaoEncontradaError extends DomainError {
  constructor(id: string) {
    super(`Parcela de despesa "${id}" não encontrada.`);
  }
}

export class DespesaCanceladaNaoPodeSerPagaError extends DomainError {
  constructor() {
    super("Despesa cancelada não pode ser paga.");
  }
}

export class DespesaJaPagaError extends DomainError {
  constructor() {
    super("A despesa já está paga.");
  }
}

export class DespesaJaCanceladaError extends DomainError {
  constructor() {
    super("A despesa já está cancelada.");
  }
}

export class DespesaPagaNaoPodeSerCanceladaError extends DomainError {
  constructor() {
    super("Despesa paga não pode ser cancelada.");
  }
}

export class DespesaComParcelaPagaNaoPodeSerCanceladaError extends DomainError {
  constructor() {
    super("Despesa com parcela paga não pode ser cancelada.");
  }
}
