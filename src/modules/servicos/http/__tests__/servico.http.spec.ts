import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import { config as loadEnv } from "dotenv";
import express from "express";
import postgres from "@prisma/orm-postgres/runtime";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { contract } from "../../../../../prisma/db";
import { API_PREFIX } from "../../../../config/api";
import { autenticar } from "../../../auth";
import type { ServicoRepository } from "../../application/ports/servico-repository";
import {
  AlterarStatusServico,
  AtualizarServico,
  BuscarServico,
  CriarServico,
  ListarServicos,
} from "../../application/use-cases";
import type { ServicoDatabase } from "../../infra/database";
import { PrismaServicoRepository } from "../../infra/prisma-servico-repository";
import { ServicoController } from "../servico.controller";
import { tratarErrosDeServicos } from "../servico-error-handler";
import { criarServicoRouter } from "../servico.routes";

loadEnv({ override: true, quiet: true });

/**
 * Trava de segurança da integração: só roda em banco separado, com nome
 * terminando em `_test` e diferente do banco de desenvolvimento.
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

const testUrl = validarBancoDeTeste();
const testDb = postgres({ contract, url: testUrl }) as ServicoDatabase;
const servicos = new PrismaServicoRepository(testDb);
const relogio = { agora: () => new Date() };

/** Prefixo único por execução: isola os registros e permite limpar depois. */
const marcador = `http${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

interface EnvelopeErro {
  success: boolean;
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}

interface EnvelopeSucesso {
  success: boolean;
  data: { id: number };
}

function montarController(repositorio: ServicoRepository): ServicoController {
  return new ServicoController(
    new ListarServicos(repositorio),
    new BuscarServico(repositorio),
    new CriarServico(repositorio),
    new AtualizarServico(repositorio, relogio),
    new AlterarStatusServico(repositorio, relogio),
  );
}

/** Sobe um app Express real (json + router + middleware de erro). */
async function subirApp(
  controller: ServicoController,
): Promise<{ base: string; fechar: () => Promise<void> }> {
  const app = express();
  app.use(express.json());
  // O módulo não é o dono da autenticação; aqui ele é montado com um
  // principal ADMIN para exercitar só o comportamento do router.
  app.use(
    autenticar({
      resolver: () => ({ usuarioId: 1, papel: "ADMIN" as const }),
    }),
  );
  app.use(
    `${API_PREFIX}/servicos`,
    criarServicoRouter(controller),
    tratarErrosDeServicos,
  );

  const servidor = await new Promise<Server>((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;

  return {
    base: `http://127.0.0.1:${port}${API_PREFIX}/servicos`,
    fechar: () =>
      new Promise<void>((resolver, rejeitar) => {
        servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
      }),
  };
}

const AUTORIZACAO = { authorization: "Bearer teste" } as const;

function postar(base: string, corpo: unknown): Promise<Response> {
  return fetch(base, {
    method: "POST",
    headers: { "content-type": "application/json", ...AUTORIZACAO },
    body: JSON.stringify(corpo),
  });
}

function patch(base: string, corpo: unknown): Promise<Response> {
  return fetch(base, {
    method: "PATCH",
    headers: { "content-type": "application/json", ...AUTORIZACAO },
    body: JSON.stringify(corpo),
  });
}

function servico(overrides: Record<string, unknown> = {}) {
  return {
    nome: `${marcador} Servico ${Math.random().toString(36).slice(2, 6)}`,
    descricao: "Descrição do serviço de teste.",
    preco: "90.00",
    duracaoMinutos: 120,
    ...overrides,
  };
}

let app: Awaited<ReturnType<typeof subirApp>>;

beforeAll(async () => {
  app = await subirApp(montarController(servicos));
});

beforeEach(async () => {
  await testDb.orm.public.Servico.where((servico) =>
    servico.nome.ilike(`${marcador}%`),
  ).deleteAll();
});

afterAll(async () => {
  await testDb.orm.public.Servico.where((servico) =>
    servico.nome.ilike(`${marcador}%`),
  ).deleteAll();
  await app.fechar();
  await testDb.close();
});

