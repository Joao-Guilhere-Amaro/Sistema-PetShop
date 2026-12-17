import { z } from "zod";

import {
  metaPaginacaoSchema,
  respostaErroSchema,
} from "../../clientes/http/cliente.responses";
import type {
  CompraItemSaida,
  CompraResumoSaida,
  CompraSaida,
  FornecedorResumo,
  RecebimentoItemSaida,
  RecebimentoSaida,
} from "../application/dto/compra.dto";

export { respostaErroSchema };

const unidadeSchema = z.enum([
  "UNIDADE",
  "CAIXA",
  "PACOTE",
  "FRASCO",
  "QUILOGRAMA",
  "GRAMA",
  "LITRO",
  "MILILITRO",
  "OUTRO",
]);

export const fornecedorResumoCompraSchema = z
  .object({
    id: z.number().int().meta({ example: 3 }),
    razaoSocial: z.string().meta({ example: "Distribuidora Pet Ltda" }),
    nomeFantasia: z.string().nullable().meta({ example: "Pet Distribuidora" }),
    cnpj: z.string().nullable().meta({ example: "11222333000181" }),
    ativo: z.boolean().meta({ example: true }),
  })
  .meta({ id: "FornecedorResumoCompra", description: "Fornecedor da compra." }) satisfies z.ZodType<FornecedorResumo>;

export const compraItemSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 11 }),
    produtoId: z.number().int().meta({ example: 8 }),
    produto: z.object({
      id: z.number().int().meta({ example: 8 }),
      nome: z.string().meta({ example: "Ração premium 15 kg" }),
      unidade: unidadeSchema.meta({ example: "QUILOGRAMA" }),
    }),
    quantidade: z.string().meta({ example: "10.000" }),
    custoUnitario: z.string().meta({ example: "25.00" }),
    subtotal: z.string().meta({ example: "250.00" }),
    unidade: unidadeSchema.meta({ example: "QUILOGRAMA" }),
    quantidadeRecebida: z.string().meta({ example: "0.000" }),
    createdAt: z.string().meta({ example: "2026-12-17T14:30:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T14:30:00.000Z" }),
  })
  .meta({ id: "CompraItemSaida", description: "Item da compra." }) satisfies z.ZodType<CompraItemSaida>;

export const compraResumoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 7 }),
    numero: z.string().nullable().meta({ example: "NF-1234" }),
    fornecedorId: z.number().int().meta({ example: 3 }),
    dataCompra: z.string().meta({ example: "2026-12-17T14:30:00.000Z" }),
    dataRecebimento: z.string().nullable().meta({ example: null }),
    status: z
      .enum(["PENDENTE", "RECEBIDA", "CANCELADA"])
      .meta({ example: "PENDENTE" }),
    valorTotal: z.string().meta({ example: "250.00" }),
    desconto: z.string().meta({ example: "0.00" }),
    acrescimo: z.string().meta({ example: "0.00" }),
    observacoes: z.string().nullable().meta({ example: null }),
    usuarioId: z.number().int().nullable().meta({ example: 2 }),
    motivoCancelamento: z.string().nullable().meta({ example: null }),
    canceladaEm: z.string().nullable().meta({ example: null }),
    canceladoPorId: z.number().int().nullable().meta({ example: null }),
    createdAt: z.string().meta({ example: "2026-12-17T14:30:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T14:30:00.000Z" }),
  })
  .meta({
    id: "CompraResumoSaida",
    description: "Compra resumida no formato do contrato.",
  }) satisfies z.ZodType<CompraResumoSaida>;

export const compraSaidaSchema = compraResumoSaidaSchema
  .extend({
    fornecedor: fornecedorResumoCompraSchema,
    itens: z.array(compraItemSaidaSchema),
  })
  .meta({
    id: "CompraSaida",
    description: "Compra completa no formato do contrato.",
  }) satisfies z.ZodType<CompraSaida>;

export const recebimentoItemSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 21 }),
    itemCompraId: z.number().int().meta({ example: 11 }),
    produtoId: z.number().int().meta({ example: 8 }),
    quantidade: z.string().meta({ example: "4.000" }),
    custoUnitario: z.string().meta({ example: "25.00" }),
    createdAt: z.string().meta({ example: "2026-12-17T15:00:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T15:00:00.000Z" }),
  })
  .meta({
    id: "RecebimentoItemSaida",
    description: "Item recebido em uma operação de recebimento.",
  }) satisfies z.ZodType<RecebimentoItemSaida>;

