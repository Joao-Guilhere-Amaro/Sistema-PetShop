import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type {
  Principal,
  ResolvedorDePrincipal,
} from "../../application/autenticacao";
import {
  AutoAlteracaoNaoPermitidaError,
  FuncionarioJaVinculadoError,
  NaoAutenticadoError,
  SemPermissaoError,
  UltimoAdminError,
} from "../../domain/errors";
import {
  mapearErroDeAutorizacao,
  tratarErrosDeAutorizacao,
} from "../auth-error-handler";
import { autenticar, autorizar, credencialBearer } from "../auth.middleware";
import { obterPrincipal } from "../contexto";

interface EnvelopeErro {
  success: boolean;
  error: { code: string; message: string };
}

/** Resolvedor de teste: o token é o nome do papel. */
const resolvedor: ResolvedorDePrincipal = {
  resolver(credencial) {
    if (credencial === "admin") return { usuarioId: 1, papel: "ADMIN" };
    if (credencial === "gerente") return { usuarioId: 2, papel: "GERENTE" };
    if (credencial === "atendente") return { usuarioId: 3, papel: "ATENDENTE" };
    if (credencial === "quebrado") throw new Error("resolvedor indisponível");
    if (credencial === "malformado") {
      return { usuarioId: 4, papel: "SUPER" as Principal["papel"] };
    }
    if (credencial === "com-hash") {
      // Resolvedor hipotético que devolve a linha crua do banco.
      return {
        usuarioId: 5,
        papel: "ADMIN",
        senhaHash: "hash-secreto",
        email: "admin@pet.com",
      } as unknown as Principal;
    }
    return null;
  },
};

let servidor: Server;
let base: string;

function pedir(caminho: string, token?: string): Promise<Response> {
  const mutante = caminho.includes("empresa");

  return fetch(`${base}${caminho}`, {
    method: mutante ? "PATCH" : "GET",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(mutante ? { body: JSON.stringify({}) } : {}),
  });
}

async function codigoDoErro(resposta: Response): Promise<string> {
  const corpo = (await resposta.json()) as EnvelopeErro;
  expect(corpo.success).toBe(false);
  return corpo.error.code;
}

beforeAll(async () => {
  const app = express();
  app.use(express.json());

  // Rota montada ANTES do `autenticar` para provar a defesa em profundidade
  // do guard quando ele roda sozinho.
  app.get(
    "/api/sem-autenticacao",
    autorizar("servicos", "ler"),
    (_req, res) => void res.json({ ok: true }),
  );

  app.use("/api", autenticar(resolvedor));
  app.get(
    "/api/servicos",
    autorizar("servicos", "ler"),
    (_req, res) => void res.json({ ok: true }),
  );
  app.patch(
    "/api/empresa",
    autorizar("empresa", "editar"),
    (_req, res) => void res.json({ ok: true }),
  );
  app.get(
    "/api/usuarios",
    autorizar("usuarios", "ler"),
    (_req, res) => void res.json({ ok: true }),
  );
  app.get(
    "/api/principal",
    (_req, res) => void res.json(obterPrincipal(res)),
  );
  app.get("/api/falha", autorizar("servicos", "ler"), () => {
    throw new UltimoAdminError("desativar");
  });
  app.use(tratarErrosDeAutorizacao);

  servidor = await new Promise<Server>((resolverServidor) => {
    const aberto = app.listen(0, () => resolverServidor(aberto));
  });
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolverServidor, rejeitar) => {
    servidor.close((erro) => (erro ? rejeitar(erro) : resolverServidor()));
  });
});

