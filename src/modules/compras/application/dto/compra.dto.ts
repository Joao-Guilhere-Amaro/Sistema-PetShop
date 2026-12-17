import type { UnidadeMedida } from "../../../../domain/produto/unidade-medida";
import {
  decimalParaEscalado,
  escaladoParaDecimal,
} from "../../../produtos/produtos/domain/decimal";
import { subtotalItemParaSaida } from "../../domain/compra.validacao";

export type StatusCompra = "PENDENTE" | "RECEBIDA" | "CANCELADA";

/** Resumo de fornecedor carregado junto com a compra. */
export interface FornecedorResumo {
  id: number;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string | null;
  ativo: boolean;
}

/** Resumo do produto no item da compra. */
export interface ProdutoResumo {
  id: number;
  nome: string;
  unidade: UnidadeMedida;
}

/** Campos escalares de `Compra` como saem da persistência. */
export interface CompraEscalares {
  id: number;
  numero: string | null;
  fornecedorId: number;
  dataCompra: Date;
  dataRecebimento: Date | null;
  status: StatusCompra;
  valorTotal: string;
  discountAmount: string;
  additionAmount: string;
  observacoes: string | null;
  usuarioId: number | null;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  cancelledById: number | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Item da compra com o resumo do produto carregado. */
export interface ItemCompraRegistro {
  id: number;
  compraId: number;
  produtoId: number;
  quantidade: string;
  custoUnitario: string;
  unidade: UnidadeMedida;
  quantidadeRecebida: string;
  createdAt: Date;
  updatedAt: Date;
  produto: ProdutoResumo;
}

/** Compra completa (com fornecedor e itens) como sai da persistência. */
export interface CompraRegistro extends CompraEscalares {
  fornecedor: FornecedorResumo;
  itens: ItemCompraRegistro[];
}

export interface RecebimentoItemRegistro {
  id: number;
  recebimentoId: number;
  itemCompraId: number;
  quantidade: string;
  createdAt: Date;
  updatedAt: Date;
  itemCompra: {
    id: number;
    produtoId: number;
    custoUnitario: string;
  };
}

export interface RecebimentoRegistro {
  id: number;
  compraId: number;
  dataRecebimento: Date;
  usuarioId: number | null;
  createdAt: Date;
  updatedAt: Date;
  itens: RecebimentoItemRegistro[];
}

/** Corpo de `POST /compras`. */
export interface ItemCompraInput {
  produtoId: number;
  quantidade: string;
  custoUnitario: string;
}

export interface CriarCompraInput {
  fornecedorId: number;
  numero?: string | null;
  itens: ItemCompraInput[];
  desconto?: string;
  acrescimo?: string;
  observacoes?: string | null;
}

/** Corpo de `PATCH /compras/:id`. */
export interface AtualizarCompraInput {
  fornecedorId?: number;
  itens?: ItemCompraInput[];
  desconto?: string;
  acrescimo?: string;
  observacoes?: string | null;
}

/** Corpo de `POST /compras/:id/recebimentos`. */
export interface RecebimentoItemInput {
  itemCompraId: number;
  quantidade: string;
}

export interface ReceberCompraInput {
  itens: RecebimentoItemInput[];
}

/** Corpo de `POST /compras/:id/cancelamentos`. */
export interface CancelarCompraInput {
  motivo: string;
}

/** Query de `GET /compras`. */
export interface ListarComprasInput {
  de?: string;
  ate?: string;
  fornecedorId?: number;
  status?: StatusCompra;
  page?: number;
  limit?: number;
}

/** Compra resumida no wire. */
export interface CompraResumoSaida {
  id: number;
  numero: string | null;
  fornecedorId: number;
  dataCompra: string;
  dataRecebimento: string | null;
  status: StatusCompra;
  valorTotal: string;
  desconto: string;
  acrescimo: string;
  observacoes: string | null;
  usuarioId: number | null;
  motivoCancelamento: string | null;
  canceladaEm: string | null;
  canceladoPorId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompraItemSaida {
  id: number;
  produtoId: number;
  produto: ProdutoResumo;
  quantidade: string;
  custoUnitario: string;
  subtotal: string;
  unidade: UnidadeMedida;
  quantidadeRecebida: string;
  createdAt: string;
  updatedAt: string;
}

/** Compra completa no wire. */
export interface CompraSaida extends CompraResumoSaida {
  fornecedor: FornecedorResumo;
  itens: CompraItemSaida[];
}

export interface RecebimentoItemSaida {
  id: number;
  itemCompraId: number;
  produtoId: number;
  quantidade: string;
  custoUnitario: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecebimentoSaida {
  id: number;
  compraId: number;
  dataRecebimento: string;
  usuarioId: number | null;
  createdAt: string;
  updatedAt: string;
  itens: RecebimentoItemSaida[];
}

export interface MetaPaginacao {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListarComprasSaida {
  itens: CompraResumoSaida[];
  meta: MetaPaginacao;
}

export interface ListarRecebimentosSaida {
  itens: RecebimentoSaida[];
  meta: MetaPaginacao;
}

export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

function decimalComCasas(valor: string, casas: number): string {
  return escaladoParaDecimal(decimalParaEscalado(String(valor), casas), casas);
}

export function paraCompraResumoSaida(
  compra: CompraEscalares,
): CompraResumoSaida {
  return {
    id: compra.id,
    numero: compra.numero,
    fornecedorId: compra.fornecedorId,
    dataCompra: paraDataIso(compra.dataCompra),
    dataRecebimento: compra.dataRecebimento
      ? paraDataIso(compra.dataRecebimento)
      : null,
    status: compra.status,
    valorTotal: decimalComCasas(compra.valorTotal, 2),
    desconto: decimalComCasas(compra.discountAmount, 2),
    acrescimo: decimalComCasas(compra.additionAmount, 2),
    observacoes: compra.observacoes,
    usuarioId: compra.usuarioId,
    motivoCancelamento: compra.cancellationReason,
    canceladaEm: compra.cancelledAt
      ? paraDataIso(compra.cancelledAt)
      : null,
    canceladoPorId: compra.cancelledById,
    createdAt: paraDataIso(compra.createdAt),
    updatedAt: paraDataIso(compra.updatedAt),
  };
}

export function paraCompraSaida(compra: CompraRegistro): CompraSaida {
  return {
    ...paraCompraResumoSaida(compra),
    fornecedor: compra.fornecedor,
    itens: compra.itens.map((item) => ({
      id: item.id,
      produtoId: item.produtoId,
      produto: item.produto,
      quantidade: decimalComCasas(item.quantidade, 3),
      custoUnitario: decimalComCasas(item.custoUnitario, 2),
      subtotal: subtotalItemParaSaida(item.quantidade, item.custoUnitario),
      unidade: item.unidade,
      quantidadeRecebida: decimalComCasas(item.quantidadeRecebida, 3),
      createdAt: paraDataIso(item.createdAt),
      updatedAt: paraDataIso(item.updatedAt),
    })),
  };
}

export function paraRecebimentoSaida(
  recebimento: RecebimentoRegistro,
): RecebimentoSaida {
  return {
    id: recebimento.id,
    compraId: recebimento.compraId,
    dataRecebimento: paraDataIso(recebimento.dataRecebimento),
    usuarioId: recebimento.usuarioId,
    createdAt: paraDataIso(recebimento.createdAt),
    updatedAt: paraDataIso(recebimento.updatedAt),
    itens: recebimento.itens.map((item) => ({
      id: item.id,
      itemCompraId: item.itemCompraId,
      produtoId: item.itemCompra.produtoId,
      quantidade: decimalComCasas(item.quantidade, 3),
      custoUnitario: decimalComCasas(
        item.itemCompra.custoUnitario,
        2,
      ),
      createdAt: paraDataIso(item.createdAt),
      updatedAt: paraDataIso(item.updatedAt),
    })),
  };
}
