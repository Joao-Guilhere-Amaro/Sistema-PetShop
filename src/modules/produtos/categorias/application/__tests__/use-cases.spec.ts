import { beforeEach, describe, expect, it } from "vitest";

import { AGORA } from "../../../../../domain/__tests__/tempo";
import type { Clock } from "../../../../../domain/shared/clock";
import {
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../../../../domain/shared/errors";
import { CategoriaProdutoNomeDuplicadoError } from "../../domain/errors";
import { CategoriaProdutoRepositorioEmMemoria } from "./categoria-produto-repositorio-em-memoria";
import {
  AtualizarCategoriaProduto,
  BuscarCategoriaProduto,
  CriarCategoriaProduto,
  ListarCategoriasProdutos,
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

describe("Categorias — use cases", () => {
  let repositorio: CategoriaProdutoRepositorioEmMemoria;
  let criar: CriarCategoriaProduto;
  let buscar: BuscarCategoriaProduto;
  let listar: ListarCategoriasProdutos;
  let atualizar: AtualizarCategoriaProduto;

  beforeEach(() => {
    repositorio = new CategoriaProdutoRepositorioEmMemoria(
      new RelogioSequencial(AGORA),
    );
    criar = new CriarCategoriaProduto(repositorio);
    buscar = new BuscarCategoriaProduto(repositorio);
    listar = new ListarCategoriasProdutos(repositorio);
    atualizar = new AtualizarCategoriaProduto(repositorio);
  });

  describe("CriarCategoriaProduto", () => {
    it("cria ativa, normaliza nome/descrição e preenche timestamps", async () => {
      const saida = await criar.executar({
        nome: "  Rações  ",
        descricao: "  Alimentos secos e úmidos.  ",
      });

      expect(saida).toMatchObject({
        id: 1,
        nome: "Rações",
        descricao: "Alimentos secos e úmidos.",
        ativo: true,
      });
      expect(saida.createdAt).toBe(AGORA.toISOString());
      expect(saida.updatedAt).toBe(AGORA.toISOString());
    });

    it("trata descrição vazia como null", async () => {
      const saida = await criar.executar({ nome: "Brinquedos", descricao: "  " });
      expect(saida.descricao).toBeNull();
    });

    it("rejeita nome fora de 2..120", async () => {
      await expect(criar.executar({ nome: "A" })).rejects.toBeInstanceOf(
        NomeInvalidoError,
      );
      await expect(
        criar.executar({ nome: "A".repeat(121) }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
    });

    it("rejeita nome duplicado, inclusive entre inativas", async () => {
      const primeira = await criar.executar({ nome: "Rações" });
      await atualizar.executar(primeira.id, { ativo: false });

      await expect(criar.executar({ nome: "rações" })).rejects.toBeInstanceOf(
        CategoriaProdutoNomeDuplicadoError,
      );
    });
  });

  describe("BuscarCategoriaProduto", () => {
    it("devolve a categoria pelo id", async () => {
      const criada = await criar.executar({ nome: "Rações" });
      const saida = await buscar.executar(criada.id);
      expect(saida).toEqual(criada);
    });

    it("lança 404 quando não existe", async () => {
      await expect(buscar.executar(99)).rejects.toThrow(/não encontrada/i);
    });

    it("rejeita id inválido", async () => {
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("AtualizarCategoriaProduto", () => {
    it("altera nome, descrição e situação", async () => {
      const criada = await criar.executar({
        nome: "Rações",
        descricao: "Antiga",
      });

      const alterada = await atualizar.executar(criada.id, {
        nome: "Alimentos",
        descricao: "Nova descrição",
        ativo: false,
      });

      expect(alterada).toMatchObject({
        nome: "Alimentos",
        descricao: "Nova descrição",
        ativo: false,
      });
      expect(alterada.updatedAt > criada.updatedAt).toBe(true);
    });

    it("limpa descrição com null e preserva campos omitidos", async () => {
      const criada = await criar.executar({
        nome: "Rações",
        descricao: "Antiga",
      });

      const alterada = await atualizar.executar(criada.id, { descricao: null });
      expect(alterada.nome).toBe("Rações");
      expect(alterada.descricao).toBeNull();
    });

    it("rejeita nome duplicado de outra categoria e permite manter o próprio", async () => {
      const primeira = await criar.executar({ nome: "Rações" });
      await criar.executar({ nome: "Brinquedos" });

      await expect(
        atualizar.executar(primeira.id, { nome: "brinquedos" }),
      ).rejects.toBeInstanceOf(CategoriaProdutoNomeDuplicadoError);

      const mesma = await atualizar.executar(primeira.id, {
        nome: "rações",
        descricao: "Mantida",
      });
      expect(mesma.nome).toBe("rações");
    });

    it("rejeita corpo vazio, id inválido, nome inválido e categoria inexistente", async () => {
      await expect(atualizar.executar(1, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(atualizar.executar(0, { nome: "Rações" })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(
        atualizar.executar(1, { nome: "A" }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
      await expect(
        atualizar.executar(99, { nome: "Rações" }),
      ).rejects.toThrow(/não encontrada/i);
    });
  });

  describe("ListarCategoriasProdutos", () => {
    beforeEach(async () => {
      await criar.executar({ nome: "Rações", descricao: "Alimentos" });
      await criar.executar({ nome: "Brinquedos", descricao: "Brinquedos para pets" });
      await criar.executar({ nome: "Higiene", descricao: "Shampoo e acessórios" });
    });

    it("ordena por nome crescente por padrão e pagina com total", async () => {
      const primeira = await listar.executar();
      expect(primeira.itens.map((c) => c.nome)).toEqual([
        "Brinquedos",
        "Higiene",
        "Rações",
      ]);
      expect(primeira.meta).toEqual({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });

      const segunda = await listar.executar({ page: 2, limit: 2 });
      expect(segunda.itens.map((c) => c.nome)).toEqual(["Rações"]);
      expect(segunda.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it("busca por nome e descrição sem diferenciar caixa e filtra por ativo", async () => {
      const porNome = await listar.executar({ busca: "RAÇÕES" });
      expect(porNome.itens.map((c) => c.nome)).toEqual(["Rações"]);

      const porDescricao = await listar.executar({ busca: "shampoo" });
      expect(porDescricao.itens.map((c) => c.nome)).toEqual(["Higiene"]);

      const ativas = await listar.executar({ ativo: true });
      expect(ativas.meta.total).toBe(3);
      const inativas = await listar.executar({ ativo: false });
      expect(inativas.meta.total).toBe(0);
    });

    it("ordena por createdAt com desempate por id e rejeita faixas inválidas", async () => {
      const desc = await listar.executar({ ordenarPor: "createdAt", ordem: "desc" });
      expect(desc.itens.map((c) => c.nome)).toEqual([
        "Higiene",
        "Brinquedos",
        "Rações",
      ]);

      await expect(listar.executar({ page: 0 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(listar.executar({ limit: 101 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });
});