describe("Serviços via HTTP", () => {
  it("400 para JSON malformado, com envelope de erro", async () => {
    const res = await fetch(app.base, {
      method: "POST",
      headers: { "content-type": "application/json", ...AUTORIZACAO },
      body: '{"nome": ',
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [{ field: "(corpo)" }],
      },
    });
  });

  it("400 para campo desconhecido no PATCH (categoria)", async () => {
    const res = await patch(`${app.base}/1`, { categoria: "banho" });

    expect(res.status).toBe(400);
    const corpo = (await res.json()) as EnvelopeErro;
    expect(corpo.success).toBe(false);
    expect(corpo.error.code).toBe("VALIDATION_ERROR");
    expect(corpo.error.details?.length).toBeGreaterThan(0);
  });

  it("404 para serviço inexistente", async () => {
    const res = await fetch(`${app.base}/999999999`, {
      headers: AUTORIZACAO,
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({
      success: false,
      error: {
        code: "SERVICO_NAO_ENCONTRADO",
        message: "Serviço não encontrado.",
      },
    });
  });

  it("422 para duração 0 e 1441, com details do campo", async () => {
    for (const duracaoMinutos of [0, 1441]) {
      const res = await postar(
        app.base,
        servico({ nome: `${marcador} Duracao ${duracaoMinutos}`, duracaoMinutos }),
      );

      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          details: [{ field: "duracaoMinutos" }],
        },
      });
    }
  });

  it("422 para preço negativo, com details do campo", async () => {
    const res = await postar(
      app.base,
      servico({ nome: `${marcador} Preco`, preco: "-1" }),
    );

    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({
      success: false,
      error: { code: "VALIDATION_ERROR", details: [{ field: "preco" }] },
    });
  });

  it("201 na criação e 409 no nome duplicado", async () => {
    const nome = `${marcador} Repetido`;

    const criar = await postar(app.base, servico({ nome }));
    expect(criar.status).toBe(201);
    const criado = (await criar.json()) as EnvelopeSucesso;
    expect(criado.success).toBe(true);
    expect(criar.headers.get("location")).toBe(
      `${API_PREFIX}/servicos/${criado.data.id}`,
    );

    const repetir = await postar(app.base, servico({ nome }));
    expect(repetir.status).toBe(409);
    expect(await repetir.json()).toMatchObject({
      success: false,
      error: {
        code: "SERVICO_NOME_DUPLICADO",
        message: "Já existe um serviço com este nome.",
      },
    });
  });

  it("POST simultâneo com o mesmo nome: um 201, outro 409, nenhum 500", async () => {
    const corpo = servico({ nome: `${marcador} Concorrente` });

    const [primeira, segunda] = await Promise.all([
      postar(app.base, corpo),
      postar(app.base, corpo),
    ]);

    const status = [primeira.status, segunda.status].sort(
      (a, b) => a - b,
    );
    expect(status).toEqual([201, 409]);

    const vencedora = primeira.status === 201 ? primeira : segunda;
    const duplicada = primeira.status === 409 ? primeira : segunda;
    expect((await vencedora.json()) as EnvelopeSucesso).toMatchObject({
      success: true,
    });
    expect(await duplicada.json()).toMatchObject({
      success: false,
      error: { code: "SERVICO_NOME_DUPLICADO" },
    });
  });

  it("500 para erro inesperado, sem vazar mensagem interna", async () => {
    const repositorioQuebrado: ServicoRepository = {
      listar: async () => {
        throw new Error("segredo interno do banco");
      },
      buscarPorId: async () => {
        throw new Error("segredo interno do banco");
      },
      buscarPorNome: async () => {
        throw new Error("segredo interno do banco");
      },
      criar: async () => {
        throw new Error("segredo interno do banco");
      },
      salvar: async () => {
        throw new Error("segredo interno do banco");
      },
    };

    const quebrada = await subirApp(montarController(repositorioQuebrado));

    try {
      const res = await fetch(`${quebrada.base}/1`, {
        headers: AUTORIZACAO,
      });
      const corpo = (await res.json()) as EnvelopeErro;

      expect(res.status).toBe(500);
      expect(corpo).toMatchObject({
        success: false,
        error: { code: "ERRO_INTERNO", message: "Erro interno." },
      });
      expect(JSON.stringify(corpo)).not.toContain("segredo interno");
    } finally {
      await quebrada.fechar();
    }
  });
});
