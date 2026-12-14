import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  atualizarServicoSchema,
  criarServicoSchema,
  idParamSchema,
  listarServicosQuerySchema,
  statusServicoSchema,
} from "./servico.schemas";
import {
  exemploErroServicoNaoEncontrado,
  exemploErroServicoNomeDuplicado,
  exemploErroServicosValidacao,
  exemploListaServicos,
  exemploServico,
  exemploStatusServico,
  respostaErroSchema,
  respostaListaServicosSchema,
  respostaServicoSchema,
  respostaStatusServicoSchema,
} from "./servico.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

/**
 * Registra as cinco rotas de Serviços no documento OpenAPI.
 *
 * Reutiliza os schemas Zod de entrada (mesmos da borda HTTP) e os de resposta;
 * os códigos de erro são os do contrato (`docs/contratos/servicos.md`).
 */
export function registrarRotasDeServicos(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/servicos`,
    tags: ["Serviços"],
    summary: "Lista serviços",
    description:
      "Listagem paginada do catálogo, com busca por nome/descrição e filtro por situação. `categoria` não existe no contrato e resulta em 400.",
    request: { query: listarServicosQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de serviços.",
        content: json(respostaListaServicosSchema, exemploListaServicos),
      },
      400: erro("Query inválida (inclui `categoria`).", exemploErroServicosValidacao),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/servicos/{id}`,
    tags: ["Serviços"],
    summary: "Busca um serviço",
    request: { params: idParamSchema },
    responses: {
      200: {
        description: "Serviço encontrado.",
        content: json(respostaServicoSchema, {
          success: true,
          data: exemploServico,
          message: "Serviço encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroServicosValidacao),
      404: erro("Serviço não encontrado.", exemploErroServicoNaoEncontrado),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/servicos`,
    tags: ["Serviços"],
    summary: "Cria um serviço",
    description:
      "`descricao`, `preco` e `duracaoMinutos` são obrigatórios; o serviço nasce ativo e `nome` é único inclusive entre inativos.",
    request: {
      body: {
        description: "Dados do serviço.",
        content: json(criarServicoSchema, {
          nome: "Banho e tosa pequeno porte",
          descricao: "Banho, secagem e tosa higiênica.",
          preco: "90.00",
          duracaoMinutos: 120,
        }),
      },
    },
    responses: {
      201: {
        description: "Serviço criado.",
        content: json(respostaServicoSchema, {
          success: true,
          data: exemploServico,
          message: "Serviço criado com sucesso.",
        }),
      },
      400: erro(
        "Corpo inválido, campo desconhecido ou JSON malformado.",
        exemploErroServicosValidacao,
      ),
      409: erro(
        "Já existe serviço com este nome.",
        exemploErroServicoNomeDuplicado,
      ),
      422: erro(
        "Validação de domínio: nome 2..120, descrição 3..500, preço não negativo com 2 casas e duração 1..1440.",
        exemploErroServicosValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/servicos/{id}`,
    tags: ["Serviços"],
    summary: "Atualiza parcialmente um serviço",
    description:
      "`ativo` é rejeitado aqui (use `/status`); alterar o preço não reescreve valores históricos.",
    request: {
      params: idParamSchema,
      body: {
        description:
          "Campos a alterar; `ativo`, `id`, `createdAt`, `updatedAt` e `empresaId` são rejeitados.",
        content: json(atualizarServicoSchema, { preco: "105.00" }),
      },
    },
    responses: {
      200: {
        description: "Serviço atualizado.",
        content: json(respostaServicoSchema, {
          success: true,
          data: { ...exemploServico, preco: "105.00" },
          message: "Serviço atualizado com sucesso.",
        }),
      },
      400: erro(
        "Corpo vazio/inválido ou campo imutável/desconhecido.",
        exemploErroServicosValidacao,
      ),
      404: erro("Serviço não encontrado.", exemploErroServicoNaoEncontrado),
      409: erro(
        "Novo nome já pertence a outro serviço.",
        exemploErroServicoNomeDuplicado,
      ),
      422: erro("Validação de domínio.", exemploErroServicosValidacao),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/servicos/{id}/status`,
    tags: ["Serviços"],
    summary: "Altera a situação do serviço",
    description:
      "Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`. Não aceita `motivo`.",
    request: {
      params: idParamSchema,
      body: {
        description: "Nova situação do serviço.",
        content: json(statusServicoSchema, { ativo: false }),
      },
    },
    responses: {
      200: {
        description: "Situação atualizada.",
        content: json(respostaStatusServicoSchema, exemploStatusServico),
      },
      400: erro(
        "`ativo` ausente ou não booleano.",
        exemploErroServicosValidacao,
      ),
      404: erro("Serviço não encontrado.", exemploErroServicoNaoEncontrado),
    },
  });
}
