import { Preco } from "../shared/preco";
import { validarId } from "../shared/validacao";
import { Quantidade } from "../produto/quantidade";
import type { UnidadeMedida } from "../produto/unidade-medida";
import {
  DescontoVendaInvalidoError,
  ItemVendaInvalidoError,
  ItemVendaProdutoOuServicoError,
} from "./errors";

export interface ItemVendaCriacaoProps {
  produtoId?: string | null;
  servicoId?: string | null;
  descricao: string;
  quantidade: Quantidade;
  precoUnitario: number;
  desconto?: number;
}

interface ItemVendaNormalizado {
  produtoId: string | null;
  servicoId: string | null;
  descricao: string;
  quantidade: Quantidade;
  precoUnitario: Preco;
  desconto: Preco;
}

/**
 * Item de venda com produto XOR serviço e preço/descrição congelados.
 * O subtotal é derivado de preço × quantidade − desconto.
 */
export class ItemVenda {
  private readonly _produtoId: string | null;
  private readonly _servicoId: string | null;
  private readonly _descricao: string;
  private readonly _quantidade: Quantidade;
  private readonly _precoUnitario: Preco;
  private readonly _desconto: Preco;

  private constructor(props: ItemVendaNormalizado) {
    this._produtoId = props.produtoId;
    this._servicoId = props.servicoId;
    this._descricao = props.descricao;
    this._quantidade = props.quantidade;
    this._precoUnitario = props.precoUnitario;
    this._desconto = props.desconto;
    Object.freeze(this);
  }

  static criar(props: ItemVendaCriacaoProps): ItemVenda {
    const produtoId = normalizarIdOpcional(props.produtoId, "produtoId");
    const servicoId = normalizarIdOpcional(props.servicoId, "servicoId");

    if ((produtoId === null) === (servicoId === null)) {
      throw new ItemVendaProdutoOuServicoError();
    }

    if (typeof props.descricao !== "string" || props.descricao.trim().length === 0) {
      throw new ItemVendaInvalidoError("a descrição é obrigatória.");
    }

    const quantidade = validarQuantidadeCriacao(props.quantidade);
    const precoUnitario = validarPreco(props.precoUnitario);
    const desconto = validarDesconto(props.desconto, precoUnitario, quantidade);

    return new ItemVenda({
      produtoId,
      servicoId,
      descricao: props.descricao.trim(),
      quantidade,
      precoUnitario,
      desconto,
    });
  }

  static reconstituir(props: ItemVendaCriacaoProps): ItemVenda {
    return new ItemVenda({
      produtoId: props.produtoId ?? null,
      servicoId: props.servicoId ?? null,
      descricao: props.descricao,
      quantidade: validarQuantidadeReconstituida(props.quantidade),
      precoUnitario: Preco.reconstituir(props.precoUnitario),
      desconto: Preco.reconstituir(props.desconto ?? 0),
    });
  }

  get produtoId(): string | null {
    return this._produtoId;
  }

  get servicoId(): string | null {
    return this._servicoId;
  }

  get descricao(): string {
    return this._descricao;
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

  get desconto(): Preco {
    return this._desconto;
  }

  get subtotal(): Preco {
    return this._precoUnitario
      .multiplicarPor(this._quantidade.valor)
      .subtrair(this._desconto);
  }

  equals(outro: ItemVenda): boolean {
    return (
      outro instanceof ItemVenda &&
      outro._produtoId === this._produtoId &&
      outro._servicoId === this._servicoId &&
      outro._descricao === this._descricao &&
      outro._quantidade.equals(this._quantidade) &&
      outro._precoUnitario.equals(this._precoUnitario) &&
      outro._desconto.equals(this._desconto)
    );
  }
}

function normalizarIdOpcional(
  valor: unknown,
  campo: string,
): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim().length === 0) return null;
  return validarId(valor, campo);
}

function validarQuantidadeCriacao(valor: unknown): Quantidade {
  if (!(valor instanceof Quantidade)) {
    throw new ItemVendaInvalidoError(
      "a quantidade deve ser um value object válido.",
    );
  }
  return Quantidade.criar(valor.valor, valor.unidade);
}

function validarQuantidadeReconstituida(valor: unknown): Quantidade {
  if (!(valor instanceof Quantidade)) {
    throw new ItemVendaInvalidoError(
      "a quantidade deve ser um value object válido.",
    );
  }
  return valor;
}

function validarPreco(valor: unknown): Preco {
  try {
    return Preco.criar(valor as number);
  } catch {
    throw new ItemVendaInvalidoError(
      "o preço unitário deve ser não negativo e com até duas casas decimais.",
    );
  }
}

function validarDesconto(
  valor: number | undefined,
  precoUnitario: Preco,
  quantidade: Quantidade,
): Preco {
  const desconto = Preco.criar(valor ?? 0);
  const linha = precoUnitario.multiplicarPor(quantidade.valor);
  if (desconto.centavos > linha.centavos) {
    throw new DescontoVendaInvalidoError();
  }
  return desconto;
}
