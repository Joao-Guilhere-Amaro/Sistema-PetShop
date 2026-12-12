/** Situação do agendamento no seu ciclo de vida. */
export const STATUS_AGENDAMENTO = {
  AGENDADO: "AGENDADO",
  CONFIRMADO: "CONFIRMADO",
  EM_ANDAMENTO: "EM_ANDAMENTO",
  CONCLUIDO: "CONCLUIDO",
  CANCELADO: "CANCELADO",
  NAO_COMPARECEU: "NAO_COMPARECEU",
} as const;

export type StatusAgendamento =
  (typeof STATUS_AGENDAMENTO)[keyof typeof STATUS_AGENDAMENTO];

export const STATUS_AGENDAMENTO_VALIDOS: readonly StatusAgendamento[] =
  Object.freeze([
    STATUS_AGENDAMENTO.AGENDADO,
    STATUS_AGENDAMENTO.CONFIRMADO,
    STATUS_AGENDAMENTO.EM_ANDAMENTO,
    STATUS_AGENDAMENTO.CONCLUIDO,
    STATUS_AGENDAMENTO.CANCELADO,
    STATUS_AGENDAMENTO.NAO_COMPARECEU,
  ]);

/**
 * Fluxo permitido:
 * AGENDADO → CONFIRMADO | CANCELADO | NAO_COMPARECEU
 * CONFIRMADO → EM_ANDAMENTO | CANCELADO | NAO_COMPARECEU
 * EM_ANDAMENTO → CONCLUIDO | CANCELADO
 * Estados finais não transicionam.
 */
export const TRANSICOES_AGENDAMENTO: Readonly<
  Record<StatusAgendamento, readonly StatusAgendamento[]>
> = Object.freeze({
  AGENDADO: Object.freeze([
    STATUS_AGENDAMENTO.CONFIRMADO,
    STATUS_AGENDAMENTO.CANCELADO,
    STATUS_AGENDAMENTO.NAO_COMPARECEU,
  ]),
  CONFIRMADO: Object.freeze([
    STATUS_AGENDAMENTO.EM_ANDAMENTO,
    STATUS_AGENDAMENTO.CANCELADO,
    STATUS_AGENDAMENTO.NAO_COMPARECEU,
  ]),
  EM_ANDAMENTO: Object.freeze([
    STATUS_AGENDAMENTO.CONCLUIDO,
    STATUS_AGENDAMENTO.CANCELADO,
  ]),
  CONCLUIDO: Object.freeze([]),
  CANCELADO: Object.freeze([]),
  NAO_COMPARECEU: Object.freeze([]),
});

export function ehStatusAgendamento(
  valor: unknown,
): valor is StatusAgendamento {
  return (
    typeof valor === "string" &&
    (STATUS_AGENDAMENTO_VALIDOS as readonly string[]).includes(valor)
  );
}

export function transicaoAgendamentoPermitida(
  de: StatusAgendamento,
  para: StatusAgendamento,
): boolean {
  return TRANSICOES_AGENDAMENTO[de]?.includes(para) ?? false;
}
