import { Preco } from "../shared/preco";
import {
  copiarData,
  motivoObrigatorio,
  validarData,
  validarId,
} from "../shared/validacao";
import { ValorPagamentoInvalidoError } from "./errors";

export interface EstornoCriacaoProps {
  pagamentoId: string;
  valor: number;
  motivo: string;
  data: Date;
}

/** Estorno imutável de um pagamento; nunca altera o valor original. */
export class Estorno {
  private readonly _pagamentoId: string;
  private readonly _valor: Preco;
  private readonly _motivo: string;
  private readonly _data: Date;

  private constructor(
    pagamentoId: string,
    valor: Preco,
    motivo: string,
    data: Date,
  ) {
    this._pagamentoId = pagamentoId;
    this._valor = valor;
    this._motivo = motivo;
    this._data = data;
    Object.freeze(this);
  }

  static criar(props: EstornoCriacaoProps): Estorno {
    const valor = validarValorPositivo(props.valor);

    return new Estorno(
      validarId(props.pagamentoId, "pagamentoId"),
      valor,
      motivoObrigatorio(props.motivo, "motivo"),
      validarData(props.data, "data"),
    );
  }

  static reconstituir(props: EstornoCriacaoProps): Estorno {
    return new Estorno(
      props.pagamentoId,
      Preco.reconstituir(props.valor),
      props.motivo,
      copiarData(props.data),
    );
  }

  get pagamentoId(): string {
    return this._pagamentoId;
  }

  get valor(): Preco {
    return this._valor;
  }

  get motivo(): string {
    return this._motivo;
  }

  get data(): Date {
    return copiarData(this._data);
  }

  equals(outro: Estorno): boolean {
    return (
      outro instanceof Estorno &&
      outro._pagamentoId === this._pagamentoId &&
      outro._valor.equals(this._valor) &&
      outro._motivo === this._motivo &&
      outro._data.getTime() === this._data.getTime()
    );
  }
}

function validarValorPositivo(valor: unknown): Preco {
  try {
    const preco = Preco.criar(valor as number);
    if (preco.centavos <= 0) throw new ValorPagamentoInvalidoError();
    return preco;
  } catch {
    throw new ValorPagamentoInvalidoError();
  }
}
