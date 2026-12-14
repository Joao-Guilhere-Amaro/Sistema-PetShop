/**
 * Tradução da violação de unicidade do PostgreSQL.
 *
 * O driver entrega um `SqlQueryError` com `sqlState`/`constraint`; camadas
 * acima podem embrulhá-lo em `cause`, por isso a detecção caminha na cadeia.
 * No Prisma 8 não há `P2002`: o que chega é o SQLSTATE do Postgres.
 */

/** SQLSTATE de violação de unicidade. */
export const SQLSTATE_UNICIDADE = "23505";

/**
 * Indica se o erro é uma violação de unicidade.
 *
 * `indice` restringe a detecção a um índice (`Servico_nome_key`, por exemplo).
 * Quando omitido, qualquer violação de unicidade conta. A ausência do nome do
 * índice no erro também conta, porque nem todo driver/erro o expõe.
 */
export function ehViolacaoDeUnicidade(
  erro: unknown,
  indice?: string,
): boolean {
  let atual: unknown = erro;

  for (let profundidade = 0; profundidade < 5 && atual; profundidade += 1) {
    const candidato = atual as {
      sqlState?: string;
      code?: string;
      constraint?: string;
      cause?: unknown;
    };

    const ehUnico =
      candidato.sqlState === SQLSTATE_UNICIDADE ||
      candidato.code === SQLSTATE_UNICIDADE;
    const ehDoIndice =
      indice === undefined ||
      candidato.constraint === undefined ||
      candidato.constraint.includes(indice);

    if (ehUnico && ehDoIndice) return true;
    atual = candidato.cause;
  }

  return false;
}
