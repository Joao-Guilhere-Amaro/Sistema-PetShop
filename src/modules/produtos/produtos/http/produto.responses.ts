import { z } from "zod";

import {
  metaPaginacaoSchema,
  respostaErroSchema,
} from "../../../clientes/http/cliente.responses";
import { UNIDADES_MEDIDA } from "../../../../domain/produto/unidade-medida";
import type {
  AlterarStatusProdutoSaida,
  MovimentacaoEstoqueSaida,
  ProdutoSaida,
} from "../application/dto/produto.dto";

export { respostaErroSchema };

/**
 * Schemas Zod de resposta do submódulo Produtos.
 *
 * São a fonte única do OpenAPI; os `satisfies` falham na compilação se o DTO
 * do caso de uso divergir.
 */
export const categoriaResumoProdutoSchema = z
  .object({
    id: z.number().int().meta({ example: 3 }),
    nome: z.string().meta({ example: "Rações" }),
    ativo: z.boolean().meta({ example: true }),
  })
  .meta({
    id: "CategoriaResumoProduto",
    description: "Resumo da categoria embutido no produto.",
  });

export const fornecedorResumoProdutoSchema = z
  .object({
    id: z.number().int().meta({ example: 12 }),
    razaoSocial: z.string().meta({ example: "Distribuidora Pet Alimentos Ltda" }),
    nomeFantasia: z.string().nullable().meta({ example: "Pet Alimentos" }),
    ativo: z.boolean().meta({ example: true }),
  })
  .meta({
    id: "FornecedorResumoProduto",
    description: "Resumo do fornecedor principal embutido no produto.",
  });

export const produtoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 8 }),
    nome: z.string().meta({ example: "Ração Premium 15 kg" }),
    descricao: z
      .string()
      .nullable()
      .meta({ example: "Ração seca para cães adultos." }),
    sku: z.string().nullable().meta({ example: "RAC-015" }),
    codigoBarras: z.string().nullable().meta({ example: null }),
    unidade: z.enum(UNIDADES_MEDIDA).meta({ example: "PACOTE" }),
    precoCusto: z.string().meta({ example: "120.00" }),
    precoVenda: z.string().meta({ example: "179.90" }),
    estoqueMinimo: z.string().meta({ example: "5.000" }),
    estoqueAtual: z.string().meta({ example: "12.000" }),
    ativo: z.boolean().meta({ example: true }),
    categoriaId: z.number().int().nullable().meta({ example: 3 }),
    categoria: categoriaResumoProdutoSchema.nullable(),
    fornecedorId: z.number().int().nullable().meta({ example: 12 }),
    fornecedor: fornecedorResumoProdutoSchema.nullable(),
    createdAt: z.string().meta({ example: "2026-12-17T13:27:24.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T13:27:24.000Z" }),
  })
  .meta({
    id: "ProdutoSaida",
    description: "Produto no formato do contrato.",
  }) satisfies z.ZodType<ProdutoSaida>;

export const alterarStatusProdutoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 8 }),
    ativo: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-17T14:20:00.000Z" }),
  })
  .meta({
    id: "AlterarStatusProdutoSaida",
    description: "Resultado de PATCH /produtos/:id/status.",
  }) satisfies z.ZodType<AlterarStatusProdutoSaida>;

export const movimentacaoEstoqueSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 41 }),
    produtoId: z.number().int().meta({ example: 8 }),
    tipo: z
      .enum(["ENTRADA", "SAIDA", "AJUSTE_ENTRADA", "AJUSTE_SAIDA"])
      .meta({ example: "ENTRADA" }),
    quantidade: z.string().meta({ example: "10.000" }),
    custoUnitario: z.string().nullable().meta({ example: "120.00" }),
    motivo: z.string().nullable().meta({ example: null }),
    observacoes: z
      .string()
      .nullable()
      .meta({ example: "Recebimento da compra 7." }),
    dataHora: z.string().meta({ example: "2026-12-16T18:00:00.000Z" }),
    usuarioId: z.number().int().nullable().meta({ example: 2 }),
    compraId: z.number().int().nullable().meta({ example: 7 }),
    vendaId: z.number().int().nullable().meta({ example: null }),
    createdAt: z.string().meta({ example: "2026-12-16T18:00:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-16T18:00:00.000Z" }),
  })
  .meta({
    id: "MovimentacaoEstoqueSaida",
    description: "Movimentação de estoque no formato do contrato.",
  }) satisfies z.ZodType<MovimentacaoEstoqueSaida>;

