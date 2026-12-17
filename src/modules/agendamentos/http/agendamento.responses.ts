import { z } from "zod";

import {
  metaPaginacaoSchema,
  respostaErroSchema,
} from "../../clientes/http/cliente.responses";
import type {
  AgendamentoItemSaida,
  AgendamentoSaida,
  BloqueioAgendaSaida,
  HorarioDisponivelSaida,
  RemoverBloqueioAgendaSaida,
} from "../application/dto/agendamento.dto";

export { respostaErroSchema };

export const agendamentoItemSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 21 }),
    servicoId: z.number().int().meta({ example: 2 }),
    precoAplicado: z.string().meta({ example: "90.00" }),
    duracaoMinutos: z.number().int().meta({ example: 60 }),
    createdAt: z.string().meta({ example: "2026-12-17T12:00:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T12:00:00.000Z" }),
  })
  .meta({
    id: "AgendamentoItemSaida",
    description: "Item congelado de serviço no agendamento.",
  }) satisfies z.ZodType<AgendamentoItemSaida>;

export const agendamentoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 15 }),
    clienteId: z.number().int().meta({ example: 42 }),
    animalId: z.number().int().meta({ example: 7 }),
    funcionarioId: z.number().int().nullable().meta({ example: 3 }),
    inicio: z.string().meta({ example: "2026-12-18T13:00:00.000Z" }),
    fim: z.string().meta({ example: "2026-12-18T14:00:00.000Z" }),
    status: z
      .enum([
        "AGENDADO",
        "CONFIRMADO",
        "EM_ANDAMENTO",
        "CONCLUIDO",
        "CANCELADO",
        "NAO_COMPARECEU",
      ])
      .meta({ example: "AGENDADO" }),
    observacoes: z.string().nullable().meta({ example: null }),
    canceladoEm: z.string().nullable().meta({ example: null }),
    motivoCancelamento: z.string().nullable().meta({ example: null }),
    createdAt: z.string().meta({ example: "2026-12-17T12:00:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T12:00:00.000Z" }),
    itens: z.array(agendamentoItemSaidaSchema),
  })
  .meta({
    id: "AgendamentoSaida",
    description: "Agendamento no formato do contrato.",
  }) satisfies z.ZodType<AgendamentoSaida>;

export const horarioDisponivelSaidaSchema = z
  .object({
    inicio: z.string().meta({ example: "2026-12-18T13:00:00.000Z" }),
    fim: z.string().meta({ example: "2026-12-18T14:00:00.000Z" }),
  })
  .meta({
    id: "HorarioDisponivelSaida",
    description: "Intervalo disponível da agenda.",
  }) satisfies z.ZodType<HorarioDisponivelSaida>;

export const bloqueioAgendaSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 4 }),
    funcionarioId: z.number().int().meta({ example: 3 }),
    inicio: z.string().meta({ example: "2026-12-20T13:00:00.000Z" }),
    fim: z.string().meta({ example: "2026-12-20T14:00:00.000Z" }),
    motivo: z.string().meta({ example: "Almoço" }),
    createdAt: z.string().meta({ example: "2026-12-17T12:00:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T12:00:00.000Z" }),
  })
  .meta({
    id: "BloqueioAgendaSaida",
    description: "Bloqueio de agenda no formato do contrato.",
  }) satisfies z.ZodType<BloqueioAgendaSaida>;

export const respostaAgendamentoSchema = z
  .object({
    success: z.literal(true),
    data: agendamentoSaidaSchema,
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaAgendamento",
    description: "Envelope de sucesso com um agendamento.",
  });

export const respostaListaAgendamentosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(agendamentoSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaAgendamentos",
    description: "Envelope de listagem paginada de agendamentos.",
  });

export const respostaDisponibilidadeSchema = z
  .object({
    success: z.literal(true),
    data: z.array(horarioDisponivelSaidaSchema),
  })
  .meta({
    id: "RespostaDisponibilidade",
    description: "Envelope de horários disponíveis.",
  });

export const respostaBloqueioAgendaSchema = z
  .object({
    success: z.literal(true),
    data: bloqueioAgendaSaidaSchema,
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaBloqueioAgenda",
    description: "Envelope de sucesso com um bloqueio de agenda.",
  });

export const respostaListaBloqueiosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(bloqueioAgendaSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaBloqueios",
    description: "Envelope de listagem paginada de bloqueios.",
  });

export const respostaRemocaoBloqueioSchema = z
  .object({
    success: z.literal(true),
    data: z.object({ id: z.number().int().meta({ example: 4 }) }),
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaRemocaoBloqueio",
    description: "Envelope de sucesso da exclusão de bloqueio.",
  });

export const exemploAgendamento: AgendamentoSaida = {
  id: 15,
  clienteId: 42,
  animalId: 7,
  funcionarioId: 3,
  inicio: "2026-12-18T13:00:00.000Z",
  fim: "2026-12-18T14:00:00.000Z",
  status: "AGENDADO",
  observacoes: null,
  canceladoEm: null,
  motivoCancelamento: null,
  createdAt: "2026-12-17T12:00:00.000Z",
  updatedAt: "2026-12-17T12:00:00.000Z",
  itens: [
    {
      id: 21,
      servicoId: 2,
      precoAplicado: "90.00",
      duracaoMinutos: 60,
      createdAt: "2026-12-17T12:00:00.000Z",
      updatedAt: "2026-12-17T12:00:00.000Z",
    },
  ],
};

export const exemploListaAgendamentos = {
  success: true as const,
  data: [exemploAgendamento],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploDisponibilidade = {
  success: true as const,
  data: [
    {
      inicio: "2026-12-18T13:00:00.000Z",
      fim: "2026-12-18T14:00:00.000Z",
    },
  ],
};

export const exemploBloqueio: BloqueioAgendaSaida = {
  id: 4,
  funcionarioId: 3,
  inicio: "2026-12-20T13:00:00.000Z",
  fim: "2026-12-20T14:00:00.000Z",
  motivo: "Almoço",
  createdAt: "2026-12-17T12:00:00.000Z",
  updatedAt: "2026-12-17T12:00:00.000Z",
};

export const exemploErroValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      { field: "servicoIds", message: "Informe pelo menos um serviço." },
    ],
  },
};

export const exemploErroNaoEncontrado = {
  success: false as const,
  error: {
    code: "AGENDAMENTO_NAO_ENCONTRADO" as const,
    message: "Agendamento não encontrado.",
  },
};

export const exemploErroConflito = {
  success: false as const,
  error: {
    code: "AGENDAMENTO_CONFLITO_HORARIO" as const,
    message: "O funcionário já possui um agendamento neste horário.",
  },
};

export const exemploErroStatus = {
  success: false as const,
  error: {
    code: "AGENDAMENTO_STATUS_INVALIDO" as const,
    message: "Transição de status do agendamento inválida.",
  },
};

export const exemploRemocaoBloqueio: RemoverBloqueioAgendaSaida = { id: 4 };