export const recebimentoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 15 }),
    compraId: z.number().int().meta({ example: 7 }),
    dataRecebimento: z.string().meta({ example: "2026-12-17T15:00:00.000Z" }),
    usuarioId: z.number().int().nullable().meta({ example: 2 }),
    createdAt: z.string().meta({ example: "2026-12-17T15:00:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T15:00:00.000Z" }),
    itens: z.array(recebimentoItemSaidaSchema),
  })
  .meta({
    id: "RecebimentoSaida",
    description: "Operação de recebimento da compra.",
  }) satisfies z.ZodType<RecebimentoSaida>;

export const respostaCompraSchema = z
  .object({
    success: z.literal(true),
    data: compraSaidaSchema,
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaCompra",
    description: "Envelope de sucesso com uma compra completa.",
  });

export const respostaListaComprasSchema = z
  .object({
    success: z.literal(true),
    data: z.array(compraResumoSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaCompras",
    description: "Envelope de listagem paginada de compras.",
  });

export const respostaRecebimentoSchema = z
  .object({
    success: z.literal(true),
    data: recebimentoSaidaSchema,
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaRecebimento",
    description: "Envelope de sucesso com um recebimento.",
  });

export const respostaListaRecebimentosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(recebimentoSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaRecebimentos",
    description: "Envelope de listagem paginada de recebimentos.",
  });

export const exemploFornecedorCompra: FornecedorResumo = {
  id: 3,
  razaoSocial: "Distribuidora Pet Ltda",
  nomeFantasia: "Pet Distribuidora",
  cnpj: "11222333000181",
  ativo: true,
};

export const exemploCompraItem: CompraItemSaida = {
  id: 11,
  produtoId: 8,
  produto: { id: 8, nome: "Ração premium 15 kg", unidade: "QUILOGRAMA" },
  quantidade: "10.000",
  custoUnitario: "25.00",
  subtotal: "250.00",
  unidade: "QUILOGRAMA",
  quantidadeRecebida: "4.000",
  createdAt: "2026-12-17T14:30:00.000Z",
  updatedAt: "2026-12-17T14:30:00.000Z",
};

export const exemploCompraResumo: CompraResumoSaida = {
  id: 7,
  numero: "NF-1234",
  fornecedorId: 3,
  dataCompra: "2026-12-17T14:30:00.000Z",
  dataRecebimento: null,
  status: "PENDENTE",
  valorTotal: "250.00",
  desconto: "0.00",
  acrescimo: "0.00",
  observacoes: null,
  usuarioId: 2,
  motivoCancelamento: null,
  canceladaEm: null,
  canceladoPorId: null,
  createdAt: "2026-12-17T14:30:00.000Z",
  updatedAt: "2026-12-17T14:30:00.000Z",
};

export const exemploCompra: CompraSaida = {
  ...exemploCompraResumo,
  fornecedor: exemploFornecedorCompra,
  itens: [exemploCompraItem],
};

export const exemploRecebimento: RecebimentoSaida = {
  id: 15,
  compraId: 7,
  dataRecebimento: "2026-12-17T15:00:00.000Z",
  usuarioId: 2,
  createdAt: "2026-12-17T15:00:00.000Z",
  updatedAt: "2026-12-17T15:00:00.000Z",
  itens: [
    {
      id: 21,
      itemCompraId: 11,
      produtoId: 8,
      quantidade: "4.000",
      custoUnitario: "25.00",
      createdAt: "2026-12-17T15:00:00.000Z",
      updatedAt: "2026-12-17T15:00:00.000Z",
    },
  ],
};

export const exemploListaCompras = {
  success: true as const,
  data: [exemploCompraResumo],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploListaRecebimentos = {
  success: true as const,
  data: [exemploRecebimento],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploErroValidacaoCompra = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [{ field: "itens", message: "A compra deve possuir pelo menos um item." }],
  },
};

export const exemploErroCompraNaoEncontrada = {
  success: false as const,
  error: {
    code: "COMPRA_NAO_ENCONTRADO" as const,
    message: "Compra não encontrada.",
  },
};

export const exemploErroCompraConflito = {
  success: false as const,
  error: {
    code: "COMPRA_STATUS_CONFLITO" as const,
    message: "A operação não é permitida para o status atual da compra.",
  },
};

export const exemploErroCompraNumeroDuplicado = {
  success: false as const,
  error: {
    code: "COMPRA_NUMERO_DUPLICADO" as const,
    message: "Já existe uma compra com este número.",
  },
};

export const exemploErroIdempotencia = {
  success: false as const,
  error: {
    code: "IDEMPOTENCIA_CONFLITO" as const,
    message: "A chave de idempotência já foi usada com um conteúdo diferente.",
  },
};
