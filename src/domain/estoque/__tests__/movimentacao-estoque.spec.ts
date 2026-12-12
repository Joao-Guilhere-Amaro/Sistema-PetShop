import { describe, expect, it } from "vitest";
import {
  AGORA,
  FakeMovimentacaoEstoqueRepository,
  FakeProdutoRepository,
  GeradorIdSequencial,
  RelogioFixo,
} from "../../__tests__/fakes";
import { Produto } from "../../produto/produto";
import { Quantidade } from "../../produto/quantidade";
import type { UnidadeMedida } from "../../produto/unidade-medida";
import { QuantidadeInvalidaError } from "../../produto/errors";
import {
  DevolucaoSemRecebimentoError,
  MovimentacaoEstoque,
  MovimentacaoEstoqueInvalidaError,
  OrigemIncompativelComTipoError,
  OrigemMovimentacao,
  SaldoEstoque,
  SaldoEstoqueInvalidoError,
  SaldoEstoqueNegativoError,
  TipoMovimentacaoInvalidoError,
  UnidadeSaldoIncompativelError,
  ehAjuste,
  ehTipoMovimentacaoEstoque,
} from "../index";
import { MotivoInvalidoError } from "../../shared";
import { RegistrarMovimentacaoEstoqueService } from "../../services";
import type { MovimentacaoEstoqueCriacaoProps } from "../movimentacao-estoque";

const RELOGIO = new RelogioFixo(AGORA);

function umaMovimentacao(
  props: Partial<MovimentacaoEstoqueCriacaoProps> = {},
): MovimentacaoEstoque {
  return MovimentacaoEstoque.criar({
    id: "m1",
    produtoId: "p1",
    tipo: "ENTRADA",
    quantidade: Quantidade.criar(10, "UNIDADE"),
    origem: OrigemMovimentacao.compra("c1"),
    dataHora: AGORA,
    ...props,
  });
}

function umProduto(unidade: UnidadeMedida = "QUILOGRAMA"): Produto {
  return Produto.criar({
    id: "p1",
    nome: "Ração",
    unidade,
    precoCusto: 10,
    precoVenda: 20,
    criadoEm: AGORA,
  });
}

describe("OrigemMovimentacao", () => {
  it("deve representar origem de compra, venda, ajuste e devolução", () => {
    expect(OrigemMovimentacao.compra("c1").tipo).toBe("COMPRA");
    expect(OrigemMovimentacao.venda("v1").tipo).toBe("VENDA");
    expect(OrigemMovimentacao.ajuste("Inventário").motivo).toBe("Inventário");
    expect(OrigemMovimentacao.devolucao("v1", true).recebimentoConfirmado).toBe(
      true,
    );
  });

  it("deve lançar MotivoInvalidoError quando ajuste não possui justificativa", () => {
    expect(() => OrigemMovimentacao.ajuste("ab")).toThrow(MotivoInvalidoError);
    expect(() =>
      OrigemMovimentacao.criar({ tipo: "AJUSTE", motivo: " " }),
    ).toThrow(MotivoInvalidoError);
  });

  it("deve ser imutável e comparável quando criada", () => {
    const origem = OrigemMovimentacao.compra("c1");

    expect(Object.isFrozen(origem)).toBe(true);
    expect(origem.equals(OrigemMovimentacao.compra("c1"))).toBe(true);
    expect(origem.equals(OrigemMovimentacao.compra("c2"))).toBe(false);
  });
});

