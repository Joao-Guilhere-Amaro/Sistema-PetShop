import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras semânticas — dígito verificador de CPF/CNPJ, formato de e-mail,
 * telefone/DDD, UF, CEP e nome 2..120 — ficam no domain e respondem 422.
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

export const clienteIdParamSchema = z
  .object({
    id: z.coerce
      .number({ message: "id deve ser um inteiro." })
      .int("id deve ser um inteiro.")
      .min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarClientesQuerySchema = z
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
    ordenarPor: z.enum(["nome", "createdAt"]).optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

export const criarClienteSchema = z
  .object({
    nome: z.string(),
    telefone: z
      .string()
      .regex(/^\d+$/, "Use somente dígitos, sem máscara."),
    cpfCnpj: somenteDigitos,
    email: textoOpcional,
    whatsapp: z.boolean().optional(),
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

export const atualizarClienteSchema = criarClienteSchema.partial().refine(
  (corpo) => Object.keys(corpo).length > 0,
  { message: "Informe ao menos um campo para atualizar." },
);

export const statusClienteSchema = z
  .object({
    ativo: z.boolean({ message: "ativo deve ser booleano." }),
  })
  .strict();

export type ListarClientesQuery = z.infer<typeof listarClientesQuerySchema>;
export type CriarClienteCorpo = z.infer<typeof criarClienteSchema>;
export type AtualizarClienteCorpo = z.infer<typeof atualizarClienteSchema>;
export type StatusClienteCorpo = z.infer<typeof statusClienteSchema>;
