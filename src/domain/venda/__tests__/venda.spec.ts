import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import { MotivoInvalidoError } from "../../shared";
import { Quantidade } from "../../produto/quantidade";
import { QuantidadeInvalidaError } from "../../produto/errors";
import { Produto } from "../../produto/produto";
import { Servico } from "../../servico/servico";
import {
  DescontoVendaInvalidoError,
  ItemVenda,
  ItemVendaInvalidoError,
  ItemVendaProdutoOuServicoError,
  STATUS_VENDA_VALIDOS,
  TransicaoStatusVendaInvalidaError,
  Venda,
  VendaCanceladaNaoPodeSerFinalizadaError,
  VendaConcluidaNaoPodeSerCanceladaError,
  VendaJaCanceladaError,
  VendaJaConcluidaError,
  VendaSemItensError,
  ehStatusVenda,
  transicaoVendaPermitida,
} from "../index";
import type { VendaCriacaoProps } from "../venda";

function itemProduto(
  produtoId = "p1",
  quantidade = 2,
  precoUnitario = 10,
  desconto = 0,
): ItemVenda {
  return ItemVenda.criar({
    produtoId,
    descricao: "Ração",
    quantidade: Quantidade.criar(quantidade, "UNIDADE"),
    precoUnitario,
    desconto,
  });
}

function itemServico(): ItemVenda {
  return ItemVenda.criar({
    servicoId: "s1",
    descricao: "Banho",
    quantidade: Quantidade.criar(1, "UNIDADE"),
    precoUnitario: 50,
  });
}

function umaVenda(props: Partial<VendaCriacaoProps> = {}): Venda {
  return Venda.criar({
    id: "v1",
    dataVenda: AGORA,
    itens: [itemProduto()],
    ...props,
  });
}

describe("ItemVenda", () => {
  it("deve criar item de produto quando somente o produto é informado", () => {
    const item = itemProduto("p1", 2, 10, 2);

    expect(item.produtoId).toBe("p1");
    expect(item.servicoId).toBeNull();
    expect(item.subtotal.valor).toBe(18);
    expect(item.unidade).toBe("UNIDADE");
    expect(Object.isFrozen(item)).toBe(true);
  });

  it("deve criar item de serviço quando somente o serviço é informado", () => {
    const item = itemServico();

    expect(item.produtoId).toBeNull();
    expect(item.servicoId).toBe("s1");
    expect(item.subtotal.valor).toBe(50);
  });

  it("deve lançar ItemVendaProdutoOuServicoError quando informa produto e serviço", () => {
    expect(() =>
      ItemVenda.criar({
        produtoId: "p1",
        servicoId: "s1",
        descricao: "Misto",
        quantidade: Quantidade.criar(1, "UNIDADE"),
        precoUnitario: 10,
      }),
    ).toThrow(ItemVendaProdutoOuServicoError);
  });

  it("deve lançar ItemVendaProdutoOuServicoError quando não informa produto nem serviço", () => {
    expect(() =>
      ItemVenda.criar({
        descricao: "Sem origem",
        quantidade: Quantidade.criar(1, "UNIDADE"),
        precoUnitario: 10,
      }),
    ).toThrow(ItemVendaProdutoOuServicoError);
  });

  it("deve lançar QuantidadeInvalidaError quando a quantidade não é positiva", () => {
    expect(() =>
      ItemVenda.criar({
        produtoId: "p1",
        descricao: "Ração",
        quantidade: Quantidade.reconstituir(0, "UNIDADE"),
        precoUnitario: 10,
      }),
    ).toThrow(QuantidadeInvalidaError);
  });

  it("deve lançar ItemVendaInvalidoError quando o preço unitário é negativo", () => {
    expect(() =>
      ItemVenda.criar({
        produtoId: "p1",
        descricao: "Ração",
        quantidade: Quantidade.criar(1, "UNIDADE"),
        precoUnitario: -1,
      }),
    ).toThrow(ItemVendaInvalidoError);
  });

  it("deve lançar DescontoVendaInvalidoError quando o desconto excede a linha", () => {
    expect(() => itemProduto("p1", 1, 10, 11)).toThrow(
      DescontoVendaInvalidoError,
    );
  });
});

