import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras de negócio — nome 2..120, espécie/sexo, nascimento futuro/<1900,
 * peso <= 0/precisão e cliente existente/ativo — ficam no domain e respondem
 * 422.
 */

const especieSchema = z.enum([
  "CACHORRO",
  "GATO",
  "AVE",
  "ROEDOR",
  "REPTIL",
  "OUTRO",
]);

const sexoSchema = z.enum(["MACHO", "FEMEA"]);

/** Data de calendário `YYYY-MM-DD` (o intervalo é regra do domain). */
const dataCalendario = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use uma data no formato YYYY-MM-DD.");

/**
 * Decimal com ponto. Aceita mais de 3 casas para que a precisão seja
 * decidida no domain (422), não na borda.
 */
const decimal = z
  .string()
  .regex(/^\d+(\.\d+)?$/, "Use um decimal com ponto, sem sinal.");

const textoOpcional = (limite: number) =>
  z.string().max(limite).nullable().optional();

export const idParamSchema = z
  .object({
    id: z.coerce.number().int().min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarAnimaisQuerySchema = z
  .object({
    busca: z.string().max(120).optional(),
    clienteId: z.coerce.number().int().min(1).optional(),
    especie: especieSchema.optional(),
    sexo: sexoSchema.optional(),
    ativo: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    castrado: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z.enum(["nome", "createdAt"]).optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

/** Query de `GET /clientes/:id/animais`: o cliente vem do path. */
export const listarAnimaisDoClienteQuerySchema =
  listarAnimaisQuerySchema.omit({ clienteId: true }).strict();

export const criarAnimalSchema = z
  .object({
    nome: z.string(),
    especie: especieSchema,
    clienteId: z.number().int().min(1, "clienteId deve ser maior que zero."),
    raca: textoOpcional(120),
    sexo: sexoSchema.nullable().optional(),
    nascimento: dataCalendario.nullable().optional(),
    pesoKg: decimal.nullable().optional(),
    castrado: z.boolean().optional(),
    pelagem: textoOpcional(120),
    observacoes: textoOpcional(1000),
    alerta: textoOpcional(500),
  })
  .strict();

/**
 * PATCH não aceita `clienteId` (transferência tem rota própria): omitir o
 * campo + `.strict()` faz o envio virar 400 de campo desconhecido.
 */
export const atualizarAnimalSchema = criarAnimalSchema
  .omit({ clienteId: true })
  .partial()
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const statusAnimalSchema = z
  .object({
    ativo: z.boolean({ message: "ativo deve ser booleano." }),
  })
  .strict();
