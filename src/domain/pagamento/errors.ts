import { DomainError } from "../shared/domain-error";

export class FormaPagamentoInvalidaError extends DomainError {
  constructor() {
    super("A forma de pagamento informada não é válida.");
  }
}

export class ValorPagamentoInvalidoError extends DomainError {
  constructor() {
    super("O valor do pagamento deve ser maior que zero.");
  }
}

export class ParcelasPagamentoInvalidasError extends DomainError {
  constructor() {
    super("O número de parcelas deve ser um inteiro maior que zero.");
  }
}

export class PagamentoJaRecebidoError extends DomainError {
  constructor() {
    super("O pagamento já foi recebido.");
  }
}

export class PagamentoCanceladoNaoPodeSerRecebidoError extends DomainError {
  constructor() {
    super("Pagamento cancelado não pode ser recebido.");
  }
}

export class PagamentoEstornadoNaoPodeSerRecebidoError extends DomainError {
  constructor() {
    super("Pagamento estornado não pode ser considerado recebido.");
  }
}

export class PagamentoJaCanceladoError extends DomainError {
  constructor() {
    super("O pagamento já está cancelado.");
  }
}

export class PagamentoAprovadoNaoPodeSerCanceladoError extends DomainError {
  constructor() {
    super("Pagamento aprovado não pode ser cancelado; use estorno.");
  }
}

export class PagamentoNaoAprovadoParaEstornoError extends DomainError {
  constructor() {
    super("Somente pagamento aprovado pode ser estornado.");
  }
}

export class ValorEstornoExcedeRecebidoError extends DomainError {
  constructor() {
    super("O valor estornado não pode ultrapassar o valor efetivamente recebido.");
  }
}
