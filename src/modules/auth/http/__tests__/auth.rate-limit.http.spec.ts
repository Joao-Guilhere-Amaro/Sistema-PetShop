import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import type { HasherDeSenha } from "../../application/ports/hasher-de-senha";
import type {
  UsuarioDeAutenticacao,
  UsuarioDeAutenticacaoRepository,
} from "../../application/ports/usuario-de-autenticacao-repository";
import {
  criarLimitadorEmMemoria,
  criarModuloDeAutenticacao,
} from "../../index";
import { tratarErrosDeAutenticacao } from "../auth-error-handler";

const SEGREDO = "segredo-de-teste-com-mais-de-32-caracteres-ok";
const EMAIL_ADMIN = "admin@petmanager.local";
const SENHA_ADMIN = "Senha-forte-123";

const admin: UsuarioDeAutenticacao = {
  id: 1,
  nome: "Administrador",
  email: EMAIL_ADMIN,
  papel: "ADMIN",
  ativo: true,
  senhaHash: `hash:${SENHA_ADMIN}`,
};

const hasher: HasherDeSenha = {
  gerarHash: async (senha) => `hash:${senha}`,
  verificarSenha: async (senha, hash) => hash === `hash:${senha}`,
};

const repositorio: UsuarioDeAutenticacaoRepository = {
  buscarPorEmail: async (email) => (email === EMAIL_ADMIN ? admin : null),
  buscarPorId: async (id) => (id === admin.id ? admin : null),
};

interface Cenario {
  base: string;
  avancar(ms: number): void;
  fechar(): Promise<void>;
}

interface LimitesDoCenario {
  ipMaximo: number;
  emailMaximo: number;
  ipJanelaMs?: number;
  emailJanelaMs?: number;
}

