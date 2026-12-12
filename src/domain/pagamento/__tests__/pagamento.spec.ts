import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import {
  MotivoInvalidoError,
  Preco,
} from "../../shared";
import {
  EstadoFinanceiroVenda,
  Estorno,
  FORMAS_PAGAMENTO,
  Pagamento,
  PagamentoAprovadoNaoPodeSerCanceladoError,
  PagamentoCanceladoNaoPodeSerRecebidoError,
  PagamentoEstornadoNaoPodeSerRecebidoError,
  PagamentoJaCanceladoError,
  PagamentoJaRecebidoError,
  PagamentoNaoAprovadoParaEstornoError,
  ParcelasPagamentoInvalidasError,
  ValorEstornoExcedeRecebidoError,
  ValorPagamentoInvalidoError,
  ehFormaPagamento,
  ehStatusPagamento,
  validarFormaPagamento,
} from "../index";
import type { PagamentoCriacaoProps } from "../pagamento";

function umPagamento(
  props: Partial<PagamentoCriacaoProps> = {},
): Pagamento {
  return Pagamento.criar({
    id: "pg1",
    vendaId: "v1",
    forma: "PIX",
    valor: 100,
    criadoEm: AGORA,
    ...props,
  });
}

describe("FormaPagamento", () => {
  it("deve aceitar todas as formas suportadas quando valida", () => {
    for (const forma of FORMAS_PAGAMENTO) {
      expect(validarFormaPagamento(forma)).toBe(forma);
      expect(ehFormaPagamento(forma)).toBe(true);
    }
  });

  it("deve rejeitar forma desconhecida quando valida", () => {
    expect(ehFormaPagamento("BITCOIN")).toBe(false);
    expect(() => validarFormaPagamento("BITCOIN")).toThrow();
  });
});

