import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { criarClienteDeTeste } from "../../../../../infra/prisma/test-database";
import type {
  MovimentacaoFiltros,
  ProdutoCriacao,
  ProdutoFiltros,
} from "../../application/ports/produto-repository";
import {
  ProdutoCodigoBarrasDuplicadoError,
  ProdutoSkuDuplicadoError,
} from "../../domain/errors";
import type { ProdutoDatabase } from "../database";
import { PrismaProdutoRepository } from "../prisma-produto-repository";

const testDb = criarClienteDeTeste() as ProdutoDatabase;
const produtos = new PrismaProdutoRepository(testDb);

const marcador = `itprod${Date.now().toString(36)}${Math.random()
  .toString(36)
  .slice(2, 6)}`;

const idsProdutos: number[] = [];
const idsCategorias: number[] = [];
const idsFornecedores: number[] = [];

async function limpar(): Promise<void> {
  if (idsProdutos.length > 0) {
    await testDb.orm.public.MovimentacaoEstoque.where((movimentacao) =>
      movimentacao.produtoId.in(idsProdutos),
    ).deleteAll();
    await testDb.orm.public.Produto.where((produto) =>
      produto.id.in(idsProdutos),
    ).deleteAll();
    idsProdutos.length = 0;
  }
  await testDb.orm.public.Produto.where((produto) =>
    produto.nome.ilike(`${marcador}%`),
  ).deleteAll();

  if (idsFornecedores.length > 0) {
    await testDb.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.in(idsFornecedores),
    ).deleteAll();
    idsFornecedores.length = 0;
  }
  if (idsCategorias.length > 0) {
    await testDb.orm.public.CategoriaProduto.where((categoria) =>
      categoria.id.in(idsCategorias),
    ).deleteAll();
    idsCategorias.length = 0;
  }
}

function dados(
  nome: string,
  overrides: Partial<ProdutoCriacao> = {},
): ProdutoCriacao {
  return {
    nome: `${marcador} ${nome}`,
    descricao: null,
    sku: null,
    codigoBarras: null,
    unidade: "UNIDADE" as ProdutoCriacao["unidade"],
    precoCusto: "10.00",
    precoVenda: "20.00",
    estoqueMinimo: "0.000",
    ativo: true,
    categoriaId: null,
    fornecedorId: null,
    ...overrides,
  };
}

function filtros(overrides: Partial<ProdutoFiltros> = {}): ProdutoFiltros {
  return {
    page: 1,
    limit: 20,
    ordenarPor: "nome",
    ordem: "asc",
    ...overrides,
  };
}

async function criarProduto(
  nome: string,
  overrides: Partial<ProdutoCriacao> = {},
) {
  const criado = await produtos.criar(dados(nome, overrides));
  idsProdutos.push(criado.id);
  return criado;
}

async function criarCategoria(nome: string, ativo = true) {
  const criada = await testDb.orm.public.CategoriaProduto.create({
    nome: `${marcador} ${nome}`,
    ativo,
  });
  idsCategorias.push(criada.id);
  return criada;
}

async function criarFornecedor(nome: string, ativo = true) {
  const criado = await testDb.orm.public.Fornecedor.create({
    razaoSocial: `${marcador} ${nome}`,
    ativo,
  });
  idsFornecedores.push(criado.id);
  return criado;
}

async function movimentar(
  produtoId: number,
  tipo: "ENTRADA" | "SAIDA" | "AJUSTE_ENTRADA" | "AJUSTE_SAIDA",
  quantidade: string,
  dataHora?: Date,
) {
  return testDb.orm.public.MovimentacaoEstoque.create({
    produtoId,
    tipo,
    quantidade,
    dataHora,
  });
}

beforeEach(async () => {
  await limpar();
});

afterAll(async () => {
  await limpar();
  await testDb.close();
});

