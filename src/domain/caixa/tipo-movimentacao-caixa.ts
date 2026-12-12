import { TipoMovimentacaoCaixaInvalidoError } from "./errors";

/** Tipos de movimentação de caixa. */
export const TIPOS_MOVIMENTACAO_CAIXA = [
  "SUPRIMENTO",
  "SANGRIA",
  "VENDA",
  "DESPESA",
  "ESTORNO",
  "AJUSTE_ENTRADA",
  "AJUSTE_SAIDA",
] as const;

export type TipoMovimentacaoCaixa =
  (typeof TIPOS_MOVIMENTACAO_CAIXA)[number];

export const TIPOS_MOVIMENTACAO_CAIXA_VALIDOS: readonly TipoMovimentacaoCaixa[] =
  Object.freeze([...TIPOS_MOVIMENTACAO_CAIXA]);

export function ehTipoMovimentacaoCaixa(
  valor: unknown,
): valor is TipoMovimentacaoCaixa {
  return (
    typeof valor === "string" &&
    (TIPOS_MOVIMENTACAO_CAIXA_VALIDOS as readonly string[]).includes(valor)
  );
}

export function validarTipoMovimentacaoCaixa(
  valor: unknown,
): TipoMovimentacaoCaixa {
  if (!ehTipoMovimentacaoCaixa(valor)) {
    throw new TipoMovimentacaoCaixaInvalidoError();
  }
  return valor;
}

/** Efeito no saldo: entradas somam; saídas subtraem. */
export function efeitoNoSaldoCaixa(tipo: TipoMovimentacaoCaixa): 1 | -1 {
  return tipo === "SUPRIMENTO" ||
    tipo === "VENDA" ||
    tipo === "AJUSTE_ENTRADA"
    ? 1
    : -1;
}