describe("Pagamento", () => {
  it("deve criar pagamento pendente quando os dados são válidos", () => {
    const pagamento = umPagamento({ parcelas: 3 });

    expect(pagamento.status).toBe("PENDENTE");
    expect(pagamento.valor.valor).toBe(100);
    expect(pagamento.parcelas).toBe(3);
    expect(pagamento.dataPagamento).toBeNull();
    expect(pagamento.estornos).toHaveLength(0);
  });

  it("deve lançar ValorPagamentoInvalidoError quando o valor não é positivo", () => {
    expect(() => umPagamento({ valor: 0 })).toThrow(
      ValorPagamentoInvalidoError,
    );
    expect(() => umPagamento({ valor: -1 })).toThrow(
      ValorPagamentoInvalidoError,
    );
  });

  it("deve lançar ParcelasPagamentoInvalidasError quando as parcelas são inválidas", () => {
    expect(() => umPagamento({ parcelas: 0 })).toThrow(
      ParcelasPagamentoInvalidasError,
    );
    expect(() => umPagamento({ parcelas: 1.5 })).toThrow(
      ParcelasPagamentoInvalidasError,
    );
  });

  it("deve receber pagamento pendente quando recebe data válida", () => {
    const pagamento = umPagamento();

    pagamento.receber(AGORA);

    expect(pagamento.status).toBe("APROVADO");
    expect(pagamento.dataPagamento).toEqual(AGORA);
    expect(pagamento.valorRecebido.valor).toBe(100);
  });

  it("deve lançar PagamentoJaRecebidoError quando recebe duas vezes", () => {
    const pagamento = umPagamento();
    pagamento.receber(AGORA);

    expect(() => pagamento.receber(AGORA)).toThrow(PagamentoJaRecebidoError);
  });

  it("deve lançar erro quando tenta receber pagamento cancelado", () => {
    const pagamento = umPagamento();
    pagamento.cancelar(AGORA);

    expect(() => pagamento.receber(AGORA)).toThrow(
      PagamentoCanceladoNaoPodeSerRecebidoError,
    );
  });

  it("deve cancelar pagamento pendente e impedir cancelamento de aprovado", () => {
    const pendente = umPagamento();
    pendente.cancelar(AGORA);
    expect(pendente.status).toBe("CANCELADO");
    expect(() => pendente.cancelar(AGORA)).toThrow(PagamentoJaCanceladoError);

    const aprovado = umPagamento();
    aprovado.receber(AGORA);
    expect(() => aprovado.cancelar(AGORA)).toThrow(
      PagamentoAprovadoNaoPodeSerCanceladoError,
    );
  });

  it("deve lançar PagamentoNaoAprovadoParaEstornoError quando estorna pendente", () => {
    expect(() =>
      umPagamento().estornar(10, AGORA, "Desistência"),
    ).toThrow(PagamentoNaoAprovadoParaEstornoError);
  });

  it("deve estornar parcialmente e reduzir o valor recebido", () => {
    const pagamento = umPagamento();
    pagamento.receber(AGORA);

    pagamento.estornar(30, AGORA, "Devolução parcial");

    expect(pagamento.status).toBe("APROVADO");
    expect(pagamento.valorEstornado.valor).toBe(30);
    expect(pagamento.valorRecebido.valor).toBe(70);
    expect(pagamento.estornos).toHaveLength(1);
  });

  it("deve estornar integralmente e marcar como estornado", () => {
    const pagamento = umPagamento();
    pagamento.receber(AGORA);

    pagamento.estornar(100, AGORA, "Devolução total");

    expect(pagamento.status).toBe("ESTORNADO");
    expect(pagamento.valorRecebido.valor).toBe(0);
    expect(() => pagamento.receber(AGORA)).toThrow(
      PagamentoEstornadoNaoPodeSerRecebidoError,
    );
    expect(() =>
      pagamento.estornar(1, AGORA, "Novo estorno"),
    ).toThrow(PagamentoNaoAprovadoParaEstornoError);
  });

  it("deve lançar ValorEstornoExcedeRecebidoError quando o estorno ultrapassa o recebido", () => {
    const pagamento = umPagamento();
    pagamento.receber(AGORA);

    expect(() =>
      pagamento.estornar(101, AGORA, "Devolução indevida"),
    ).toThrow(ValorEstornoExcedeRecebidoError);
    expect(pagamento.valorEstornado.valor).toBe(0);
  });

  it("deve validar valor e motivo do estorno", () => {
    const pagamento = umPagamento();
    pagamento.receber(AGORA);

    expect(() => pagamento.estornar(0, AGORA, "Motivo")).toThrow(
      ValorPagamentoInvalidoError,
    );
    expect(() => pagamento.estornar(10, AGORA, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(pagamento.estornos).toHaveLength(0);
  });

  it("deve congelar a coleção de estornos", () => {
    const pagamento = umPagamento();
    pagamento.receber(AGORA);
    pagamento.estornar(10, AGORA, "Parcial");

    expect(Object.isFrozen(pagamento.estornos)).toBe(true);
    expect(() => {
      (pagamento.estornos as unknown as unknown[]).push("invasor");
    }).toThrow(TypeError);
  });

  it("deve reconhecer status válidos quando usa a guarda", () => {
    expect(ehStatusPagamento("APROVADO")).toBe(true);
    expect(ehStatusPagamento("ESTORNADO")).toBe(true);
    expect(ehStatusPagamento("PAGO")).toBe(false);
  });

  it("deve reconstituir pagamento sem reexecutar regras de criação", () => {
    const pagamento = Pagamento.reconstituir({
      id: "pg9",
      vendaId: "v9",
      forma: "PIX",
      status: "ESTORNADO",
      valor: 0,
      dataPagamento: AGORA,
      parcelas: 1,
      bandeira: null,
      codigoAutorizacao: null,
      observacoes: null,
      estornos: [],
      atualizadoEm: AGORA,
    });

    expect(pagamento.status).toBe("ESTORNADO");
    expect(pagamento.valor.valor).toBe(0);
    expect(pagamento.valorRecebido.valor).toBe(0);
  });
});

describe("EstadoFinanceiroVenda", () => {
  function pagamentoAprovado(valor: number): Pagamento {
    const pagamento = umPagamento({ valor });
    pagamento.receber(AGORA);
    return pagamento;
  }

  it("deve ficar pendente quando não há pagamento recebido", () => {
    const estado = EstadoFinanceiroVenda.calcular(Preco.criar(100), []);

    expect(estado.situacao).toBe("PENDENTE");
    expect(estado.totalPago.valor).toBe(0);
    expect(estado.saldo.valor).toBe(100);
  });

  it("deve ficar parcial quando recebe parte do total", () => {
    const estado = EstadoFinanceiroVenda.calcular(Preco.criar(100), [
      pagamentoAprovado(40),
    ]);

    expect(estado.situacao).toBe("PARCIAL");
    expect(estado.totalPago.valor).toBe(40);
    expect(estado.saldo.valor).toBe(60);
  });

  it("deve ficar paga quando a soma dos pagamentos cobre o total", () => {
    const estado = EstadoFinanceiroVenda.calcular(Preco.criar(100), [
      pagamentoAprovado(40),
      pagamentoAprovado(60),
    ]);

    expect(estado.situacao).toBe("PAGA");
    expect(estado.totalPago.valor).toBe(100);
    expect(estado.saldo.valor).toBe(0);
  });

  it("deve indicar excedente quando paga mais que o total", () => {
    const estado = EstadoFinanceiroVenda.calcular(Preco.criar(100), [
      pagamentoAprovado(120),
    ]);

    expect(estado.situacao).toBe("EXCEDENTE");
    expect(estado.saldo.valor).toBe(0);
  });

  it("deve ignorar pendentes, cancelados e estornados", () => {
    const pendente = umPagamento();
    const cancelado = umPagamento();
    cancelado.cancelar(AGORA);
    const estornado = pagamentoAprovado(100);
    estornado.estornar(100, AGORA, "Devolução total");

    const estado = EstadoFinanceiroVenda.calcular(Preco.criar(100), [
      pendente,
      cancelado,
      estornado,
    ]);

    expect(estado.situacao).toBe("PENDENTE");
    expect(estado.totalPago.valor).toBe(0);
  });

  it("deve considerar estorno parcial no total recebido", () => {
    const pagamento = pagamentoAprovado(100);
    pagamento.estornar(30, AGORA, "Devolução parcial");

    const estado = EstadoFinanceiroVenda.calcular(Preco.criar(100), [pagamento]);

    expect(estado.situacao).toBe("PARCIAL");
    expect(estado.totalPago.valor).toBe(70);
    expect(estado.saldo.valor).toBe(30);
  });
});
