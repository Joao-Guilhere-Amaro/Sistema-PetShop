import { DomainError } from "../shared/domain-error";

export class FuncionarioJaPossuiUsuarioError extends DomainError {
  constructor() {
    super("O funcionário já possui um usuário vinculado.");
  }
}

export class UsuarioJaVinculadoAFuncionarioError extends DomainError {
  constructor(usuarioId: string) {
    super(`O usuário "${usuarioId}" já está vinculado a outro funcionário.`);
  }
}

export class FuncionarioDesligadoError extends DomainError {
  constructor() {
    super("Funcionário desligado não pode ser atribuído a novos atendimentos.");
  }
}

export class FuncionarioJaDesligadoError extends DomainError {
  constructor() {
    super("O funcionário já está desligado.");
  }
}

export class DataDesligamentoInvalidaError extends DomainError {
  constructor() {
    super("A data de desligamento não pode ser anterior à data de admissão.");
  }
}

export class ComissaoInvalidaError extends DomainError {
  constructor() {
    super("A comissão deve ser um número entre 0 e 100.");
  }
}

export class FuncionarioNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Funcionário "${id}" não encontrado.`);
  }
}
