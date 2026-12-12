import { Preco } from "../shared/preco";
import {
  copiarData,
  motivoObrigatorio,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import {
  DescontoVendaInvalidoError,
  ItemVendaInvalidoError,
  TransicaoStatusVendaInvalidaError,
  VendaCanceladaNaoPodeSerFinalizadaError,
  VendaConcluidaNaoPodeSerCanceladaError,
  VendaJaCanceladaError,
  VendaJaConcluidaError,
  VendaSemItensError,
} from "./errors";
import { ItemVenda } from "./item-venda";
import { STATUS_VENDA, transicaoVendaPermitida } from "./status-venda";
import type { StatusVenda } from "./status-venda";

export interface VendaCriacaoProps {
  id: string;
  numero?: string | null;
  dataVenda: Date;
  clienteId?: string | null;
  funcionarioId?: string | null;
  itens: readonly ItemVenda[];
  desconto?: number;
  observacoes?: string | null;
}

export interface VendaReconstituicaoProps {
  id: string;
  numero: string | null;
  dataVenda: Date;
  status: StatusVenda;
  clienteId: string | null;
  funcionarioId: string | null;
  itens: readonly ItemVenda[];
  subtotal: number;
  desconto: number;
  valorTotal: number;
  observacoes: string | null;
  canceladaEm: Date | null;
  motivoCancelamento: string | null;
  atualizadoEm: Date;
}

interface VendaProps {
  id: string;
  numero: string | null;
  dataVenda: Date;
  status: StatusVenda;
  clienteId: string | null;
  funcionarioId: string | null;
  itens: ItemVenda[];
  subtotal: Preco;
  desconto: Preco;
  valorTotal: Preco;
  observacoes: string | null;
  canceladaEm: Date | null;
  motivoCancelamento: string | null;
  atualizadoEm: Date;
}

/**
 * Venda com itens produto XOR serviço. Preço/descrição dos itens são snapshots;
 * finalizar/cancelar apenas mudam o status e preservam o histórico.
 */
export class Venda {
  private readonly _id: string;
  private readonly _numero: string | null;
  private readonly _dataVenda: Date;
  private _status: StatusVenda;
  private readonly _clienteId: string | null;
  private readonly _funcionarioId: string | null;
  private readonly _itens: ItemVenda[];
  private readonly _subtotal: Preco;
  private readonly _desconto: Preco;
  private readonly _valorTotal: Preco;
  private readonly _observacoes: string | null;
  private _canceladaEm: Date | null;
  private _motivoCancelamento: string | null;
  private _atualizadoEm: Date;

  private constructor(props: VendaProps) {
    this._id = props.id;
    this._numero = props.numero;
    this._dataVenda = props.dataVenda;
    this._status = props.status;
    this._clienteId = props.clienteId;
    this._funcionarioId = props.funcionarioId;
    this._itens = props.itens;
    this._subtotal = props.subtotal;
    this._desconto = props.desconto;
    this._valorTotal = props.valorTotal;
    this._observacoes = props.observacoes;
    this._canceladaEm = props.canceladaEm;
    this._motivoCancelamento = props.motivoCancelamento;
    this._atualizadoEm = props.atualizadoEm;
  }

  static criar(props: VendaCriacaoProps): Venda {
    const itens = validarItens(props.itens);
    const dataVenda = validarData(props.dataVenda, "dataVenda");
    const subtotal = somarItens(itens);
    const desconto = Preco.criar(props.desconto ?? 0);

    if (desconto.centavos > subtotal.centavos) {
      throw new DescontoVendaInvalidoError();
    }

    return new Venda({
      id: validarId(props.id, "id"),
      numero: textoOpcional(props.numero, "numero"),
      dataVenda,
      status: STATUS_VENDA.ABERTA,
      clienteId: normalizarIdOpcional(props.clienteId, "clienteId"),
      funcionarioId: normalizarIdOpcional(props.funcionarioId, "funcionarioId"),
      itens: [...itens],
      subtotal,
      desconto,
      valorTotal: subtotal.subtrair(desconto),
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      canceladaEm: null,
      motivoCancelamento: null,
      atualizadoEm: copiarData(dataVenda),
    });
  }

  static reconstituir(props: VendaReconstituicaoProps): Venda {
    return new Venda({
      id: props.id,
      numero: props.numero,
      dataVenda: copiarData(props.dataVenda),
      status: props.status,
      clienteId: props.clienteId,
      funcionarioId: props.funcionarioId,
      itens: [...props.itens],
      subtotal: Preco.reconstituir(props.subtotal),
      desconto: Preco.reconstituir(props.desconto),
      valorTotal: Preco.reconstituir(props.valorTotal),
      observacoes: props.observacoes,
      canceladaEm: props.canceladaEm ? copiarData(props.canceladaEm) : null,
      motivoCancelamento: props.motivoCancelamento,
      atualizadoEm: copiarData(props.atualizadoEm),
    });
  }

  get id(): string {
    return this._id;
  }

  get numero(): string | null {
    return this._numero;
  }

  get dataVenda(): Date {
    return copiarData(this._dataVenda);
  }

  get status(): StatusVenda {
    return this._status;
  }

  get clienteId(): string | null {
    return this._clienteId;
  }

  get funcionarioId(): string | null {
    return this._funcionarioId;
  }

  get itens(): readonly ItemVenda[] {
    return Object.freeze([...this._itens]);
  }

  get subtotal(): Preco {
    return this._subtotal;
  }

  get desconto(): Preco {
    return this._desconto;
  }

  get valorTotal(): Preco {
    return this._valorTotal;
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get canceladaEm(): Date | null {
    return this._canceladaEm ? copiarData(this._canceladaEm) : null;
  }

  get motivoCancelamento(): string | null {
    return this._motivoCancelamento;
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  finalizar(data: Date): void {
    if (this._status === STATUS_VENDA.CANCELADA) {
      throw new VendaCanceladaNaoPodeSerFinalizadaError();
    }
    if (this._status === STATUS_VENDA.CONCLUIDA) {
      throw new VendaJaConcluidaError();
    }

    const quando = validarData(data, "data");
    this.garantirTransicao(STATUS_VENDA.CONCLUIDA);

    this._status = STATUS_VENDA.CONCLUIDA;
    this._atualizadoEm = copiarData(quando);
  }

  cancelar(data: Date, motivo: string): void {
    if (this._status === STATUS_VENDA.CONCLUIDA) {
      throw new VendaConcluidaNaoPodeSerCanceladaError();
    }
    if (this._status === STATUS_VENDA.CANCELADA) {
      throw new VendaJaCanceladaError();
    }

    const quando = validarData(data, "dataCancelamento");
    const motivoValidado = motivoObrigatorio(motivo, "motivoCancelamento");
    this.garantirTransicao(STATUS_VENDA.CANCELADA);

    this._status = STATUS_VENDA.CANCELADA;
    this._canceladaEm = quando;
    this._motivoCancelamento = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  private garantirTransicao(para: StatusVenda): void {
    if (!transicaoVendaPermitida(this._status, para)) {
      throw new TransicaoStatusVendaInvalidaError(this._status, para);
    }
  }
}

function validarItens(
  itens: readonly ItemVenda[],
): readonly ItemVenda[] {
  if (!Array.isArray(itens) || itens.length === 0) {
    throw new VendaSemItensError();
  }

  return itens.map((item) => {
    if (!(item instanceof ItemVenda)) {
      throw new ItemVendaInvalidoError(
        "todos os itens devem ser snapshots válidos de venda.",
      );
    }

    return ItemVenda.criar({
      produtoId: item.produtoId,
      servicoId: item.servicoId,
      descricao: item.descricao,
      quantidade: item.quantidade,
      precoUnitario: item.precoUnitario.valor,
      desconto: item.desconto.valor,
    });
  });
}

function somarItens(itens: readonly ItemVenda[]): Preco {
  return itens.reduce(
    (total, item) => total.adicionar(item.subtotal),
    Preco.zero(),
  );
}

function normalizarIdOpcional(valor: unknown, campo: string): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim().length === 0) return null;
  return validarId(valor, campo);
}
