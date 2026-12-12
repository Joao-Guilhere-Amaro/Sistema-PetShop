import { Preco } from "../shared/preco";
import { validarId } from "../shared/validacao";
import { Quantidade } from "../produto/quantidade";
import { ItemCompraInvalidoError } from "./errors";

export interface ItemCompraProps {
  produtoId: string;
  quantidade: Quantidade;
  custoUnitario: number;
}

interface ItemCompraNormalizado {
  produtoId: string;
  quantidade: Quantidade;
  custoUnitario: Preco;
}

/**
 * Snapshot imutável de um item comprado. Quantidade e custo são congelados no
 * momento da compra; o subtotal é derivado.
 */
export class ItemCompra {
  private readonly _produtoId: string;
  private readonly _quantidade: Quantidade;
  private readonly _custoUnitario: Preco;

  private constructor(props: ItemCompraNormalizado) {
    this._produtoId = props.produtoId;
    this._quantidade = props.quantidade;
    this._custoUnitario = props.custoUnitario;
    Object.freeze(this);
  }

  static criar(props: ItemCompraProps): ItemCompra {
    return new ItemCompra({
      produtoId: validarId(props.produtoId, "produtoId"),
      quantidade: validarQuantidadeCriacao(props.quantidade),
      custoUnitario: validarCusto(props.custoUnitario),
    });
  }

  static reconstituir(props: ItemCompraProps): ItemCompra {
    return new ItemCompra({
      produtoId: props.produtoId,
      quantidade: validarQuantidadeReconstituida(props.quantidade),
      custoUnitario: Preco.reconstituir(props.custoUnitario),
    });
  }

  get produtoId(): string {
    return this._produtoId;
  }

  get quantidade(): Quantidade {
    return this._quantidade;
  }

  get custoUnitario(): Preco {
    return this._custoUnitario;
  }

  get subtotal(): Preco {
    return this._custoUnitario.multiplicarPor(this._quantidade.valor);
  }

  equals(outro: ItemCompra): boolean {
    return (
      outro instanceof ItemCompra &&
      outro._produtoId === this._produtoId &&
      outro._quantidade.equals(this._quantidade) &&
      outro._custoUnitario.equals(this._custoUnitario)
    );
  }
}

function validarQuantidadeCriacao(valor: unknown): Quantidade {
  if (!(valor instanceof Quantidade)) {
    throw new ItemCompraInvalidoError(
      "a quantidade deve ser um value object válido.",
    );
  }
  return Quantidade.criar(valor.valor, valor.unidade);
}

function validarQuantidadeReconstituida(valor: unknown): Quantidade {
  if (!(valor instanceof Quantidade)) {
    throw new ItemCompraInvalidoError(
      "a quantidade deve ser um value object válido.",
    );
  }
  return valor;
}

function validarCusto(valor: unknown): Preco {
  try {
    return Preco.criar(valor as number);
  } catch {
    throw new ItemCompraInvalidoError(
      "o custo unitário deve ser não negativo e com até duas casas decimais.",
    );
  }
}
