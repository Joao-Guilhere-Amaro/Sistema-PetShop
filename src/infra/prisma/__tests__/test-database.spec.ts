import { describe, expect, it } from "vitest";

import {
  criarOpcoesDoClienteDeTeste,
  validarBancoDeTeste,
} from "../test-database";

const DEV_URL = "postgresql://localhost:5432/pet_shop_db";
const TEST_URL = "postgresql://localhost:5432/pet_shop_test";

describe("setup compartilhado do banco de testes", () => {
  it("aborta quando TEST_DATABASE_URL está ausente, mesmo com DATABASE_URL apontando para o banco de dev", () => {
    expect(() => validarBancoDeTeste({ DATABASE_URL: DEV_URL })).toThrow(
      /TEST_DATABASE_URL ausente/,
    );
  });

  it("aborta quando TEST_DATABASE_URL é igual a DATABASE_URL apontando para o banco de dev", () => {
    expect(() =>
      validarBancoDeTeste({
        DATABASE_URL: DEV_URL,
        TEST_DATABASE_URL: DEV_URL,
      }),
    ).toThrow(/não pode ser igual a DATABASE_URL/);
  });

  it("aborta quando o banco de TEST_DATABASE_URL não termina em _test", () => {
    expect(() =>
      validarBancoDeTeste({
        DATABASE_URL: TEST_URL,
        TEST_DATABASE_URL: DEV_URL,
      }),
    ).toThrow(/precisa terminar em _test/);
  });

  it("aceita TEST_DATABASE_URL separado com sufixo _test", () => {
    expect(
      validarBancoDeTeste({
        DATABASE_URL: DEV_URL,
        TEST_DATABASE_URL: TEST_URL,
      }),
    ).toBe(TEST_URL);
  });

  it("monta o Prisma do teste com TEST_DATABASE_URL, nunca com DATABASE_URL", () => {
    const opcoes = criarOpcoesDoClienteDeTeste({
      DATABASE_URL: DEV_URL,
      TEST_DATABASE_URL: TEST_URL,
    });

    expect(opcoes.url).toBe(TEST_URL);
    expect(opcoes.url).not.toBe(DEV_URL);
  });
});
