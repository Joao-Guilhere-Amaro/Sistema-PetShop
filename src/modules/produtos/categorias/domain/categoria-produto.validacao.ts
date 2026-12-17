import {
  textoOpcional,
  validarNome,
} from "../../../../domain/shared/validacao";

/** Nome da categoria: 2..120, com `trim`. */
export function normalizarNome(valor: string): string {
  return validarNome(valor, "nome");
}

/** Descrição opcional; vazio/só espaços vira `null`. */
export function normalizarDescricao(
  valor: string | null | undefined,
): string | null {
  return textoOpcional(valor, "descricao");
}

/** Comparação de nome usada pela regra de unicidade (trim + caixa). */
export function mesmoNome(a: string, b: string): boolean {
  return (
    a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR")
  );
}
