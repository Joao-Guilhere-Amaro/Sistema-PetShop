import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import { MotivoInvalidoError } from "../../shared";
import {
  CATEGORIAS_DESPESA,
  CategoriaDespesaInvalidaError,
  Despesa,
  DespesaCanceladaNaoPodeSerPagaError,
  DespesaComParcelaPagaNaoPodeSerCanceladaError,
  DespesaJaCanceladaError,
  DespesaJaPagaError,
  DespesaPagaNaoPodeSerCanceladaError,
  DespesaSemParcelasError,
  ParcelaDespesa,
  ParcelaDespesaInvalidaError,
  ParcelaDespesaNaoEncontradaError,
  ParcelaJaPagaError,
  TotalParcelasIncompativelError,
  ValorDespesaInvalidoError,
  ehCategoriaDespesa,
  ehStatusDespesa,
  ehStatusParcelaDespesa,
} from "../index";
import type { DespesaCriacaoProps } from "../despesa";

function umaParcela(
  id = "par1",
  valor = 50,
  vencimento = AGORA,
): ParcelaDespesa {
  return ParcelaDespesa.criar({ id, valor, vencimento });
}

function umaDespesa(props: Partial<DespesaCriacaoProps> = {}): Despesa {
  return Despesa.criar({
    id: "d1",
    descricao: "Conta de energia",
    categoria: "ENERGIA",
    valor: 100,
    vencimento: AGORA,
    parcelas: [umaParcela("par1", 50), umaParcela("par2", 50)],
    criadoEm: AGORA,
    ...props,
  });
}

describe("ParcelaDespesa", () => {
  it("deve criar parcela válida quando valor e vencimento são válidos", () => {
    const parcela = umaParcela("par1", 50.5);

    expect(parcela.id).toBe("par1");
    expect(parcela.valor.valor).toBe(50.5);
    expect(parcela.status).toBe("PENDENTE");
  });

  it("deve lançar ParcelaDespesaInvalidaError quando o valor da parcela não é positivo", () => {
    expect(() => umaParcela("par1", 0)).toThrow(ParcelaDespesaInvalidaError);
    expect(() => umaParcela("par1", -1)).toThrow(ParcelaDespesaInvalidaError);
  });

  it("deve pagar parcela pendente e impedir pagamento novamente", () => {
    const parcela = umaParcela();

    parcela.pagar(AGORA);

    expect(parcela.status).toBe("PAGA");
    expect(parcela.pagoEm).toEqual(AGORA);
    expect(() => parcela.pagar(AGORA)).toThrow(ParcelaJaPagaError);
  });
});

