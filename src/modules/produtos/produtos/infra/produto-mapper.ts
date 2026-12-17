import type { MovimentacaoEstoqueData } from "../../domain/movimentacao-estoque.entity";
import type { ProdutoData } from "../../domain/produto.entity";
import type {
  ProdutoAtualizacao,
  ProdutoCriacao,
} from "../application/ports/produto-repository";
import type { MovimentacaoEstoque, Produto } from "../domain/produto";

/** Linha escalar de `Produto` como sai do Prisma (sem relações). */
export type ProdutoLinha = ProdutoData;

/** Linha escalar de `MovimentacaoEstoque` como sai do Prisma. */
export type MovimentacaoLinha = MovimentacaoEstoqueData;

/** Converte a linha do banco na entidade de domínio do módulo. */
export function paraEntidade(linha: ProdutoLinha): Produto {
  return linha;
}

/** Converte a linha de movimentação na entidade de domínio do módulo. */
export function paraEntidadeMovimentacao(
  linha: MovimentacaoLinha,
): MovimentacaoEstoque {
  return linha;
}

/** Dados de criação no formato aceito pelo `create` do Prisma. */
export function paraCriacao(dados: ProdutoCriacao) {
  return {
    nome: dados.nome,
    descricao: dados.descricao,
    sku: dados.sku,
    codigoBarras: dados.codigoBarras,
    unidade: dados.unidade,
    precoCusto: dados.precoCusto as Produto["precoCusto"],
    precoVenda: dados.precoVenda as Produto["precoVenda"],
    estoqueMinimo: dados.estoqueMinimo as Produto["estoqueMinimo"],
    ativo: dados.ativo,
    categoriaId: dados.categoriaId,
    fornecedorId: dados.fornecedorId,
  };
}

/** Campos presentes da alteração no formato aceito pelo `update` do Prisma. */
export function paraAtualizacao(dados: ProdutoAtualizacao): Partial<Produto> {
  const resultado: Partial<Produto> = {};

  if (dados.nome !== undefined) resultado.nome = dados.nome;
  if (dados.descricao !== undefined) resultado.descricao = dados.descricao;
  if (dados.sku !== undefined) resultado.sku = dados.sku;
  if (dados.codigoBarras !== undefined) {
    resultado.codigoBarras = dados.codigoBarras;
  }
  if (dados.precoCusto !== undefined) {
    resultado.precoCusto = dados.precoCusto as Produto["precoCusto"];
  }
  if (dados.precoVenda !== undefined) {
    resultado.precoVenda = dados.precoVenda as Produto["precoVenda"];
  }
  if (dados.estoqueMinimo !== undefined) {
    resultado.estoqueMinimo =
      dados.estoqueMinimo as Produto["estoqueMinimo"];
  }
  if (dados.categoriaId !== undefined) {
    resultado.categoriaId = dados.categoriaId;
  }
  if (dados.fornecedorId !== undefined) {
    resultado.fornecedorId = dados.fornecedorId;
  }

  return resultado;
}