describe("autenticar", () => {
  it("responde 401 sem Authorization", async () => {
    const resposta = await pedir("/api/servicos");
    expect(resposta.status).toBe(401);
    expect(await codigoDoErro(resposta)).toBe("NAO_AUTENTICADO");
  });

  it("responde 401 para esquema diferente de Bearer", async () => {
    const resposta = await fetch(`${base}/api/servicos`, {
      headers: { authorization: "Basic YWRtaW46YWRtaW4=" },
    });
    expect(resposta.status).toBe(401);
    expect(await codigoDoErro(resposta)).toBe("NAO_AUTENTICADO");
  });

  it("responde 401 quando o resolvedor recusa o token", async () => {
    const resposta = await pedir("/api/servicos", "desconhecido");
    expect(resposta.status).toBe(401);
    expect(await codigoDoErro(resposta)).toBe("NAO_AUTENTICADO");
  });

  it("responde 401 quando o resolvedor lança", async () => {
    const resposta = await pedir("/api/servicos", "quebrado");
    expect(resposta.status).toBe(401);
    expect(await codigoDoErro(resposta)).toBe("NAO_AUTENTICADO");
  });

  it("responde 401 para principal com papel inválido", async () => {
    const resposta = await pedir("/api/servicos", "malformado");
    expect(resposta.status).toBe(401);
    expect(await codigoDoErro(resposta)).toBe("NAO_AUTENTICADO");
  });

  it("copia só usuarioId/papel — hash e outros campos nunca vazam", async () => {
    const resposta = await pedir("/api/principal", "com-hash");
    expect(resposta.status).toBe(200);

    const corpo = await resposta.json();
    expect(corpo).toEqual({ usuarioId: 5, papel: "ADMIN" });
    expect(JSON.stringify(corpo)).not.toContain("hash-secreto");
    expect(JSON.stringify(corpo)).not.toContain("admin@pet.com");
  });
});

describe("autorizar", () => {
  it("permite papel previsto na matriz", async () => {
    const resposta = await pedir("/api/servicos", "atendente");
    expect(resposta.status).toBe(200);
  });

  it("responde 403 quando o papel não está na célula", async () => {
    const resposta = await pedir("/api/empresa", "gerente");
    expect(resposta.status).toBe(403);
    expect(await codigoDoErro(resposta)).toBe("SEM_PERMISSAO");
  });

  it("permite ADMIN onde a matriz autoriza", async () => {
    const resposta = await pedir("/api/empresa", "admin");
    expect(resposta.status).toBe(200);
  });

  it("responde 401 se rodar sem o middleware de autenticação", async () => {
    const resposta = await pedir("/api/sem-autenticacao", "admin");
    expect(resposta.status).toBe(401);
    expect(await codigoDoErro(resposta)).toBe("NAO_AUTENTICADO");
  });

  it("deixa o handler de erro de domínio traduzir o 409", async () => {
    const resposta = await pedir("/api/falha", "admin");
    expect(resposta.status).toBe(409);
    expect(await codigoDoErro(resposta)).toBe("ULTIMO_ADMIN");
  });
});

describe("credencialBearer", () => {
  it("extrai o token e ignora caixa do esquema", () => {
    expect(credencialBearer("Bearer abc.def")).toBe("abc.def");
    expect(credencialBearer("bearer   abc")).toBe("abc");
  });

  it("recusa header ausente, vazio ou de outro esquema", () => {
    expect(credencialBearer(undefined)).toBeNull();
    expect(credencialBearer("")).toBeNull();
    expect(credencialBearer("Bearer")).toBeNull();
    expect(credencialBearer("Basic abc")).toBeNull();
  });
});

describe("mapearErroDeAutorizacao", () => {
  it("traduz cada erro no status e código do contrato", () => {
    expect(mapearErroDeAutorizacao(new NaoAutenticadoError())).toMatchObject({
      status: 401,
      code: "NAO_AUTENTICADO",
    });
    expect(mapearErroDeAutorizacao(new SemPermissaoError())).toMatchObject({
      status: 403,
      code: "SEM_PERMISSAO",
    });
    expect(
      mapearErroDeAutorizacao(new AutoAlteracaoNaoPermitidaError()),
    ).toMatchObject({ status: 403, code: "SEM_PERMISSAO" });
    expect(
      mapearErroDeAutorizacao(new UltimoAdminError("rebaixar")),
    ).toMatchObject({ status: 409, code: "ULTIMO_ADMIN" });
    expect(
      mapearErroDeAutorizacao(new FuncionarioJaVinculadoError()),
    ).toMatchObject({ status: 409, code: "FUNCIONARIO_JA_VINCULADO" });
  });

  it("devolve null para erro que não é de autorização", () => {
    expect(mapearErroDeAutorizacao(new Error("boom"))).toBeNull();
  });
});
