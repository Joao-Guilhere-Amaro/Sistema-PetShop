import { Preco } from "../shared/preco";
import {
  copiarData,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import {
  ParcelasPagamentoInvalidasError,
  PagamentoAprovadoNaoPodeSerCanceladoError,
  PagamentoCanceladoNaoPodeSerRecebidoError,
  PagamentoEstornadoNaoPodeSerRecebidoError,
  PagamentoJaCanceladoError,
  PagamentoJaRecebidoError,
  PagamentoNaoAprovadoParaEstornoError,
  ValorEstornoExcedeRecebidoError,
  ValorPagamentoInvalidoError,
} from "./errors";
import { Estorno } from "./estorno";
import { validarFormaPagamento } from "./forma-pagamento";
import type { FormaPagamento } from "./forma-pagamento";
import { STATUS_PAGAMENTO } from "./status-pagamento";
import type { StatusPagamento } from "./status-pagamento";

export interface PagamentoCriacaoProps {
  id: string;
  vendaId: string;
  forma: FormaPagamento;
  valor: number;
  parcelas?: number;
  bandeira?: string | null;
  codigoAutorizacao?: string | null;
  observacoes?: string | null;
  criadoEm: Date;
}

export interface PagamentoReconstituicaoProps {
  id: string;
  vendaId: string;
  forma: FormaPagamento;
  status: StatusPagamento;
  valor: number;
  dataPagamento: Date | null;
  parcelas: number;
  bandeira: string | null;
  codigoAutorizacao: string | null;
  observacoes: string | null;
  estornos: readonly Estorno[];
  atualizadoEm: Date;
}

interface PagamentoProps {
  id: string;
  vendaId: string;
  forma: FormaPagamento;
  status: StatusPagamento;
  valor: Preco;
  dataPagamento: Date | null;
  parcelas: number;
  bandeira: string | null;
  codigoAutorizacao: string | null;
  observacoes: string | null;
  estornos: Estorno[];
  atualizadoEm: Date;
}

/**
 * Pagamento de venda. Recebimento e estorno alteram apenas o status e criam
 * registros históricos; o valor original nunca é sobrescrito.
 */
export class Pagamento {
  private readonly _id: string;
  private readonly _vendaId: string;
  private readonly _forma: FormaPagamento;
  private _status: StatusPagamento;
  private readonly _valor: Preco;
  private _dataPagamento: Date | null;
  private readonly _parcelas: number;
  private readonly _bandeira: string | null;
  private readonly _codigoAutorizacao: string | null;
  private readonly _observacoes: string | null;
  private readonly _estornos: Estorno[];
  private _atualizadoEm: Date;

  private constructor(props: PagamentoProps) {
    this._id = props.id;
    this._vendaId = props.vendaId;
    this._forma = props.forma;
    this._status = props.status;
    this._valor = props.valor;
    this._dataPagamento = props.dataPagamento;
    this._parcelas = props.parcelas;
    this._bandeira = props.bandeira;
    this._codigoAutorizacao = props.codigoAutorizacao;
    this._observacoes = props.observacoes;
    this._estornos = props.estornos;
    this._atualizadoEm = props.atualizadoEm;
  }

  static criar(props: PagamentoCriacaoProps): Pagamento {
    const valor = validarValorPositivo(props.valor);
    const parcelas = validarParcelas(props.parcelas ?? 1);
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Pagamento({
      id: validarId(props.id, "id"),
      vendaId: validarId(props.vendaId, "vendaId"),
      forma: validarFormaPagamento(props.forma),
      status: STATUS_PAGAMENTO.PENDENTE,
      valor,
      dataPagamento: null,
      parcelas,
      bandeira: textoOpcional(props.bandeira, "bandeira"),
      codigoAutorizacao: textoOpcional(
        props.codigoAutorizacao,
        "codigoAutorizacao",
      ),
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      estornos: [],
      atualizadoEm: copiarData(criadoEm),
    });
  }

  static reconstituir(props: PagamentoReconstituicaoProps): Pagamento {
    return new Pagamento({
      id: props.id,
      vendaId: props.vendaId,
      forma: props.forma,
      status: props.status,
      valor: Preco.reconstituir(props.valor),
      dataPagamento: props.dataPagamento
        ? copiarData(props.dataPagamento)
        : null,
      parcelas: props.parcelas,
      bandeira: props.bandeira,
      codigoAutorizacao: props.codigoAutorizacao,
      observacoes: props.observacoes,
      estornos: [...props.estornos],
      atualizadoEm: copiarData(props.atualizadoEm),
    });
  }

  get id(): string {
    return this._id;
  }

  get vendaId(): string {
    return this._vendaId;
  }

  get forma(): FormaPagamento {
    return this._forma;
  }

  get status(): StatusPagamento {
    return this._status;
  }

  get valor(): Preco {
    return this._valor;
  }

  get dataPagamento(): Date | null {
    return this._dataPagamento ? copiarData(this._dataPagamento) : null;
  }

  get parcelas(): number {
    return this._parcelas;
  }

  get bandeira(): string | null {
    return this._bandeira;
  }

  get codigoAutorizacao(): string | null {
    return this._codigoAutorizacao;
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get estornos(): readonly Estorno[] {
    return Object.freeze([...this._estornos]);
  }

  get valorEstornado(): Preco {
    return this._estornos.reduce(
      (total, estorno) => total.adicionar(estorno.valor),
      Preco.zero(),
    );
  }

  get valorRecebido(): Preco {
    if (this._status !== STATUS_PAGAMENTO.APROVADO) return Preco.zero();
    return this._valor.subtrair(this.valorEstornado);
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  receber(data: Date): void {
    if (this._status === STATUS_PAGAMENTO.APROVADO) {
      throw new PagamentoJaRecebidoError();
    }
    if (this._status === STATUS_PAGAMENTO.CANCELADO) {
      throw new PagamentoCanceladoNaoPodeSerRecebidoError();
    }
    if (this._status === STATUS_PAGAMENTO.ESTORNADO) {
      throw new PagamentoEstornadoNaoPodeSerRecebidoError();
    }

    const quando = validarData(data, "dataPagamento");
    this._status = STATUS_PAGAMENTO.APROVADO;
    this._dataPagamento = quando;
    this._atualizadoEm = copiarData(quando);
  }

  cancelar(data: Date): void {
    if (this._status === STATUS_PAGAMENTO.CANCELADO) {
      throw new PagamentoJaCanceladoError();
    }
    if (this._status === STATUS_PAGAMENTO.APROVADO) {
      throw new PagamentoAprovadoNaoPodeSerCanceladoError();
    }
    if (this._status === STATUS_PAGAMENTO.ESTORNADO) {
      throw new PagamentoEstornadoNaoPodeSerRecebidoError();
    }

    const quando = validarData(data, "data");
    this._status = STATUS_PAGAMENTO.CANCELADO;
    this._atualizadoEm = copiarData(quando);
  }

  estornar(valor: number, data: Date, motivo: string): void {
    if (this._status !== STATUS_PAGAMENTO.APROVADO) {
      throw new PagamentoNaoAprovadoParaEstornoError();
    }

    const estorno = Estorno.criar({
      pagamentoId: this._id,
      valor,
      motivo,
      data,
    });
    const totalEstornado = this.valorEstornado.adicionar(estorno.valor);
    if (totalEstornado.centavos > this._valor.centavos) {
      throw new ValorEstornoExcedeRecebidoError();
    }

    this._estornos.push(estorno);
    if (totalEstornado.centavos === this._valor.centavos) {
      this._status = STATUS_PAGAMENTO.ESTORNADO;
    }
    this._atualizadoEm = copiarData(estorno.data);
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

function validarParcelas(valor: unknown): number {
  if (
    typeof valor !== "number" ||
    !Number.isInteger(valor) ||
    valor <= 0
  ) {
    throw new ParcelasPagamentoInvalidasError();
  }
  return valor;
}
