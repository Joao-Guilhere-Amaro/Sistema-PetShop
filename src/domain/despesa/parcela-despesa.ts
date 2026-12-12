import { Preco } from "../shared/preco";
import { copiarData, validarData, validarId } from "../shared/validacao";
import {
  ParcelaDespesaInvalidaError,
  ParcelaJaPagaError,
  ValorDespesaInvalidoError,
} from "./errors";
import { STATUS_PARCELA_DESPESA } from "./status-parcela";
import type { StatusParcelaDespesa } from "./status-parcela";

export interface ParcelaDespesaCriacaoProps {
  id: string;
  valor: number;
  vencimento: Date;
}

export interface ParcelaDespesaReconstituicaoProps {
  id: string;
  valor: number;
  vencimento: Date;
  status: StatusParcelaDespesa;
  pagoEm: Date | null;
}

interface ParcelaDespesaProps {
  id: string;
  valor: Preco;
  vencimento: Date;
  status: StatusParcelaDespesa;
  pagoEm: Date | null;
}

/** Parcela de despesa; o pagamento é idempotente apenas por erro. */
export class ParcelaDespesa {
  private readonly _id: string;
  private readonly _valor: Preco;
  private readonly _vencimento: Date;
  private _status: StatusParcelaDespesa;
  private _pagoEm: Date | null;

  private constructor(props: ParcelaDespesaProps) {
    this._id = props.id;
    this._valor = props.valor;
    this._vencimento = props.vencimento;
    this._status = props.status;
    this._pagoEm = props.pagoEm;
  }

  static criar(props: ParcelaDespesaCriacaoProps): ParcelaDespesa {
    return new ParcelaDespesa({
      id: validarId(props.id, "id"),
      valor: validarValorPositivo(props.valor),
      vencimento: validarData(props.vencimento, "vencimento"),
      status: STATUS_PARCELA_DESPESA.PENDENTE,
      pagoEm: null,
    });
  }

  static reconstituir(
    props: ParcelaDespesaReconstituicaoProps,
  ): ParcelaDespesa {
    return new ParcelaDespesa({
      id: props.id,
      valor: Preco.reconstituir(props.valor),
      vencimento: copiarData(props.vencimento),
      status: props.status,
      pagoEm: props.pagoEm ? copiarData(props.pagoEm) : null,
    });
  }

  get id(): string {
    return this._id;
  }

  get valor(): Preco {
    return this._valor;
  }

  get vencimento(): Date {
    return copiarData(this._vencimento);
  }

  get status(): StatusParcelaDespesa {
    return this._status;
  }

  get pagoEm(): Date | null {
    return this._pagoEm ? copiarData(this._pagoEm) : null;
  }

  get paga(): boolean {
    return this._status === STATUS_PARCELA_DESPESA.PAGA;
  }

  pagar(data: Date): void {
    if (this.paga) throw new ParcelaJaPagaError();

    const quando = validarData(data, "dataPagamento");
    this._status = STATUS_PARCELA_DESPESA.PAGA;
    this._pagoEm = quando;
  }
}

function validarValorPositivo(valor: unknown): Preco {
  try {
    const preco = Preco.criar(valor as number);
    if (preco.centavos <= 0) throw new ValorDespesaInvalidoError();
    return preco;
  } catch {
    throw new ParcelaDespesaInvalidaError(
      "o valor deve ser maior que zero e com até duas casas decimais.",
    );
  }
}
