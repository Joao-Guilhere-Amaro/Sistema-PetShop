import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400) de Categorias.
 *
 * Regras de negócio — nome 2..120, unicidade e situação — ficam no domain e
 * respondem 422/409.
 */
export const idParamSchema = z
  .object({
    id: z.coerce.number().int().min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarCategoriasProdutosQuerySchema = z
  .object({
    busca: z.string().max(120).optional(),
    ativo: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z.enum(["nome", "createdAt"]).optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

export const criarCategoriaProdutoSchema = z
  .object({
    nome: z.string(),
    descricao: z.string().max(500).nullable().optional(),
  })
  .strict();

export const atualizarCategoriaProdutoSchema = z
  .object({
    nome: z.string().optional(),
    descricao: z.string().max(500).nullable().optional(),
    ativo: z.boolean().optional(),
  })
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export type ListarCategoriasProdutosQuery = z.infer<
  typeof listarCategoriasProdutosQuerySchema
>;
export type CriarCategoriaProdutoCorpo = z.infer<
  typeof criarCategoriaProdutoSchema
>;
export type AtualizarCategoriaProdutoCorpo = z.infer<
  typeof atualizarCategoriaProdutoSchema
>;
