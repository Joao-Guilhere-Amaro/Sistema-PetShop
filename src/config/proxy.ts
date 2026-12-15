/**
 * Valor aceito pelo `trust proxy` do Express.
 *
 * - `false` (padrão): não confia em `X-Forwarded-For`; usa o socket. Seguro
 *   quando a aplicação não está atrás de proxy, mas todos os clientes por
 *   trás de um proxy compartilhariam o mesmo IP.
 * - número: número de hops confiáveis (use `1` atrás de um proxy controlado).
 * - string: IP/CIDR ou lista (`"loopback"`, `"10.0.0.0/8"` etc.).
 * - `true`: confia em qualquer origem — só com proxy que sempre sobrescreve o
 *   header, senão o cliente pode forjar o próprio IP.
 */
export type TrustProxy = boolean | number | string;

const VERDADEIRO = "true";
const FALSO = "false";

/**
 * Interpreta `TRUST_PROXY` sem transformar erro de digitação em "confiar em
 * tudo": ausente/vazio/`false` → `false`; número → hops; demais → string
 * (o Express valida o formato ao aplicar).
 */
export function lerTrustProxy(env: NodeJS.ProcessEnv = process.env): TrustProxy {
  const bruto = env.TRUST_PROXY?.trim();
  if (!bruto) return false;

  const minusculo = bruto.toLowerCase();
  if (minusculo === FALSO) return false;
  if (minusculo === VERDADEIRO) return true;
  if (/^\d+$/.test(bruto)) return Number(bruto);

  return bruto;
}