async function subir({
  ipMaximo,
  emailMaximo,
  ipJanelaMs = 15 * 60 * 1000,
  emailJanelaMs = 15 * 60 * 1000,
}: LimitesDoCenario): Promise<Cenario> {
  let agora = new Date("2026-01-01T00:00:00.000Z");
  const relogio = { agora: () => new Date(agora) };
  const limitador = criarLimitadorEmMemoria({
    porIp: { maximo: ipMaximo, janelaMs: ipJanelaMs },
    porEmail: { maximo: emailMaximo, janelaMs: emailJanelaMs },
    relogio,
  });

  const modulo = criarModuloDeAutenticacao({
    segredo: SEGREDO,
    relogio,
    hasher,
    repositorio,
    limitador,
  });

  const app = express();
  // Permite simular IPs distintos via X-Forwarded-For nos testes.
  app.set("trust proxy", true);
  app.use(express.json());
  app.use(`${API_PREFIX}/auth`, modulo.router, tratarErrosDeAutenticacao);

  const servidor: Server = await new Promise((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;

  return {
    base: `http://127.0.0.1:${port}${API_PREFIX}/auth/login`,
    avancar(ms) {
      agora = new Date(agora.getTime() + ms);
    },
    async fechar() {
      limitador.parar();
      await new Promise<void>((resolver, rejeitar) => {
        servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
      });
    },
  };
}

function postar(
  base: string,
  email: string,
  senha: string,
  ip: string,
): Promise<Response> {
  return fetch(base, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({ email, senha }),
  });
}

interface EnvelopeErro {
  success: boolean;
  error: { code: string; message: string };
}

async function corpo(resposta: Response): Promise<EnvelopeErro> {
  return (await resposta.json()) as EnvelopeErro;
}

describe("rate limiting do login", () => {
  it("bloqueia a 11ª requisição do mesmo IP com 429 e Retry-After", async () => {
    const cenario = await subir({ ipMaximo: 10, emailMaximo: 1000 });

    try {
      for (let i = 0; i < 10; i += 1) {
        const resposta = await postar(
          cenario.base,
          `tentativa-${i}@exemplo.com`,
          "errada",
          "9.9.9.9",
        );
        expect(resposta.status, `tentativa ${i + 1}`).toBe(401);
      }

      const bloqueada = await postar(
        cenario.base,
        "tentativa-11@exemplo.com",
        "errada",
        "9.9.9.9",
      );

      expect(bloqueada.status).toBe(429);
      expect(bloqueada.headers.get("cache-control")).toBe("no-store");
      const retryAfter = Number(bloqueada.headers.get("retry-after"));
      expect(Number.isInteger(retryAfter)).toBe(true);
      expect(retryAfter).toBeGreaterThan(0);
      expect(retryAfter).toBeLessThanOrEqual(900);

      const json = await corpo(bloqueada);
      expect(json).toMatchObject({
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Muitas tentativas de login. Tente novamente mais tarde.",
        },
      });

      // Outro IP continua liberado.
      expect(
        (
          await postar(
            cenario.base,
            "tentativa-12@exemplo.com",
            "errada",
            "8.8.8.8",
          )
        ).status,
      ).toBe(401);
    } finally {
      await cenario.fechar();
    }
  });

  it("bloqueia a 6ª falha do mesmo e-mail mesmo vindo de outro IP", async () => {
    const cenario = await subir({ ipMaximo: 100, emailMaximo: 5 });

    try {
      for (let i = 1; i <= 5; i += 1) {
        // Varia caixa/espaços: a chave é o e-mail normalizado.
        const variacao =
          i % 2 === 0 ? EMAIL_ADMIN.toUpperCase() : `  ${EMAIL_ADMIN}  `;
        const resposta = await postar(
          cenario.base,
          variacao,
          "senha-errada",
          `10.0.0.${i}`,
        );
        expect(resposta.status, `falha ${i}`).toBe(401);
      }

      const bloqueada = await postar(
        cenario.base,
        EMAIL_ADMIN,
        "senha-errada",
        "10.0.0.6",
      );

      expect(bloqueada.status).toBe(429);
      expect(await corpo(bloqueada)).toMatchObject({
        error: { code: "RATE_LIMITED" },
      });
      expect(Number(bloqueada.headers.get("retry-after"))).toBeGreaterThan(0);
    } finally {
      await cenario.fechar();
    }
  });

  it("limita também e-mails inexistentes", async () => {
    const cenario = await subir({ ipMaximo: 100, emailMaximo: 5 });

    try {
      for (let i = 1; i <= 5; i += 1) {
        const resposta = await postar(
          cenario.base,
          "ninguem@exemplo.com",
          "qualquer",
          `10.0.1.${i}`,
        );
        expect(resposta.status, `falha ${i}`).toBe(401);
      }

      const bloqueada = await postar(
        cenario.base,
        "ninguem@exemplo.com",
        "qualquer",
        "10.0.1.6",
      );
      expect(bloqueada.status).toBe(429);
    } finally {
      await cenario.fechar();
    }
  });

  it("não bloqueia login correto por falhas de outro e-mail", async () => {
    const cenario = await subir({ ipMaximo: 100, emailMaximo: 5 });

    try {
      for (let i = 1; i <= 5; i += 1) {
        const resposta = await postar(
          cenario.base,
          "outro@exemplo.com",
          "errada",
          `10.0.2.${i}`,
        );
        expect(resposta.status, `falha ${i}`).toBe(401);
      }

      const login = await postar(
        cenario.base,
        EMAIL_ADMIN,
        SENHA_ADMIN,
        "10.0.2.6",
      );

      expect(login.status).toBe(200);
      const json = (await login.json()) as { data?: { token?: string } };
      expect(json.data?.token).toEqual(expect.any(String));
    } finally {
      await cenario.fechar();
    }
  });

  it("o 429 não distingue e-mail existente de inexistente", async () => {
    const cenario = await subir({ ipMaximo: 100, emailMaximo: 1 });

    try {
      // E-mail existente: 1 falha e depois bloqueio.
      await postar(cenario.base, EMAIL_ADMIN, "errada", "10.0.3.1");
      const bloqueioExistente = await postar(
        cenario.base,
        EMAIL_ADMIN,
        "errada",
        "10.0.3.2",
      );

      // E-mail inexistente: 1 falha e depois bloqueio.
      await postar(cenario.base, "fantasma@exemplo.com", "errada", "10.0.3.3");
      const bloqueioInexistente = await postar(
        cenario.base,
        "fantasma@exemplo.com",
        "errada",
        "10.0.3.4",
      );

      expect(bloqueioExistente.status).toBe(429);
      expect(bloqueioInexistente.status).toBe(429);

      const corpoExistente = await bloqueioExistente.text();
      const corpoInexistente = await bloqueioInexistente.text();

      expect(corpoExistente).toBe(corpoInexistente);
      expect(corpoExistente).not.toContain(EMAIL_ADMIN);
      expect(corpoExistente).not.toContain("fantasma");
    } finally {
      await cenario.fechar();
    }
  });

  it("o contador expira sozinho após a janela", async () => {
    const cenario = await subir({
      ipMaximo: 100,
      emailMaximo: 1,
      ipJanelaMs: 1000,
      emailJanelaMs: 1000,
    });

    try {
      expect(
        (await postar(cenario.base, EMAIL_ADMIN, "errada", "10.0.4.1")).status,
      ).toBe(401);
      expect(
        (await postar(cenario.base, EMAIL_ADMIN, "errada", "10.0.4.2")).status,
      ).toBe(429);

      cenario.avancar(1001);

      expect(
        (await postar(cenario.base, EMAIL_ADMIN, "errada", "10.0.4.3")).status,
      ).toBe(401);
    } finally {
      await cenario.fechar();
    }
  });
});
