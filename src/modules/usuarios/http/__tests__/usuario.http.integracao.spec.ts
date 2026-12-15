import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import postgres from "@prisma/orm-postgres/runtime";
import { config as loadEnv } from "dotenv";
import express from "express";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { contract } from "../../../../../prisma/db";
import { API_PREFIX } from "../../../../config/api";
import type { Papel } from "../../../../domain/usuario/papel";
import {
  autenticar,
  criarModuloDeAutenticacao,
  limitadorIlimitado,
  PrismaUsuarioDeAutenticacaoRepository,
  ScryptHasher,
  type ModuloDeAutenticacao,
} from "../../../auth";
import { criarModuloUsuarios } from "../../index";
import type { UsuarioDatabase } from "../../infra/database";
import { PrismaUsuarioRepository } from "../../infra/prisma-usuario-repository";
import { tratarErrosDeUsuario } from "../usuario-error-handler";

loadEnv({ override: true, quiet: true });

/** Trava de segurança: só roda em banco separado, terminando em `_test`. */
function validarBancoDeTeste(): string {
  const url = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;

  if (!url) throw new Error("TEST_DATABASE_URL ausente; abortando a integração.");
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

const testDb = postgres({ contract, url: validarBancoDeTeste() }) as UsuarioDatabase;
const hasher = new ScryptHasher();
const repositorio = new PrismaUsuarioRepository(testDb);

const marca = `usuarios-int-${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 7)}`;

const criados: number[] = [];
const funcionariosCriados: number[] = [];
let sequencia = 0;

let auth: ModuloDeAutenticacao;
let servidor: Server;
let base: string;
let hashDeTeste: string;

/** Barreira usada só no teste de concorrência: solta dois requests juntos. */
let pendentesNaBarreira: Array<() => void> = [];

interface Resposta {
  status: number;
  body: any;
}

async function pedir(
  metodo: string,
  caminho: string,
  opcoes: {
    token?: string;
    corpo?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<Resposta> {
  const headers: Record<string, string> = { ...opcoes.headers };
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) headers["Content-Type"] = "application/json";

  const resposta = await fetch(`${base}${API_PREFIX}${caminho}`, {
    method: metodo,
    headers,
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  });

  return { status: resposta.status, body: await resposta.json() };
}

function tokenDe(usuarioId: number): string {
  const emitido = auth.servicoDeToken!.emitir(usuarioId);
  return emitido.token;
}

async function criarConta(
  papel: Papel,
  email = `${marca}-${(sequencia += 1)}@exemplo.com`,
) {
  const registro = await repositorio.criar({
    nome: `Usuário ${sequencia}`,
    email,
    senhaHash: hashDeTeste,
    papel,
    ativo: true,
    funcionarioId: null,
  });
  criados.push(registro.usuario.id);

  return registro.usuario;
}

beforeAll(async () => {
  hashDeTeste = await hasher.gerarHash("Senha-forte-123");

  auth = criarModuloDeAutenticacao({
    segredo: "segredo-de-integracao-com-mais-de-32-caracteres",
    repositorio: new PrismaUsuarioDeAutenticacaoRepository(testDb),
    hasher,
    limitador: limitadorIlimitado,
  });

  const modulo = criarModuloUsuarios(repositorio, hasher);
  const app = express();
  app.use(express.json());
  app.use(API_PREFIX, autenticar(auth.resolvedorDePrincipal));

  // A barreira fica depois do `autenticar`: as duas requisições já resolveram
  // o principal (contra o banco) antes de qualquer escrita acontecer.
  app.use((req, _res, next) => {
    if (req.headers["x-barra-de-concorrencia"] !== "1") {
      next();
      return;
    }

    pendentesNaBarreira.push(next);
    if (pendentesNaBarreira.length === 2) {
      const fila = pendentesNaBarreira;
      pendentesNaBarreira = [];
      for (const seguir of fila) seguir();
    }
  });

  app.use(`${API_PREFIX}/usuarios`, modulo.router, tratarErrosDeUsuario);

  servidor = await new Promise<Server>((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterEach(async () => {
  if (criados.length > 0) {
    await testDb.orm.public.User.where((usuario) =>
      usuario.id.in(criados),
    ).deleteAll();
  }
  if (funcionariosCriados.length > 0) {
    await testDb.orm.public.Funcionario.where((funcionario) =>
      funcionario.id.in(funcionariosCriados),
    ).deleteAll();
  }

  criados.length = 0;
  funcionariosCriados.length = 0;
});

afterAll(async () => {
  await testDb.close();
  await new Promise<void>((resolver, rejeitar) => {
    servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
  });
});

describe("Usuários — integração HTTP + PostgreSQL", () => {
  it("cria com hash scrypt, normaliza e-mail e não devolve credenciais", async () => {
    const ator = await criarConta("ADMIN");
    const email = `${marca.toUpperCase()}-NOVO@EXEMPLO.COM`;

    const resposta = await pedir("POST", "/usuarios", {
      token: tokenDe(ator.id),
      corpo: {
        nome: "Pessoa Nova",
        email,
        senha: "Senha-forte-123",
        papel: "ATENDENTE",
      },
    });

    expect(resposta.status).toBe(201);
    expect(resposta.body.data.email).toBe(email.toLowerCase());
    expect(JSON.stringify(resposta.body)).not.toContain("scrypt$");
    expect(JSON.stringify(resposta.body)).not.toContain("Senha-forte-123");

    const id = resposta.body.data.id as number;
    criados.push(id);

    const linha = await testDb.orm.public.User.where((usuario) =>
      usuario.id.eq(id),
    ).first();
    expect(linha?.senhaHash).toMatch(/^scrypt\$/);
    expect(linha?.senhaHash).not.toContain("Senha-forte-123");

    const duplicado = await pedir("POST", "/usuarios", {
      token: tokenDe(ator.id),
      corpo: {
        nome: "Outra Pessoa",
        email: email.toLowerCase(),
        senha: "Senha-forte-123",
        papel: "ATENDENTE",
      },
    });
    expect(duplicado.status).toBe(409);
    expect(duplicado.body.error.code).toBe("EMAIL_JA_CADASTRADO");
  });

  it("vincula funcionário livre e responde 409 ao repetir o vínculo", async () => {
    const ator = await criarConta("ADMIN");
    const funcionario = await testDb.orm.public.Funcionario.create({
      nome: `${marca} Funcionário`,
      ativo: true,
    });
    funcionariosCriados.push(funcionario.id);

    const primeiro = await pedir("POST", "/usuarios", {
      token: tokenDe(ator.id),
      corpo: {
        nome: "Pessoa Vinculada",
        email: `${marca}-vinculo-1@exemplo.com`,
        senha: "Senha-forte-123",
        papel: "ATENDENTE",
        funcionarioId: funcionario.id,
      },
    });
    expect(primeiro.status).toBe(201);
    expect(primeiro.body.data.possuiFuncionario).toBe(true);
    criados.push(primeiro.body.data.id);

    const repetido = await pedir("POST", "/usuarios", {
      token: tokenDe(ator.id),
      corpo: {
        nome: "Segunda Pessoa",
        email: `${marca}-vinculo-2@exemplo.com`,
        senha: "Senha-forte-123",
        papel: "ATENDENTE",
        funcionarioId: funcionario.id,
      },
    });
    expect(repetido.status).toBe(409);
    expect(repetido.body.error.code).toBe("FUNCIONARIO_JA_VINCULADO");

    const inexistente = await pedir("POST", "/usuarios", {
      token: tokenDe(ator.id),
      corpo: {
        nome: "Terceira Pessoa",
        email: `${marca}-vinculo-3@exemplo.com`,
        senha: "Senha-forte-123",
        papel: "ATENDENTE",
        funcionarioId: 9_999_999,
      },
    });
    expect(inexistente.status).toBe(422);
    expect(inexistente.body.error.details[0].field).toBe("funcionarioId");
  });

  it("desativar vale na hora: o mesmo token passa a receber 401", async () => {
    const alvo = await criarConta("ADMIN", `${marca}-alvo@exemplo.com`);
    const gerente = await criarConta("ADMIN", `${marca}-gerente@exemplo.com`);
    const tokenAlvo = tokenDe(alvo.id);

    const antes = await pedir("GET", "/usuarios", { token: tokenAlvo });
    expect(antes.status).toBe(200);

    const desativacao = await pedir("PATCH", `/usuarios/${alvo.id}/status`, {
      token: tokenDe(gerente.id),
      corpo: { ativo: false },
    });
    expect(desativacao.status).toBe(200);
    expect(desativacao.body.data.ativo).toBe(false);

    const depois = await pedir("GET", "/usuarios", { token: tokenAlvo });
    expect(depois.status).toBe(401);
    expect(depois.body.error.code).toBe("NAO_AUTENTICADO");
  });

  it("papel rebaixado perde o poder na requisição seguinte", async () => {
    const ator = await criarConta("ADMIN", `${marca}-rebaixa-ator@exemplo.com`);
    const alvo = await criarConta("ADMIN", `${marca}-rebaixa-alvo@exemplo.com`);
    const tokenAlvo = tokenDe(alvo.id);

    const antes = await pedir("GET", "/usuarios", { token: tokenAlvo });
    expect(antes.status).toBe(200);

    const rebaixamento = await pedir(
      "PATCH",
      `/usuarios/${alvo.id}/papel`,
      {
        token: tokenDe(ator.id),
        corpo: { papel: "ATENDENTE" },
      },
    );
    expect(rebaixamento.status).toBe(200);
    expect(rebaixamento.body.data.papel).toBe("ATENDENTE");

    // O token continua válido, mas o papel é relido do banco na requisição
    // seguinte: a rota de leitura de Usuários agora responde 403.
    const depois = await pedir("GET", "/usuarios", { token: tokenAlvo });
    expect(depois.status).toBe(403);
    expect(depois.body.error.code).toBe("SEM_PERMISSAO");
  });

  it("duas requisições simultâneas de desativação: uma passa, a outra 409", async () => {
    const a = await criarConta("ADMIN", `${marca}-a@exemplo.com`);
    const b = await criarConta("ADMIN", `${marca}-b@exemplo.com`);

    const [primeira, segunda] = await Promise.all([
      pedir("PATCH", `/usuarios/${b.id}/status`, {
        token: tokenDe(a.id),
        corpo: { ativo: false },
        headers: { "x-barra-de-concorrencia": "1" },
      }),
      pedir("PATCH", `/usuarios/${a.id}/status`, {
        token: tokenDe(b.id),
        corpo: { ativo: false },
        headers: { "x-barra-de-concorrencia": "1" },
      }),
    ]);

    const status = [primeira.status, segunda.status].sort((x, y) => x - y);
    expect(status).toEqual([200, 409]);

    const rejeitada = [primeira, segunda].find(
      (resposta) => resposta.status === 409,
    );
    expect(rejeitada?.body.error.code).toBe("ULTIMO_ADMIN");

    const restantes = await testDb.orm.public.User.where((usuario) =>
      usuario.id.in([a.id, b.id]),
    ).all();
    expect(restantes.filter((usuario) => usuario.ativo)).toHaveLength(1);
  });

  it("duas requisições simultâneas de rebaixamento: uma passa, a outra 409", async () => {
    const a = await criarConta("ADMIN", `${marca}-rebaixa-a@exemplo.com`);
    const b = await criarConta("ADMIN", `${marca}-rebaixa-b@exemplo.com`);

    const [primeira, segunda] = await Promise.all([
      pedir("PATCH", `/usuarios/${b.id}/papel`, {
        token: tokenDe(a.id),
        corpo: { papel: "GERENTE" },
        headers: { "x-barra-de-concorrencia": "1" },
      }),
      pedir("PATCH", `/usuarios/${a.id}/papel`, {
        token: tokenDe(b.id),
        corpo: { papel: "GERENTE" },
        headers: { "x-barra-de-concorrencia": "1" },
      }),
    ]);

    const status = [primeira.status, segunda.status].sort((x, y) => x - y);
    expect(status).toEqual([200, 409]);

    const rejeitada = [primeira, segunda].find(
      (resposta) => resposta.status === 409,
    );
    expect(rejeitada?.body.error.code).toBe("ULTIMO_ADMIN");

    const restantes = await testDb.orm.public.User.where((usuario) =>
      usuario.id.in([a.id, b.id]),
    ).all();
    expect(
      restantes.filter((usuario) => usuario.papel === "ADMIN"),
    ).toHaveLength(1);
  });
});
