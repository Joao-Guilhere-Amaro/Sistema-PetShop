import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import {
  Caixa,
  CaixaFechadoError,
  CaixaJaFechadoError,
  DataFechamentoInvalidaError,
  DescricaoMovimentacaoCaixaInvalidaError,
  MovimentacaoCaixa,
  MovimentacaoCaixaInvalidaError,
  TipoMovimentacaoCaixaInvalidoError,
  ValorCaixaInvalidoError,
  ValorMovimentacaoCaixaInvalidoError,
  ehStatusCaixa,
  efeitoNoSaldoCaixa,
  ehTipoMovimentacaoCaixa,
} from "../index";
import type { CaixaCriacaoProps } from "../caixa";
import type { MovimentacaoCaixaCriacaoProps } from "../movimentacao-caixa";

function umCaixa(props: Partial<CaixaCriacaoProps> = {}): Caixa {
  return Caixa.criar({
    id: "cx1",
    dataAbertura: AGORA,
    valorAbertura: 100,
    ...props,
  });
}

function umaMovimentacao(
  props: Partial<MovimentacaoCaixaCriacaoProps> = {},
): MovimentacaoCaixa {
  return MovimentacaoCaixa.criar({
    id: "m1",
    caixaId: "cx1",
    tipo: "SUPRIMENTO",
    valor: 50,
    descricao: "Suprimento",
    dataHora: AGORA,
    ...props,
  });
}

describe("MovimentacaoCaixa", () => {
  it("deve criar movimentação válida quando valor e tipo são válidos", () => {
    const movimentacao = umaMovimentacao({ valor: 50.5 });

    expect(movimentacao.tipo).toBe("SUPRIMENTO");
    expect(movimentacao.valor.valor).toBe(50.5);
    expect(movimentacao.descricao).toBe("Suprimento");
    expect(Object.isFrozen(movimentacao)).toBe(true);
  });

  it("deve lançar erro quando o valor não é positivo", () => {
    expect(() => umaMovimentacao({ valor: 0 })).toThrow(
      ValorMovimentacaoCaixaInvalidoError,
    );
    expect(() => umaMovimentacao({ valor: -1 })).toThrow(
      ValorMovimentacaoCaixaInvalidoError,
    );
  });

  it("deve lançar erro quando o tipo é inválido", () => {
    expect(() => umaMovimentacao({ tipo: "PERDA" as never })).toThrow(
      TipoMovimentacaoCaixaInvalidoError,
    );
  });

  it("deve lançar erro quando a descrição está vazia", () => {
    expect(() => umaMovimentacao({ descricao: " " })).toThrow(
      DescricaoMovimentacaoCaixaInvalidaError,
    );
  });
});

