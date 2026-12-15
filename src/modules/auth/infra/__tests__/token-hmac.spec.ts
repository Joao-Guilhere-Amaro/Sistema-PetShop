import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import type { Clock } from "../../../../domain/shared/clock";
import { ServicoDeTokenHmac } from "../token-hmac";

const SEGREDO = "segredo-de-teste-com-mais-de-32-caracteres-ok";

function relogioFixo(inicio: Date): Clock & { avancar(segundos: number): void } {
  let agora = new Date(inicio);
  return {
    agora: () => new Date(agora),
    avancar(segundos) {
      agora = new Date(agora.getTime() + segundos * 1000);
    },
  };
}

function decodificar(parte: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(parte, "base64url").toString("utf8"));
}

describe("ServicoDeTokenHmac", () => {
  it("emite e verifica token com sub/iat/exp e expiraEm", () => {
    const relogio = relogioFixo(new Date("2026-01-01T00:00:00.000Z"));
    const servico = new ServicoDeTokenHmac({
      segredo: SEGREDO,
      ttlSegundos: 60,
      relogio,
    });

    const { token, expiraEm } = servico.emitir(42);
    const partes = token.split(".");

    expect(partes).toHaveLength(3);
    expect(decodificar(partes[0]!)).toMatchObject({
      alg: "HS256",
      typ: "JWT",
    });
    const payload = decodificar(partes[1]!);
    expect(payload).toMatchObject({
      sub: "42",
      iat: Math.floor(new Date("2026-01-01T00:00:00.000Z").getTime() / 1000),
      exp: Math.floor(new Date("2026-01-01T00:01:00.000Z").getTime() / 1000),
    });
    // O papel não vai no token: é lido do banco a cada requisição.
    expect(payload).not.toHaveProperty("papel");
    expect(expiraEm.toISOString()).toBe("2026-01-01T00:01:00.000Z");

    expect(servico.verificar(token)).toEqual({ usuarioId: 42 });
  });

  it("recusa token expirado", () => {
    const relogio = relogioFixo(new Date("2026-01-01T00:00:00.000Z"));
    const servico = new ServicoDeTokenHmac({
      segredo: SEGREDO,
      ttlSegundos: 60,
      relogio,
    });

    const { token } = servico.emitir(1);
    expect(servico.verificar(token)).toEqual({ usuarioId: 1 });

    relogio.avancar(61);
    expect(servico.verificar(token)).toBeNull();
  });

  it("recusa assinatura de outro segredo", () => {
    const emissor = new ServicoDeTokenHmac({ segredo: SEGREDO });
    const outro = new ServicoDeTokenHmac({ segredo: `${SEGREDO}-outro` });

    expect(outro.verificar(emissor.emitir(1).token)).toBeNull();
  });

  it("recusa payload ou assinatura adulterados", () => {
    const servico = new ServicoDeTokenHmac({ segredo: SEGREDO });
    const { token } = servico.emitir(1);
    const [cabecalho, corpo, assinatura] = token.split(".");

    const payloadFalso = Buffer.from(
      JSON.stringify({ sub: "999", iat: 0, exp: 9999999999 }),
      "utf8",
    ).toString("base64url");
    expect(servico.verificar(`${cabecalho}.${payloadFalso}.${assinatura}`)).toBeNull();

    const assinaturaFalsa = Buffer.from("assinatura-falsa", "utf8").toString(
      "base64url",
    );
    expect(servico.verificar(`${cabecalho}.${corpo}.${assinaturaFalsa}`)).toBeNull();
  });

  it("recusa token malformado e algoritmo diferente de HS256", () => {
    const servico = new ServicoDeTokenHmac({ segredo: SEGREDO });

    for (const token of ["", "a.b", "a.b.c.d", "sem-pontos"]) {
      expect(servico.verificar(token), token).toBeNull();
    }

    const corpo = Buffer.from(
      JSON.stringify({ sub: "1", iat: 0, exp: 9999999999 }),
    ).toString("base64url");

    // Assinatura HMAC-SHA256 correta: só o cabeçalho `alg` deve recusar.
    for (const alg of ["none", "HS512", "RS256"]) {
      const cabecalho = Buffer.from(
        JSON.stringify({ alg, typ: "JWT" }),
      ).toString("base64url");
      const assinatura = createHmac("sha256", SEGREDO)
        .update(`${cabecalho}.${corpo}`, "utf8")
        .digest("base64url");

      expect(
        servico.verificar(`${cabecalho}.${corpo}.${assinatura}`),
        alg,
      ).toBeNull();
    }
  });

  it("recusa sub inválido e exp ausente", () => {
    const servico = new ServicoDeTokenHmac({ segredo: SEGREDO });
    const cabecalho = Buffer.from(
      JSON.stringify({ alg: "HS256", typ: "JWT" }),
    ).toString("base64url");

    for (const payload of [
      { sub: "0", exp: 9999999999 },
      { sub: "-1", exp: 9999999999 },
      { sub: "abc", exp: 9999999999 },
      { exp: 9999999999 },
      { sub: "1" },
    ]) {
      const corpo = Buffer.from(JSON.stringify(payload)).toString("base64url");
      // Assinatura válida para o payload adulterado: só o claim deve recusar.
      const assinatura = createHmac("sha256", SEGREDO)
        .update(`${cabecalho}.${corpo}`, "utf8")
        .digest("base64url");
      expect(
        servico.verificar(`${cabecalho}.${corpo}.${assinatura}`),
      ).toBeNull();
    }
  });

  it("rejeita token sem exp mesmo com assinatura válida", () => {
    const servico = new ServicoDeTokenHmac({ segredo: SEGREDO });
    const cabecalho = Buffer.from(
      JSON.stringify({ alg: "HS256", typ: "JWT" }),
    ).toString("base64url");
    const corpo = Buffer.from(
      JSON.stringify({ sub: "1", iat: 0 }),
    ).toString("base64url");
    const assinatura = createHmac("sha256", SEGREDO)
      .update(`${cabecalho}.${corpo}`, "utf8")
      .digest("base64url");

    expect(
      servico.verificar(`${cabecalho}.${corpo}.${assinatura}`),
    ).toBeNull();
  });

  it("exige segredo forte e TTL válido", () => {
    expect(() => new ServicoDeTokenHmac({ segredo: "curto" })).toThrow();
    expect(
      () => new ServicoDeTokenHmac({ segredo: SEGREDO, ttlSegundos: 0 }),
    ).toThrow();
    expect(
      () =>
        new ServicoDeTokenHmac({
          segredo: SEGREDO,
          ttlSegundos: 31 * 24 * 60 * 60,
        }),
    ).toThrow();
  });
});
