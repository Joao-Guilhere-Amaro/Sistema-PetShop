import { TipoMovimentacaoInvalidoError } from "./errors";

/** Tipos de movimentação suportados pelo estoque. */
export const TIPOS_MOVIMENTACAO_ESTOQUE = [
  "ENTRADA",
  "SAIDA",
  "AJUSTE_ENTRADA",
  "AJUSTE_SAIDA",
] as const;

export type TipoMovimentacaoEstoque =
  (typeof TIPOS_MOVIMENTACAO_ESTOQUE)[number];

export const TIPOS_MOVIMENTACAO_ESTOQUE_VALIDOS: readonly TipoMovimentacaoEstoque[] =
  Object.freeze([...TIPOS_MOVIMENTACAO_ESTOQUE]);

export function ehTipoMovimentacaoEstoque(
  valor: unknown,
): valor is TipoMovimentacaoEstoque {
  return (
    typeof valor === "string" &&
    (TIPOS_MOVIMENTACAO_ESTOQUE_VALIDOS as readonly string[]).includes(
      valor,
    )
  );
}

export function validarTipoMovimentacaoEstoque(
  valor: unknown,
): TipoMovimentacaoEstoque {
  if (!ehTipoMovimentacaoEstoque(valor)) {
    throw new TipoMovimentacaoInvalidoError();
  }
  return valor;
}

export function ehAjuste(tipo: TipoMovimentacaoEstoque): boolean {
  return tipo === "AJUSTE_ENTRADA" || tipo === "AJUSTE_SAIDA";
}

/** Efeito no saldo: entrada soma; saída subtrai. */
export function efeitoNoSaldo(tipo: TipoMovimentacaoEstoque): 1 | -1 {
  return tipo === "ENTRADA" || tipo === "AJUSTE_ENTRADA" ? 1 : -1;
}