describe("MovimentacaoEstoque", () => {
  it("deve criar entrada com origem identificável quando os dados são válidos", () => {
    const movimentacao = umaMovimentacao({ custoUnitario: 9.9 });

    expect(movimentacao.produtoId).toBe("p1");
    expect(movimentacao.tipo).toBe("ENTRADA");
    expect(movimentacao.quantidade.valor).toBe(10);
    expect(movimentacao.origem.tipo).toBe("COMPRA");
    expect(movimentacao.custoUnitario?.valor).toBe(9.9);
    expect(movimentacao.dataHora).toEqual(AGORA);
    expect(Object.isFrozen(movimentacao)).toBe(true);
  });

  it("deve lançar TipoMovimentacaoInvalidoError quando o tipo é desconhecido", () => {
    expect(() =>
      umaMovimentacao({ tipo: "PERDA" as never }),
    ).toThrow(TipoMovimentacaoInvalidoError);
  });

  it("deve lançar QuantidadeInvalidaError quando a quantidade não é positiva", () => {
    expect(() =>
      umaMovimentacao({ quantidade: Quantidade.reconstituir(0, "UNIDADE") }),
    ).toThrow(QuantidadeInvalidaError);
    expect(() =>
      umaMovimentacao({ quantidade: Quantidade.reconstituir(-1, "UNIDADE") }),
    ).toThrow(QuantidadeInvalidaError);
  });

  it("deve lançar OrigemIncompativelComTipoError quando entrada usa origem de venda", () => {
    expect(() =>
      umaMovimentacao({ origem: OrigemMovimentacao.venda("v1") }),
    ).toThrow(OrigemIncompativelComTipoError);
  });

  it("deve lançar OrigemIncompativelComTipoError quando saída usa origem de compra", () => {
    expect(() =>
      umaMovimentacao({
        tipo: "SAIDA",
        origem: OrigemMovimentacao.compra("c1"),
      }),
    ).toThrow(OrigemIncompativelComTipoError);
  });

  it("deve lançar OrigemIncompativelComTipoError quando ajuste usa origem de compra", () => {
    expect(() =>
      umaMovimentacao({
        tipo: "AJUSTE_ENTRADA",
        origem: OrigemMovimentacao.compra("c1"),
      }),
    ).toThrow(OrigemIncompativelComTipoError);
  });

  it("deve criar ajuste quando origem possui justificativa", () => {
    const movimentacao = umaMovimentacao({
      tipo: "AJUSTE_SAIDA",
      origem: OrigemMovimentacao.ajuste("Produto vencido"),
    });

    expect(movimentacao.tipo).toBe("AJUSTE_SAIDA");
    expect(movimentacao.origem.motivo).toBe("Produto vencido");
  });

  it("deve lançar DevolucaoSemRecebimentoError quando devolução não foi recebida", () => {
    expect(() =>
      umaMovimentacao({
        origem: OrigemMovimentacao.devolucao("v1", false),
      }),
    ).toThrow(DevolucaoSemRecebimentoError);
  });

  it("deve aceitar devolução como entrada quando houve recebimento efetivo", () => {
    const movimentacao = umaMovimentacao({
      origem: OrigemMovimentacao.devolucao("v1", true),
    });

    expect(movimentacao.tipo).toBe("ENTRADA");
    expect(movimentacao.origem.tipo).toBe("DEVOLUCAO");
    expect(movimentacao.origem.recebimentoConfirmado).toBe(true);
  });

  it("deve lançar MovimentacaoEstoqueInvalidaError quando a origem está ausente", () => {
    expect(() =>
      umaMovimentacao({ origem: undefined as unknown as OrigemMovimentacao }),
    ).toThrow(MovimentacaoEstoqueInvalidaError);
  });

  it("deve reconstituir movimentação sem reexecutar regras de criação", () => {
    const movimentacao = MovimentacaoEstoque.reconstituir({
      id: "m9",
      produtoId: "p9",
      tipo: "ENTRADA",
      quantidade: Quantidade.reconstituir(-1, "UNIDADE"),
      origem: OrigemMovimentacao.reconstituir({
        tipo: "AJUSTE",
        motivo: "",
      }),
      custoUnitario: -1,
      observacoes: null,
      usuarioId: null,
      dataHora: AGORA,
    });

    expect(movimentacao.quantidade.valor).toBe(-1);
    expect(movimentacao.custoUnitario?.valor).toBe(-1);
    expect(movimentacao.origem.tipo).toBe("AJUSTE");
  });

  it("deve reconhecer tipos e ajustes quando usa as funções auxiliares", () => {
    expect(ehTipoMovimentacaoEstoque("ENTRADA")).toBe(true);
    expect(ehTipoMovimentacaoEstoque("PERDA")).toBe(false);
    expect(ehAjuste("AJUSTE_ENTRADA")).toBe(true);
    expect(ehAjuste("ENTRADA")).toBe(false);
  });
});

