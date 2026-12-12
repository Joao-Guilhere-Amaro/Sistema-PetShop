import { DomainError } from "../shared/domain-error";

export class AnimalSemResponsavelError extends DomainError {
  constructor() {
    super("O animal deve possuir um responsável (cliente).");
  }
}

export class AnimalInativoError extends DomainError {
  constructor() {
    super("Animal inativo não pode ser utilizado em novos atendimentos.");
  }
}

export class AnimalJaInativoError extends DomainError {
  constructor() {
    super("O animal já está inativo.");
  }
}

export class AnimalJaAtivoError extends DomainError {
  constructor() {
    super("O animal já está ativo.");
  }
}

export class TransferenciaParaMesmoResponsavelError extends DomainError {
  constructor() {
    super("O novo responsável deve ser diferente do responsável atual.");
  }
}

export class IdentificacaoAnimalInvalidaError extends DomainError {
  constructor(motivo: string) {
    super(`Identificação do animal inválida: ${motivo}`);
  }
}

export class PesoAnimalInvalidoError extends DomainError {
  constructor() {
    super("O peso do animal deve ser um número maior que zero.");
  }
}

export class AnimalNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Animal "${id}" não encontrado.`);
  }
}

export class AnimalDeOutroClienteError extends DomainError {
  constructor(animalId: string, clienteId: string) {
    super(`O animal "${animalId}" não pertence ao cliente "${clienteId}".`);
  }
}
