import { DomainError } from "../shared/domain-error";

export class AgendamentoSemClienteError extends DomainError {
  constructor() {
    super("O agendamento deve possuir um cliente.");
  }
}

export class AgendamentoSemAnimalError extends DomainError {
  constructor() {
    super("O agendamento deve possuir um animal.");
  }
}

export class AgendamentoSemServicosError extends DomainError {
  constructor() {
    super("O agendamento deve possuir pelo menos um serviço.");
  }
}

export class ItemAgendamentoInvalidoError extends DomainError {
  constructor(motivo: string) {
    super(`Item de agendamento inválido: ${motivo}`);
  }
}

export class ServicoDuplicadoNoAgendamentoError extends DomainError {
  constructor() {
    super("O mesmo serviço não pode ser adicionado mais de uma vez ao agendamento.");
  }
}

export class IntervaloAgendamentoInvalidoError extends DomainError {
  constructor() {
    super("O horário final do agendamento deve ser posterior ao horário inicial.");
  }
}

export class DuracaoAgendamentoIncompativelError extends DomainError {
  constructor() {
    super(
      "A duração do agendamento deve ser igual à soma das durações dos serviços.",
    );
  }
}

export class TransicaoStatusAgendamentoInvalidaError extends DomainError {
  constructor(de: string, para: string) {
    super(`Transição de status do agendamento inválida: ${de} → ${para}.`);
  }
}

export class AgendamentoCanceladoNaoPodeSerConcluidoError extends DomainError {
  constructor() {
    super("Agendamento cancelado não pode ser concluído.");
  }
}

export class AgendamentoConcluidoNaoPodeSerCanceladoError extends DomainError {
  constructor() {
    super("Agendamento concluído não pode ser cancelado.");
  }
}

export class AgendamentoJaCanceladoError extends DomainError {
  constructor() {
    super("O agendamento já está cancelado.");
  }
}

export class AgendamentoJaConcluidoError extends DomainError {
  constructor() {
    super("O agendamento já está concluído.");
  }
}

export class AgendamentoNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Agendamento "${id}" não encontrado.`);
  }
}