export const respostaProdutoSchema = z
  .object({
    success: z.literal(true),
    data: produtoSaidaSchema,
    message: z.string().optional().meta({ example: "Produto encontrado." }),
  })
  .meta({
    id: "RespostaProduto",
    description: "Envelope de sucesso com um produto.",
  });

export const respostaListaProdutosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(produtoSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaProdutos",
    description: "Envelope de listagem paginada de produtos.",
  });

export const respostaStatusProdutoSchema = z
  .object({
    success: z.literal(true),
    data: alterarStatusProdutoSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Produto inativado com sucesso." }),
  })
  .meta({
    id: "RespostaStatusProduto",
    description: "Envelope de sucesso da alteração de situação do produto.",
  });

export const respostaListaMovimentacoesProdutoSchema = z
  .object({
    success: z.literal(true),
    data: z.array(movimentacaoEstoqueSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaMovimentacoesProduto",
    description: "Envelope de listagem paginada do histórico de estoque.",
  });

export const exemploProduto: ProdutoSaida = {
  id: 8,
  nome: "Ração Premium 15 kg",
  descricao: "Ração seca para cães adultos.",
  sku: "RAC-015",
  codigoBarras: null,
  unidade: "PACOTE",
  precoCusto: "120.00",
  precoVenda: "179.90",
  estoqueMinimo: "5.000",
  estoqueAtual: "12.000",
  ativo: true,
  categoriaId: 3,
  categoria: { id: 3, nome: "Rações", ativo: true },
  fornecedorId: 12,
  fornecedor: {
    id: 12,
    razaoSocial: "Distribuidora Pet Alimentos Ltda",
    nomeFantasia: "Pet Alimentos",
    ativo: true,
  },
  createdAt: "2026-12-17T13:27:24.000Z",
  updatedAt: "2026-12-17T13:27:24.000Z",
};

export const exemploListaProdutos = {
  success: true as const,
  data: [exemploProduto],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploStatusProduto = {
  success: true as const,
  data: {
    id: 8,
    ativo: false,
    updatedAt: "2026-12-17T14:20:00.000Z",
  },
  message: "Produto inativado com sucesso.",
};

export const exemploMovimentacaoEstoque: MovimentacaoEstoqueSaida = {
  id: 41,
  produtoId: 8,
  tipo: "ENTRADA",
  quantidade: "10.000",
  custoUnitario: "120.00",
  motivo: null,
  observacoes: "Recebimento da compra 7.",
  dataHora: "2026-12-16T18:00:00.000Z",
  usuarioId: 2,
  compraId: 7,
  vendaId: null,
  createdAt: "2026-12-16T18:00:00.000Z",
  updatedAt: "2026-12-16T18:00:00.000Z",
};

export const exemploListaMovimentacoesProduto = {
  success: true as const,
  data: [exemploMovimentacaoEstoque],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploErroProdutosValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      { field: "precoCusto", message: 'O valor informado em "precoCusto" é inválido.' },
    ],
  },
};

export const exemploErroProdutoNaoEncontrado = {
  success: false as const,
  error: {
    code: "PRODUTO_NAO_ENCONTRADO" as const,
    message: "Produto não encontrado.",
  },
};

export const exemploErroProdutoSkuDuplicado = {
  success: false as const,
  error: {
    code: "PRODUTO_SKU_DUPLICADO" as const,
    message: "Já existe um produto com este SKU.",
  },
};

export const exemploErroProdutoCodigoBarrasDuplicado = {
  success: false as const,
  error: {
    code: "PRODUTO_CODIGO_BARRAS_DUPLICADO" as const,
    message: "Já existe um produto com este código de barras.",
  },
};

export const exemploErroProdutoCategoriaReferencia = {
  success: false as const,
  error: {
    code: "CATEGORIA_NAO_ENCONTRADA" as const,
    message: "Categoria não encontrada.",
    details: [{ field: "categoriaId", message: "Categoria não encontrada." }],
  },
};

export const exemploErroProdutoFornecedorReferencia = {
  success: false as const,
  error: {
    code: "FORNECEDOR_INATIVO" as const,
    message: "Fornecedor inativo.",
    details: [
      {
        field: "fornecedorId",
        message: "Fornecedor inativo não pode ser utilizado em novas compras.",
      },
    ],
  },
};
