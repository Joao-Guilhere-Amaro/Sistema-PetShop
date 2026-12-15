import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras semânticas — formato completo do e-mail, força da senha, nome 2..120,
 * papel atribuível e último ADMIN ativo — ficam no domínio/aplicação e
 * respondem 422/403/409. `senhaHash`, `ativo`, `papel` (no `PATCH /:id`),
 * `senha`, `username`, `id` e timestamps são campos desconhecidos no corpo de
 * atualização e caem em 400.
 */

/** Papéis do enum Prisma `PapelUsuario`. */
const papel = z.enum([
  "ADMIN",
  "GERENTE",
  "ATENDENTE",
  "TOSADOR",
  "VETERINARIO",
]);

export const usuarioIdParamSchema = z
  .object({
    id: z.coerce
      .number({ message: "id deve ser um inteiro." })
      .int("id deve ser um inteiro.")
      .min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarUsuariosQuerySchema = z
  .object({
    busca: z.string().max(120).optional(),
    papel: papel.optional(),
    ativo: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z.enum(["nome", "email", "createdAt"]).optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

export const criarUsuarioSchema = z
  .object({
    nome: z.string(),
    email: z.string().max(254),
    // Validada na borda, antes do hash (400). O domínio revalida como defesa
    // para chamadas diretas (422).
    senha: z
      .string()
      .min(10, "A senha deve ter entre 10 e 128 caracteres.")
      .max(128, "A senha deve ter entre 10 e 128 caracteres."),
    papel,
    funcionarioId: z.number().int().min(1).nullable().optional(),
  })
  .strict();

/** `PATCH /usuarios/:id`: só nome/e-mail; papel, situação e senha têm fluxo próprio. */
export const atualizarUsuarioSchema = z
  .object({
    nome: z.string().optional(),
    email: z.string().max(254).optional(),
  })
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const statusUsuarioSchema = z
  .object({
    ativo: z.boolean({ message: "ativo deve ser booleano." }),
  })
  .strict();

export const papelUsuarioSchema = z
  .object({
    papel: z.enum(
      ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"],
      { message: "papel deve ser um PapelUsuario válido." },
    ),
  })
  .strict();

export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>;
export type CriarUsuarioCorpo = z.infer<typeof criarUsuarioSchema>;
export type AtualizarUsuarioCorpo = z.infer<typeof atualizarUsuarioSchema>;
export type StatusUsuarioCorpo = z.infer<typeof statusUsuarioSchema>;
export type PapelUsuarioCorpo = z.infer<typeof papelUsuarioSchema>;
