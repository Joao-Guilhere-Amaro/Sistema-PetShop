import { describe, expect, it } from "vitest";

import { lerConfiguracaoDeAutenticacao } from "../autenticacao";

const SEGREDO = "s".repeat(32);

describe("lerConfiguracaoDeAutenticacao", () => {
  it("falha quando AUTH_TOKEN_SEGREDO está ausente", () => {
    expect(() => lerConfiguracaoDeAutenticacao({})).toThrow(
      /AUTH_TOKEN_SEGREDO/,
    );
    expect(() =>
      lerConfiguracaoDeAutenticacao({ AUTH_TOKEN_SEGREDO: "   " }),
    ).toThrow(/AUTH_TOKEN_SEGREDO/);
  });

  it("falha com segredo menor que 32 caracteres", () => {
    expect(() =>
      lerConfiguracaoDeAutenticacao({ AUTH_TOKEN_SEGREDO: "s".repeat(31) }),
    ).toThrow(/32 caracteres/);
  });

  it("aceita segredo com 32 ou mais caracteres e TTL padrão", () => {
    expect(lerConfiguracaoDeAutenticacao({ AUTH_TOKEN_SEGREDO: SEGREDO })).toEqual(
      { segredo: SEGREDO },
    );
    expect(
      lerConfiguracaoDeAutenticacao({ AUTH_TOKEN_SEGREDO: `  ${SEGREDO}  ` }),
    ).toEqual({ segredo: SEGREDO });
  });

  it("lê AUTH_TOKEN_TTL_SEGUNDOS válido", () => {
    expect(
      lerConfiguracaoDeAutenticacao({
        AUTH_TOKEN_SEGREDO: SEGREDO,
        AUTH_TOKEN_TTL_SEGUNDOS: "60",
      }),
    ).toEqual({ segredo: SEGREDO, ttlSegundos: 60 });
  });

  it("recusa TTL não inteiro, não positivo ou acima de 30 dias", () => {
    for (const ttl of ["0", "-1", "abc", "1.5", "2592001"]) {
      expect(
        () =>
          lerConfiguracaoDeAutenticacao({
            AUTH_TOKEN_SEGREDO: SEGREDO,
            AUTH_TOKEN_TTL_SEGUNDOS: ttl,
          }),
        ttl,
      ).toThrow(/AUTH_TOKEN_TTL_SEGUNDOS/);
    }
  });

  it("o resolvedor de token também rejeita segredo fraco na composição", async () => {
    const { criarModuloDeAutenticacao, limitadorIlimitado } = await import(
      "../../modules/auth"
    );

    expect(() =>
      criarModuloDeAutenticacao({
        segredo: "curto",
        limitador: limitadorIlimitado,
        hasher: {
          gerarHash: async () => "hash",
          verificarSenha: async () => false,
        },
        repositorio: {
          buscarPorEmail: async () => null,
          buscarPorId: async () => null,
        },
      }),
    ).toThrow(/32 caracteres/);
  });
});
