import { Preco } from "../shared/preco";
import {
  copiarData,
  motivoObrigatorio,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import { validarCategoriaDespesa } from "./categoria-despesa";
import type { CategoriaDespesa } from "./categoria-despesa";
import {
  DespesaCanceladaNaoPodeSerPagaError,
  DespesaComParcelaPagaNaoPodeSerCanceladaError,
  DespesaJaCanceladaError,
  DespesaJaPagaError,
  DespesaPagaNaoPodeSerCanceladaError,
  DespesaSemParcelasError,
  DescricaoDespesaInvalidaError,
  ParcelaDespesaInvalidaError,
  ParcelaDespesaNaoEncontradaError,
  TotalParcelasIncompativelError,
  ValorDespesaInvalidoError,
} from "./errors";
import { ParcelaDespesa } from "./parcela-despesa";
import { STATUS_DESPESA } from "./status-despesa";
import type { StatusDespesa } from "./status-despesa";

export interface DespesaCriacaoProps {
  id: string;
  descricao: string;
  categoria: CategoriaDespesa;
  valor: number;
  vencimento: Date;
  parcelas: readonly ParcelaDespesa[];
  observacoes?: string | null;
  criadoEm: Date;
}

export interface DespesaReconstituicaoProps {
  id: string;
  descricao: string;
  categoria: CategoriaDespesa;
  valor: number;
  vencimento: Date;
  parcelas: readonly ParcelaDespesa[];
  status: StatusDespesa;
  pagoEm: Date | null;
  canceladaEm: Date | null;
  motivoCancelamento: string | null;
  observacoes: string | null;
  atualizadoEm: Date;
}

interface DespesaProps {
  id: string;
  descricao: string;
  categoria: CategoriaDespesa;
  valor: Preco;
  vencimento: Date;
  parcelas: ParcelaDespesa[];
  status: StatusDespesa;
  pagoEm: Date | null;
  canceladaEm: Date | null;
  motivoCancelamento: string | null;
  observacoes: string | null;
  atualizadoEm: Date;
}

/**
 * Despesa operacional com parcelas. Pagamentos e cancelamento preservam as
 * parcelas e o valor histórico; a despesa só fica PAGA quando todas as
 * parcelas estiverem pagas.
 */
export class Despesa {
  private readonly _id: string;
  private readonly _descricao: string;
  private readonly _categoria: CategoriaDespesa;
  private readonly _valor: Preco;
  private readonly _vencimento: Date;
  private readonly _parcelas: ParcelaDespesa[];
  private _status: StatusDespesa;
  private _pagoEm: Date | null;
  private _canceladaEm: Date | null;
  private _motivoCancelamento: string | null;
  private readonly _observacoes: string | null;
  private _atualizadoEm: Date;

  private constructor(props: DespesaProps) {
    this._id = props.id;
    this._descricao = props.descricao;
    this._categoria = props.categoria;
    this._valor = props.valor;
    this._vencimento = props.vencimento;
    this._parcelas = props.parcelas;
    this._status = props.status;
    this._pagoEm = props.pagoEm;
    this._canceladaEm = props.canceladaEm;
    this._motivoCancelamento = props.motivoCancelamento;
    this._observacoes = props.observacoes;
    this._atualizadoEm = props.atualizadoEm;
  }

  static criar(props: DespesaCriacaoProps): Despesa {
    const descricao = validarDescricao(props.descricao);
    const categoria = validarCategoriaDespesa(props.categoria);
    const valor = validarValorPositivo(props.valor);
    const vencimento = validarData(props.vencimento, "vencimento");
    const parcelas = validarParcelas(props.parcelas, valor);
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Despesa({
      id: validarId(props.id, "id"),
      descricao,
      categoria,
      valor,
      vencimento,
      parcelas,
      status: STATUS_DESPESA.PENDENTE,
      pagoEm: null,
      canceladaEm: null,
      motivoCancelamento: null,
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      atualizadoEm: copiarData(criadoEm),
    });
  }

  static reconstituir(props: DespesaReconstituicaoProps): Despesa {
    return new Despesa({
      id: props.id,
      descricao: props.descricao,
      categoria: props.categoria,
      valor: Preco.reconstituir(props.valor),
      vencimento: copiarData(props.vencimento),
      parcelas: [...props.parcelas],
      status: props.status,
      pagoEm: props.pagoEm ? copiarData(props.pagoEm) : null,
      canceladaEm: props.canceladaEm
        ? copiarData(props.canceladaEm)
        : null,
      motivoCancelamento: props.motivoCancelamento,
      observacoes: props.observacoes,
      atualizadoEm: copiarData(props.atualizadoEm),
    });
  }

  get id(): string {
    return this._id;
  }

  get descricao(): string {
    return this._descricao;
  }

  get categoria(): CategoriaDespesa {
    return this._categoria;
  }

  get valor(): Preco {
    return this._valor;
  }

  get vencimento(): Date {
    return copiarData(this._vencimento);
  }

  get parcelas(): readonly ParcelaDespesa[] {
    return Object.freeze([...this._parcelas]);
  }

  get status(): StatusDespesa {
    return this._status;
  }

  get pagoEm(): Date | null {
    return this._pagoEm ? copiarData(this._pagoEm) : null;
  }

  get canceladaEm(): Date | null {
    return this._canceladaEm ? copiarData(this._canceladaEm) : null;
  }

  get motivoCancelamento(): string | null {
    return this._motivoCancelamento;
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  get valorPago(): Preco {
    return this._parcelas
      .filter((parcela) => parcela.paga)
      .reduce(
        (total, parcela) => total.adicionar(parcela.valor),
        Preco.zero(),
      );
  }

  get saldoPendente(): Preco {
    return this._valor.subtrair(this.valorPago);
  }

  pagarParcela(parcelaId: string, data: Date): void {
    if (this._status === STATUS_DESPESA.CANCELADA) {
      throw new DespesaCanceladaNaoPodeSerPagaError();
    }
    if (this._status === STATUS_DESPESA.PAGA) {
      throw new DespesaJaPagaError();
    }

    const parcela = this._parcelas.find(
      (item) => item.id === parcelaId,
    );
    if (!parcela) {
      throw new ParcelaDespesaNaoEncontradaError(parcelaId);
    }

    parcela.pagar(data);
    if (this._parcelas.every((item) => item.paga)) {
      this._status = STATUS_DESPESA.PAGA;
      this._pagoEm = copiarData(validarData(data, "dataPagamento"));
    }
    this._atualizadoEm = copiarData(validarData(data, "dataPagamento"));
  }

  pagar(data: Date): void {
    if (this._status === STATUS_DESPESA.CANCELADA) {
      throw new DespesaCanceladaNaoPodeSerPagaError();
    }
    if (this._status === STATUS_DESPESA.PAGA) {
      throw new DespesaJaPagaError();
    }

    const quando = validarData(data, "dataPagamento");
    for (const parcela of this._parcelas) {
      if (!parcela.paga) parcela.pagar(quando);
    }

    this._status = STATUS_DESPESA.PAGA;
    this._pagoEm = quando;
    this._atualizadoEm = copiarData(quando);
  }

  cancelar(data: Date, motivo: string): void {
    if (this._status === STATUS_DESPESA.PAGA) {
      throw new DespesaPagaNaoPodeSerCanceladaError();
    }
    if (this._status === STATUS_DESPESA.CANCELADA) {
      throw new DespesaJaCanceladaError();
    }
    if (this._parcelas.some((parcela) => parcela.paga)) {
      throw new DespesaComParcelaPagaNaoPodeSerCanceladaError();
    }

    const quando = validarData(data, "dataCancelamento");
    const motivoValidado = motivoObrigatorio(motivo, "motivoCancelamento");

    this._status = STATUS_DESPESA.CANCELADA;
    this._canceladaEm = quando;
    this._motivoCancelamento = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }
}

function validarDescricao(valor: unknown): string {
  if (typeof valor !== "string") throw new DescricaoDespesaInvalidaError();

  const descricao = valor.trim();
  if (descricao.length < 3 || descricao.length > 500) {
    throw new DescricaoDespesaInvalidaError();
  }
  return descricao;
}

function validarValorPositivo(valor: unknown): Preco {
  try {
    const preco = Preco.criar(valor as number);
    if (preco.centavos <= 0) throw new ValorDespesaInvalidoError();
    return preco;
  } catch {
    throw new ValorDespesaInvalidoError();
  }
}

function validarParcelas(
  parcelas: readonly ParcelaDespesa[],
  valor: Preco,
): ParcelaDespesa[] {
  if (!Array.isArray(parcelas) || parcelas.length === 0) {
    throw new DespesaSemParcelasError();
  }

  const ids = new Set<string>();
  const validadas: ParcelaDespesa[] = [];

  for (const parcela of parcelas) {
    if (!(parcela instanceof ParcelaDespesa)) {
      throw new ParcelaDespesaInvalidaError(
        "todas as parcelas devem ser objetos válidos.",
      );
    }
    if (ids.has(parcela.id)) {
      throw new ParcelaDespesaInvalidaError(
        "não pode haver parcelas com o mesmo identificador.",
      );
    }
    ids.add(parcela.id);
    validadas.push(
      ParcelaDespesa.criar({
        id: parcela.id,
        valor: parcela.valor.valor,
        vencimento: parcela.vencimento,
      }),
    );
  }

  const total = validadas.reduce(
    (soma, parcela) => soma.adicionar(parcela.valor),
    Preco.zero(),
  );
  if (!total.equals(valor)) throw new TotalParcelasIncompativelError();

  return validadas;
}
