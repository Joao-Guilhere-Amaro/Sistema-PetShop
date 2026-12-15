import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import { createHmac } from "node:crypto";

import express from "express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import type { HasherDeSenha } from "../../application/ports/hasher-de-senha";
import type {
  UsuarioDeAutenticacao,
  UsuarioDeAutenticacaoRepository,
} from "../../application/ports/usuario-de-autenticacao-repository";
import {
  ACOES,
  RECURSOS,
  autorizar,
  autenticar,
  criarModuloDeAutenticacao,
  limitadorIlimitado,
} from "../../index";
import { tratarErrosDeAutenticacao } from "../auth-error-handler";
import { obterPrincipal } from "../contexto";

const SEGREDO = "segredo-de-teste-com-mais-de-32-caracteres-ok";
const HASH_DA_SENHA = "hash:Senha-forte-123";

const admin: UsuarioDeAutenticacao = {
  id: 1,
  nome: "Administrador",
  email: "admin@petmanager.local",
  papel: "ADMIN",
  ativo: true,
  senhaHash: HASH_DA_SENHA,
};

let usuarios: UsuarioDeAutenticacao[];
let repositorio: UsuarioDeAutenticacaoRepository;
let agora: Date;
let servidor: Server;
let base: string;

const hasher: HasherDeSenha = {
  gerarHash: async (senha) => `hash:${senha}`,
  verificarSenha: async (senha, hash) => hash === `hash:${senha}`,
};

function relogio() {
  return { agora: () => new Date(agora) };
}

