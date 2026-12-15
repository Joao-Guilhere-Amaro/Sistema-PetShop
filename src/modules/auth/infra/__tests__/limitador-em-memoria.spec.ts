import { describe, expect, it } from "vitest";

import { LimitadorEmMemoria } from "../limitador-em-memoria";

function relogioFixo(inicio = 0) {
  let agora = inicio;

  return {
    agora: () => new Date(agora),
    avancar(ms: number) {
      agora += ms;
    },
  };
}

const POR_IP = { maximo: 3, janelaMs: 60_000 };
const POR_EMAIL = { maximo: 2, janelaMs: 120_000 };

function criar(relogio = relogioFixo()) {
  const limitador = new LimitadorEmMemoria({
    porIp: POR_IP,
    porEmail: POR_EMAIL,
    relogio,
  });

  return { limitador, relogio };
}

describe("LimitadorEmMemoria", () => {
  it("bloqueia o IP na tentativa seguinte ao máximo e informa o Retry-After", () => {
    const { limitador, relogio } = criar();

    for (let i = 0; i < POR_IP.maximo; i += 1) {
      expect(limitador.verificar("1.2.3.4", null)).toEqual({
        bloqueado: false,
        retryAfterSegundos: 0,
      });
      limitador.registrarTentativa("1.2.3.4");
    }

    expect(limitador.verificar("1.2.3.4", null)).toEqual({
      bloqueado: true,
      retryAfterSegundos: 60,
    });

    relogio.avancar(30_000);
    expect(limitador.verificar("1.2.3.4", null).retryAfterSegundos).toBe(30);

    relogio.avancar(30_001);
    expect(limitador.verificar("1.2.3.4", null)).toEqual({
      bloqueado: false,
      retryAfterSegundos: 0,
    });
  });

  it("não mistura IPs nem e-mails diferentes", () => {
    const { limitador } = criar();

    limitador.registrarTentativa("1.1.1.1");
    limitador.registrarTentativa("1.1.1.1");
    limitador.registrarTentativa("1.1.1.1");

    expect(limitador.verificar("2.2.2.2", null).bloqueado).toBe(false);
    expect(limitador.verificar("1.1.1.1", null).bloqueado).toBe(true);
  });

  it("conta falhas por e-mail independentemente do IP de origem", () => {
    const { limitador } = criar();

    limitador.registrarFalha("ana@exemplo.com");
    limitador.registrarFalha("ana@exemplo.com");

    // IP diferente, mesmo e-mail: bloqueado.
    expect(limitador.verificar("9.9.9.9", "ana@exemplo.com")).toEqual({
      bloqueado: true,
      retryAfterSegundos: 120,
    });
    // Outro e-mail no mesmo IP: liberado.
    expect(
      limitador.verificar("9.9.9.9", "bia@exemplo.com").bloqueado,
    ).toBe(false);
  });

  it("usa o maior Retry-After quando IP e e-mail estão bloqueados", () => {
    const relogio = relogioFixo();
    const limitador = new LimitadorEmMemoria({
      porIp: { maximo: 1, janelaMs: 10_000 },
      porEmail: { maximo: 1, janelaMs: 100_000 },
      relogio,
    });

    limitador.registrarTentativa("1.2.3.4");
    limitador.registrarFalha("ana@exemplo.com");

    expect(limitador.verificar("1.2.3.4", "ana@exemplo.com")).toEqual({
      bloqueado: true,
      retryAfterSegundos: 100,
    });
  });

  it("expira sozinho e não bloqueia permanentemente", () => {
    const { limitador, relogio } = criar();

    for (let i = 0; i < POR_EMAIL.maximo; i += 1) {
      limitador.registrarFalha("ana@exemplo.com");
    }
    expect(
      limitador.verificar("1.2.3.4", "ana@exemplo.com").bloqueado,
    ).toBe(true);

    relogio.avancar(POR_EMAIL.janelaMs + 1);
    expect(
      limitador.verificar("1.2.3.4", "ana@exemplo.com").bloqueado,
    ).toBe(false);
  });

  it("recusa configuração inválida", () => {
    expect(
      () =>
        new LimitadorEmMemoria({
          porIp: { maximo: 0, janelaMs: 1000 },
          porEmail: { maximo: 1, janelaMs: 1000 },
        }),
    ).toThrow(/porIp\.maximo/);

    expect(
      () =>
        new LimitadorEmMemoria({
          porIp: { maximo: 1, janelaMs: 0 },
          porEmail: { maximo: 1, janelaMs: 1000 },
        }),
    ).toThrow(/porIp\.janelaMs/);
  });

  it("para o varredor periódico sem erro", () => {
    const { limitador } = criar();
    expect(() => limitador.parar()).not.toThrow();
  });
});
