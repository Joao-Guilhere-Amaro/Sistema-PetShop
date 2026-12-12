/** Estados possíveis de um produto do catálogo. */
export const STATUS_PRODUTO = {
  ATIVO: "ATIVO",
  INATIVO: "INATIVO",
} as const;

export type StatusProduto =
  (typeof STATUS_PRODUTO)[keyof typeof STATUS_PRODUTO];

export const STATUS_PRODUTO_VALIDOS: readonly StatusProduto[] = Object.freeze([
  STATUS_PRODUTO.ATIVO,
  STATUS_PRODUTO.INATIVO,
]);

export function ehStatusProduto(valor: unknown): valor is StatusProduto {
  return (
    typeof valor === "string" &&
    (STATUS_PRODUTO_VALIDOS as readonly string[]).includes(valor)
  );
}
