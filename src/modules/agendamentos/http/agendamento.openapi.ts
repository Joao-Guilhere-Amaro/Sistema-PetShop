import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  agendamentoIdParamSchema,
  atualizarAgendamentoSchema,
  cancelarAgendamentoSchema,
  consultarDisponibilidadeQuerySchema,
  criarAgendamentoSchema,
  criarBloqueioSchema,
  iniciarAgendamentoSchema,
  listarAgendamentosQuerySchema,
  listarBloqueiosQuerySchema,
  observacaoAgendamentoSchema,
} from "./agendamento.schemas";
import {
  exemploAgendamento,
  exemploBloqueio,
  exemploDisponibilidade,
  exemploErroConflito,
  exemploErroNaoEncontrado,
  exemploErroStatus,
  exemploErroValidacao,
  exemploListaAgendamentos,
  exemploRemocaoBloqueio,
  respostaAgendamentoSchema,
  respostaBloqueioAgendaSchema,
  respostaDisponibilidadeSchema,
  respostaErroSchema,
  respostaListaAgendamentosSchema,
  respostaListaBloqueiosSchema,
  respostaRemocaoBloqueioSchema,
} from "./agendamento.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

function acao(
  registro: OpenAPIRegistry,
  caminho: string,
  resumo: string,
  mensagem: string,
  status: "CONFIRMADO" | "CANCELADO" | "EM_ANDAMENTO" | "CONCLUIDO" | "NAO_COMPARECEU",
  bodySchema: ZodType<any>,
) {
  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/agendamentos/{id}/${caminho}`,
    tags: ["Agendamentos"],
    summary: resumo,
    request: {
      params: agendamentoIdParamSchema,
      body: {
        description: "Corpo opcional da ação.",
        content: json(bodySchema, {}),
      },
    },
    responses: {
      200: {
        description: resumo,
        content: json(respostaAgendamentoSchema, {
          success: true,
          data: { ...exemploAgendamento, status },
          message: mensagem,
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacao),
      404: erro("Agendamento não encontrado.", exemploErroNaoEncontrado),
      409: erro("Ação incompatível com o status atual.", exemploErroStatus),
    },
  });
}

export function registrarRotasDeAgendamentos(
  registro: OpenAPIRegistry,
): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/agendamentos`,
    tags: ["Agendamentos"],
    summary: "Lista agendamentos",
    request: { query: listarAgendamentosQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de agendamentos.",
        content: json(respostaListaAgendamentosSchema, exemploListaAgendamentos),
      },
      400: erro("Query inválida.", exemploErroValidacao),
      422: erro("Período invertido.", exemploErroValidacao),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/agendamentos/disponibilidade`,
    tags: ["Agendamentos"],
    summary: "Lista horários disponíveis",
    request: { query: consultarDisponibilidadeQuerySchema },
    responses: {
      200: {
        description: "Horários disponíveis.",
        content: json(respostaDisponibilidadeSchema, exemploDisponibilidade),
      },
      400: erro("Query inválida.", exemploErroValidacao),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/agendamentos/{id}`,
    tags: ["Agendamentos"],
    summary: "Busca um agendamento",
    request: { params: agendamentoIdParamSchema },
    responses: {
      200: {
        description: "Agendamento encontrado.",
        content: json(respostaAgendamentoSchema, {
          success: true,
          data: exemploAgendamento,
          message: "Agendamento encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroValidacao),
      404: erro("Agendamento não encontrado.", exemploErroNaoEncontrado),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/agendamentos`,
    tags: ["Agendamentos"],
    summary: "Cria um agendamento",
    request: {
      body: {
        description: "Dados do agendamento.",
        content: json(criarAgendamentoSchema, {
          clienteId: 42,
          animalId: 7,
          funcionarioId: 3,
          inicio: "2026-12-18T13:00:00.000Z",
          servicoIds: [2],
        }),
      },
    },
    responses: {
      201: {
        description: "Agendamento criado.",
        content: json(respostaAgendamentoSchema, {
          success: true,
          data: exemploAgendamento,
          message: "Agendamento criado com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacao),
      409: erro("Conflito de horário.", exemploErroConflito),
      422: erro("Referência ou regra de negócio inválida.", exemploErroValidacao),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/agendamentos/{id}`,
    tags: ["Agendamentos"],
    summary: "Atualiza parcialmente um agendamento",
    request: {
      params: agendamentoIdParamSchema,
      body: {
        description: "Campos a alterar.",
        content: json(atualizarAgendamentoSchema, {
          observacoes: "Cliente prefere WhatsApp.",
        }),
      },
    },
    responses: {
      200: {
        description: "Agendamento atualizado.",
        content: json(respostaAgendamentoSchema, {
          success: true,
          data: { ...exemploAgendamento, observacoes: "Cliente prefere WhatsApp." },
          message: "Agendamento atualizado com sucesso.",
        }),
      },
      400: erro("Corpo vazio ou inválido.", exemploErroValidacao),
      404: erro("Agendamento não encontrado.", exemploErroNaoEncontrado),
      409: erro("Conflito de horário ou status não editável.", exemploErroConflito),
      422: erro("Regra de negócio inválida.", exemploErroValidacao),
    },
  });

  acao(
    registro,
    "confirmacoes",
    "Confirma um agendamento",
    "Agendamento confirmado com sucesso.",
    "CONFIRMADO",
    observacaoAgendamentoSchema,
  );
  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/agendamentos/{id}/cancelamentos`,
    tags: ["Agendamentos"],
    summary: "Cancela um agendamento",
    request: {
      params: agendamentoIdParamSchema,
      body: {
        description: "Motivo do cancelamento.",
        content: json(cancelarAgendamentoSchema, {
          motivo: "Cliente desmarcou.",
        }),
      },
    },
    responses: {
      200: {
        description: "Agendamento cancelado.",
        content: json(respostaAgendamentoSchema, {
          success: true,
          data: { ...exemploAgendamento, status: "CANCELADO" },
          message: "Agendamento cancelado com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacao),
      404: erro("Agendamento não encontrado.", exemploErroNaoEncontrado),
      409: erro("Status não permite cancelar.", exemploErroStatus),
      422: erro("Motivo inválido.", exemploErroValidacao),
    },
  });
  acao(
    registro,
    "inicio",
    "Inicia o atendimento",
    "Atendimento iniciado com sucesso.",
    "EM_ANDAMENTO",
    iniciarAgendamentoSchema,
  );
  acao(
    registro,
    "conclusao",
    "Conclui o atendimento",
    "Atendimento concluído com sucesso.",
    "CONCLUIDO",
    observacaoAgendamentoSchema,
  );
  acao(
    registro,
    "nao-comparecimento",
    "Registra não comparecimento",
    "Não comparecimento registrado com sucesso.",
    "NAO_COMPARECEU",
    observacaoAgendamentoSchema,
  );

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/bloqueios-agenda`,
    tags: ["Agendamentos"],
    summary: "Lista bloqueios de agenda",
    request: { query: listarBloqueiosQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de bloqueios.",
        content: json(respostaListaBloqueiosSchema, {
          success: true,
          data: [exemploBloqueio],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      },
      400: erro("Query inválida.", exemploErroValidacao),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/bloqueios-agenda`,
    tags: ["Agendamentos"],
    summary: "Cria um bloqueio de agenda",
    request: {
      body: {
        description: "Dados do bloqueio.",
        content: json(criarBloqueioSchema, {
          funcionarioId: 3,
          inicio: "2026-12-20T13:00:00.000Z",
          fim: "2026-12-20T14:00:00.000Z",
          motivo: "Almoço",
        }),
      },
    },
    responses: {
      201: {
        description: "Bloqueio criado.",
        content: json(respostaBloqueioAgendaSchema, {
          success: true,
          data: exemploBloqueio,
          message: "Bloqueio criado com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacao),
      409: erro(
        "Conflito com agendamento ou bloqueio.",
        {
          success: false,
          error: {
            code: "BLOQUEIO_CONFLITO_HORARIO",
            message: "Já existe um agendamento ou bloqueio neste horário.",
          },
        },
      ),
      422: erro("Referência ou regra de negócio inválida.", exemploErroValidacao),
    },
  });

  registro.registerPath({
    method: "delete",
    path: `${API_PREFIX}/bloqueios-agenda/{id}`,
    tags: ["Agendamentos"],
    summary: "Remove um bloqueio de agenda",
    request: { params: agendamentoIdParamSchema },
    responses: {
      200: {
        description: "Bloqueio removido.",
        content: json(respostaRemocaoBloqueioSchema, {
          success: true,
          data: exemploRemocaoBloqueio,
          message: "Bloqueio excluído com sucesso.",
        }),
      },
      400: erro("id inválido.", exemploErroValidacao),
      404: erro("Bloqueio não encontrado.", {
        success: false,
        error: {
          code: "BLOQUEIO_NAO_ENCONTRADO",
          message: "Bloqueio de agenda não encontrado.",
        },
      }),
    },
  });
}
