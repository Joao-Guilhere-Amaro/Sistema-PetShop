/** Configuração de autenticação lida do ambiente. */
export interface ConfiguracaoDeAutenticacao {
  readonly segredo: string;
  readonly ttlSegundos?: number;
}

const SEGREDO_MINIMO = 32;
const TTL_MAXIMO_SEGUNDOS = 30 * 24 * 60 * 60;

/**
 * Lê e valida a configuração de autenticação.
 *
 * Falha rápido: a aplicação **não inicia** sem `AUTH_TOKEN_SEGREDO` ou com um
 * segredo menor que 32 caracteres. Não existe fallback de segredo efêmero —
 * token assinado com segredo gerado em runtime invalidaria a cada deploy e
 * mascararia erro de configuração.
 *
 * Recebe o ambiente por parâmetro para ser testável sem alterar
 * `process.env`.
 */
export function lerConfiguracaoDeAutenticacao(
  env: NodeJS.ProcessEnv = process.env,
): ConfiguracaoDeAutenticacao {
  const segredo = env.AUTH_TOKEN_SEGREDO?.trim();

  if (!segredo) {
    throw new Error(
      `Defina AUTH_TOKEN_SEGREDO (mínimo de ${SEGREDO_MINIMO} caracteres) para iniciar a aplicação.`,
    );
  }
  if (segredo.length < SEGREDO_MINIMO) {
    throw new Error(
      `AUTH_TOKEN_SEGREDO deve ter ao menos ${SEGREDO_MINIMO} caracteres.`,
    );
  }

  const ttlBruto = env.AUTH_TOKEN_TTL_SEGUNDOS?.trim();
  if (!ttlBruto) return { segredo };

  const ttlSegundos = Number(ttlBruto);
  if (
    !Number.isInteger(ttlSegundos) ||
    ttlSegundos <= 0 ||
    ttlSegundos > TTL_MAXIMO_SEGUNDOS
  ) {
    throw new Error(
      `AUTH_TOKEN_TTL_SEGUNDOS deve ser um inteiro entre 1 e ${TTL_MAXIMO_SEGUNDOS}.`,
    );
  }

  return { segredo, ttlSegundos };
}
