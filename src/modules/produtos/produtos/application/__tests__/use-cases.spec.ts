import { beforeEach, describe, expect, it } from "vitest";

import { AGORA } from "../../../../../domain/__tests__/tempo";
import type { Clock } from "../../../../../domain/shared/clock";
import { NomeInvalidoError, ValorInvalidoError } from "../../../../../domain/shared/errors";
import { UnidadeMedidaInvalidaError } from "../../../../../domain/produto/errors";
import {
  FornecedorInativoError,
  FornecedorNaoEncontradoError,
} from "../../../../../domain/fornecedor/errors";
import {
  CategoriaProdutoInativaError,
  CategoriaProdutoNaoEncontradaError,
} from "../../../categorias/domain/errors";
import {
  ProdutoCodigoBarrasDuplicadoError,
  ProdutoSkuDuplicadoError,
} from "../../domain/errors";
import { ProdutoRepositorioEmMemoria } from "./produto-repositorio-em-memoria";
import {
  AlterarStatusProduto,
  AtualizarProduto,
  BuscarProduto,
  CriarProduto,
  ListarMovimentacoesProduto,
  ListarProdutos,
} from "../use-cases";

class RelogioSequencial implements Clock {
  private atual: Date;

  constructor(inicial: Date) {
    this.atual = new Date(inicial.getTime());
  }

  agora(): Date {
    const agora = new Date(this.atual.getTime());
    this.atual = new Date(this.atual.getTime() + 60_000);
    return agora;
  }
}

function entrada(overrides: Record<string, unknown> = {}) {
  return {
    nome: "Ração Premium",
    unidade: "UNIDADE" as const,
    precoCusto: "10.00",
    precoVenda: "20.00",
    ...overrides,
  };
}

