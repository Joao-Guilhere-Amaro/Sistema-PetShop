import { describe, expect, it } from "vitest";

import { ScryptHasher } from "../hasher-scrypt";

describe("ScryptHasher", () => {
  const hasher = new ScryptHasher();

  it("gera hash autodescritivo e confere a senha correta", async () => {
    const hash = await hasher.gerarHash("Senha-secreta-123");

    expect(hash).toMatch(/^scrypt\$16384\$8\$1\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
    expect(hash).not.toContain("Senha-secreta-123");
    await expect(hasher.verificarSenha("Senha-secreta-123", hash)).resolves.toBe(
      true,
    );
  });

  it("recusa senha errada", async () => {
    const hash = await hasher.gerarHash("Senha-secreta-123");

    await expect(hasher.verificarSenha("senha-errada", hash)).resolves.toBe(
      false,
    );
  });

  it("usa sal aleatório: hashes da mesma senha são diferentes", async () => {
    const primeiro = await hasher.gerarHash("mesma-senha");
    const segundo = await hasher.gerarHash("mesma-senha");

    expect(primeiro).not.toBe(segundo);
    await expect(hasher.verificarSenha("mesma-senha", primeiro)).resolves.toBe(
      true,
    );
    await expect(hasher.verificarSenha("mesma-senha", segundo)).resolves.toBe(
      true,
    );
  });

  it("recusa hash malformado, algoritmo desconhecido ou parâmetros fora do limite", async () => {
    const invalidos = [
      "",
      "texto-puro",
      "bcrypt$12$abc$def",
      "scrypt$1024$8$1$sal$hash",
      "scrypt$16384$8$1$",
      "scrypt$16384$8$1$c2FsdA$",
      "scrypt$999999$8$1$c2FsdA$ZGVyaXZhZGE",
      "scrypt$16384$0$1$c2FsdA$ZGVyaXZhZGE",
    ];

    for (const hash of invalidos) {
      await expect(
        hasher.verificarSenha("qualquer-senha", hash),
        hash,
      ).resolves.toBe(false);
    }
  });

  it("recusa senha vazia ou acima do limite", async () => {
    await expect(hasher.gerarHash("")).rejects.toThrow();
    await expect(hasher.gerarHash("x".repeat(2000))).rejects.toThrow();
  });
});