beforeAll(async () => {
  usuarios = [{ ...admin }];
  repositorio = {
    buscarPorEmail: vi.fn(
      async (email: string) =>
        usuarios.find((usuario) => usuario.email === email) ?? null,
    ),
    buscarPorId: vi.fn(
      async (id: number) =>
        usuarios.find((usuario) => usuario.id === id) ?? null,
    ),
  };

  agora = new Date("2026-01-01T00:00:00.000Z");
  const modulo = criarModuloDeAutenticacao({
    segredo: SEGREDO,
    relogio: relogio(),
    hasher,
    repositorio,
    limitador: limitadorIlimitado,
  });

  const app = express();
  app.use(express.json());
  app.use(`${API_PREFIX}/auth`, modulo.router, tratarErrosDeAutenticacao);
  app.use(API_PREFIX, autenticar(modulo.resolvedorDePrincipal));
  app.get(
    `${API_PREFIX}/protegido`,
    autorizar(RECURSOS.CLIENTES, ACOES.LER),
    (_req, res) => void res.json({ ok: true, principal: obterPrincipal(res) }),
  );

  servidor = await new Promise<Server>((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}${API_PREFIX}`;
});

afterAll(async () => {
  await new Promise<void>((resolver, rejeitar) => {
    servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
  });
});

function postarLogin(corpo: unknown): Promise<Response> {
  return fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(corpo),
  });
}

function acessarProtegido(token?: string): Promise<Response> {
  return fetch(`${base}/protegido`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

/**
 * Token com cabeçalho `alg` arbitrário, mas assinatura HMAC-SHA256 correta.
 *
 * Assim a rejeição prova a checagem do algoritmo, e não apenas a da assinatura.
 */
function tokenComAlg(alg: string): string {
  const cabecalho = Buffer.from(
    JSON.stringify({ alg, typ: "JWT" }),
  ).toString("base64url");
  const corpo = Buffer.from(
    JSON.stringify({ sub: "1", iat: 0, exp: 9999999999 }),
  ).toString("base64url");
  const assinatura = createHmac("sha256", SEGREDO)
    .update(`${cabecalho}.${corpo}`, "utf8")
    .digest("base64url");

  return `${cabecalho}.${corpo}.${assinatura}`;
}

interface EnvelopeLogin {
  success: boolean;
  data?: {
    token: string;
    expiraEm: string;
    usuario: { id: number; nome: string; email: string; papel: string };
  };
  error?: { code: string; message: string };
}

describe("POST /auth/login", () => {
  it("autentica e devolve token e dados públicos, sem senha nem hash", async () => {
    const resposta = await postarLogin({
      email: "  ADMIN@PETMANAGER.LOCAL  ",
      senha: "Senha-forte-123",
    });

    expect(resposta.status).toBe(200);
    expect(resposta.headers.get("cache-control")).toBe("no-store");

    const corpo = (await resposta.json()) as EnvelopeLogin;
    expect(corpo.success).toBe(true);
    expect(corpo.data?.token).toEqual(expect.any(String));
    expect(corpo.data?.expiraEm).toBe("2026-01-01T08:00:00.000Z");
    expect(corpo.data?.usuario).toEqual({
      id: 1,
      nome: "Administrador",
      email: "admin@petmanager.local",
      papel: "ADMIN",
    });

    const texto = JSON.stringify(corpo);
    expect(texto).not.toContain("senhaHash");
    expect(texto).not.toContain("hash:Senha-forte-123");
    expect(texto).not.toContain("Senha-forte-123");
  });

  it("responde 401 idêntico para senha errada e e-mail inexistente", async () => {
    const senhaErrada = await postarLogin({
      email: "admin@petmanager.local",
      senha: "errada",
    });
    const emailInexistente = await postarLogin({
      email: "ninguem@petmanager.local",
      senha: "errada",
    });

    expect(senhaErrada.status).toBe(401);
    expect(emailInexistente.status).toBe(401);

    const corpoSenhaErrada = await senhaErrada.json();
    const corpoEmailInexistente = await emailInexistente.json();

    // Corpo e status idênticos: não dá para descobrir se o e-mail existe.
    expect(corpoSenhaErrada).toEqual(corpoEmailInexistente);
    expect(corpoSenhaErrada).toMatchObject({
      success: false,
      error: {
        code: "CREDENCIAIS_INVALIDAS",
        message: "E-mail ou senha inválidos.",
      },
    });
  });

  it("não ecoa senha nem hash na resposta de erro", async () => {
    const senhaTentada = "Senha-que-nao-existe-xyz";
    const resposta = await postarLogin({
      email: admin.email,
      senha: senhaTentada,
    });

    const texto = await resposta.text();
    expect(texto).not.toContain(senhaTentada);
    expect(texto).not.toContain("senhaHash");
    expect(texto).not.toContain(HASH_DA_SENHA);
  });

  it("responde 401 para conta inativa", async () => {
    usuarios[0] = { ...admin, ativo: false };

    const resposta = await postarLogin({
      email: admin.email,
      senha: "Senha-forte-123",
    });
    expect(resposta.status).toBe(401);

    usuarios[0] = { ...admin };
  });

  it("responde 400 para corpo inválido", async () => {
    const casos = [
      {},
      { email: "invalido", senha: "x" },
      { email: admin.email },
      { email: admin.email, senha: "" },
      { email: admin.email, senha: "x", extra: true },
    ];

    for (const corpo of casos) {
      const resposta = await postarLogin(corpo);
      expect(resposta.status, JSON.stringify(corpo)).toBe(400);
      const json = (await resposta.json()) as EnvelopeLogin;
      expect(json.error?.code).toBe("VALIDATION_ERROR");
    }
  });
});

describe("token emitido pelo login", () => {
  it("autoriza uma rota protegida", async () => {
    const login = await postarLogin({
      email: admin.email,
      senha: "Senha-forte-123",
    });
    const { token } = ((await login.json()) as EnvelopeLogin).data!;

    const resposta = await acessarProtegido(token);
    expect(resposta.status).toBe(200);
    await expect(resposta.json()).resolves.toMatchObject({
      ok: true,
      principal: { usuarioId: 1, papel: "ADMIN" },
    });
  });

  it("recusa rota protegida sem token ou com token adulterado", async () => {
    const login = await postarLogin({
      email: admin.email,
      senha: "Senha-forte-123",
    });
    const { token } = ((await login.json()) as EnvelopeLogin).data!;
    const [cabecalho, corpo] = token.split(".");

    for (const credencial of [undefined, "inventado", `${cabecalho}.${corpo}.x`]) {
      const resposta = await acessarProtegido(credencial);
      expect(resposta.status, String(credencial)).toBe(401);
      await expect(resposta.json()).resolves.toMatchObject({
        error: { code: "NAO_AUTENTICADO" },
      });
    }
  });

  it("recusa alg none e algoritmos diferentes de HS256", async () => {
    for (const alg of ["none", "HS512", "RS256"]) {
      const resposta = await acessarProtegido(tokenComAlg(alg));

      expect(resposta.status, alg).toBe(401);
      await expect(resposta.json()).resolves.toMatchObject({
        error: { code: "NAO_AUTENTICADO" },
      });
    }
  });

  it("não registra senha nem token em log", async () => {
    const registros: unknown[][] = [];
    const metodos = ["log", "info", "warn", "error", "debug"] as const;
    const spies = metodos.map((metodo) =>
      vi.spyOn(console, metodo).mockImplementation((...args: unknown[]) => {
        registros.push(args);
      }),
    );

    try {
      const sucesso = await postarLogin({
        email: admin.email,
        senha: "Senha-forte-123",
      });
      const { token } = ((await sucesso.json()) as EnvelopeLogin).data!;

      await postarLogin({ email: admin.email, senha: "outra-senha-secreta" });

      const texto = JSON.stringify(registros);
      expect(texto).not.toContain("Senha-forte-123");
      expect(texto).not.toContain("outra-senha-secreta");
      expect(texto).not.toContain("senhaHash");
      expect(texto).not.toContain(token);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  it("para de valer quando o usuário é desativado", async () => {
    const login = await postarLogin({
      email: admin.email,
      senha: "Senha-forte-123",
    });
    const { token } = ((await login.json()) as EnvelopeLogin).data!;

    usuarios[0] = { ...admin, ativo: false };
    try {
      const resposta = await acessarProtegido(token);
      expect(resposta.status).toBe(401);
    } finally {
      usuarios[0] = { ...admin };
    }
  });

  it("expira após o TTL", async () => {
    const login = await postarLogin({
      email: admin.email,
      senha: "Senha-forte-123",
    });
    const { token } = ((await login.json()) as EnvelopeLogin).data!;

    agora = new Date("2026-01-01T08:00:01.000Z");
    try {
      const resposta = await acessarProtegido(token);
      expect(resposta.status).toBe(401);
    } finally {
      agora = new Date("2026-01-01T00:00:00.000Z");
    }
  });
});
