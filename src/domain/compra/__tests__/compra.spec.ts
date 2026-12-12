import { describe, expect, it } from "vitest";
import {
  AGORA,
  FakeCompraRepository,
  FakeFornecedorRepository,
  FakeProdutoRepository,
  GeradorIdSequencial,
  RelogioFixo,
} from "../../__tests__/fakes";
import { Fornecedor } from "../../fornecedor/fornecedor";
import {
  FornecedorInativoError,
  FornecedorNaoEncontradoError,
} from "../../fornecedor/errors";
import { Produto } from "../../produto/produto";
import { Quantidade } from "../../produto/quantidade";
import {
  ProdutoNaoEncontradoError,
  QuantidadeInvalidaError,
} from "../../produto/errors";
import type { UnidadeMedida } from "../../produto/unidade-medida";
import {
  Compra,
  CompraCanceladaNaoPodeSerRecebidaError,
  CompraJaCanceladaError,
  CompraJaRecebidaError,
  CompraRecebidaNaoPodeSerCanceladaError,
  CompraSemFornecedorError,
  CompraSemItensError,
  DataRecebimentoInvalidaError,
  DescontoCompraInvalidoError,
  ItemCompra,
  ItemCompraInvalidoError,
  STATUS_COMPRA_VALIDOS,
  ehStatusCompra,
  transicaoCompraPermitida,
} from "../index";
import type { CompraCriacaoProps } from "../compra";
import { CriarCompraService } from "../../services";

const RELOGIO = new RelogioFixo(AGORA);

function umItem(
  produtoId = "p1",
  quantidade = 2,
  custoUnitario = 10,
  unidade: UnidadeMedida = "UNIDADE",
): ItemCompra {
  return ItemCompra.criar({
    produtoId,
    quantidade: Quantidade.criar(quantidade, unidade),
    custoUnitario,
  });
}

function umaCompra(props: Partial<CompraCriacaoProps> = {}): Compra {
  return Compra.criar({
    id: "c1",
    fornecedorId: "f1",
    dataCompra: AGORA,
    itens: [umItem()],
    ...props,
  });
}

function umFornecedor(id = "f1", ativo = true): Fornecedor {
  const fornecedor = Fornecedor.criar({
    id,
    razaoSocial: `Fornecedor ${id}`,
    cnpj: "11222333000181",
    criadoEm: AGORA,
  });
  if (!ativo) fornecedor.desativar(AGORA, "Suspenso");
  return fornecedor;
}

function umProduto(id = "p1", unidade: UnidadeMedida = "UNIDADE"): Produto {
  return Produto.criar({
    id,
    nome: `Produto ${id}`,
    unidade,
    precoCusto: 10,
    precoVenda: 20,
    criadoEm: AGORA,
  });
}

describe("ItemCompra", () => {
  it("deve congelar quantidade e custo e calcular o subtotal", () => {
    const item = umItem("p1", 2, 10);

    expect(item.produtoId).toBe("p1");
    expect(item.quantidade.valor).toBe(2);
    expect(item.custoUnitario.valor).toBe(10);
    expect(item.subtotal.valor).toBe(20);
    expect(Object.isFrozen(item)).toBe(true);
  });

  it("deve lançar QuantidadeInvalidaError quando a quantidade não é positiva", () => {
    expect(() =>
      ItemCompra.criar({
        produtoId: "p1",
        quantidade: Quantidade.reconstituir(0, "UNIDADE"),
        custoUnitario: 10,
      }),
    ).toThrow(QuantidadeInvalidaError);
  });

  it("deve lançar ItemCompraInvalidoError quando o custo é negativo", () => {
    expect(() => umItem("p1", 1, -1)).toThrow(ItemCompraInvalidoError);
  });

  it("deve reconstituir item sem reexecutar regra de quantidade", () => {
    const item = ItemCompra.reconstituir({
      produtoId: "p1",
      quantidade: Quantidade.reconstituir(0, "UNIDADE"),
      custoUnitario: 10,
    });

    expect(item.quantidade.valor).toBe(0);
    expect(item.subtotal.valor).toBe(0);
  });
});

