import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras semânticas — dígito verificador do documento (CPF/CNPJ), formato de
 * e-mail, telefone/DDD, UF, CEP e `razaoSocial` 2..120 — ficam no domain e
 * respondem 422.
 */

/** Data ISO 8601 que o JavaScript consegue interpretar. */
const dataIso = z.string().refine(
  (valor) => !Number.isNaN(new Date(valor).getTime()),
  { message: "Data inválida; use ISO 8601." },
);

/** Texto opcional: aceita `null` e string vazia (o domain converte em `null`). */
const textoOpcional = z.string().nullable().optional();

/** Somente dígitos; string vazia é aceita e o domain trata como `null`. */
const somenteDigitos = z
  .union([z.null(), z.literal(""), z.string().regex(/^\d+$/, "Use somente dígitos.")])
  .optional();

export const fornecedorIdParamSchema = z
  .object({
    id: z.coerce
      .number({ message: "id deve ser um inteiro." })
      .int("id deve ser um inteiro.")
      .min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarFornecedoresQuerySchema = z
  .object({
    busca: z.string().max(120).optional(),
    ativo: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    uf: z.string().optional(),
    cidade: z.string().max(120).optional(),
    criadoDe: dataIso.optional(),
    criadoAte: dataIso.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z.enum(["razaoSocial", "createdAt"]).optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

export const criarFornecedorSchema = z
  .object({
    razaoSocial: z.string(),
    nomeFantasia: z.string().max(120).nullable().optional(),
    documento: somenteDigitos,
    inscricaoEstadual: z.string().max(20).nullable().optional(),
    email: textoOpcional,
    telefone: somenteDigitos,
    logradouro: z.string().max(255).nullable().optional(),
    numero: z.string().max(20).nullable().optional(),
    complemento: z.string().max(120).nullable().optional(),
    bairro: z.string().max(120).nullable().optional(),
    cidade: z.string().max(120).nullable().optional(),
    uf: z.string().nullable().optional(),
    cep: somenteDigitos,
    observacoes: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const atualizarFornecedorSchema = criarFornecedorSchema
  .partial()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const statusFornecedorSchema = z
  .object({
    ativo: z.boolean({ message: "ativo deve ser booleano." }),
  })
  .strict();

export type ListarFornecedoresQuery = z.infer<
  typeof listarFornecedoresQuerySchema
>;
export type CriarFornecedorCorpo = z.infer<typeof criarFornecedorSchema>;
export type AtualizarFornecedorCorpo = z.infer<
  typeof atualizarFornecedorSchema
>;
export type StatusFornecedorCorpo = z.infer<typeof statusFornecedorSchema>;
