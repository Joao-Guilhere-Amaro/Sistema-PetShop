import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { criarClienteDeTeste } from "../../../../../infra/prisma/test-database";
import type {
  CategoriaProdutoCriacao,
  CategoriaProdutoFiltros,
} from "../../application/ports/categoria-produto-repository";
import { CategoriaProdutoNomeDuplicadoError } from "../../domain/errors";
import type { CategoriaProdutoDatabase } from "../database";
import { PrismaCategoriaProdutoRepository } from "../prisma-categoria-produto-repository";

const testDb = criarClienteDeTeste() as CategoriaProdutoDatabase;
const categorias = new PrismaCategoriaProdutoRepository(testDb);

const marcador = `itcat${Date.now().toString(36)}${Math.random()
  .toString(36)
  .slice(2, 6)}`;

async function limpar(): Promise<void> {
  await testDb.orm.public.CategoriaProduto.where((categoria) =>
    categoria.nome.ilike(`${marcador}%`),
  ).deleteAll();
}

function dados(
  nome: string,
  overrides: Partial<CategoriaProdutoCriacao> = {},
): CategoriaProdutoCriacao {
  return {
    nome: `${marcador} ${nome}`,
    descricao: null,
    ativo: true,
    ...overrides,
  };
}

function filtros(
  overrides: Partial<CategoriaProdutoFiltros> = {},
): CategoriaProdutoFiltros {
  return {
    page: 1,
    limit: 20,
    ordenarPor: "nome",
    ordem: "asc",
    ...overrides,
  };
}

beforeEach(async () => {
  await limpar();
});

afterAll(async () => {
  await limpar();
  await testDb.close();
});

describe("PrismaCategoriaProdutoRepository (integração)", () => {
  it("cria, busca por id e devolve null para id inexistente", async () => {
    const criada = await categorias.criar(
      dados("Rações", { descricao: "Alimentos" }),
    );

    expect(criada.id).toBeGreaterThan(0);
    expect(criada.ativo).toBe(true);
    expect(criada.descricao).toBe("Alimentos");
    expect(criada.createdAt).toBeInstanceOf(Date);

    const encontrada = await categorias.buscarPorId(criada.id);
    expect(encontrada).toMatchObject({
      id: criada.id,
      nome: `${marcador} Rações`,
    });
    expect(await categorias.buscarPorId(9_999_999)).toBeNull();
  });

  it("busca por nome sem diferenciar caixa e sem espaços nas bordas", async () => {
    const criada = await categorias.criar(dados("Rações"));

    const achada = await categorias.buscarPorNome(
      `  ${marcador} RAÇÕES  `,
    );
    expect(achada?.id).toBe(criada.id);
  });

  it("lista com busca, filtro ativo, ordenação e paginação", async () => {
    const racoes = await categorias.criar(
      dados("Rações", { descricao: `${marcador} alimento` }),
    );
    await categorias.criar(dados("Brinquedos"));
    const higiene = await categorias.criar(dados("Higiene"));
    await categorias.atualizar(higiene.id, { ativo: false });

    const todas = await categorias.listar(
      filtros({ busca: marcador }),
    );
    expect(todas.total).toBe(3);
    expect(todas.itens.map((categoria) => categoria.nome)).toEqual([
      `${marcador} Brinquedos`,
      `${marcador} Higiene`,
      `${marcador} Rações`,
    ]);

    const porDescricao = await categorias.listar(
      filtros({ busca: "alimento" }),
    );
    expect(porDescricao.itens.map((categoria) => categoria.id)).toEqual([
      racoes.id,
    ]);

    const inativas = await categorias.listar(
      filtros({ busca: marcador, ativo: false }),
    );
    expect(inativas.itens.map((categoria) => categoria.id)).toEqual([
      higiene.id,
    ]);

    const pagina = await categorias.listar(
      filtros({ busca: marcador, page: 2, limit: 2 }),
    );
    expect(pagina.total).toBe(3);
    expect(pagina.itens.map((categoria) => categoria.nome)).toEqual([
      `${marcador} Rações`,
    ]);
  });

  it("atualiza parcialmente, limpa descrição com null e devolve null para id inexistente", async () => {
    const criada = await categorias.criar(
      dados("Rações", { descricao: "Antiga" }),
    );

    const alterada = await categorias.atualizar(criada.id, {
      descricao: null,
      ativo: false,
    });
    expect(alterada).toMatchObject({
      id: criada.id,
      nome: criada.nome,
      descricao: null,
      ativo: false,
    });

    expect(
      await categorias.atualizar(9_999_999, { nome: `${marcador} X` }),
    ).toBeNull();
  });

  it("traduz nome duplicado no create/update para erro de domínio", async () => {
    const primeira = await categorias.criar(dados("Rações"));

    await expect(categorias.criar(dados("Rações"))).rejects.toBeInstanceOf(
      CategoriaProdutoNomeDuplicadoError,
    );

    const segunda = await categorias.criar(dados("Brinquedos"));
    await expect(
      categorias.atualizar(segunda.id, { nome: primeira.nome }),
    ).rejects.toBeInstanceOf(CategoriaProdutoNomeDuplicadoError);
  });

  it("duas criações simultâneas com o mesmo nome: uma vence, a outra vira 409", async () => {
    const mesmo = dados("Concorrente");

    const resultados = await Promise.allSettled([
      categorias.criar(mesmo),
      categorias.criar(mesmo),
    ]);
    const aceitos = resultados.filter((r) => r.status === "fulfilled");
    const rejeitados = resultados.filter(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );

    expect(aceitos).toHaveLength(1);
    expect(rejeitados).toHaveLength(1);
    expect(rejeitados[0]?.reason).toBeInstanceOf(
      CategoriaProdutoNomeDuplicadoError,
    );
  });
});
