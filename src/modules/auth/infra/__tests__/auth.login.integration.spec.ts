import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import postgres from "@prisma/orm-postgres/runtime";
import { config as loadEnv } from "dotenv";
import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { contract } from "../../../../../prisma/db";
import { API_PREFIX } from "../../../../config/api";
import {
  ACOES,
  RECURSOS,
  autorizar,
  autenticar,
  criarModuloDeAutenticacao,
  limitadorIlimitado,
} from "../../index";
import { tratarErrosDeAutenticacao } from "../../http/auth-error-handler";
import type { AutenticacaoDatabase } from "../database";
import { ScryptHasher } from "../hasher-scrypt";
import { PrismaUsuarioDeAutenticacaoRepository } from "../prisma-usuario-de-autenticacao-repository";

loadEnv({ override: true, quiet: true });

/**
 * Trava de segurança: só roda em banco separado, com nome terminando em
 * `_test` e diferente do banco de desenvolvimento.
 */
function validarBancoDeTeste(): string {
  const url = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("TEST_DATABASE_URL ausente; abortando a integração.");
  }
  if (url === dev) {
    throw new Error(
      "TEST_DATABASE_URL não pode ser igual a DATABASE_URL; abortando a integração.",
    );
  }

  const nome = new URL(url).pathname.replace(/^\//, "");
  if (!nome.endsWith("_test")) {
    throw new Error(
      `Banco de teste inválido (${nome}); o nome precisa terminar em _test.`,
    );
  }

  return url;
}

const testDb = postgres({
  contract,
  url: validarBancoDeTeste(),
}) as AutenticacaoDatabase;

const hasher = new ScryptHasher();
const senha = "Senha-forte-123";
const email = `auth-${Date.now().toString(36)}@exemplo.com`;

let servidor: Server;
let base: string;

async function limparUsuario(): Promise<void> {
  await testDb.orm.public.User.where((usuario) =>
    usuario.email.eq(email),
  ).deleteAll();
}

async function criarUsuario(): Promise<number> {
  await testDb.orm.public.User.create({
    email,
    name: "Admin de Integração",
    senhaHash: await hasher.gerarHash(senha),
    papel: "ADMIN",
    ativo: true,
  });

  const linha = await testDb.orm.public.User.where((usuario) =>
    usuario.email.eq(email),
  ).first();

  if (!linha) throw new Error("Usuário de teste não foi criado.");
  return linha.id;
}

beforeAll(async () => {
  await limparUsuario();
  await criarUsuario();

  const repositorio = new PrismaUsuarioDeAutenticacaoRepository(testDb);
  const modulo = criarModuloDeAutenticacao({
    segredo: "segredo-de-integracao-com-mais-de-32-caracteres",
    repositorio,
    hasher,
    limitador: limitadorIlimitado,
  });

  const app = express();
  app.use(express.json());
  app.use(`${API_PREFIX}/auth`, modulo.router, tratarErrosDeAutenticacao);
  app.use(API_PREFIX, autenticar(modulo.resolvedorDePrincipal));
  app.get(
    `${API_PREFIX}/protegido`,
    autorizar(RECURSOS.CLIENTES, ACOES.LER),
    (_req, res) => void res.json({ ok: true }),
  );

  servidor = await new Promise<Server>((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}${API_PREFIX}`;
});

afterAll(async () => {
  await limparUsuario();
  await testDb.close();
  await new Promise<void>((resolver, rejeitar) => {
    servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
  });
});

interface EnvelopeLogin {
  success: boolean;
  data?: { token: string; expiraEm: string; usuario: { id: number } };
  error?: { code: string; message: string };
}

function postarLogin(senhaTentada: string): Promise<Response> {
  return fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, senha: senhaTentada }),
  });
}

function acessarProtegido(token: string): Promise<Response> {
  return fetch(`${base}/protegido`, {
    headers: { authorization: `Bearer ${token}` },
  });
}

describe("login de ponta a ponta (Prisma + scrypt + HMAC)", () => {
  it("autentica o usuário do banco e libera uma rota protegida", async () => {
    const login = await postarLogin(senha);
    expect(login.status).toBe(200);

    const corpo = (await login.json()) as EnvelopeLogin;
    expect(corpo.data?.token).toEqual(expect.any(String));
    expect(corpo.data?.usuario.id).toEqual(expect.any(Number));
    expect(JSON.stringify(corpo)).not.toContain("senhaHash");

    const protegido = await acessarProtegido(corpo.data!.token);
    expect(protegido.status).toBe(200);
  });

  it("recusa senha errada com 401 CREDENCIAIS_INVALIDAS", async () => {
    const resposta = await postarLogin("senha-errada");
    expect(resposta.status).toBe(401);

    const corpo = (await resposta.json()) as EnvelopeLogin;
    expect(corpo.error?.code).toBe("CREDENCIAIS_INVALIDAS");
  });

  it("invalida o token quando o usuário é removido do banco", async () => {
    const login = await postarLogin(senha);
    const { token } = ((await login.json()) as EnvelopeLogin).data!;

    expect((await acessarProtegido(token)).status).toBe(200);

    await testDb.orm.public.User.where((usuario) =>
      usuario.email.eq(email),
    ).deleteAll();

    expect((await acessarProtegido(token)).status).toBe(401);
  });
});