describe("SaldoEstoque", () => {
  it("deve somar entrada e subtrair saída quando o saldo permanece não negativo", () => {
    const inicial = SaldoEstoque.criar(10, "UNIDADE");

    expect(inicial.aplicar(umaMovimentacao()).valor).toBe(20);

    const saida = umaMovimentacao({
      id: "m2",
      tipo: "SAIDA",
      quantidade: Quantidade.criar(3, "UNIDADE"),
      origem: OrigemMovimentacao.venda("v1"),
    });
    expect(inicial.aplicar(saida).valor).toBe(7);
  });

  it("deve lançar SaldoEstoqueNegativoError quando a saída ultrapassa o saldo", () => {
    const saldo = SaldoEstoque.criar(5, "UNIDADE");
    const saida = umaMovimentacao({
      tipo: "SAIDA",
      quantidade: Quantidade.criar(6, "UNIDADE"),
      origem: OrigemMovimentacao.venda("v1"),
    });

    expect(() => saldo.aplicar(saida)).toThrow(SaldoEstoqueNegativoError);
  });

  it("deve lançar UnidadeSaldoIncompativelError quando as unidades diferem", () => {
    const saldo = SaldoEstoque.criar(5, "QUILOGRAMA");

    expect(() => saldo.aplicar(umaMovimentacao())).toThrow(
      UnidadeSaldoIncompativelError,
    );
  });

  it("deve lançar SaldoEstoqueInvalidoError quando o saldo é negativo ou fora da precisão", () => {
    expect(() => SaldoEstoque.criar(-1, "UNIDADE")).toThrow(
      SaldoEstoqueInvalidoError,
    );
    expect(() => SaldoEstoque.criar(1.5, "UNIDADE")).toThrow(
      SaldoEstoqueInvalidoError,
    );
  });

  it("deve reconstituir saldo e ser comparável", () => {
    const saldo = SaldoEstoque.reconstituir(1.2345, "QUILOGRAMA");

    expect(saldo.valor).toBe(1.235);
    expect(Object.isFrozen(saldo)).toBe(true);
    expect(saldo.equals(SaldoEstoque.reconstituir(1.235, "QUILOGRAMA"))).toBe(
      true,
    );
  });
});

describe("RegistrarMovimentacaoEstoqueService", () => {
  it("deve registrar movimentação usando a unidade do produto", async () => {
    const produtos = new FakeProdutoRepository(umProduto("QUILOGRAMA"));
    const movimentacoes = new FakeMovimentacaoEstoqueRepository();
    const service = new RegistrarMovimentacaoEstoqueService(
      produtos,
      movimentacoes,
      new GeradorIdSequencial("mov"),
      RELOGIO,
    );

    const movimentacao = await service.executar({
      produtoId: "p1",
      tipo: "ENTRADA",
      quantidade: 1.5,
      origem: OrigemMovimentacao.compra("c1"),
      custoUnitario: 10,
    });

    expect(movimentacao.id).toBe("mov-1");
    expect(movimentacao.quantidade.unidade).toBe("QUILOGRAMA");
    expect(movimentacao.dataHora).toEqual(AGORA);
    expect(movimentacoes.salvamentos).toBe(1);
  });

  it("deve lançar QuantidadeInvalidaError quando a quantidade não respeita a unidade", async () => {
    const service = new RegistrarMovimentacaoEstoqueService(
      new FakeProdutoRepository(umProduto("UNIDADE")),
      new FakeMovimentacaoEstoqueRepository(),
      new GeradorIdSequencial(),
      RELOGIO,
    );

    await expect(
      service.executar({
        produtoId: "p1",
        tipo: "ENTRADA",
        quantidade: 1.5,
        origem: OrigemMovimentacao.compra("c1"),
      }),
    ).rejects.toBeInstanceOf(QuantidadeInvalidaError);
  });
});
