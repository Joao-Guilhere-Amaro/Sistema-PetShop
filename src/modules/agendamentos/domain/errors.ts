import { DomainError } from "../../../domain/shared/domain-error";

/** Outro agendamento (ou bloqueio) já ocupa o horário do funcionário. */
export class AgendamentoConflitoHorarioError extends DomainError {
  constructor() {
    super("O funcionário já possui um agendamento neste horário.");
  }
}

/** Transição de status fora do fluxo permitido (D4). */
export class AgendamentoStatusInvalidoError extends DomainError {
  constructor(de: string, para: string) {
    super(`Transição de status do agendamento inválida: ${de} → ${para}.`);
  }
}

/** O status atual não permite editar os dados do agendamento (D3). */
export class AgendamentoNaoEditavelError extends DomainError {
  constructor(status: string) {
    super(`Agendamento em status ${status} não pode ser editado.`);
  }
}

export class BloqueioAgendaNaoEncontradoError extends DomainError {
  constructor(id: string) {
    super(`Bloqueio de agenda "${id}" não encontrado.`);
  }
}

export class BloqueioAgendaConflitoHorarioError extends DomainError {
  constructor() {
    super(
      "Já existe um agendamento ou outro bloqueio neste horário para o funcionário.",
    );
  }
}
