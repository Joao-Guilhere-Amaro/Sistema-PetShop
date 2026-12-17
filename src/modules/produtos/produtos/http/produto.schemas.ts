import { z } from "zod";

import { UNIDADES_MEDIDA } from "../../../../domain/produto/unidade-medida";

/**
 * Validação de forma e formato (HTTP 400) de Produtos.
 *
 * Regras de negócio — nome 2..120, preços/estoque mínimo na faixa e na escala,
 * referências ativas, unicidade de SKU/código de barras — ficam no domain e
 * respondem 422/409.
 */
const decimal = z
  .string()
  .regex(/^-?\d+(\.\d+)?$/, 'Use um decimal com ponto (ex.: "90.00").');

const unidade = z.enum(UNIDADES_MEDIDA);

const dataIso = z
  .string()
  .refine((valor) => !Number.isNaN(new Date(valor).getTime()), {
    message: "Use uma data ISO 8601 válida.",
  });

export const idParamSchema = z
  .object({
    id: z.coerce.number().int().min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarProdutosQuerySchema = z
  .object({
    busca: z.string().max(120).optional(),
    categoriaId: z.coerce.number().int().min(1).optional(),
    estoque: z
      .enum(["COM_ESTOQUE", "SEM_ESTOQUE", "ABAIXO_MINIMO"])
      .optional(),
    ativo: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z
      .enum(["nome", "precoVenda", "precoCusto", "createdAt"])
      .optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

export const criarProdutoSchema = z
  .object({
    nome: z.string(),
    descricao: z.string().max(1000).nullable().optional(),
    sku: z.string().max(64).nullable().optional(),
    codigoBarras: z.string().max(64).nullable().optional(),
    unidade,
    precoCusto: decimal,
    precoVenda: decimal,
    estoqueMinimo: decimal.optional(),
    categoriaId: z.number().int().min(1).nullable().optional(),
    fornecedorId: z.number().int().min(1).nullable().optional(),
  })
  .strict();

export const atualizarProdutoSchema = z
  .object({
    nome: z.string().optional(),
    descricao: z.string().max(1000).nullable().optional(),
    sku: z.string().max(64).nullable().optional(),
    codigoBarras: z.string().max(64).nullable().optional(),
    precoCusto: decimal.optional(),
    precoVenda: decimal.optional(),
    estoqueMinimo: decimal.optional(),
    categoriaId: z.number().int().min(1).nullable().optional(),
    fornecedorId: z.number().int().min(1).nullable().optional(),
  })
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const statusProdutoSchema = z
  .object({
    ativo: z.boolean({ message: "ativo deve ser booleano." }),
  })
  .strict();

export const listarMovimentacoesProdutoQuerySchema = z
  .object({
    de: dataIso.optional(),
    ate: dataIso.optional(),
    tipo: z.enum(["ENTRADA", "SAIDA", "AJUSTE_ENTRADA", "AJUSTE_SAIDA"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export type ListarProdutosQuery = z.infer<typeof listarProdutosQuerySchema>;
export type CriarProdutoCorpo = z.infer<typeof criarProdutoSchema>;
export type AtualizarProdutoCorpo = z.infer<typeof atualizarProdutoSchema>;
export type StatusProdutoCorpo = z.infer<typeof statusProdutoSchema>;
export type ListarMovimentacoesProdutoQuery = z.infer<
  typeof listarMovimentacoesProdutoQuerySchema
>;