describe("Produtos — use cases", () => {
  let repositorio: ProdutoRepositorioEmMemoria;
  let criar: CriarProduto;
  let buscar: BuscarProduto;
  let listar: ListarProdutos;
  let atualizar: AtualizarProduto;
  let alterarStatus: AlterarStatusProduto;
  let listarMovimentacoes: ListarMovimentacoesProduto;

  beforeEach(() => {
    repositorio = new ProdutoRepositorioEmMemoria(
      new RelogioSequencial(AGORA),
    );
    repositorio.semearCategoria(1, "Rações", true);
    repositorio.semearCategoria(2, "Desativada", false);
    repositorio.semearFornecedor(10, true, "Distribuidora Pet", "Pet");
    repositorio.semearFornecedor(11, false, "Inativo Ltda");

    criar = new CriarProduto(repositorio);
    buscar = new BuscarProduto(repositorio);
    listar = new ListarProdutos(repositorio);
    atualizar = new AtualizarProduto(repositorio);
    alterarStatus = new AlterarStatusProduto(repositorio);
    listarMovimentacoes = new ListarMovimentacoesProduto(repositorio);
  });

  describe("CriarProduto", () => {
    it("cria ativo com defaults, normaliza preços e saldo zero", async () => {
      const saida = await criar.executar(
        entrada({
          descricao: "  Ração seca  ",
          sku: "  RAC-015  ",
          codigoBarras: "  789  ",
          precoCusto: "10",
          precoVenda: "20.5",
        }),
      );

      expect(saida).toMatchObject({
        id: 1,
        nome: "Ração Premium",
        descricao: "Ração seca",
        sku: "RAC-015",
        codigoBarras: "789",
        unidade: "UNIDADE",
        precoCusto: "10.00",
        precoVenda: "20.50",
        estoqueMinimo: "0.000",
        estoqueAtual: "0.000",
        ativo: true,
        categoriaId: null,
        categoria: null,
        fornecedorId: null,
        fornecedor: null,
      });
      expect(saida.createdAt).toBe(AGORA.toISOString());
    });

    it("preenche o saldo a partir das movimentações e devolve os resumos", async () => {
      const criado = await criar.executar(
        entrada({ categoriaId: 1, fornecedorId: 10 }),
      );
      repositorio.semearMovimentacao({
        produtoId: criado.id,
        tipo: "ENTRADA",
        quantidade: "10.500",
      });
      repositorio.semearMovimentacao({
        produtoId: criado.id,
        tipo: "SAIDA",
        quantidade: "2.250",
      });

      const saida = await buscar.executar(criado.id);

      expect(saida.estoqueAtual).toBe("8.250");
      expect(saida.categoria).toEqual({ id: 1, nome: "Rações", ativo: true });
      expect(saida.fornecedor).toEqual({
        id: 10,
        razaoSocial: "Distribuidora Pet",
        nomeFantasia: "Pet",
        ativo: true,
      });
    });

    it("rejeita referências inexistentes ou inativas", async () => {
      await expect(
        criar.executar(entrada({ categoriaId: 99 })),
      ).rejects.toBeInstanceOf(CategoriaProdutoNaoEncontradaError);
      await expect(
        criar.executar(entrada({ categoriaId: 2 })),
      ).rejects.toBeInstanceOf(CategoriaProdutoInativaError);
      await expect(
        criar.executar(entrada({ fornecedorId: 99 })),
      ).rejects.toBeInstanceOf(FornecedorNaoEncontradoError);
      await expect(
        criar.executar(entrada({ fornecedorId: 11 })),
      ).rejects.toBeInstanceOf(FornecedorInativoError);
    });

    it("rejeita nome, unidade, preço e estoque mínimo inválidos", async () => {
      await expect(criar.executar(entrada({ nome: "A" }))).rejects.toBeInstanceOf(
        NomeInvalidoError,
      );
      await expect(
        criar.executar(entrada({ unidade: "LATA" as never })),
      ).rejects.toBeInstanceOf(UnidadeMedidaInvalidaError);
      await expect(
        criar.executar(entrada({ precoCusto: "-1.00" })),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        criar.executar(entrada({ precoVenda: "1.234" })),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        criar.executar(entrada({ estoqueMinimo: "-0.001" })),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        criar.executar(entrada({ estoqueMinimo: "1.2345" })),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita SKU e código de barras duplicados", async () => {
      await criar.executar(entrada({ sku: "RAC-1", codigoBarras: "111" }));

      await expect(
        criar.executar(entrada({ nome: "Outro", sku: "RAC-1" })),
      ).rejects.toBeInstanceOf(ProdutoSkuDuplicadoError);
      await expect(
        criar.executar(entrada({ nome: "Outro 2", codigoBarras: "111" })),
      ).rejects.toBeInstanceOf(ProdutoCodigoBarrasDuplicadoError);
    });

    it("trata descrição, SKU e código de barras vazios como null", async () => {
      const saida = await criar.executar(
        entrada({ descricao: "  ", sku: "", codigoBarras: "   " }),
      );
      expect(saida.descricao).toBeNull();
      expect(saida.sku).toBeNull();
      expect(saida.codigoBarras).toBeNull();
    });
  });

  describe("AtualizarProduto", () => {
    it("altera campos e limpa opcionais com null; unidade permanece", async () => {
      const criado = await criar.executar(
        entrada({
          descricao: "Antiga",
          sku: "RAC-1",
          codigoBarras: "111",
          categoriaId: 1,
          fornecedorId: 10,
        }),
      );

      const alterado = await atualizar.executar(criado.id, {
        nome: "Ração Nova",
        descricao: null,
        sku: null,
        codigoBarras: null,
        precoCusto: "12.5",
        precoVenda: "25",
        estoqueMinimo: "2.5",
        categoriaId: null,
        fornecedorId: null,
      });

      expect(alterado).toMatchObject({
        nome: "Ração Nova",
        descricao: null,
        sku: null,
        codigoBarras: null,
        unidade: "UNIDADE",
        precoCusto: "12.50",
        precoVenda: "25.00",
        estoqueMinimo: "2.500",
        categoriaId: null,
        fornecedorId: null,
      });
      expect(alterado.updatedAt > criado.updatedAt).toBe(true);
    });

    it("rejeita duplicidade de outro produto e permite manter os próprios valores", async () => {
      const primeiro = await criar.executar(
        entrada({ sku: "RAC-1", codigoBarras: "111" }),
      );
      await criar.executar(
        entrada({ nome: "Outro", sku: "RAC-2", codigoBarras: "222" }),
      );

      await expect(
        atualizar.executar(primeiro.id, { sku: "RAC-2" }),
      ).rejects.toBeInstanceOf(ProdutoSkuDuplicadoError);
      await expect(
        atualizar.executar(primeiro.id, { codigoBarras: "222" }),
      ).rejects.toBeInstanceOf(ProdutoCodigoBarrasDuplicadoError);

      const mesmo = await atualizar.executar(primeiro.id, {
        sku: "RAC-1",
        codigoBarras: "111",
        nome: "Ração Premium",
      });
      expect(mesmo.sku).toBe("RAC-1");
    });

    it("rejeita corpo vazio, id inválido e produto inexistente", async () => {
      await expect(atualizar.executar(1, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(
        atualizar.executar(0, { nome: "Ração" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        atualizar.executar(99, { nome: "Ração" }),
      ).rejects.toThrow(/não encontrado/i);
    });
  });

  describe("BuscarProduto e AlterarStatusProduto", () => {
    it("devolve o produto e lança 404 quando não existe", async () => {
      const criado = await criar.executar(entrada());
      expect((await buscar.executar(criado.id)).nome).toBe("Ração Premium");
      await expect(buscar.executar(99)).rejects.toThrow(/não encontrado/i);
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });

    it("altera a situação de forma idempotente", async () => {
      const criado = await criar.executar(entrada());
      const inativado = await alterarStatus.executar(criado.id, { ativo: false });
      const repetido = await alterarStatus.executar(criado.id, { ativo: false });

      expect(inativado.ativo).toBe(false);
      expect(repetido.ativo).toBe(false);
      expect(repetido.updatedAt).toBe(inativado.updatedAt);
      await expect(
        alterarStatus.executar(99, { ativo: false }),
      ).rejects.toThrow(/não encontrado/i);
      await expect(
        alterarStatus.executar(criado.id, { ativo: "sim" as never }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("ListarProdutos", () => {
    beforeEach(async () => {
      const racao = await criar.executar(
        entrada({
          nome: "Ração",
          descricao: "Alimento seco",
          sku: "RAC-1",
          precoCusto: "10.00",
          precoVenda: "20.00",
          estoqueMinimo: "5.000",
          categoriaId: 1,
        }),
      );
      const brinquedo = await criar.executar(
        entrada({
          nome: "Brinquedo",
          descricao: "Bola",
          precoCusto: "5.00",
          precoVenda: "15.00",
          estoqueMinimo: "10.000",
          categoriaId: 1,
        }),
      );
      await criar.executar(
        entrada({
          nome: "Higiene",
          descricao: "Shampoo",
          precoCusto: "8.00",
          precoVenda: "18.00",
        }),
      );

      repositorio.semearMovimentacao({
        produtoId: racao.id,
        tipo: "ENTRADA",
        quantidade: "10.000",
      });
      repositorio.semearMovimentacao({
        produtoId: racao.id,
        tipo: "SAIDA",
        quantidade: "2.000",
      });
      repositorio.semearMovimentacao({
        produtoId: brinquedo.id,
        tipo: "ENTRADA",
        quantidade: "3.000",
      });
    });

    it("filtra por busca, categoria, ativo e estoque", async () => {
      expect((await listar.executar({ busca: "shampoo" })).meta.total).toBe(1);
      expect(
        (await listar.executar({ busca: "rac-1" })).itens[0]?.nome,
      ).toBe("Ração");
      expect(
        (await listar.executar({ categoriaId: 1 })).meta.total,
      ).toBe(2);

      const comEstoque = await listar.executar({ estoque: "COM_ESTOQUE" });
      expect(comEstoque.itens.map((p) => p.nome)).toEqual([
        "Brinquedo",
        "Ração",
      ]);
      const semEstoque = await listar.executar({ estoque: "SEM_ESTOQUE" });
      expect(semEstoque.itens.map((p) => p.nome)).toEqual(["Higiene"]);
      const abaixoMinimo = await listar.executar({
        estoque: "ABAIXO_MINIMO",
      });
      expect(abaixoMinimo.itens.map((p) => p.nome)).toEqual(["Brinquedo"]);

      const inativos = await listar.executar({ ativo: false });
      expect(inativos.meta.total).toBe(0);
    });

    it("ordena por preço com desempate por id e pagina com meta", async () => {
      const porPreco = await listar.executar({ ordenarPor: "precoVenda" });
      expect(porPreco.itens.map((p) => p.nome)).toEqual([
        "Brinquedo",
        "Higiene",
        "Ração",
      ]);

      const pagina = await listar.executar({
        ordenarPor: "precoVenda",
        ordem: "desc",
        page: 2,
        limit: 2,
      });
      expect(pagina.itens.map((p) => p.nome)).toEqual(["Brinquedo"]);
      expect(pagina.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it("rejeita paginação e categoriaId inválidos", async () => {
      await expect(listar.executar({ page: 0 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(listar.executar({ limit: 101 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(
        listar.executar({ categoriaId: 0 }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("ListarMovimentacoesProduto", () => {
    it("filtra período/tipo, ordena por data e id decrescentes e pagina", async () => {
      const produto = await criar.executar(entrada());
      const dia = (d: string) => new Date(`2026-01-${d}T12:00:00.000Z`);

      repositorio.semearMovimentacao({
        produtoId: produto.id,
        tipo: "ENTRADA",
        quantidade: "10.000",
        dataHora: dia("10"),
      });
      repositorio.semearMovimentacao({
        produtoId: produto.id,
        tipo: "SAIDA",
        quantidade: "2.000",
        dataHora: dia("11"),
      });
      repositorio.semearMovimentacao({
        produtoId: produto.id,
        tipo: "AJUSTE_ENTRADA",
        quantidade: "1.000",
        motivo: "Inventário",
        dataHora: dia("12"),
      });

      const todas = await listarMovimentacoes.executar(produto.id);
      expect(todas.meta.total).toBe(3);
      expect(todas.itens.map((m) => m.tipo)).toEqual([
        "AJUSTE_ENTRADA",
        "SAIDA",
        "ENTRADA",
      ]);

      const porTipo = await listarMovimentacoes.executar(produto.id, {
        tipo: "SAIDA",
      });
      expect(porTipo.itens.map((m) => m.quantidade)).toEqual(["2.000"]);

      const porPeriodo = await listarMovimentacoes.executar(produto.id, {
        de: "2026-01-11T00:00:00.000Z",
        ate: "2026-01-11T23:59:59.999Z",
      });
      expect(porPeriodo.itens.map((m) => m.tipo)).toEqual(["SAIDA"]);

      const pagina = await listarMovimentacoes.executar(produto.id, {
        page: 2,
        limit: 2,
      });
      expect(pagina.itens.map((m) => m.tipo)).toEqual(["ENTRADA"]);
      expect(pagina.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it("devolve lista vazia para produto sem movimentações", async () => {
      const produto = await criar.executar(entrada());
      const saida = await listarMovimentacoes.executar(produto.id);
      expect(saida).toEqual({
        itens: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });
    });

    it("lança 404 para produto inexistente e rejeita período invertido", async () => {
      await expect(listarMovimentacoes.executar(99)).rejects.toThrow(
        /não encontrado/i,
      );
      const produto = await criar.executar(entrada());
      await expect(
        listarMovimentacoes.executar(produto.id, {
          de: "2026-02-01T00:00:00.000Z",
          ate: "2026-01-01T00:00:00.000Z",
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });
});
