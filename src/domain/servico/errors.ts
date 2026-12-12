import { DomainError } from "../shared/domain-error";

export class DescricaoServicoInvalidaError extends DomainError {
  constructor() {
    super("A descrição do serviço deve ter entre 3 e 500 caracteres.");
  }
}

export class DuracaoServicoInvalidaError extends DomainError {
  constructor() {
    super(
      "A duração do serviço deve ser um número inteiro de minutos maior que zero.",
    );
  }
}

export class ServicoInativoError extends DomainError {
  constructor() {
    super("Serviço inativo não pode ser adicionado a novos agendamentos.");
  }
}

export class ServicoJaInativoError extends DomainError {
  constructor() {
    super("O serviço já está inativo.");
  }
}

export class ServicoJaAtivoError extends DomainError {
  constructor() {
    super("O serviço já está ativo.");
  }
}

export class ServicoNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Serviço "${id}" não encontrado.`);
  }
}
