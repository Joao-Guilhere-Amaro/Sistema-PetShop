import { Preco } from "../shared/preco";
import {
  copiarData,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import { Quantidade } from "../produto/quantidade";
import {
  DevolucaoSemRecebimentoError,
  MovimentacaoEstoqueInvalidaError,
  OrigemIncompativelComTipoError,
  TipoMovimentacaoInvalidoError,
} from "./errors";
import {
  OrigemMovimentacao,
} from "./origem-movimentacao";
import {
  ehAjuste,
  validarTipoMovimentacaoEstoque,
} from "./tipo-movimentacao-estoque";
import type { TipoMovimentacaoEstoque } from "./tipo-movimentacao-estoque";

export interface MovimentacaoEstoqueCriacaoProps {
  id: string;
  produtoId: string;
  tipo: TipoMovimentacaoEstoque;
  quantidade: Quantidade;
  origem: OrigemMovimentacao;
  custoUnitario?: number | null;
  observacoes?: string | null;
  usuarioId?: string | null;
  dataHora: Date;
}

export interface MovimentacaoEstoqueReconstituicaoProps {
  id: string;
  produtoId: string;
  tipo: TipoMovimentacaoEstoque;
  quantidade: Quantidade;
  origem: OrigemMovimentacao;
  custoUnitario: number | null;
  observacoes: string | null;
  usuarioId: string | null;
  dataHora: Date;
}

interface MovimentacaoEstoqueProps {
  id: string;
  produtoId: string;
  tipo: TipoMovimentacaoEstoque;
  quantidade: Quantidade;
  origem: OrigemMovimentacao;
  custoUnitario: Preco | null;
  observacoes: string | null;
  usuarioId: string | null;
  dataHora: Date;
}

/**
 * Movimentação de estoque imutável. Não existe alteração: corrigir um
 * lançamento significa criar outro lançamento compensatório.
 */
export class MovimentacaoEstoque {
  private readonly _id: string;
  private readonly _produtoId: string;
  private readonly _tipo: TipoMovimentacaoEstoque;
  private readonly _quantidade: Quantidade;
  private readonly _origem: OrigemMovimentacao;
  private readonly _custoUnitario: Preco | null;
  private readonly _observacoes: string | null;
  private readonly _usuarioId: string | null;
  private readonly _dataHora: Date;

  private constructor(props: MovimentacaoEstoqueProps) {
    this._id = props.id;
    this._produtoId = props.produtoId;
    this._tipo = props.tipo;
    this._quantidade = props.quantidade;
    this._origem = props.origem;
    this._custoUnitario = props.custoUnitario;
    this._observacoes = props.observacoes;
    this._usuarioId = props.usuarioId;
    this._dataHora = props.dataHora;
    Object.freeze(this);
  }

  static criar(props: MovimentacaoEstoqueCriacaoProps): MovimentacaoEstoque {
    const tipo = validarTipoMovimentacaoEstoque(props.tipo);
    const quantidade = validarQuantidade(props.quantidade);
    const origem = validarOrigem(props.origem);
    validarCompatibilidadeOrigem(tipo, origem);
    const dataHora = validarData(props.dataHora, "dataHora");

    return new MovimentacaoEstoque({
      id: validarId(props.id, "id"),
      produtoId: validarId(props.produtoId, "produtoId"),
      tipo,
      quantidade,
      origem,
      custoUnitario: validarCusto(props.custoUnitario),
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      usuarioId: normalizarUsuarioId(props.usuarioId),
      dataHora,
    });
  }

  static reconstituir(
    props: MovimentacaoEstoqueReconstituicaoProps,
  ): MovimentacaoEstoque {
    if (!(props.origem instanceof OrigemMovimentacao)) {
      throw new MovimentacaoEstoqueInvalidaError("a origem é obrigatória.");
    }
    if (!(props.quantidade instanceof Quantidade)) {
      throw new MovimentacaoEstoqueInvalidaError(
        "a quantidade deve ser um value object válido.",
      );
    }

    return new MovimentacaoEstoque({
      id: props.id,
      produtoId: props.produtoId,
      tipo: props.tipo,
      quantidade: props.quantidade,
      origem: props.origem,
      custoUnitario:
        props.custoUnitario === null
          ? null
          : Preco.reconstituir(props.custoUnitario),
      observacoes: props.observacoes,
      usuarioId: props.usuarioId,
      dataHora: copiarData(props.dataHora),
    });
  }

  get id(): string {
    return this._id;
  }

  get produtoId(): string {
    return this._produtoId;
  }

  get tipo(): TipoMovimentacaoEstoque {
    return this._tipo;
  }

  get quantidade(): Quantidade {
    return this._quantidade;
  }

  get origem(): OrigemMovimentacao {
    return this._origem;
  }

  get custoUnitario(): Preco | null {
    return this._custoUnitario;
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get usuarioId(): string | null {
    return this._usuarioId;
  }

  get dataHora(): Date {
    return copiarData(this._dataHora);
  }
}

function validarQuantidade(valor: unknown): Quantidade {
  if (!(valor instanceof Quantidade)) {
    throw new MovimentacaoEstoqueInvalidaError(
      "a quantidade deve ser um value object válido.",
    );
  }
  return Quantidade.criar(valor.valor, valor.unidade);
}

function validarOrigem(valor: unknown): OrigemMovimentacao {
  if (!(valor instanceof OrigemMovimentacao)) {
    throw new MovimentacaoEstoqueInvalidaError("a origem é obrigatória.");
  }
  return valor;
}

function validarCusto(valor: number | null | undefined): Preco | null {
  if (valor === null || valor === undefined) return null;
  return Preco.criar(valor);
}

function normalizarUsuarioId(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim().length === 0) return null;
  return validarId(valor, "usuarioId");
}

function validarCompatibilidadeOrigem(
  tipo: TipoMovimentacaoEstoque,
  origem: OrigemMovimentacao,
): void {
  if (ehAjuste(tipo)) {
    if (origem.tipo !== "AJUSTE") {
      throw new OrigemIncompativelComTipoError(tipo, origem.tipo);
    }
    return;
  }

  if (tipo === "ENTRADA") {
    if (origem.tipo === "COMPRA") return;
    if (origem.tipo === "DEVOLUCAO") {
      if (!origem.recebimentoConfirmado) {
        throw new DevolucaoSemRecebimentoError();
      }
      return;
    }
    throw new OrigemIncompativelComTipoError(tipo, origem.tipo);
  }

  if (origem.tipo === "VENDA") return;
  throw new OrigemIncompativelComTipoError(tipo, origem.tipo);
}
