import { Preco } from "../shared/preco";
import {
  copiarData,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import {
  CompraCanceladaNaoPodeSerRecebidaError,
  CompraJaCanceladaError,
  CompraJaRecebidaError,
  CompraRecebidaNaoPodeSerCanceladaError,
  CompraSemFornecedorError,
  CompraSemItensError,
  DataRecebimentoInvalidaError,
  DescontoCompraInvalidoError,
  ItemCompraInvalidoError,
  TransicaoStatusCompraInvalidaError,
} from "./errors";
import { ItemCompra } from "./item-compra";
import { STATUS_COMPRA, transicaoCompraPermitida } from "./status-compra";
import type { StatusCompra } from "./status-compra";

export interface CompraCriacaoProps {
  id: string;
  fornecedorId: string;
  numero?: string | null;
  dataCompra: Date;
  itens: readonly ItemCompra[];
  desconto?: number;
  acrescimo?: number;
  observacoes?: string | null;
  usuarioId?: string | null;
}

export interface CompraReconstituicaoProps {
  id: string;
  fornecedorId: string;
  numero: string | null;
  dataCompra: Date;
  dataRecebimento: Date | null;
  status: StatusCompra;
  itens: readonly ItemCompra[];
  subtotal: number;
  desconto: number;
  acrescimo: number;
  valorTotal: number;
  observacoes: string | null;
  usuarioId: string | null;
  atualizadoEm: Date;
}

interface CompraProps {
  id: string;
  fornecedorId: string;
  numero: string | null;
  dataCompra: Date;
  dataRecebimento: Date | null;
  status: StatusCompra;
  itens: ItemCompra[];
  subtotal: Preco;
  desconto: Preco;
  acrescimo: Preco;
  valorTotal: Preco;
  observacoes: string | null;
  usuarioId: string | null;
  atualizadoEm: Date;
}

/**
 * Compra de produtos. O total é derivado dos itens com desconto e acréscimo;
 * receber/cancelar apenas mudam o status e preservam todo o histórico.
 *
 * `desconto` e `acrescimo` existem no domínio, mas ainda não têm colunas no
 * contrato Prisma; a persistência precisará evoluir para armazená-los.
 */
export class Compra {
  private readonly _id: string;
  private readonly _fornecedorId: string;
  private readonly _numero: string | null;
  private readonly _dataCompra: Date;
  private _dataRecebimento: Date | null;
  private _status: StatusCompra;
  private readonly _itens: ItemCompra[];
  private readonly _subtotal: Preco;
  private readonly _desconto: Preco;
  private readonly _acrescimo: Preco;
  private readonly _valorTotal: Preco;
  private readonly _observacoes: string | null;
  private readonly _usuarioId: string | null;
  private _atualizadoEm: Date;

  private constructor(props: CompraProps) {
    this._id = props.id;
    this._fornecedorId = props.fornecedorId;
    this._numero = props.numero;
    this._dataCompra = props.dataCompra;
    this._dataRecebimento = props.dataRecebimento;
    this._status = props.status;
    this._itens = props.itens;
    this._subtotal = props.subtotal;
    this._desconto = props.desconto;
    this._acrescimo = props.acrescimo;
    this._valorTotal = props.valorTotal;
    this._observacoes = props.observacoes;
    this._usuarioId = props.usuarioId;
    this._atualizadoEm = props.atualizadoEm;
  }

  static criar(props: CompraCriacaoProps): Compra {
    const fornecedorId = validarFornecedorId(props.fornecedorId);
    const itens = validarItens(props.itens);
    const dataCompra = validarData(props.dataCompra, "dataCompra");
    const desconto = Preco.criar(props.desconto ?? 0);
    const acrescimo = Preco.criar(props.acrescimo ?? 0);
    const subtotal = calcularSubtotal(itens);

    if (desconto.centavos > subtotal.centavos) {
      throw new DescontoCompraInvalidoError();
    }

    return new Compra({
      id: validarId(props.id, "id"),
      fornecedorId,
      numero: textoOpcional(props.numero, "numero"),
      dataCompra,
      dataRecebimento: null,
      status: STATUS_COMPRA.PENDENTE,
      itens: [...itens],
      subtotal,
      desconto,
      acrescimo,
      valorTotal: subtotal.subtrair(desconto).adicionar(acrescimo),
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      usuarioId: normalizarUsuarioId(props.usuarioId),
      atualizadoEm: copiarData(dataCompra),
    });
  }

  static reconstituir(props: CompraReconstituicaoProps): Compra {
    return new Compra({
      id: props.id,
      fornecedorId: props.fornecedorId,
      numero: props.numero,
      dataCompra: copiarData(props.dataCompra),
      dataRecebimento: props.dataRecebimento
        ? copiarData(props.dataRecebimento)
        : null,
      status: props.status,
      itens: [...props.itens],
      subtotal: Preco.reconstituir(props.subtotal),
      desconto: Preco.reconstituir(props.desconto),
      acrescimo: Preco.reconstituir(props.acrescimo),
      valorTotal: Preco.reconstituir(props.valorTotal),
      observacoes: props.observacoes,
      usuarioId: props.usuarioId,
      atualizadoEm: copiarData(props.atualizadoEm),
    });
  }

  get id(): string {
    return this._id;
  }

  get fornecedorId(): string {
    return this._fornecedorId;
  }

  get numero(): string | null {
    return this._numero;
  }

  get dataCompra(): Date {
    return copiarData(this._dataCompra);
  }

  get dataRecebimento(): Date | null {
    return this._dataRecebimento ? copiarData(this._dataRecebimento) : null;
  }

  get status(): StatusCompra {
    return this._status;
  }

  get itens(): readonly ItemCompra[] {
    return Object.freeze([...this._itens]);
  }

  get subtotal(): Preco {
    return this._subtotal;
  }

  get desconto(): Preco {
    return this._desconto;
  }

  get acrescimo(): Preco {
    return this._acrescimo;
  }

  get valorTotal(): Preco {
    return this._valorTotal;
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get usuarioId(): string | null {
    return this._usuarioId;
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  receber(data: Date): void {
    if (this._status === STATUS_COMPRA.CANCELADA) {
      throw new CompraCanceladaNaoPodeSerRecebidaError();
    }
    if (this._status === STATUS_COMPRA.RECEBIDA) {
      throw new CompraJaRecebidaError();
    }

    const quando = validarData(data, "dataRecebimento");
    if (quando.getTime() < this._dataCompra.getTime()) {
      throw new DataRecebimentoInvalidaError();
    }
    this.garantirTransicao(STATUS_COMPRA.RECEBIDA);

    this._status = STATUS_COMPRA.RECEBIDA;
    this._dataRecebimento = quando;
    this._atualizadoEm = copiarData(quando);
  }

  cancelar(data: Date): void {
    if (this._status === STATUS_COMPRA.RECEBIDA) {
      throw new CompraRecebidaNaoPodeSerCanceladaError();
    }
    if (this._status === STATUS_COMPRA.CANCELADA) {
      throw new CompraJaCanceladaError();
    }

    const quando = validarData(data, "data");
    this.garantirTransicao(STATUS_COMPRA.CANCELADA);

    this._status = STATUS_COMPRA.CANCELADA;
    this._atualizadoEm = copiarData(quando);
  }

  private garantirTransicao(para: StatusCompra): void {
    if (!transicaoCompraPermitida(this._status, para)) {
      throw new TransicaoStatusCompraInvalidaError(this._status, para);
    }
  }
}

function validarFornecedorId(valor: unknown): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw new CompraSemFornecedorError();
  }
  return valor.trim();
}

function validarItens(
  itens: readonly ItemCompra[],
): readonly ItemCompra[] {
  if (!Array.isArray(itens) || itens.length === 0) {
    throw new CompraSemItensError();
  }

  return itens.map((item) => {
    if (!(item instanceof ItemCompra)) {
      throw new ItemCompraInvalidoError(
        "todos os itens devem ser snapshots válidos de compra.",
      );
    }

    return ItemCompra.criar({
      produtoId: item.produtoId,
      quantidade: item.quantidade,
      custoUnitario: item.custoUnitario.valor,
    });
  });
}

function calcularSubtotal(itens: readonly ItemCompra[]): Preco {
  return itens.reduce(
    (total, item) => total.adicionar(item.subtotal),
    Preco.zero(),
  );
}

function normalizarUsuarioId(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim().length === 0) return null;
  return validarId(valor, "usuarioId");
}
