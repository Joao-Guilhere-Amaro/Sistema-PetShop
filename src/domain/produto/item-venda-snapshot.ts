import { Preco } from "../shared/preco";
import {
  copiarData,
  validarData,
  validarId,
  validarNome,
} from "../shared/validacao";
import { QuantidadeInvalidaError } from "./errors";
import { Quantidade } from "./quantidade";
import type { UnidadeMedida } from "./unidade-medida";

export interface ItemVendaSnapshotProps {
  produtoId: string;
  nomeProduto: string;
  quantidade: Quantidade;
  precoUnitario: number;
  dataVenda: Date;
}

interface ItemVendaSnapshotNormalizado {
  produtoId: string;
  nomeProduto: string;
  quantidade: Quantidade;
  precoUnitario: Preco;
  dataVenda: Date;
}

/**
 * Snapshot imutável de um produto vendido. Congela nome, unidade, quantidade
 * e preço no momento da venda; reajustes posteriores não reescrevem o passado.
 */
export class ItemVendaSnapshot {
  private readonly _produtoId: string;
  private readonly _nomeProduto: string;
  private readonly _quantidade: Quantidade;
  private readonly _precoUnitario: Preco;
  private readonly _dataVenda: Date;

  private constructor(props: ItemVendaSnapshotNormalizado) {
    this._produtoId = props.produtoId;
    this._nomeProduto = props.nomeProduto;
    this._quantidade = props.quantidade;
    this._precoUnitario = props.precoUnitario;
    this._dataVenda = props.dataVenda;
    Object.freeze(this);
  }

  static criar(props: ItemVendaSnapshotProps): ItemVendaSnapshot {
    return new ItemVendaSnapshot({
      produtoId: validarId(props.produtoId, "produtoId"),
      nomeProduto: validarNome(props.nomeProduto, "nomeProduto"),
      quantidade: ItemVendaSnapshot.validarQuantidade(props.quantidade),
      precoUnitario: Preco.criar(props.precoUnitario),
      dataVenda: validarData(props.dataVenda, "dataVenda"),
    });
  }

  static reconstituir(
    props: ItemVendaSnapshotProps,
  ): ItemVendaSnapshot {
    return new ItemVendaSnapshot({
      produtoId: props.produtoId,
      nomeProduto: props.nomeProduto,
      quantidade: ItemVendaSnapshot.validarQuantidade(props.quantidade),
      precoUnitario: Preco.reconstituir(props.precoUnitario),
      dataVenda: copiarData(props.dataVenda),
    });
  }

  get produtoId(): string {
    return this._produtoId;
  }

  get nomeProduto(): string {
    return this._nomeProduto;
  }

  get quantidade(): Quantidade {
    return this._quantidade;
  }

  get unidade(): UnidadeMedida {
    return this._quantidade.unidade;
  }

  get precoUnitario(): Preco {
    return this._precoUnitario;
  }

  get dataVenda(): Date {
    return copiarData(this._dataVenda);
  }

  private static validarQuantidade(valor: unknown): Quantidade {
    if (!(valor instanceof Quantidade)) {
      throw new QuantidadeInvalidaError(
        "a quantidade deve ser um value object válido.",
      );
    }
    return valor;
  }

  equals(outro: ItemVendaSnapshot): boolean {
    return (
      outro instanceof ItemVendaSnapshot &&
      outro._produtoId === this._produtoId &&
      outro._nomeProduto === this._nomeProduto &&
      outro._quantidade.equals(this._quantidade) &&
      outro._precoUnitario.equals(this._precoUnitario) &&
      outro._dataVenda.getTime() === this._dataVenda.getTime()
    );
  }
}
