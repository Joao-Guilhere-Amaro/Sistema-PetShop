import { textoOpcional, validarNome } from "../../../../domain/shared/validacao";
import { validarUnidadeMedida } from "../../../../domain/produto/unidade-medida";
import type { UnidadeMedida } from "../../domain/enums";
import { normalizarDecimal } from "./decimal";

/** Nome do produto: 2..120, com `trim`. */
export function normalizarNome(valor: string): string {
  return validarNome(valor, "nome");
}

/** Descrição opcional; vazio/só espaços vira `null`. */
export function normalizarDescricao(
  valor: string | null | undefined,
): string | null {
  return textoOpcional(valor, "descricao");
}

/** SKU opcional; vazio/só espaços vira `null`. */
export function normalizarSku(valor: string | null | undefined): string | null {
  return textoOpcional(valor, "sku");
}

/** Código de barras opcional; vazio/só espaços vira `null`. */
export function normalizarCodigoBarras(
  valor: string | null | undefined,
): string | null {
  return textoOpcional(valor, "codigoBarras");
}

/** Unidade de medida válida do contrato Prisma. */
export function normalizarUnidade(valor: UnidadeMedida): UnidadeMedida {
  return validarUnidadeMedida(valor);
}

/** Preço decimal não negativo, 2 casas, até `Decimal(10,2)`. */
export function normalizarPreco(
  valor: string,
  campo: "precoCusto" | "precoVenda",
): string {
  return normalizarDecimal(valor, 2, 8, campo);
}

/** Estoque mínimo decimal não negativo, 3 casas, até `Decimal(12,3)`. */
export function normalizarEstoqueMinimo(valor: string): string {
  return normalizarDecimal(valor, 3, 9, "estoqueMinimo");
}
