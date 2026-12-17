import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras semânticas (transições, conflito, duração compatível, motivo mínimo,
 * referências ativas e janela de disponibilidade) ficam no domain e respondem
 * 422/409. Textos acima do limite de aplicação e campos desconhecidos são 400.
 */
const dataIso = z.string().refine(
  (valor) => !Number.isNaN(new Date(valor).getTime()),
  { message: "Data inválida; use ISO 8601." },
);

const dataCalendario = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use uma data YYYY-MM-DD." });

const statusAgendamento = z.enum([
  "AGENDADO",
  "CONFIRMADO",
  "EM_ANDAMENTO",
  "CONCLUIDO",
  "CANCELADO",
  "NAO_COMPARECEU",
]);

const idPositivo = z
  .number({ message: "Informe um inteiro positivo." })
  .int("Informe um inteiro positivo.")
  .min(1, "Informe um inteiro positivo.");

const observacoes = z.string().max(1000).nullable().optional();

export const agendamentoIdParamSchema = z
  .object({
    id: z.coerce
      .number({ message: "id deve ser um inteiro." })
      .int("id deve ser um inteiro.")
      .min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarAgendamentosQuerySchema = z
  .object({
    de: dataIso.optional(),
    ate: dataIso.optional(),
    funcionarioId: z.coerce.number().int().min(1).optional(),
    status: statusAgendamento.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    ordenarPor: z.enum(["inicio", "createdAt"]).optional(),
    ordem: z.enum(["asc", "desc"]).optional(),
  })
  .strict();

export const criarAgendamentoSchema = z
  .object({
    clienteId: idPositivo,
    animalId: idPositivo,
    funcionarioId: idPositivo.nullable().optional(),
    inicio: dataIso,
    servicoIds: z.array(idPositivo),
    observacoes,
  })
  .strict();

export const atualizarAgendamentoSchema = criarAgendamentoSchema
  .partial()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const observacaoAgendamentoSchema = z
  .object({ observacoes })
  .strict();

export const iniciarAgendamentoSchema = z.object({}).strict();

export const cancelarAgendamentoSchema = z
  .object({
    motivo: z.string().max(500),
  })
  .strict();

export const consultarDisponibilidadeQuerySchema = z
  .object({
    data: dataCalendario,
    duracaoMinutos: z.coerce.number().int().min(1).max(1440).optional(),
    funcionarioId: z.coerce.number().int().min(1).optional(),
    servicoId: z.coerce.number().int().min(1).optional(),
  })
  .strict();

export const listarBloqueiosQuerySchema = z
  .object({
    de: dataIso.optional(),
    ate: dataIso.optional(),
    funcionarioId: z.coerce.number().int().min(1).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const criarBloqueioSchema = z
  .object({
    funcionarioId: idPositivo,
    inicio: dataIso,
    fim: dataIso,
    motivo: z.string().max(500),
  })
  .strict();

export type ListarAgendamentosQuery = z.infer<
  typeof listarAgendamentosQuerySchema
>;
export type CriarAgendamentoCorpo = z.infer<typeof criarAgendamentoSchema>;
export type AtualizarAgendamentoCorpo = z.infer<
  typeof atualizarAgendamentoSchema
>;
export type ObservacaoAgendamentoCorpo = z.infer<
  typeof observacaoAgendamentoSchema
>;
export type CancelarAgendamentoCorpo = z.infer<
  typeof cancelarAgendamentoSchema
>;
export type ConsultarDisponibilidadeQuery = z.infer<
  typeof consultarDisponibilidadeQuerySchema
>;
export type ListarBloqueiosQuery = z.infer<typeof listarBloqueiosQuerySchema>;
export type CriarBloqueioCorpo = z.infer<typeof criarBloqueioSchema>;
