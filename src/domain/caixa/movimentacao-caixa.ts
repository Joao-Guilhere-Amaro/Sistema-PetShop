import { Preco } from "../shared/preco";
import {
  copiarData,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import {
  DescricaoMovimentacaoCaixaInvalidaError,
  ValorMovimentacaoCaixaInvalidoError,
} from "./errors";
import {
  validarTipoMovimentacaoCaixa,
} from "./tipo-movimentacao-caixa";
import type { TipoMovimentacaoCaixa } from "./tipo-movimentacao-caixa";

export interface MovimentacaoCaixaCriacaoProps {
  id: string;
  caixaId: string;
  tipo: TipoMovimentacaoCaixa;
  valor: number;
  descricao: string;
  dataHora: Date;
  pagamentoId?: string | null;
  despesaId?: string | null;
}

export interface MovimentacaoCaixaReconstituicaoProps {
  id: string;
  caixaId: string;
  tipo: TipoMovimentacaoCaixa;
  valor: number;
  descricao: string;
  dataHora: Date;
  pagamentoId: string | null;
  despesaId: string | null;
}

/** Lançamento imutável no caixa. */
export class MovimentacaoCaixa {
  private readonly _id: string;
  private readonly _caixaId: string;
  private readonly _tipo: TipoMovimentacaoCaixa;
  private readonly _valor: Preco;
  private readonly _descricao: string;
  private readonly _dataHora: Date;
  private readonly _pagamentoId: string | null;
  private readonly _despesaId: string | null;

  private constructor(props: {
    id: string;
    caixaId: string;
    tipo: TipoMovimentacaoCaixa;
    valor: Preco;
    descricao: string;
    dataHora: Date;
    pagamentoId: string | null;
    despesaId: string | null;
  }) {
    this._id = props.id;
    this._caixaId = props.caixaId;
    this._tipo = props.tipo;
    this._valor = props.valor;
    this._descricao = props.descricao;
    this._dataHora = props.dataHora;
    this._pagamentoId = props.pagamentoId;
    this._despesaId = props.despesaId;
    Object.freeze(this);
  }

  static criar(props: MovimentacaoCaixaCriacaoProps): MovimentacaoCaixa {
    return new MovimentacaoCaixa({
      id: validarId(props.id, "id"),
      caixaId: validarId(props.caixaId, "caixaId"),
      tipo: validarTipoMovimentacaoCaixa(props.tipo),
      valor: validarValorPositivo(props.valor),
      descricao: validarDescricao(props.descricao),
      dataHora: validarData(props.dataHora, "dataHora"),
      pagamentoId: normalizarIdOpcional(props.pagamentoId, "pagamentoId"),
      despesaId: normalizarIdOpcional(props.despesaId, "despesaId"),
    });
  }

  static reconstituir(
    props: MovimentacaoCaixaReconstituicaoProps,
  ): MovimentacaoCaixa {
    return new MovimentacaoCaixa({
      id: props.id,
      caixaId: props.caixaId,
      tipo: props.tipo,
      valor: Preco.reconstituir(props.valor),
      descricao: props.descricao,
      dataHora: copiarData(props.dataHora),
      pagamentoId: props.pagamentoId,
      despesaId: props.despesaId,
    });
  }

  get id(): string {
    return this._id;
  }

  get caixaId(): string {
    return this._caixaId;
  }

  get tipo(): TipoMovimentacaoCaixa {
    return this._tipo;
  }

  get valor(): Preco {
    return this._valor;
  }

  get descricao(): string {
    return this._descricao;
  }

  get dataHora(): Date {
    return copiarData(this._dataHora);
  }

  get pagamentoId(): string | null {
    return this._pagamentoId;
  }

  get despesaId(): string | null {
    return this._despesaId;
  }
}

function validarValorPositivo(valor: unknown): Preco {
  try {
    const preco = Preco.criar(valor as number);
    if (preco.centavos <= 0) throw new ValorMovimentacaoCaixaInvalidoError();
    return preco;
  } catch {
    throw new ValorMovimentacaoCaixaInvalidoError();
  }
}

function validarDescricao(valor: unknown): string {
  const texto = textoOpcional(valor, "descricao");
  if (texto === null) throw new DescricaoMovimentacaoCaixaInvalidaError();
  return texto;
}

function normalizarIdOpcional(valor: unknown, campo: string): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim().length === 0) return null;
  return validarId(valor, campo);
}