describe("Caixa", () => {
  it("deve abrir caixa com saldo inicial válido", () => {
    const caixa = umCaixa({ valorAbertura: 100 });

    expect(caixa.status).toBe("ABERTO");
    expect(caixa.valorAbertura.valor).toBe(100);
    expect(caixa.saldoEsperado).toBe(100);
    expect(caixa.diferencaFechamento).toBeNull();
  });

  it("deve lançar ValorCaixaInvalidoError quando o saldo inicial é negativo", () => {
    expect(() => umCaixa({ valorAbertura: -1 })).toThrow(
      ValorCaixaInvalidoError,
    );
  });

  it("deve calcular saldo esperado considerando entradas e saídas", () => {
    const caixa = umCaixa({ valorAbertura: 100 });
    caixa.registrarMovimentacao(umaMovimentacao({ tipo: "SUPRIMENTO", valor: 50 }));
    caixa.registrarMovimentacao(
      umaMovimentacao({ id: "m2", tipo: "VENDA", valor: 30 }),
    );
    caixa.registrarMovimentacao(
      umaMovimentacao({ id: "m3", tipo: "SANGRIA", valor: 20 }),
    );

    expect(caixa.saldoEsperado).toBe(160);
  });

  it("deve lançar CaixaFechadoError quando registra movimentação em caixa fechado", () => {
    const caixa = umCaixa();
    caixa.fechar(AGORA, 100);

    expect(() =>
      caixa.registrarMovimentacao(
        umaMovimentacao({ id: "m2", valor: 10 }),
      ),
    ).toThrow(CaixaFechadoError);
  });

  it("deve lançar MovimentacaoCaixaInvalidaError quando a movimentação é de outro caixa", () => {
    const caixa = umCaixa();

    expect(() =>
      caixa.registrarMovimentacao(
        umaMovimentacao({ caixaId: "cx2" }),
      ),
    ).toThrow(MovimentacaoCaixaInvalidaError);
  });

  it("deve lançar MovimentacaoCaixaInvalidaError quando duplica o id", () => {
    const caixa = umCaixa();
    caixa.registrarMovimentacao(umaMovimentacao());

    expect(() =>
      caixa.registrarMovimentacao(umaMovimentacao()),
    ).toThrow(MovimentacaoCaixaInvalidaError);
  });

  it("deve fechar caixa registrando valor contado e diferença", () => {
    const caixa = umCaixa({ valorAbertura: 100 });
    const depois = new Date("2026-02-01T00:00:00.000Z");

    caixa.fechar(depois, 90);

    expect(caixa.status).toBe("FECHADO");
    expect(caixa.valorFechamento?.valor).toBe(90);
    expect(caixa.dataFechamento).toEqual(depois);
    expect(caixa.saldoEsperado).toBe(100);
    expect(caixa.diferencaFechamento).toBe(-10);
  });

  it("deve lançar DataFechamentoInvalidaError quando fecha antes da abertura", () => {
    const caixa = umCaixa();

    expect(() =>
      caixa.fechar(new Date(AGORA.getTime() - 1), 100),
    ).toThrow(DataFechamentoInvalidaError);
  });

  it("deve lançar CaixaJaFechadoError quando fecha duas vezes", () => {
    const caixa = umCaixa();
    caixa.fechar(AGORA, 100);

    expect(() => caixa.fechar(AGORA, 100)).toThrow(CaixaJaFechadoError);
  });

  it("deve congelar movimentações e preservar histórico após fechamento", () => {
    const caixa = umCaixa();
    caixa.registrarMovimentacao(umaMovimentacao());
    const movimentacoes = caixa.movimentacoes;

    caixa.fechar(AGORA, 150);

    expect(Object.isFrozen(movimentacoes)).toBe(true);
    expect(caixa.movimentacoes).toHaveLength(1);
    expect(caixa.movimentacoes[0].valor.valor).toBe(50);
  });

  it("deve reconhecer status e tipos quando usa as guardas", () => {
    expect(ehStatusCaixa("ABERTO")).toBe(true);
    expect(ehStatusCaixa("FECHADO")).toBe(true);
    expect(ehStatusCaixa("BLOQUEADO")).toBe(false);
    expect(ehTipoMovimentacaoCaixa("VENDA")).toBe(true);
    expect(ehTipoMovimentacaoCaixa("PERDA")).toBe(false);
    expect(efeitoNoSaldoCaixa("SANGRIA")).toBe(-1);
    expect(efeitoNoSaldoCaixa("VENDA")).toBe(1);
  });

  it("deve reconstituir caixa sem reexecutar regras de criação", () => {
    const caixa = Caixa.reconstituir({
      id: "cx9",
      usuarioId: null,
      dataAbertura: AGORA,
      dataFechamento: AGORA,
      status: "FECHADO",
      valorAbertura: -1,
      valorFechamento: -2,
      observacoes: null,
      movimentacoes: [umaMovimentacao()],
      atualizadoEm: AGORA,
    });

    expect(caixa.status).toBe("FECHADO");
    expect(caixa.valorAbertura.valor).toBe(-1);
    expect(caixa.movimentacoes).toHaveLength(1);
  });
});
