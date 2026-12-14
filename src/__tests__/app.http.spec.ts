import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import { cpf } from "cpf-cnpj-validator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Teste da aplicação completa: sobe o `app` de `src/index.ts` com os três
 * módulos montados e exercita um erro de cada código em cada módulo.
 *
 * O client Prisma é substituído por um apontando para `TEST_DATABASE_URL`
 * (trava `_test`), para não tocar o banco de desenvolvimento.
 */
vi.mock("../../prisma/db", async (importOriginal) => {
  const { config } = await import("dotenv");
  config({ override: true, quiet: true });

  const original = await importOriginal<typeof import("../../prisma/db")>();
  const postgres = (await import("@prisma/orm-postgres/runtime")).default;

  const url = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;
  const nome = url ? new URL(url).pathname.replace(/^\//, "") : "";

  if (!url || url === dev || !nome.endsWith("_test")) {
    throw new Error(
      "TEST_DATABASE_URL ausente, igual a DATABASE_URL ou sem sufixo _test; abortando a integração.",
    );
  }

  return {
    ...original,
    db: postgres({ contract: original.contract, url }),
  };
});

interface EnvelopeErro {
  success: boolean;
  error: { code: string; message: string };
}

const marcador = `app${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const cpfsCriados: string[] = [];

let servidor: Server;
let base: string;
let db: typeof import("../../prisma/db")["db"];

function postar(url: string, corpo: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(corpo),
  });
}

async function codigoDoErro(resposta: Response): Promise<string> {
  const corpo = (await resposta.json()) as EnvelopeErro;
  expect(corpo.success).toBe(false);
  return corpo.error.code;
}

beforeAll(async () => {
  const { config } = await import("dotenv");
  config({ override: true, quiet: true });

  const moduloDb = await import("../../prisma/db");
  db = moduloDb.db;

  const { app } = await import("../index");

  servidor = await new Promise<Server>((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}/api/v1`;
});

afterAll(async () => {
  if (db) {
    await db.orm.public.Servico.where((servico) =>
      servico.nome.ilike(`${marcador}%`),
    ).deleteAll();
    if (cpfsCriados.length > 0) {
      await db.orm.public.Cliente.where((cliente) =>
        cliente.cpfCnpj.in(cpfsCriados),
      ).deleteAll();
    }
    await db.close();
  }

  await new Promise<void>((resolver, rejeitar) => {
    servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
  });
});

describe("aplicação completa — erros por módulo", () => {
  it("Clientes: 404, 409 e 422 com os códigos do contrato", async () => {
    const naoEncontrado = await fetch(`${base}/clientes/999999999`);
    expect(naoEncontrado.status).toBe(404);
    expect(await codigoDoErro(naoEncontrado)).toBe("CLIENTE_NAO_ENCONTRADO");

    const cpfValido = cpf.generate();
    cpfsCriados.push(cpfValido);
    const corpo = {
      nome: `${marcador} Tutor`,
      telefone: "82999123401",
      cpfCnpj: cpfValido,
    };

    const primeira = await postar(`${base}/clientes`, corpo);
    expect(primeira.status).toBe(201);

    const duplicado = await postar(`${base}/clientes`, corpo);
    expect(duplicado.status).toBe(409);
    expect(await codigoDoErro(duplicado)).toBe("CPF_CNPJ_DUPLICADO");

    const invalido = await postar(`${base}/clientes`, {
      nome: `${marcador} Tutor`,
      telefone: "82999123401",
      cpfCnpj: "11111111111",
    });
    expect(invalido.status).toBe(422);
    expect(await codigoDoErro(invalido)).toBe("VALIDATION_ERROR");
  });

  it("Animais: 404 e 422 com os códigos do contrato (o módulo não emite 409)", async () => {
    const naoEncontrado = await fetch(`${base}/animais/999999999`);
    expect(naoEncontrado.status).toBe(404);
    expect(await codigoDoErro(naoEncontrado)).toBe("ANIMAL_NAO_ENCONTRADO");

    const invalido = await postar(`${base}/animais`, {
      nome: "A",
      especie: "CACHORRO",
      clienteId: 1,
    });
    expect(invalido.status).toBe(422);
    expect(await codigoDoErro(invalido)).toBe("VALIDATION_ERROR");
  });

  it("Serviços: 404, 409 e 422 com os códigos do contrato", async () => {
    const naoEncontrado = await fetch(`${base}/servicos/999999999`);
    expect(naoEncontrado.status).toBe(404);
    expect(await codigoDoErro(naoEncontrado)).toBe("SERVICO_NAO_ENCONTRADO");

    const corpo = {
      nome: `${marcador} Banho`,
      descricao: "Banho completo",
      preco: "90.00",
      duracaoMinutos: 120,
    };

    const primeira = await postar(`${base}/servicos`, corpo);
    expect(primeira.status).toBe(201);

    const duplicado = await postar(`${base}/servicos`, corpo);
    expect(duplicado.status).toBe(409);
    expect(await codigoDoErro(duplicado)).toBe("SERVICO_NOME_DUPLICADO");

    // Prova de isolamento: a aplicação escreveu no banco de teste, não no de
    // desenvolvimento.
    const runtime = await import("@prisma/orm-postgres/runtime");
    const { contract } = await import("../../prisma/db");
    const poolDev = runtime.default({
      contract,
      url: process.env.DATABASE_URL!,
    });
    try {
      const noDesenvolvimento = await poolDev.orm.public.Servico.where(
        (servico) => servico.nome.eq(corpo.nome),
      ).all();
      expect(noDesenvolvimento).toHaveLength(0);
    } finally {
      await poolDev.close();
    }

    const invalido = await postar(`${base}/servicos`, {
      ...corpo,
      nome: `${marcador} Tosa`,
      preco: "-1",
    });
    expect(invalido.status).toBe(422);
    expect(await codigoDoErro(invalido)).toBe("VALIDATION_ERROR");
  });
});
