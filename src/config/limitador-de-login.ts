import type { ConfiguracaoDoLimitadorDeLogin } from "../modules/auth/application/ports/limitador-de-login";

const PADRAO = {
  ipMaximo: 10,
  ipJanelaSegundos: 15 * 60,
  emailMaximo: 5,
  emailJanelaSegundos: 15 * 60,
} as const;

const JANELA_MAXIMA_SEGUNDOS = 24 * 60 * 60;
const MAXIMO_MAXIMO = 100_000;

function inteiroPositivo(
  env: NodeJS.ProcessEnv,
  nome: string,
  padrao: number,
  maximo: number,
): number {
  const bruto = env[nome]?.trim();
  if (!bruto) return padrao;

  const valor = Number(bruto);
  if (!Number.isInteger(valor) || valor < 1 || valor > maximo) {
    throw new Error(
      `${nome} deve ser um inteiro entre 1 e ${maximo}.`,
    );
  }

  return valor;
}

/**
 * Lê os limites do login do ambiente.
 *
 * Padrões do contrato: 10 requisições por IP e 5 falhas por e-mail a cada
 * 15 minutos. Aceita `LOGIN_LIMITE_IP_MAX`, `LOGIN_LIMITE_IP_JANELA_SEGUNDOS`,
 * `LOGIN_LIMITE_EMAIL_MAX` e `LOGIN_LIMITE_EMAIL_JANELA_SEGUNDOS`.
 * Valores inválidos impedem a inicialização.
 */
export function lerConfiguracaoDoLimitadorDeLogin(
  env: NodeJS.ProcessEnv = process.env,
): ConfiguracaoDoLimitadorDeLogin {
  return {
    porIp: {
      maximo: inteiroPositivo(
        env,
        "LOGIN_LIMITE_IP_MAX",
        PADRAO.ipMaximo,
        MAXIMO_MAXIMO,
      ),
      janelaMs:
        inteiroPositivo(
          env,
          "LOGIN_LIMITE_IP_JANELA_SEGUNDOS",
          PADRAO.ipJanelaSegundos,
          JANELA_MAXIMA_SEGUNDOS,
        ) * 1000,
    },
    porEmail: {
      maximo: inteiroPositivo(
        env,
        "LOGIN_LIMITE_EMAIL_MAX",
        PADRAO.emailMaximo,
        MAXIMO_MAXIMO,
      ),
      janelaMs:
        inteiroPositivo(
          env,
          "LOGIN_LIMITE_EMAIL_JANELA_SEGUNDOS",
          PADRAO.emailJanelaSegundos,
          JANELA_MAXIMA_SEGUNDOS,
        ) * 1000,
    },
  };
}
