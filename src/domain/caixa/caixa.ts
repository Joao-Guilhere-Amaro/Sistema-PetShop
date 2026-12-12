import { Preco } from "../shared/preco";
import {
  copiarData,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import {
  CaixaFechadoError,
  CaixaJaFechadoError,
  DataFechamentoInvalidaError,
  MovimentacaoCaixaInvalidaError,
  ValorCaixaInvalidoError,
} from "./errors";
import { MovimentacaoCaixa } from "./movimentacao-caixa";
import { STATUS_CAIXA } from "./status-caixa";
import type { StatusCaixa } from "./status-caixa";
import { efeitoNoSaldoCaixa } from "./tipo-movimentacao-caixa";

export interface CaixaCriacaoProps {
  id: string;
  usuarioId?: string | null;
  dataAbertura: Date;
  valorAbertura: number;
  observacoes?: string | null;
}

export interface CaixaReconstituicaoProps {
  id: string;
  usuarioId: string | null;
  dataAbertura: Date;
  dataFechamento: Date | null;
  status: StatusCaixa;
  valorAbertura: number;
  valorFechamento: number | null;
  observacoes: string | null;
  movimentacoes: readonly MovimentacaoCaixa[];
  atualizadoEm: Date;
}

interface CaixaProps {
  id: string;
  usuarioId: string | null;
  dataAbertura: Date;
  dataFechamento: Date | null;
  status: StatusCaixa;
  valorAbertura: Preco;
  valorFechamento: Preco | null;
  observacoes: string | null;
  movimentacoes: MovimentacaoCaixa[];
  atualizadoEm: Date;
}

/**
 * Caixa diário. O saldo esperado é derivado das movimentações e nunca é
 * persistido; o fechamento registra o valor contado e sua diferença.
 */
export class Caixa {
  private readonly _id: string;
  private readonly _usuarioId: string | null;
  private readonly _dataAbertura: Date;
  private _dataFechamento: Date | null;
  private _status: StatusCaixa;
  private readonly _valorAbertura: Preco;
  private _valorFechamento: Preco | null;
  private readonly _observacoes: string | null;
  private readonly _movimentacoes: MovimentacaoCaixa[];
  private _atualizadoEm: Date;

  private constructor(props: CaixaProps) {
    this._id = props.id;
    this._usuarioId = props.usuarioId;
    this._dataAbertura = props.dataAbertura;
    this._dataFechamento = props.dataFechamento;
    this._status = props.status;
    this._valorAbertura = props.valorAbertura;
    this._valorFechamento = props.valorFechamento;
    this._observacoes = props.observacoes;
    this._movimentacoes = props.movimentacoes;
    this._atualizadoEm = props.atualizadoEm;
  }

  static criar(props: CaixaCriacaoProps): Caixa {
    const dataAbertura = validarData(props.dataAbertura, "dataAbertura");

    return new Caixa({
      id: validarId(props.id, "id"),
      usuarioId: normalizarIdOpcional(props.usuarioId, "usuarioId"),
      dataAbertura,
      dataFechamento: null,
      status: STATUS_CAIXA.ABERTO,
      valorAbertura: validarValorNaoNegativo(
        props.valorAbertura,
        "valor de abertura",
      ),
      valorFechamento: null,
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      movimentacoes: [],
      atualizadoEm: copiarData(dataAbertura),
    });
  }

  static reconstituir(props: CaixaReconstituicaoProps): Caixa {
    return new Caixa({
      id: props.id,
      usuarioId: props.usuarioId,
      dataAbertura: copiarData(props.dataAbertura),
      dataFechamento: props.dataFechamento
        ? copiarData(props.dataFechamento)
        : null,
      status: props.status,
      valorAbertura: Preco.reconstituir(props.valorAbertura),
      valorFechamento:
        props.valorFechamento === null
          ? null
          : Preco.reconstituir(props.valorFechamento),
      observacoes: props.observacoes,
      movimentacoes: [...props.movimentacoes],
      atualizadoEm: copiarData(props.atualizadoEm),
    });
  }

  get id(): string {
    return this._id;
  }

  get usuarioId(): string | null {
    return this._usuarioId;
  }

  get dataAbertura(): Date {
    return copiarData(this._dataAbertura);
  }

  get dataFechamento(): Date | null {
    return this._dataFechamento ? copiarData(this._dataFechamento) : null;
  }

  get status(): StatusCaixa {
    return this._status;
  }

  get valorAbertura(): Preco {
    return this._valorAbertura;
  }

  get valorFechamento(): Preco | null {
    return this._valorFechamento;
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get movimentacoes(): readonly MovimentacaoCaixa[] {
    return Object.freeze([...this._movimentacoes]);
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  get saldoEsperadoCentavos(): number {
    return this._movimentacoes.reduce(
      (saldo, movimentacao) =>
        saldo +
        movimentacao.valor.centavos * efeitoNoSaldoCaixa(movimentacao.tipo),
      this._valorAbertura.centavos,
    );
  }

  get saldoEsperado(): number {
    return this.saldoEsperadoCentavos / 100;
  }

  get diferencaFechamentoCentavos(): number | null {
    if (this._valorFechamento === null) return null;
    return this._valorFechamento.centavos - this.saldoEsperadoCentavos;
  }

  get diferencaFechamento(): number | null {
    const diferenca = this.diferencaFechamentoCentavos;
    return diferenca === null ? null : diferenca / 100;
  }

  registrarMovimentacao(movimentacao: MovimentacaoCaixa): void {
    if (this._status === STATUS_CAIXA.FECHADO) {
      throw new CaixaFechadoError();
    }
    if (movimentacao.caixaId !== this._id) {
      throw new MovimentacaoCaixaInvalidaError(
        "a movimentação pertence a outro caixa.",
      );
    }
    if (
      this._movimentacoes.some(
        (existente) => existente.id === movimentacao.id,
      )
    ) {
      throw new MovimentacaoCaixaInvalidaError(
        "já existe movimentação com o mesmo identificador.",
      );
    }

    this._movimentacoes.push(movimentacao);
    this._atualizadoEm = copiarData(movimentacao.dataHora);
  }

  fechar(data: Date, valorContado: number): void {
    if (this._status === STATUS_CAIXA.FECHADO) {
      throw new CaixaJaFechadoError();
    }

    const quando = validarData(data, "dataFechamento");
    if (quando.getTime() < this._dataAbertura.getTime()) {
      throw new DataFechamentoInvalidaError();
    }
    const contado = validarValorNaoNegativo(valorContado, "valor contado");

    this._status = STATUS_CAIXA.FECHADO;
    this._dataFechamento = quando;
    this._valorFechamento = contado;
    this._atualizadoEm = copiarData(quando);
  }
}

function validarValorNaoNegativo(valor: unknown, campo: string): Preco {
  try {
    return Preco.criar(valor as number);
  } catch {
    throw new ValorCaixaInvalidoError(
      `o ${campo} deve ser não negativo e com até duas casas decimais.`,
    );
  }
}

function normalizarIdOpcional(valor: unknown, campo: string): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim().length === 0) return null;
  return validarId(valor, campo);
}