describe("Despesa", () => {
  it("deve criar despesa pendente quando valor e parcelas conferem", () => {
    const despesa = umaDespesa();

    expect(despesa.status).toBe("PENDENTE");
    expect(despesa.valor.valor).toBe(100);
    expect(despesa.parcelas).toHaveLength(2);
    expect(despesa.valorPago.valor).toBe(0);
    expect(despesa.saldoPendente.valor).toBe(100);
  });

  it("deve lançar DespesaSemParcelasError quando não possui parcelas", () => {
    expect(() => umaDespesa({ parcelas: [] })).toThrow(DespesaSemParcelasError);
  });

  it("deve lançar TotalParcelasIncompativelError quando a soma não confere", () => {
    expect(() =>
      umaDespesa({
        valor: 100,
        parcelas: [umaParcela("par1", 40), umaParcela("par2", 50)],
      }),
    ).toThrow(TotalParcelasIncompativelError);
  });

  it("deve lançar CategoriaDespesaInvalidaError quando a categoria é inválida", () => {
    expect(() =>
      umaDespesa({ categoria: "INVALIDA" as never }),
    ).toThrow(CategoriaDespesaInvalidaError);
  });

  it("deve lançar ValorDespesaInvalidoError quando o valor não é positivo", () => {
    expect(() =>
      umaDespesa({ valor: -1, parcelas: [umaParcela("par1", 50)] }),
    ).toThrow(ValorDespesaInvalidoError);
  });

  it("deve pagar uma parcela e manter a despesa pendente enquanto faltar outra", () => {
    const despesa = umaDespesa();

    despesa.pagarParcela("par1", AGORA);

    expect(despesa.status).toBe("PENDENTE");
    expect(despesa.valorPago.valor).toBe(50);
    expect(despesa.saldoPendente.valor).toBe(50);
    expect(despesa.pagoEm).toBeNull();
  });

  it("deve marcar despesa como paga quando todas as parcelas são pagas", () => {
    const despesa = umaDespesa();

    despesa.pagarParcela("par1", AGORA);
    despesa.pagarParcela("par2", AGORA);

    expect(despesa.status).toBe("PAGA");
    expect(despesa.valorPago.valor).toBe(100);
    expect(despesa.saldoPendente.valor).toBe(0);
    expect(despesa.pagoEm).toEqual(AGORA);
  });

  it("deve lançar DespesaJaPagaError quando paga despesa já paga", () => {
    const despesa = umaDespesa();
    despesa.pagar(AGORA);

    expect(() => despesa.pagar(AGORA)).toThrow(DespesaJaPagaError);
  });

  it("deve lançar ParcelaJaPagaError quando paga a mesma parcela novamente", () => {
    const despesa = umaDespesa();
    despesa.pagarParcela("par1", AGORA);

    expect(() => despesa.pagarParcela("par1", AGORA)).toThrow(
      ParcelaJaPagaError,
    );
  });

  it("deve lançar ParcelaDespesaNaoEncontradaError quando a parcela não existe", () => {
    expect(() => umaDespesa().pagarParcela("par9", AGORA)).toThrow(
      ParcelaDespesaNaoEncontradaError,
    );
  });

  it("deve pagar todas as parcelas pendentes no pagamento integral", () => {
    const despesa = umaDespesa();
    despesa.pagarParcela("par1", AGORA);

    despesa.pagar(AGORA);

    expect(despesa.status).toBe("PAGA");
    expect(despesa.valorPago.valor).toBe(100);
  });

  it("deve lançar DespesaCanceladaNaoPodeSerPagaError quando paga cancelada", () => {
    const despesa = umaDespesa();
    despesa.cancelar(AGORA, "Lançamento duplicado");

    expect(() => despesa.pagar(AGORA)).toThrow(
      DespesaCanceladaNaoPodeSerPagaError,
    );
    expect(() => despesa.pagarParcela("par1", AGORA)).toThrow(
      DespesaCanceladaNaoPodeSerPagaError,
    );
  });

  it("deve cancelar despesa pendente e preservar as parcelas", () => {
    const despesa = umaDespesa();

    despesa.cancelar(AGORA, "Lançamento duplicado");

    expect(despesa.status).toBe("CANCELADA");
    expect(despesa.canceladaEm).toEqual(AGORA);
    expect(despesa.motivoCancelamento).toBe("Lançamento duplicado");
    expect(despesa.parcelas).toHaveLength(2);
  });

  it("deve lançar DespesaJaCanceladaError quando cancela duas vezes", () => {
    const despesa = umaDespesa();
    despesa.cancelar(AGORA, "Lançamento duplicado");

    expect(() => despesa.cancelar(AGORA, "Outro motivo")).toThrow(
      DespesaJaCanceladaError,
    );
  });

  it("deve lançar DespesaPagaNaoPodeSerCanceladaError quando cancela despesa paga", () => {
    const despesa = umaDespesa();
    despesa.pagar(AGORA);

    expect(() => despesa.cancelar(AGORA, "Tarde demais")).toThrow(
      DespesaPagaNaoPodeSerCanceladaError,
    );
  });

  it("deve lançar DespesaComParcelaPagaNaoPodeSerCanceladaError quando há parcela paga", () => {
    const despesa = umaDespesa();
    despesa.pagarParcela("par1", AGORA);

    expect(() => despesa.cancelar(AGORA, "Tarde demais")).toThrow(
      DespesaComParcelaPagaNaoPodeSerCanceladaError,
    );
  });

  it("deve manter despesa pendente quando o cancelamento é rejeitado por motivo curto", () => {
    const despesa = umaDespesa();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => despesa.cancelar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(despesa.status).toBe("PENDENTE");
    expect(despesa.canceladaEm).toBeNull();
    expect(despesa.atualizadoEm).toEqual(AGORA);
  });

  it("deve reconhecer categorias, status e parcelas quando usa as guardas", () => {
    expect(CATEGORIAS_DESPESA).toContain("ENERGIA");
    expect(ehCategoriaDespesa("ENERGIA")).toBe(true);
    expect(ehCategoriaDespesa("INVALIDA")).toBe(false);
    expect(ehStatusDespesa("PAGA")).toBe(true);
    expect(ehStatusDespesa("ABERTA")).toBe(false);
    expect(ehStatusParcelaDespesa("PAGA")).toBe(true);
    expect(ehStatusParcelaDespesa("CANCELADA")).toBe(false);
  });

  it("deve reconstituir despesa sem reexecutar regras de criação", () => {
    const despesa = Despesa.reconstituir({
      id: "d9",
      descricao: "",
      categoria: "ENERGIA",
      valor: -1,
      vencimento: AGORA,
      parcelas: [umaParcela()],
      status: "CANCELADA",
      pagoEm: null,
      canceladaEm: AGORA,
      motivoCancelamento: "Bloqueio",
      observacoes: null,
      atualizadoEm: AGORA,
    });

    expect(despesa.status).toBe("CANCELADA");
    expect(despesa.valor.valor).toBe(-1);
    expect(despesa.parcelas).toHaveLength(1);
  });
});
