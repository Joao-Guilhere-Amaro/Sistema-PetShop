import { DomainError } from "../shared/domain-error";

export class TipoMovimentacaoInvalidoError extends DomainError {
  constructor() {
    super("O tipo de movimentação de estoque informado não é válido.");
  }
}

export class OrigemMovimentacaoInvalidaError extends DomainError {
  constructor(motivo: string) {
    super(`Origem da movimentação inválida: ${motivo}`);
  }
}

export class OrigemIncompativelComTipoError extends DomainError {
  constructor(tipo: string, origem: string) {
    super(
      `A origem "${origem}" não é compatível com a movimentação do tipo "${tipo}".`,
    );
  }
}

export class DevolucaoSemRecebimentoError extends DomainError {
  constructor() {
    super(
      "Devolução só pode gerar entrada depois do efetivo recebimento do produto.",
    );
  }
}

export class MovimentacaoEstoqueInvalidaError extends DomainError {
  constructor(motivo: string) {
    super(`Movimentação de estoque inválida: ${motivo}`);
  }
}

export class SaldoEstoqueInvalidoError extends DomainError {
  constructor(motivo: string) {
    super(`Saldo de estoque inválido: ${motivo}`);
  }
}

export class UnidadeSaldoIncompativelError extends DomainError {
  constructor() {
    super("A unidade da movimentação não é compatível com a unidade do saldo.");
  }
}

export class SaldoEstoqueNegativoError extends DomainError {
  constructor(saldoAtual: number, quantidade: number, tipo: string) {
    super(
      `A movimentação "${tipo}" de ${quantidade} deixaria o saldo negativo (saldo atual: ${saldoAtual}).`,
    );
  }
}