describe("PrismaProdutoRepository (integração)", () => {
  it("cria, busca por id e calcula o saldo derivado com os resumos", async () => {
    const categoria = await criarCategoria("Rações");
    const fornecedor = await criarFornecedor("Distribuidora");
    const criado = await criarProduto("Ração Premium", {
      categoriaId: categoria.id,
      fornecedorId: fornecedor.id,
      estoqueMinimo: "5.000",
    });

    expect(criado.id).toBeGreaterThan(0);
    expect(criado.ativo).toBe(true);
    expect(Number(criado.precoCusto)).toBe(10);
    expect(Number(criado.estoqueMinimo)).toBe(5);

    const semMovimentacao = await produtos.buscarPorId(criado.id);
    expect(semMovimentacao?.estoqueAtual).toBe("0.000");
    expect(semMovimentacao?.categoria).toMatchObject({
      id: categoria.id,
      nome: `${marcador} Rações`,
      ativo: true,
    });
    expect(semMovimentacao?.fornecedor).toMatchObject({
      id: fornecedor.id,
      razaoSocial: `${marcador} Distribuidora`,
      ativo: true,
    });

    await movimentar(criado.id, "ENTRADA", "10.500");
    await movimentar(criado.id, "SAIDA", "2.250");

    const comMovimentacao = await produtos.buscarPorId(criado.id);
    expect(comMovimentacao?.estoqueAtual).toBe("8.250");
    expect(await produtos.buscarPorId(9_999_999)).toBeNull();
  });

  it("lista com busca, categoria, ativo, estoque, ordenação e paginação", async () => {
    const categoria = await criarCategoria("Rações");
    const outraCategoria = await criarCategoria("Brinquedos");
    const racao = await criarProduto("Ração", {
      descricao: "Alimento seco",
      sku: `${marcador}-RAC`,
      precoCusto: "10.00",
      precoVenda: "20.00",
      estoqueMinimo: "5.000",
      categoriaId: categoria.id,
    });
    const brinquedo = await criarProduto("Brinquedo", {
      descricao: "Bola",
      precoCusto: "5.00",
      precoVenda: "15.00",
      estoqueMinimo: "10.000",
      categoriaId: categoria.id,
    });
    const higiene = await criarProduto("Higiene", {
      descricao: "Shampoo",
      precoCusto: "8.00",
      precoVenda: "18.00",
      categoriaId: outraCategoria.id,
    });

    await movimentar(racao.id, "ENTRADA", "10.000");
    await movimentar(racao.id, "SAIDA", "2.000");
    await movimentar(brinquedo.id, "ENTRADA", "3.000");

    const todas = await produtos.listar(filtros({ busca: marcador }));
    expect(todas.total).toBe(3);
    expect(todas.itens.map((produto) => produto.nome)).toEqual([
      `${marcador} Brinquedo`,
      `${marcador} Higiene`,
      `${marcador} Ração`,
    ]);

    expect(
      (await produtos.listar(filtros({ busca: "shampoo" }))).total,
    ).toBe(1);
    expect(
      (await produtos.listar(filtros({ busca: `${marcador}-rac` }))).total,
    ).toBe(1);
    expect(
      (
        await produtos.listar(
          filtros({ busca: marcador, categoriaId: categoria.id }),
        )
      ).total,
    ).toBe(2);

    const comEstoque = await produtos.listar(
      filtros({ busca: marcador, estoque: "COM_ESTOQUE" }),
    );
    expect(comEstoque.itens.map((produto) => produto.nome)).toEqual([
      `${marcador} Brinquedo`,
      `${marcador} Ração`,
    ]);
    const semEstoque = await produtos.listar(
      filtros({ busca: marcador, estoque: "SEM_ESTOQUE" }),
    );
    expect(semEstoque.itens.map((produto) => produto.nome)).toEqual([
      `${marcador} Higiene`,
    ]);
    const abaixoMinimo = await produtos.listar(
      filtros({ busca: marcador, estoque: "ABAIXO_MINIMO" }),
    );
    expect(abaixoMinimo.itens.map((produto) => produto.nome)).toEqual([
      `${marcador} Brinquedo`,
    ]);

    await produtos.alterarStatus(higiene.id, false);
    expect(
      (
        await produtos.listar(
          filtros({ busca: marcador, ativo: false }),
        )
      ).total,
    ).toBe(1);

    const porPreco = await produtos.listar(
      filtros({
        busca: marcador,
        ordenarPor: "precoVenda",
        ordem: "desc",
      }),
    );
    expect(porPreco.itens.map((produto) => produto.nome)).toEqual([
      `${marcador} Ração`,
      `${marcador} Higiene`,
      `${marcador} Brinquedo`,
    ]);

    const pagina = await produtos.listar(
      filtros({ busca: marcador, page: 2, limit: 2 }),
    );
    expect(pagina.total).toBe(3);
    expect(pagina.itens.map((produto) => produto.nome)).toEqual([
      `${marcador} Ração`,
    ]);
  });

  it("valida referências de categoria e fornecedor", async () => {
    const categoria = await criarCategoria("Rações");
    const inativa = await criarCategoria("Inativa", false);
    const fornecedor = await criarFornecedor("Distribuidora");
    const inativo = await criarFornecedor("Inativo", false);

    expect(await produtos.buscarCategoria(categoria.id)).toEqual({
      id: categoria.id,
      ativo: true,
    });
    expect(await produtos.buscarCategoria(inativa.id)).toEqual({
      id: inativa.id,
      ativo: false,
    });
    expect(await produtos.buscarCategoria(9_999_999)).toBeNull();
    expect(await produtos.buscarFornecedor(fornecedor.id)).toEqual({
      id: fornecedor.id,
      ativo: true,
    });
    expect(await produtos.buscarFornecedor(inativo.id)).toEqual({
      id: inativo.id,
      ativo: false,
    });
    expect(await produtos.buscarFornecedor(9_999_999)).toBeNull();
  });

  it("traduz SKU/código de barras duplicados no create e no update", async () => {
    const primeiro = await criarProduto("Primeiro", {
      sku: `${marcador}-1`,
      codigoBarras: `${marcador}-111`,
    });
    const segundo = await criarProduto("Segundo", {
      sku: `${marcador}-2`,
      codigoBarras: `${marcador}-222`,
    });

    await expect(
      criarProduto("Terceiro", { sku: `${marcador}-1` }),
    ).rejects.toBeInstanceOf(ProdutoSkuDuplicadoError);
    await expect(
      criarProduto("Quarto", { codigoBarras: `${marcador}-111` }),
    ).rejects.toBeInstanceOf(ProdutoCodigoBarrasDuplicadoError);

    await expect(
      produtos.atualizar(segundo.id, { sku: `${marcador}-1` }),
    ).rejects.toBeInstanceOf(ProdutoSkuDuplicadoError);
    await expect(
      produtos.atualizar(segundo.id, { codigoBarras: `${marcador}-111` }),
    ).rejects.toBeInstanceOf(ProdutoCodigoBarrasDuplicadoError);

    expect(primeiro.sku).toBe(`${marcador}-1`);
  });

  it("persiste update, limpa opcionais e mantém status idempotente", async () => {
    const criado = await criarProduto("Atualizável", {
      descricao: "Antiga",
      sku: `${marcador}-A`,
      codigoBarras: `${marcador}-AAA`,
    });

    const alterado = await produtos.atualizar(criado.id, {
      nome: `${marcador} Atualizado`,
      descricao: null,
      sku: null,
      codigoBarras: null,
      precoCusto: "12.50",
      precoVenda: "25.00",
      estoqueMinimo: "2.500",
    });
    expect(alterado).toMatchObject({
      nome: `${marcador} Atualizado`,
      descricao: null,
      sku: null,
      codigoBarras: null,
      precoCusto: "12.50",
      precoVenda: "25.00",
      estoqueMinimo: "2.500",
    });
    expect(
      await produtos.atualizar(9_999_999, {
        nome: `${marcador} Fantasma`,
      }),
    ).toBeNull();

    const inativado = await produtos.alterarStatus(criado.id, false);
    expect(inativado?.ativo).toBe(false);
    const repetido = await produtos.alterarStatus(criado.id, false);
    expect(repetido?.updatedAt.toISOString()).toBe(
      inativado?.updatedAt.toISOString(),
    );
    expect(await produtos.alterarStatus(9_999_999, false)).toBeNull();
  });

  it("lista movimentações com período, tipo, ordenação e paginação", async () => {
    const produto = await criarProduto("Movimentado");
    const dia = (d: string) => new Date(`2026-01-${d}T12:00:00.000Z`);

    await movimentar(produto.id, "ENTRADA", "10.000", dia("10"));
    await movimentar(produto.id, "SAIDA", "2.000", dia("11"));
    await movimentar(produto.id, "AJUSTE_ENTRADA", "1.000", dia("12"));

    const base: MovimentacaoFiltros = {
      produtoId: produto.id,
      page: 1,
      limit: 20,
    };

    const todas = await produtos.listarMovimentacoes(base);
    expect(todas.total).toBe(3);
    expect(todas.itens.map((movimentacao) => movimentacao.tipo)).toEqual([
      "AJUSTE_ENTRADA",
      "SAIDA",
      "ENTRADA",
    ]);

    const porTipo = await produtos.listarMovimentacoes({
      ...base,
      tipo: "SAIDA",
    });
    expect(porTipo.itens.map((movimentacao) => movimentacao.quantidade)).toEqual([
      "2.000",
    ]);

    const porPeriodo = await produtos.listarMovimentacoes({
      ...base,
      de: dia("11"),
      ate: new Date("2026-01-11T23:59:59.999Z"),
    });
    expect(porPeriodo.itens.map((movimentacao) => movimentacao.tipo)).toEqual([
      "SAIDA",
    ]);

    const pagina = await produtos.listarMovimentacoes({
      ...base,
      page: 2,
      limit: 2,
    });
    expect(pagina.total).toBe(3);
    expect(pagina.itens.map((movimentacao) => movimentacao.tipo)).toEqual([
      "ENTRADA",
    ]);
  });

  it("duas criações simultâneas com o mesmo SKU: uma vence, a outra vira 409", async () => {
    const mesmo = dados("Concorrente", { sku: `${marcador}-CORRIDA` });

    const resultados = await Promise.allSettled([
      produtos.criar(mesmo),
      produtos.criar(mesmo),
    ]);
    const aceitos = resultados.filter((r) => r.status === "fulfilled");
    const rejeitados = resultados.filter(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );

    for (const aceito of aceitos) {
      if (aceito.status === "fulfilled") idsProdutos.push(aceito.value.id);
    }

    expect(aceitos).toHaveLength(1);
    expect(rejeitados).toHaveLength(1);
    expect(rejeitados[0]?.reason).toBeInstanceOf(ProdutoSkuDuplicadoError);
  });
});
