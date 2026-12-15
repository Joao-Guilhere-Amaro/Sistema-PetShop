import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras semânticas — dígito verificador de CPF, telefone/DDD, nome 2..120,
 * cargo ≤60, comissão 0..100 e ordem das datas — ficam no domain e respondem
 * 422. `email`, `ativo`, `desligamento` (no POST) e `userId` são campos
 * desconhecidos aqui e caem em 400.
 */

/** Data de calendário `YYYY-MM-DD` (a validade do dia é regra do domain). */
const dataCalendario = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use uma data no formato YYYY-MM-DD.");

/** Somente dígitos; string vazia é aceita e o domain trata como `null`. */
const somenteDigitos = z
  .union([z.null(), z.literal(""), z.string().regex(/^\d+$/, "Use somente dígitos.")])
  .optional();

/** Decimal com ponto e no máximo 2 casas (a faixa 0..100 é regra do domain). */
const comissao = z
  .string()
  .regex(/^\d{1,3}(\.\d{1,2})?$/, "Use um decimal com ponto, até 2 casas.");

const textoOpcional = (limite: number) =>
  z.string().max(limite).nullable().optional();

export const funcionarioIdParamSchema = z
  .object({
    id: z.coerce
      .number({ message: "id deve ser um inteiro." })
      .int("id deve ser um inteiro.")
      .min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarFuncionariosQuerySchema = z
  .object({
    busca: z.string().max(120).optional(),
    ativo: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
    cargo: z.string().max(60).optional(),
    admissaoDe: dataCalendario.optional(),
    admissaoAte: dataCalendario.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z.enum(["nome", "admissao", "createdAt"]).optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

/** Campos comuns a `POST` e `PATCH` (sem `desligamento`). */
const camposDoFuncionario = {
  nome: z.string(),
  cpf: somenteDigitos,
  cargo: textoOpcional(60),
  telefone: somenteDigitos,
  comissao: comissao.optional(),
  admissao: dataCalendario.nullable().optional(),
};

export const criarFuncionarioSchema = z.object(camposDoFuncionario).strict();

/**
 * `PATCH /funcionarios/:id`: os mesmos campos, todos opcionais, mais
 * `desligamento` — o único caminho para gravar a data (decisão D2).
 */
export const atualizarFuncionarioSchema = z
  .object({
    ...camposDoFuncionario,
    desligamento: dataCalendario.nullable().optional(),
  })
  .strict()
  .partial()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const statusFuncionarioSchema = z
  .object({
    ativo: z.boolean({ message: "ativo deve ser booleano." }),
  })
  .strict();

export type ListarFuncionariosQuery = z.infer<
  typeof listarFuncionariosQuerySchema
>;
export type CriarFuncionarioCorpo = z.infer<typeof criarFuncionarioSchema>;
export type AtualizarFuncionarioCorpo = z.infer<
  typeof atualizarFuncionarioSchema
>;
export type StatusFuncionarioCorpo = z.infer<typeof statusFuncionarioSchema>;