describe("Venda", () => {
  it("deve criar venda aberta quando os itens são válidos", () => {
    const venda = umaVenda({
      itens: [itemProduto("p1", 2, 10), itemServico()],
      desconto: 5,
    });

    expect(venda.status).toBe("ABERTA");
    expect(venda.itens).toHaveLength(2);
    expect(venda.subtotal.valor).toBe(70);
    expect(venda.valorTotal.valor).toBe(65);
    expect(venda.canceladaEm).toBeNull();
  });

  it("deve lançar VendaSemItensError quando não possui itens", () => {
    expect(() => umaVenda({ itens: [] })).toThrow(VendaSemItensError);
  });

  it("deve lançar DescontoVendaInvalidoError quando o desconto supera o subtotal", () => {
    expect(() => umaVenda({ desconto: 21 })).toThrow(
      DescontoVendaInvalidoError,
    );
  });

  it("deve preservar o preço histórico quando o catálogo é reajustado", () => {
    const produto = Produto.criar({
      id: "p1",
      nome: "Ração",
      unidade: "UNIDADE",
      precoCusto: 5,
      precoVenda: 10,
      criadoEm: AGORA,
    });
    const servico = Servico.criar({
      id: "s1",
      nome: "Banho",
      descricao: "Banho completo",
      preco: 50,
      duracaoMinutos: 60,
      criadoEm: AGORA,
    });
    const item = ItemVenda.criar({
      produtoId: produto.id,
      descricao: produto.nome,
      quantidade: Quantidade.criar(1, "UNIDADE"),
      precoUnitario: produto.precoVenda.valor,
    });
    const venda = umaVenda({ itens: [item] });

    produto.alterarPrecos({ precoVenda: 99 }, AGORA);
    servico.alterarPreco(99, AGORA);

    expect(venda.itens[0].precoUnitario.valor).toBe(10);
    expect(produto.precoVenda.valor).toBe(99);
  });

  it("deve finalizar venda aberta quando recebe data", () => {
    const venda = umaVenda();

    venda.finalizar(AGORA);

    expect(venda.status).toBe("CONCLUIDA");
    expect(venda.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar VendaCanceladaNaoPodeSerFinalizadaError quando finaliza cancelada", () => {
    const venda = umaVenda();
    venda.cancelar(AGORA, "Cliente desistiu");

    expect(() => venda.finalizar(AGORA)).toThrow(
      VendaCanceladaNaoPodeSerFinalizadaError,
    );
  });

  it("deve lançar VendaJaConcluidaError quando finaliza duas vezes", () => {
    const venda = umaVenda();
    venda.finalizar(AGORA);

    expect(() => venda.finalizar(AGORA)).toThrow(VendaJaConcluidaError);
  });

  it("deve lançar VendaConcluidaNaoPodeSerCanceladaError quando cancela concluída", () => {
    const venda = umaVenda();
    venda.finalizar(AGORA);

    expect(() => venda.cancelar(AGORA, "Tarde demais")).toThrow(
      VendaConcluidaNaoPodeSerCanceladaError,
    );
  });

  it("deve cancelar venda aberta e preservar itens", () => {
    const venda = umaVenda({ itens: [itemProduto()], desconto: 2 });
    const total = venda.valorTotal.valor;

    venda.cancelar(AGORA, "Cliente desistiu");

    expect(venda.status).toBe("CANCELADA");
    expect(venda.canceladaEm).toEqual(AGORA);
    expect(venda.motivoCancelamento).toBe("Cliente desistiu");
    expect(venda.itens).toHaveLength(1);
    expect(venda.valorTotal.valor).toBe(total);
  });

  it("deve manter venda aberta quando o cancelamento é rejeitado por motivo curto", () => {
    const venda = umaVenda();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => venda.cancelar(depois, "ab")).toThrow(MotivoInvalidoError);
    expect(venda.status).toBe("ABERTA");
    expect(venda.canceladaEm).toBeNull();
    expect(venda.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar VendaJaCanceladaError quando cancela duas vezes", () => {
    const venda = umaVenda();
    venda.cancelar(AGORA, "Cliente desistiu");

    expect(() => venda.cancelar(AGORA, "Outro motivo")).toThrow(
      VendaJaCanceladaError,
    );
  });

  it("deve respeitar as transições e a guarda de status", () => {
    expect(transicaoVendaPermitida("ABERTA", "CONCLUIDA")).toBe(true);
    expect(transicaoVendaPermitida("ABERTA", "CANCELADA")).toBe(true);
    expect(transicaoVendaPermitida("CONCLUIDA", "CANCELADA")).toBe(false);
    expect(transicaoVendaPermitida("CANCELADA", "CONCLUIDA")).toBe(false);
    expect(ehStatusVenda("ABERTA")).toBe(true);
    expect(ehStatusVenda("PAGA")).toBe(false);
    expect(STATUS_VENDA_VALIDOS).toHaveLength(3);
  });

  it("deve congelar itens quando criada", () => {
    const itens = umaVenda().itens;

    expect(Object.isFrozen(itens)).toBe(true);
    expect(() => {
      (itens as unknown as unknown[]).push("invasor");
    }).toThrow(TypeError);
  });

  it("deve reconstituir venda sem reexecutar regras de criação", () => {
    const venda = Venda.reconstituir({
      id: "v9",
      numero: null,
      dataVenda: AGORA,
      status: "CANCELADA",
      clienteId: null,
      funcionarioId: null,
      itens: [itemProduto()],
      subtotal: 0,
      desconto: 0,
      valorTotal: 0,
      observacoes: null,
      canceladaEm: AGORA,
      motivoCancelamento: "Bloqueio",
      atualizadoEm: AGORA,
    });

    expect(venda.status).toBe("CANCELADA");
    expect(venda.subtotal.valor).toBe(0);
    expect(venda.itens).toHaveLength(1);
  });
});
