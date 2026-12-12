import { DomainError } from "../shared/domain-error";

export class ValorCaixaInvalidoError extends DomainError {
  constructor(motivo: string) {
    super(`Valor de caixa inválido: ${motivo}`);
  }
}

export class TipoMovimentacaoCaixaInvalidoError extends DomainError {
  constructor() {
    super("O tipo de movimentação de caixa informado não é válido.");
  }
}

export class ValorMovimentacaoCaixaInvalidoError extends DomainError {
  constructor() {
    super("O valor da movimentação de caixa deve ser maior que zero.");
  }
}

export class DescricaoMovimentacaoCaixaInvalidaError extends DomainError {
  constructor() {
    super("A movimentação de caixa deve possuir descrição.");
  }
}

export class MovimentacaoCaixaInvalidaError extends DomainError {
  constructor(motivo: string) {
    super(`Movimentação de caixa inválida: ${motivo}`);
  }
}

export class CaixaFechadoError extends DomainError {
  constructor() {
    super("Caixa fechado não pode receber novas movimentações.");
  }
}

export class CaixaJaFechadoError extends DomainError {
  constructor() {
    super("O caixa já está fechado.");
  }
}

export class DataFechamentoInvalidaError extends DomainError {
  constructor() {
    super("A data de fechamento não pode ser anterior à data de abertura.");
  }
}
