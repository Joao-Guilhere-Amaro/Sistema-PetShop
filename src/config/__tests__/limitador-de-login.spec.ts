import { describe, expect, it } from "vitest";

import { lerConfiguracaoDoLimitadorDeLogin } from "../limitador-de-login";

describe("lerConfiguracaoDoLimitadorDeLogin", () => {
  it("usa os padrões do contrato: 10/IP e 5/e-mail a cada 15 minutos", () => {
    expect(lerConfiguracaoDoLimitadorDeLogin({})).toEqual({
      porIp: { maximo: 10, janelaMs: 15 * 60 * 1000 },
      porEmail: { maximo: 5, janelaMs: 15 * 60 * 1000 },
    });
  });

  it("lê os limites das variáveis de ambiente", () => {
    expect(
      lerConfiguracaoDoLimitadorDeLogin({
        LOGIN_LIMITE_IP_MAX: "30",
        LOGIN_LIMITE_IP_JANELA_SEGUNDOS: "60",
        LOGIN_LIMITE_EMAIL_MAX: "7",
        LOGIN_LIMITE_EMAIL_JANELA_SEGUNDOS: "120",
      }),
    ).toEqual({
      porIp: { maximo: 30, janelaMs: 60_000 },
      porEmail: { maximo: 7, janelaMs: 120_000 },
    });
  });

  it("recusa valores não inteiros, não positivos ou janela acima de 1 dia", () => {
    const invalidos: Array<Record<string, string>> = [
      { LOGIN_LIMITE_IP_MAX: "0" },
      { LOGIN_LIMITE_IP_MAX: "-1" },
      { LOGIN_LIMITE_IP_MAX: "abc" },
      { LOGIN_LIMITE_IP_JANELA_SEGUNDOS: "0" },
      { LOGIN_LIMITE_EMAIL_MAX: "1.5" },
      { LOGIN_LIMITE_EMAIL_JANELA_SEGUNDOS: "86401" },
    ];

    for (const env of invalidos) {
      expect(() => lerConfiguracaoDoLimitadorDeLogin(env), JSON.stringify(env))
        .toThrow(/LOGIN_LIMITE_/);
    }
  });
});
