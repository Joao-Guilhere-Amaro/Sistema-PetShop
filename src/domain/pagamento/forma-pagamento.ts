import { FormaPagamentoInvalidaError } from "./errors";

/** Formas de pagamento aceitas no balcão. */
export const FORMAS_PAGAMENTO = [
  "DINHEIRO",
  "PIX",
  "CARTAO_DEBITO",
  "CARTAO_CREDITO",
  "TRANSFERENCIA",
  "CHEQUE",
  "CONVENIO",
  "OUTRO",
] as const;

export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number];

export const FORMAS_PAGAMENTO_VALIDAS: readonly FormaPagamento[] =
  Object.freeze([...FORMAS_PAGAMENTO]);

export function ehFormaPagamento(valor: unknown): valor is FormaPagamento {
  return (
    typeof valor === "string" &&
    (FORMAS_PAGAMENTO_VALIDAS as readonly string[]).includes(valor)
  );
}

export function validarFormaPagamento(valor: unknown): FormaPagamento {
  if (!ehFormaPagamento(valor)) throw new FormaPagamentoInvalidaError();
  return valor;
}