describe("Compra", () => {
  it("deve criar compra pendente e calcular total com desconto e acréscimo", () => {
    const compra = umaCompra({
      itens: [umItem("p1", 2, 10), umItem("p2", 3, 5)],
      desconto: 5,
      acrescimo: 2,
    });

    expect(compra.status).toBe("PENDENTE");
    expect(compra.itens).toHaveLength(2);
    expect(compra.subtotal.valor).toBe(35);
    expect(compra.desconto.valor).toBe(5);
    expect(compra.acrescimo.valor).toBe(2);
    expect(compra.valorTotal.valor).toBe(32);
  });

  it("deve lançar CompraSemFornecedorError quando o fornecedor está ausente", () => {
    expect(() => umaCompra({ fornecedorId: " " })).toThrow(
      CompraSemFornecedorError,
    );
  });

  it("deve lançar CompraSemItensError quando não há itens", () => {
    expect(() => umaCompra({ itens: [] })).toThrow(CompraSemItensError);
  });

  it("deve lançar DescontoCompraInvalidoError quando o desconto supera o subtotal", () => {
    expect(() => umaCompra({ desconto: 25 })).toThrow(
      DescontoCompraInvalidoError,
    );
  });

  it("deve receber compra pendente quando a data é válida", () => {
    const compra = umaCompra();

    compra.receber(AGORA);

    expect(compra.status).toBe("RECEBIDA");
    expect(compra.dataRecebimento).toEqual(AGORA);
    expect(compra.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar DataRecebimentoInvalidaError quando recebe antes da compra", () => {
    const compra = umaCompra();

    expect(() =>
      compra.receber(new Date(AGORA.getTime() - 1)),
    ).toThrow(DataRecebimentoInvalidaError);
  });

  it("deve lançar CompraCanceladaNaoPodeSerRecebidaError quando cancela e tenta receber", () => {
    const compra = umaCompra();
    compra.cancelar(AGORA);

    expect(compra.status).toBe("CANCELADA");
    expect(() => compra.receber(AGORA)).toThrow(
      CompraCanceladaNaoPodeSerRecebidaError,
    );
  });

  it("deve lançar CompraJaRecebidaError quando recebe duas vezes", () => {
    const compra = umaCompra();
    compra.receber(AGORA);

    expect(() => compra.receber(AGORA)).toThrow(CompraJaRecebidaError);
  });

  it("deve lançar CompraRecebidaNaoPodeSerCanceladaError quando cancela recebida", () => {
    const compra = umaCompra();
    compra.receber(AGORA);

    expect(() => compra.cancelar(AGORA)).toThrow(
      CompraRecebidaNaoPodeSerCanceladaError,
    );
  });

  it("deve lançar CompraJaCanceladaError quando cancela duas vezes", () => {
    const compra = umaCompra();
    compra.cancelar(AGORA);

    expect(() => compra.cancelar(AGORA)).toThrow(CompraJaCanceladaError);
  });

  it("deve preservar itens e valores quando a compra é cancelada", () => {
    const compra = umaCompra({ desconto: 2 });
    const total = compra.valorTotal.valor;

    compra.cancelar(AGORA);

    expect(compra.status).toBe("CANCELADA");
    expect(compra.itens).toHaveLength(1);
    expect(compra.valorTotal.valor).toBe(total);
  });

  it("deve respeitar a matriz de transições de status", () => {
    expect(transicaoCompraPermitida("PENDENTE", "RECEBIDA")).toBe(true);
    expect(transicaoCompraPermitida("PENDENTE", "CANCELADA")).toBe(true);
    expect(transicaoCompraPermitida("RECEBIDA", "CANCELADA")).toBe(false);
    expect(transicaoCompraPermitida("CANCELADA", "RECEBIDA")).toBe(false);
    expect(transicaoCompraPermitida("RECEBIDA", "PENDENTE")).toBe(false);
    expect(ehStatusCompra("CANCELADA")).toBe(true);
    expect(ehStatusCompra("ABERTA")).toBe(false);
    expect(STATUS_COMPRA_VALIDOS).toHaveLength(3);
  });

  it("deve congelar a coleção de itens quando criada", () => {
    const compra = umaCompra();
    const itens = compra.itens;

    expect(Object.isFrozen(itens)).toBe(true);
    expect(() => {
      (itens as unknown as unknown[]).push("invasor");
    }).toThrow(TypeError);
  });

  it("deve reconstituir compra sem reexecutar regras de criação", () => {
    const compra = Compra.reconstituir({
      id: "c9",
      fornecedorId: "f9",
      numero: null,
      dataCompra: AGORA,
      dataRecebimento: null,
      status: "RECEBIDA",
      itens: [umItem()],
      subtotal: 0,
      desconto: 0,
      acrescimo: 0,
      valorTotal: 0,
      observacoes: null,
      usuarioId: null,
      atualizadoEm: AGORA,
    });

    expect(compra.status).toBe("RECEBIDA");
    expect(compra.subtotal.valor).toBe(0);
    expect(compra.itens).toHaveLength(1);
  });
});

describe("CriarCompraService", () => {
  function criarServico(overrides: {
    fornecedores?: FakeFornecedorRepository;
    produtos?: FakeProdutoRepository;
    compras?: FakeCompraRepository;
  } = {}): CriarCompraService {
    return new CriarCompraService(
      overrides.fornecedores ?? new FakeFornecedorRepository(umFornecedor()),
      overrides.produtos ??
        new FakeProdutoRepository(umProduto("p1"), umProduto("p2", "QUILOGRAMA")),
      overrides.compras ?? new FakeCompraRepository(),
      new GeradorIdSequencial("compra"),
      RELOGIO,
    );
  }

  it("deve criar compra quando fornecedor e produtos estão aptos", async () => {
    const compras = new FakeCompraRepository();
    const service = criarServico({ compras });

    const compra = await service.executar({
      fornecedorId: "f1",
      numero: "NF-1",
      itens: [
        { produtoId: "p1", quantidade: 2, custoUnitario: 10 },
        { produtoId: "p2", quantidade: 1.5, custoUnitario: 4 },
      ],
      desconto: 2,
      acrescimo: 1,
    });

    expect(compra.id).toBe("compra-1");
    expect(compra.subtotal.valor).toBe(26);
    expect(compra.valorTotal.valor).toBe(25);
    expect(compras.salvamentos).toBe(1);
  });

  it("deve lançar FornecedorInativoError quando o fornecedor está inativo", async () => {
    const service = criarServico({
      fornecedores: new FakeFornecedorRepository(umFornecedor("f1", false)),
    });

    await expect(
      service.executar({
        fornecedorId: "f1",
        itens: [{ produtoId: "p1", quantidade: 1, custoUnitario: 10 }],
      }),
    ).rejects.toBeInstanceOf(FornecedorInativoError);
  });

  it("deve lançar CompraSemItensError quando não informa itens", async () => {
    await expect(
      criarServico().executar({ fornecedorId: "f1", itens: [] }),
    ).rejects.toBeInstanceOf(CompraSemItensError);
  });

  it("deve lançar QuantidadeInvalidaError quando a quantidade não respeita a unidade", async () => {
    await expect(
      criarServico().executar({
        fornecedorId: "f1",
        itens: [{ produtoId: "p1", quantidade: 1.5, custoUnitario: 10 }],
      }),
    ).rejects.toBeInstanceOf(QuantidadeInvalidaError);
  });

  it("deve lançar ItemCompraInvalidoError quando o custo é negativo", async () => {
    await expect(
      criarServico().executar({
        fornecedorId: "f1",
        itens: [{ produtoId: "p1", quantidade: 1, custoUnitario: -1 }],
      }),
    ).rejects.toBeInstanceOf(ItemCompraInvalidoError);
  });

  it("deve lançar ProdutoNaoEncontradoError quando o produto não existe", async () => {
    await expect(
      criarServico().executar({
        fornecedorId: "f1",
        itens: [{ produtoId: "p9", quantidade: 1, custoUnitario: 10 }],
      }),
    ).rejects.toBeInstanceOf(ProdutoNaoEncontradoError);
  });

  it("deve lançar FornecedorNaoEncontradoError quando o fornecedor não existe", async () => {
    await expect(
      criarServico({
        fornecedores: new FakeFornecedorRepository(),
      }).executar({
        fornecedorId: "f9",
        itens: [{ produtoId: "p1", quantidade: 1, custoUnitario: 10 }],
      }),
    ).rejects.toBeInstanceOf(FornecedorNaoEncontradoError);
  });

  it("deve preservar compra histórica quando o fornecedor é desativado", async () => {
    const fornecedor = umFornecedor();
    const fornecedores = new FakeFornecedorRepository(fornecedor);
    const compra = await criarServico({ fornecedores }).executar({
      fornecedorId: "f1",
      itens: [{ produtoId: "p1", quantidade: 1, custoUnitario: 10 }],
    });
    const total = compra.valorTotal.valor;

    fornecedor.desativar(AGORA, "Suspenso");

    expect(compra.fornecedorId).toBe("f1");
    expect(compra.valorTotal.valor).toBe(total);
    expect(fornecedor.razaoSocial).toContain("Fornecedor");
  });
});
