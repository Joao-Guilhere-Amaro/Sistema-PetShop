import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  atualizarConfiguracaoAgendamentoSchema,
  atualizarConfiguracaoReciboSchema,
  atualizarConfiguracaoSistemaSchema,
  atualizarEmpresaSchema,
  listarHorariosQuerySchema,
  substituirHorariosSchema,
} from "./empresa-configuracoes.schemas";
import {
  exemploConfiguracaoAgendamento,
  exemploConfiguracaoRecibo,
  exemploConfiguracaoSistema,
  exemploEmpresa,
  exemploErroConfiguracaoNaoEncontrada,
  exemploErroEmpresaConfiguracoesValidacao,
  exemploErroEmpresaNaoConfigurada,
  exemploHorariosFuncionamento,
  respostaConfiguracaoAgendamentoSchema,
  respostaConfiguracaoReciboSchema,
  respostaConfiguracaoSistemaSchema,
  respostaEmpresaSchema,
  respostaErroSchema,
  respostaHorariosFuncionamentoSchema,
} from "./empresa-configuracoes.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

const TAG = "Empresa e configurações";
const ERRO_VALIDACAO = "Corpo/query inválido, vazio ou com campo desconhecido.";

/**
 * Registra as dez rotas de Empresa e configurações no documento OpenAPI.
 *
 * A instalação é single-tenant: não há `POST`, listagem de empresas nem
 * `DELETE`. `empresaId`, `id`, `createdAt` e `updatedAt` no corpo resultam em
 * 400 (campo desconhecido).
 */
