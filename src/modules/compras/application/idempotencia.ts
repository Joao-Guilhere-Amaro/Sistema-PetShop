import { createHash } from "node:crypto";

import type { IdempotenciaRequisicao } from "./ports/compra-repository";

function ordenar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor !== null && typeof valor === "object") {
    const objeto = valor as Record<string, unknown>;
    const ordenado: Record<string, unknown> = {};
    for (const chave of Object.keys(objeto).sort()) {
      const item = objeto[chave];
      if (item !== undefined) ordenado[chave] = ordenar(item);
    }
    return ordenado;
  }
  return valor;
}

/** Hash estável do conteúdo lógico da requisição (ordem de chaves não importa). */
export function hashDaRequisicao(
  operacao: string,
  escopo: string,
  payload: unknown,
): string {
  const texto = JSON.stringify(ordenar({ operacao, escopo, payload }));
  return createHash("sha256").update(texto).digest("hex");
}

export function montarIdempotencia(
  chave: string | undefined,
  operacao: string,
  escopo: string,
  payload: unknown,
): IdempotenciaRequisicao | undefined {
  if (chave === undefined) return undefined;
  const normalizada = chave.trim();
  if (normalizada.length === 0) return undefined;

  return {
    chave: normalizada,
    operacao,
    escopo,
    hashRequisicao: hashDaRequisicao(operacao, escopo, payload),
  };
}
