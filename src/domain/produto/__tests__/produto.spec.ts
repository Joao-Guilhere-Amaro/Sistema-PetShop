import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import {
  DadosObrigatoriosAusentesError,
  MotivoInvalidoError,
  NomeInvalidoError,
  PrecoInvalidoError,
} from "../../shared";
import {
  ItemVendaSnapshot,
  Produto,
  ProdutoInativoError,
  ProdutoJaAtivoError,
  ProdutoJaInativoError,
  Quantidade,
  QuantidadeInvalidaError,
  UNIDADES_MEDIDA,
  UnidadeMedidaInvalidaError,
  ehStatusProduto,
  ehUnidadeMedida,
} from "../index";
import type { ProdutoCriacaoProps } from "../produto";

function umProduto(props: Partial<ProdutoCriacaoProps> = {}): Produto {
  return Produto.criar({
    id: "p1",
    nome: "Ração Premium",
    unidade: "QUILOGRAMA",
    precoCusto: 10,
    precoVenda: 20,
    criadoEm: AGORA,
    ...props,
  });
}

describe("Quantidade", () => {
  it("deve aceitar quantidade inteira quando a unidade é discreta", () => {
    const quantidade = Quantidade.criar(3, "UNIDADE");

    expect(quantidade.valor).toBe(3);
    expect(quantidade.unidade).toBe("UNIDADE");
  });

  it("deve lançar QuantidadeInvalidaError quando unidade discreta recebe fração", () => {
    expect(() => Quantidade.criar(1.5, "UNIDADE")).toThrow(
      QuantidadeInvalidaError,
    );
    expect(() => Quantidade.criar(2.1, "CAIXA")).toThrow(
      QuantidadeInvalidaError,
    );
  });

  it("deve aceitar até três casas quando a unidade é de massa ou volume", () => {
    expect(Quantidade.criar(1.234, "QUILOGRAMA").valor).toBe(1.234);
    expect(Quantidade.criar(2.5, "LITRO").valor).toBe(2.5);
  });

  it("deve lançar QuantidadeInvalidaError quando a unidade contínua tem mais de três casas", () => {
    expect(() => Quantidade.criar(1.2345, "QUILOGRAMA")).toThrow(
      QuantidadeInvalidaError,
    );
  });

  it("deve lançar QuantidadeInvalidaError quando a quantidade não é positiva", () => {
    expect(() => Quantidade.criar(0, "UNIDADE")).toThrow(
      QuantidadeInvalidaError,
    );
    expect(() => Quantidade.criar(-1, "QUILOGRAMA")).toThrow(
      QuantidadeInvalidaError,
    );
    expect(() => Quantidade.criar(Number.NaN, "LITRO")).toThrow(
      QuantidadeInvalidaError,
    );
  });

  it("deve comparar quantidade e unidade quando usa equals", () => {
    expect(Quantidade.criar(1.5, "LITRO").equals(Quantidade.criar(1.5, "LITRO"))).toBe(
      true,
    );
    expect(Quantidade.criar(1.5, "LITRO").equals(Quantidade.criar(1.5, "QUILOGRAMA"))).toBe(
      false,
    );
  });

  it("deve ser imutável quando criada", () => {
    expect(Object.isFrozen(Quantidade.criar(1.5, "LITRO"))).toBe(true);
  });

  it("deve aceitar quantidade na escala máxima do contrato", () => {
    expect(Quantidade.criar(539_968_784.162, "GRAMA").valor).toBe(
      539_968_784.162,
    );
  });

  it("deve lançar QuantidadeInvalidaError quando excede a escala do contrato", () => {
    expect(() => Quantidade.criar(1_000_000_000, "GRAMA")).toThrow(
      QuantidadeInvalidaError,
    );
  });

  it("deve arredondar sem validar quando reconstitui", () => {
    expect(Quantidade.reconstituir(1.2345, "QUILOGRAMA").valor).toBe(1.235);
  });

  it("deve manter a lista de unidades imutável", () => {
    expect(Object.isFrozen(UNIDADES_MEDIDA)).toBe(true);
  });
});

