import { Preco } from "../shared/preco";
import type { Pagamento } from "./pagamento";

/** Situação financeira consolidada de uma venda. */
export const SITUACOES_FINANCEIRAS_VENDA = [
  "PENDENTE",
  "PARCIAL",
  "PAGA",
  "EXCEDENTE",
] as const;

export type SituacaoFinanceiraVenda =
  (typeof SITUACOES_FINANCEIRAS_VENDA)[number];

interface EstadoFinanceiroVendaProps {
  valorTotal: Preco;
  totalPago: Preco;
  saldo: Preco;
  situacao: SituacaoFinanceiraVenda;
}

/**
 * Consolida os pagamentos de uma venda. Somente valores efetivamente
 * recebidos entram no cálculo; pendentes, cancelados e estornados valem zero.
 */
export class EstadoFinanceiroVenda {
  private readonly _valorTotal: Preco;
  private readonly _totalPago: Preco;
  private readonly _saldo: Preco;
  private readonly _situacao: SituacaoFinanceiraVenda;

  private constructor(props: EstadoFinanceiroVendaProps) {
    this._valorTotal = props.valorTotal;
    this._totalPago = props.totalPago;
    this._saldo = props.saldo;
    this._situacao = props.situacao;
    Object.freeze(this);
  }

  static calcular(
    valorTotal: Preco,
    pagamentos: readonly Pagamento[],
  ): EstadoFinanceiroVenda {
    const totalPago = pagamentos.reduce(
      (total, pagamento) => total.adicionar(pagamento.valorRecebido),
      Preco.zero(),
    );

    if (totalPago.centavos > valorTotal.centavos) {
      return new EstadoFinanceiroVenda({
        valorTotal,
        totalPago,
        saldo: Preco.zero(),
        situacao: "EXCEDENTE",
      });
    }

    if (totalPago.centavos === valorTotal.centavos) {
      return new EstadoFinanceiroVenda({
        valorTotal,
        totalPago,
        saldo: Preco.zero(),
        situacao: totalPago.centavos === 0 ? "PENDENTE" : "PAGA",
      });
    }

    return new EstadoFinanceiroVenda({
      valorTotal,
      totalPago,
      saldo: valorTotal.subtrair(totalPago),
      situacao: totalPago.centavos === 0 ? "PENDENTE" : "PARCIAL",
    });
  }

  get valorTotal(): Preco {
    return this._valorTotal;
  }

  get totalPago(): Preco {
    return this._totalPago;
  }

  get saldo(): Preco {
    return this._saldo;
  }

  get situacao(): SituacaoFinanceiraVenda {
    return this._situacao;
  }
}
