import type { UnidadeMedida } from "../../../domain/produto/unidade-medida";
import type {
  CompraEscalares,
  CompraRegistro,
  FornecedorResumo,
  ItemCompraRegistro,
  ProdutoResumo,
  RecebimentoRegistro,
} from "../application/dto/compra.dto";
import type {
  CompraAtualizacao,
  CompraCriacao,
} from "../application/ports/compra-repository";
import type { ItemCompraNormalizado } from "../domain/compra.validacao";
import type { CompraData } from "../domain/compra.entity";
import type { ItemCompraData } from "../domain/item-compra.entity";
import type {
  PurchaseReceiptData,
  PurchaseReceiptItemData,
} from "../domain/recebimento.entity";

export interface FornecedorLinha {
  id: number;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string | null;
  ativo: boolean;
}

export interface ProdutoLinha {
  id: number;
  nome: string;
  unidade: UnidadeMedida;
}

export function paraCompraEscalares(linha: CompraData): CompraEscalares {
  return {
    id: linha.id,
    numero: linha.numero,
    fornecedorId: linha.fornecedorId,
    dataCompra: linha.dataCompra,
    dataRecebimento: linha.dataRecebimento,
    status: linha.status as CompraEscalares["status"],
    valorTotal: linha.valorTotal,
    discountAmount: linha.discountAmount,
    additionAmount: linha.additionAmount,
    observacoes: linha.observacoes,
    usuarioId: linha.usuarioId,
    cancellationReason: linha.cancellationReason,
    cancelledAt: linha.cancelledAt,
    cancelledById: linha.cancelledById,
    createdAt: linha.createdAt,
    updatedAt: linha.updatedAt,
  };
}

export function paraFornecedorResumo(
  linha: FornecedorLinha,
): FornecedorResumo {
  return {
    id: linha.id,
    razaoSocial: linha.razaoSocial,
    nomeFantasia: linha.nomeFantasia,
    cnpj: linha.cnpj,
    ativo: linha.ativo,
  };
}

export function paraProdutoResumo(linha: ProdutoLinha): ProdutoResumo {
  return {
    id: linha.id,
    nome: linha.nome,
    unidade: linha.unidade,
  };
}

export function paraCompraRegistro(
  linha: CompraData,
  fornecedor: FornecedorResumo,
  itens: ItemCompraRegistro[],
): CompraRegistro {
  return {
    ...paraCompraEscalares(linha),
    fornecedor,
    itens,
  };
}

export function paraItemCompraRegistro(
  linha: ItemCompraData,
  produto: ProdutoResumo,
): ItemCompraRegistro {
  return {
    id: linha.id,
    compraId: linha.compraId,
    produtoId: linha.produtoId,
    quantidade: linha.quantidade,
    custoUnitario: linha.custoUnitario,
    unidade: linha.unidade as UnidadeMedida,
    quantidadeRecebida: linha.quantidadeRecebida,
    createdAt: linha.createdAt,
    updatedAt: linha.updatedAt,
    produto,
  };
}

export function paraRecebimentoRegistro(
  linha: PurchaseReceiptData,
  itens: Array<
    PurchaseReceiptItemData & {
      itemCompra: { id: number; produtoId: number; custoUnitario: string };
    }
  >,
): RecebimentoRegistro {
  return {
    id: linha.id,
    compraId: linha.compraId,
    dataRecebimento: linha.dataRecebimento,
    usuarioId: linha.usuarioId,
    createdAt: linha.createdAt,
    updatedAt: linha.updatedAt,
    itens: itens.map((item) => ({
      id: item.id,
      recebimentoId: item.recebimentoId,
      itemCompraId: item.itemCompraId,
      quantidade: item.quantidade,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      itemCompra: item.itemCompra,
    })),
  };
}

export function paraCriacaoCompra(dados: CompraCriacao) {
  return {
    fornecedorId: dados.fornecedorId,
    numero: dados.numero,
    dataCompra: dados.dataCompra,
    usuarioId: dados.usuarioId,
    status: "PENDENTE" as const,
    discountAmount: dados.desconto,
    additionAmount: dados.acrescimo,
    valorTotal: dados.valorTotal,
    observacoes: dados.observacoes,
  };
}

export function paraCriacaoItem(
  compraId: number,
  item: ItemCompraNormalizado,
) {
  return {
    compraId,
    produtoId: item.produtoId,
    quantidade: item.quantidade,
    custoUnitario: item.custoUnitario,
    unidade: item.unidade,
    quantidadeRecebida: "0.000",
  };
}

export function paraAtualizacaoCompra(
  dados: CompraAtualizacao,
): Partial<CompraData> {
  const atualizacao: Partial<CompraData> = {};
  if (dados.fornecedorId !== undefined) {
    atualizacao.fornecedorId = dados.fornecedorId;
  }
  if (dados.desconto !== undefined) {
    atualizacao.discountAmount =
      dados.desconto as CompraData["discountAmount"];
  }
  if (dados.acrescimo !== undefined) {
    atualizacao.additionAmount =
      dados.acrescimo as CompraData["additionAmount"];
  }
  if (dados.valorTotal !== undefined) {
    atualizacao.valorTotal = dados.valorTotal as CompraData["valorTotal"];
  }
  if (dados.observacoes !== undefined) {
    atualizacao.observacoes = dados.observacoes;
  }
  return atualizacao;
}