describe("Produto", () => {
  it("deve criar produto ativo quando os dados são válidos", () => {
    const produto = umProduto({ nome: "  Ração Premium  " });

    expect(produto.nome).toBe("Ração Premium");
    expect(produto.unidade).toBe("QUILOGRAMA");
    expect(produto.precoCusto.valor).toBe(10);
    expect(produto.precoVenda.valor).toBe(20);
    expect(produto.ativo).toBe(true);
  });

  it("deve lançar DadosObrigatoriosAusentesError quando o nome está vazio", () => {
    expect(() => umProduto({ nome: "  " })).toThrow(
      DadosObrigatoriosAusentesError,
    );
  });

  it("deve lançar NomeInvalidoError quando o nome tem um caractere", () => {
    expect(() => umProduto({ nome: "R" })).toThrow(NomeInvalidoError);
  });

  it("deve lançar PrecoInvalidoError quando o custo é negativo", () => {
    expect(() => umProduto({ precoCusto: -1 })).toThrow(PrecoInvalidoError);
  });

  it("deve lançar PrecoInvalidoError quando o preço de venda é negativo", () => {
    expect(() => umProduto({ precoVenda: -0.01 })).toThrow(
      PrecoInvalidoError,
    );
  });

  it("deve lançar PrecoInvalidoError quando o preço tem mais de duas casas", () => {
    expect(() => umProduto({ precoVenda: 20.999 })).toThrow(
      PrecoInvalidoError,
    );
  });

  it("deve lançar UnidadeMedidaInvalidaError quando a unidade é desconhecida", () => {
    expect(() =>
      umProduto({ unidade: "DUZIA" as never }),
    ).toThrow(UnidadeMedidaInvalidaError);
  });

  it("deve preparar snapshot de venda com preço e quantidade atuais", () => {
    const produto = umProduto();

    const item = produto.prepararVenda(2.5, AGORA);

    expect(item.produtoId).toBe("p1");
    expect(item.nomeProduto).toBe("Ração Premium");
    expect(item.quantidade.valor).toBe(2.5);
    expect(item.unidade).toBe("QUILOGRAMA");
    expect(item.precoUnitario.valor).toBe(20);
    expect(item.dataVenda).toEqual(AGORA);
    expect(Object.isFrozen(item)).toBe(true);
  });

  it("deve lançar QuantidadeInvalidaError quando a venda usa quantidade incompatível com a unidade", () => {
    const produto = umProduto({ unidade: "UNIDADE" });

    expect(() => produto.prepararVenda(1.5, AGORA)).toThrow(
      QuantidadeInvalidaError,
    );
  });

  it("deve lançar ProdutoInativoError quando produto inativo tenta ser vendido", () => {
    const produto = umProduto();
    produto.desativar(AGORA);

    expect(produto.podeSerVendido()).toBe(false);
    expect(() => produto.garantirPodeSerVendido()).toThrow(
      ProdutoInativoError,
    );
    expect(() => produto.prepararVenda(1, AGORA)).toThrow(
      ProdutoInativoError,
    );
  });

  it("deve lançar QuantidadeInvalidaError ao reconstituir snapshot com quantidade crua", () => {
    expect(() =>
      ItemVendaSnapshot.reconstituir({
        produtoId: "p1",
        nomeProduto: "Ração",
        quantidade: 5 as unknown as Quantidade,
        precoUnitario: 20,
        dataVenda: AGORA,
      }),
    ).toThrow(QuantidadeInvalidaError);
  });

  it("deve reconstituir snapshot arredondando a quantidade sem reexecutar regra", () => {
    const snapshot = ItemVendaSnapshot.reconstituir({
      produtoId: "p1",
      nomeProduto: "Ração",
      quantidade: Quantidade.reconstituir(1.2345, "QUILOGRAMA"),
      precoUnitario: 20,
      dataVenda: AGORA,
    });

    expect(snapshot.quantidade.valor).toBe(1.235);
    expect(snapshot.unidade).toBe("QUILOGRAMA");
  });

  it("deve preservar o preço do snapshot quando o produto é reajustado", () => {
    const produto = umProduto();
    const item = produto.prepararVenda(1, AGORA);

    produto.alterarPrecos({ precoCusto: 12, precoVenda: 25 }, AGORA);

    expect(item.precoUnitario.valor).toBe(20);
    expect(produto.precoCusto.valor).toBe(12);
    expect(produto.precoVenda.valor).toBe(25);
  });

  it("deve manter atualizadoEm quando o reajuste não altera preços", () => {
    const produto = umProduto();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    produto.alterarPrecos({}, depois);

    expect(produto.precoCusto.valor).toBe(10);
    expect(produto.precoVenda.valor).toBe(20);
    expect(produto.atualizadoEm).toEqual(AGORA);
  });

  it("deve alterar somente o custo quando informa apenas precoCusto", () => {
    const produto = umProduto();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    produto.alterarPrecos({ precoCusto: 12 }, depois);

    expect(produto.precoCusto.valor).toBe(12);
    expect(produto.precoVenda.valor).toBe(20);
    expect(produto.atualizadoEm).toEqual(depois);
  });

  it("deve manter preços anteriores quando o reajuste é rejeitado", () => {
    const produto = umProduto();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() =>
      produto.alterarPrecos({ precoVenda: -1 }, depois),
    ).toThrow(PrecoInvalidoError);
    expect(produto.precoVenda.valor).toBe(20);
    expect(produto.atualizadoEm).toEqual(AGORA);
  });

  it("deve desativar e reativar produto quando recebe datas válidas", () => {
    const produto = umProduto();

    produto.desativar(AGORA, "Fora de linha");
    expect(produto.status).toBe("INATIVO");
    expect(produto.desativadoEm).toEqual(AGORA);
    expect(produto.motivoDesativacao).toBe("Fora de linha");

    produto.ativar(AGORA);
    expect(produto.ativo).toBe(true);
    expect(produto.desativadoEm).toBeNull();
    expect(produto.motivoDesativacao).toBeNull();
  });

  it("deve manter produto ativo quando a desativação é rejeitada por motivo inválido", () => {
    const produto = umProduto();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => produto.desativar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(produto.ativo).toBe(true);
    expect(produto.desativadoEm).toBeNull();
    expect(produto.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar ProdutoJaInativoError quando desativa duas vezes", () => {
    const produto = umProduto();
    produto.desativar(AGORA);

    expect(() => produto.desativar(AGORA)).toThrow(ProdutoJaInativoError);
  });

  it("deve lançar ProdutoJaAtivoError quando ativa produto já ativo", () => {
    expect(() => umProduto().ativar(AGORA)).toThrow(ProdutoJaAtivoError);
  });

  it("deve reconhecer status e unidades válidas quando usa as guardas", () => {
    expect(ehStatusProduto("ATIVO")).toBe(true);
    expect(ehStatusProduto("INATIVO")).toBe(true);
    expect(ehStatusProduto("ESGOTADO")).toBe(false);
    expect(ehUnidadeMedida("QUILOGRAMA")).toBe(true);
    expect(ehUnidadeMedida("DUZIA")).toBe(false);
  });

  it("deve reconstituir produto sem reexecutar regras de criação", () => {
    const produto = Produto.reconstituir({
      id: "p9",
      nome: "",
      unidade: "DUZIA" as never,
      precoCusto: -1,
      precoVenda: -2,
      status: "INATIVO",
      criadoEm: AGORA,
      atualizadoEm: AGORA,
      desativadoEm: AGORA,
      motivoDesativacao: "Bloqueio",
    });

    expect(produto.ativo).toBe(false);
    expect(produto.nome).toBe("");
    expect(produto.unidade).toBe("DUZIA");
    expect(produto.precoVenda.valor).toBe(-2);
  });
});
