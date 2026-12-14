import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras de negócio — nome 2..120, descrição 3..500, preço não negativo com
 * 2 casas, duração 1..1440 e nome único — ficam no domain e respondem 422/409.
 */

/**
 * Decimal com ponto. Aceita sinal e mais de 2 casas para que o domain
 * classifique valor/precisão como 422, não como erro de forma.
 */
const decimal = z
  .string()
  .regex(/^-?\d+(\.\d+)?$/, 'Use um decimal com ponto (ex.: "90.00").');

export const idParamSchema = z
  .object({
    id: z.coerce.number().int().min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarServicosQuerySchema = z
  .object({
    busca: z.string().max(120).optional(),
    ativo: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z
      .enum(["nome", "preco", "duracaoMinutos", "createdAt"])
      .optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

/**
 * `descricao` obrigatória na entrada (3..500 no domain) e sem `null`.
 * `duracaoMinutos` precisa ser inteiro (400 se não for); o intervalo 1..1440
 * é regra de negócio (422).
 */
export const criarServicoSchema = z
  .object({
    nome: z.string(),
    descricao: z.string(),
    preco: decimal,
    duracaoMinutos: z
      .number()
      .int("duracaoMinutos deve ser um inteiro de minutos."),
  })
  .strict();

/** PATCH não aceita `ativo` (rota própria) nem campo desconhecido. */
export const atualizarServicoSchema = criarServicoSchema
  .partial()
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const statusServicoSchema = z
  .object({
    ativo: z.boolean({ message: "ativo deve ser booleano." }),
  })
  .strict();

export type ListarServicosQuery = z.infer<typeof listarServicosQuerySchema>;
export type CriarServicoCorpo = z.infer<typeof criarServicoSchema>;
export type AtualizarServicoCorpo = z.infer<typeof atualizarServicoSchema>;
export type StatusServicoCorpo = z.infer<typeof statusServicoSchema>;