export function registrarRotasDeEmpresaConfiguracoes(
  registro: OpenAPIRegistry,
): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/empresa`,
    tags: [TAG],
    summary: "Retorna a empresa da instalação",
    description:
      "Registro único; 404 quando o seed ainda não criou a linha `Empresa`.",
    responses: {
      200: {
        description: "Empresa encontrada.",
        content: json(respostaEmpresaSchema, {
          success: true,
          data: exemploEmpresa,
          message: "Empresa encontrada.",
        }),
      },
      404: erro(
        "Instalação sem a linha única de Empresa.",
        exemploErroEmpresaNaoConfigurada,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/empresa`,
    tags: [TAG],
    summary: "Atualiza parcialmente a empresa",
    description:
      "`razaoSocial` e `cnpj` não aceitam `null`; os demais campos aceitam. Máscara em CNPJ/telefone/CEP é 400; CNPJ/e-mail/telefone/UF/CEP inválidos são 422.",
    request: {
      body: {
        description: "Campos a alterar; ao menos um é obrigatório.",
        content: json(atualizarEmpresaSchema, {
          razaoSocial: "PetManager Serviços ME",
          telefone: "82999990000",
        }),
      },
    },
    responses: {
      200: {
        description: "Empresa atualizada.",
        content: json(respostaEmpresaSchema, {
          success: true,
          data: { ...exemploEmpresa, razaoSocial: "PetManager Serviços ME" },
          message: "Empresa atualizada com sucesso.",
        }),
      },
      400: erro(ERRO_VALIDACAO, exemploErroEmpresaConfiguracoesValidacao),
      404: erro(
        "Instalação sem a linha única de Empresa.",
        exemploErroEmpresaNaoConfigurada,
      ),
      422: erro(
        "Validação de domínio da empresa.",
        exemploErroEmpresaConfiguracoesValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/configuracoes`,
    tags: [TAG],
    summary: "Retorna a configuração geral",
    responses: {
      200: {
        description: "Configurações encontradas.",
        content: json(respostaConfiguracaoSistemaSchema, {
          success: true,
          data: exemploConfiguracaoSistema,
          message: "Configurações encontradas.",
        }),
      },
      404: erro(
        "Singleton de configuração ausente.",
        exemploErroConfiguracaoNaoEncontrada,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/configuracoes`,
    tags: [TAG],
    summary: "Atualiza a configuração geral",
    description:
      "Não altera agendamento nem recibo; cada um tem rota própria.",
    request: {
      body: {
        description: "Campos a alterar; ao menos um é obrigatório.",
        content: json(atualizarConfiguracaoSistemaSchema, {
          moeda: "BRL",
          diasAlertaVencimento: 45,
        }),
      },
    },
    responses: {
      200: {
        description: "Configurações atualizadas.",
        content: json(respostaConfiguracaoSistemaSchema, {
          success: true,
          data: { ...exemploConfiguracaoSistema, diasAlertaVencimento: 45 },
          message: "Configurações atualizadas com sucesso.",
        }),
      },
      400: erro(ERRO_VALIDACAO, exemploErroEmpresaConfiguracoesValidacao),
      404: erro(
        "Singleton de configuração ausente.",
        exemploErroConfiguracaoNaoEncontrada,
      ),
      422: erro(
        "Validação de domínio (fuso IANA, faixas).",
        exemploErroEmpresaConfiguracoesValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/horarios-funcionamento`,
    tags: [TAG],
    summary: "Lista os horários de funcionamento",
    description:
      "Devolve só os dias cadastrados, na ordem canônica da semana. Lista vazia é válida.",
    request: { query: listarHorariosQuerySchema },
    responses: {
      200: {
        description: "Horários encontrados.",
        content: json(respostaHorariosFuncionamentoSchema, {
          success: true,
          data: exemploHorariosFuncionamento,
        }),
      },
      400: erro(
        "Query inválida.",
        exemploErroEmpresaConfiguracoesValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "put",
    path: `${API_PREFIX}/horarios-funcionamento`,
    tags: [TAG],
    summary: "Substitui a lista de horários",
    description:
      "Substituição atômica: dias omitidos são removidos. `[]` limpa tudo. Um período por dia; dia duplicado, formato inválido ou fim ≤ início são 422.",
    request: {
      body: {
        description: "Lista completa de horários.",
        content: json(substituirHorariosSchema, {
          horarios: exemploHorariosFuncionamento,
        }),
      },
    },
    responses: {
      200: {
        description: "Horários substituídos.",
        content: json(respostaHorariosFuncionamentoSchema, {
          success: true,
          data: exemploHorariosFuncionamento,
          message: "Horários de funcionamento atualizados.",
        }),
      },
      400: erro(ERRO_VALIDACAO, exemploErroEmpresaConfiguracoesValidacao),
      422: erro(
        "Regra de horário inválida (dia, formato, intervalo ou duplicidade).",
        exemploErroEmpresaConfiguracoesValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/configuracoes/agendamento`,
    tags: [TAG],
    summary: "Retorna a configuração de agendamento",
    responses: {
      200: {
        description: "Configuração de agendamento encontrada.",
        content: json(respostaConfiguracaoAgendamentoSchema, {
          success: true,
          data: exemploConfiguracaoAgendamento,
          message: "Configuração de agendamento encontrada.",
        }),
      },
      404: erro(
        "Singleton de configuração ausente.",
        exemploErroConfiguracaoNaoEncontrada,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/configuracoes/agendamento`,
    tags: [TAG],
    summary: "Atualiza a configuração de agendamento",
    request: {
      body: {
        description: "Campos a alterar; ao menos um é obrigatório.",
        content: json(atualizarConfiguracaoAgendamentoSchema, {
          duracaoPadraoMinutos: 60,
        }),
      },
    },
    responses: {
      200: {
        description: "Configuração de agendamento atualizada.",
        content: json(respostaConfiguracaoAgendamentoSchema, {
          success: true,
          data: {
            ...exemploConfiguracaoAgendamento,
            duracaoPadraoMinutos: 60,
          },
          message: "Configuração de agendamento atualizada com sucesso.",
        }),
      },
      400: erro(ERRO_VALIDACAO, exemploErroEmpresaConfiguracoesValidacao),
      404: erro(
        "Singleton de configuração ausente.",
        exemploErroConfiguracaoNaoEncontrada,
      ),
      422: erro(
        "Validação de domínio (faixas).",
        exemploErroEmpresaConfiguracoesValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/configuracoes/recibo`,
    tags: [TAG],
    summary: "Retorna a configuração de recibo",
    responses: {
      200: {
        description: "Configuração de recibo encontrada.",
        content: json(respostaConfiguracaoReciboSchema, {
          success: true,
          data: exemploConfiguracaoRecibo,
          message: "Configuração de recibo encontrada.",
        }),
      },
      404: erro(
        "Singleton de configuração ausente.",
        exemploErroConfiguracaoNaoEncontrada,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/configuracoes/recibo`,
    tags: [TAG],
    summary: "Atualiza a configuração de recibo",
    request: {
      body: {
        description: "Campos a alterar; ao menos um é obrigatório.",
        content: json(atualizarConfiguracaoReciboSchema, {
          exibirLogo: false,
        }),
      },
    },
    responses: {
      200: {
        description: "Configuração de recibo atualizada.",
        content: json(respostaConfiguracaoReciboSchema, {
          success: true,
          data: { ...exemploConfiguracaoRecibo, exibirLogo: false },
          message: "Configuração de recibo atualizada com sucesso.",
        }),
      },
      400: erro(ERRO_VALIDACAO, exemploErroEmpresaConfiguracoesValidacao),
      404: erro(
        "Singleton de configuração ausente.",
        exemploErroConfiguracaoNaoEncontrada,
      ),
      422: erro(
        "Validação de domínio (limites de texto).",
        exemploErroEmpresaConfiguracoesValidacao,
      ),
    },
  });
}
