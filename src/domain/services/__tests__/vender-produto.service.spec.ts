import { describe, expect, it } from "vitest";
import {
  AGORA,
  FakeProdutoRepository,
  RelogioFixo,
} from "../../__tests__/fakes";
import {
  ProdutoInativoError,
  ProdutoNaoEncontradoError,
  QuantidadeInvalidaError,
} from "../../produto";
import { Produto } from "../../produto/produto";
import { VenderProdutoService } from "../../services";
import type { UnidadeMedida } from "../../produto/unidade-medida";

const RELOGIO = new RelogioFixo(AGORA);

function umProduto(
  id = "p1",
  unidade: UnidadeMedida = "QUILOGRAMA",
  ativo = true,
): Produto {
  const produto = Produto.criar({
    id,
    nome: `Produto ${id}`,
    unidade,
    precoCusto: 10,
    precoVenda: 20,
    criadoEm: AGORA,
  });
  if (!ativo) produto.desativar(AGORA, "Fora de linha");
  return produto;
}

function criarServico(
  produtos = new FakeProdutoRepository(umProduto()),
): VenderProdutoService {
  return new VenderProdutoService(produtos, RELOGIO);
}

describe("VenderProdutoService", () => {
  it("deve preparar item de venda quando produto está ativo", async () => {
    const item = await criarServico().executar({
      produtoId: "p1",
      quantidade: 2.5,
    });

    expect(item.produtoId).toBe("p1");
    expect(item.quantidade.valor).toBe(2.5);
    expect(item.precoUnitario.valor).toBe(20);
    expect(item.dataVenda).toEqual(AGORA);
  });

  it("deve lançar ProdutoInativoError quando o produto está inativo", async () => {
    const produtos = new FakeProdutoRepository(umProduto("p1", "QUILOGRAMA", false));

    await expect(
      criarServico(produtos).executar({ produtoId: "p1", quantidade: 1 }),
    ).rejects.toBeInstanceOf(ProdutoInativoError);
  });

  it("deve lançar QuantidadeInvalidaError quando a quantidade não respeita a unidade", async () => {
    const produtos = new FakeProdutoRepository(umProduto("p1", "UNIDADE"));

    await expect(
      criarServico(produtos).executar({ produtoId: "p1", quantidade: 1.5 }),
    ).rejects.toBeInstanceOf(QuantidadeInvalidaError);
  });

  it("deve lançar ProdutoNaoEncontradoError quando o produto não existe", async () => {
    await expect(
      criarServico(new FakeProdutoRepository()).executar({
        produtoId: "p9",
        quantidade: 1,
      }),
    ).rejects.toBeInstanceOf(ProdutoNaoEncontradoError);
  });

  it("deve preservar o preço do item depois de reajuste no produto", async () => {
    const produto = umProduto();
    const produtos = new FakeProdutoRepository(produto);
    const item = await criarServico(produtos).executar({
      produtoId: "p1",
      quantidade: 1,
    });

    produto.alterarPrecos({ precoVenda: 35 }, AGORA);

    expect(item.precoUnitario.valor).toBe(20);
    expect(produto.precoVenda.valor).toBe(35);
  });
});
