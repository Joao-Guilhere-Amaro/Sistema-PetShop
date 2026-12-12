import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  atualizarAnimalSchema,
  criarAnimalSchema,
  idParamSchema,
  listarAnimaisDoClienteQuerySchema,
  listarAnimaisQuerySchema,
  statusAnimalSchema,
} from "./animal.schemas";
import {
  exemploAnimal,
  exemploErroAnimalNaoEncontrado,
  exemploErroAnimaisValidacao,
  exemploErroClienteInativo,
  exemploErroClienteNaoEncontrado,
  exemploListaAnimais,
  exemploStatusAnimal,
  respostaAnimalSchema,
  respostaErroSchema,
  respostaListaAnimaisSchema,
  respostaStatusAnimalSchema,
} from "./animal.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

/**
 * Registra as seis rotas ativas de Animais no documento OpenAPI.
 *
 * Reutiliza os schemas Zod de entrada e os de resposta; a listagem por cliente
 * usa o mesmo schema de resposta de `GET /animais`.
 */
export function registrarRotasDeAnimais(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/animais`,
    tags: ["Animais"],
    summary: "Lista animais",
    description: "Listagem paginada com busca, cliente e filtros.",
    request: { query: listarAnimaisQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de animais.",
        content: json(respostaListaAnimaisSchema, exemploListaAnimais),
      },
      400: erro("Query inválida.", exemploErroAnimaisValidacao),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/animais/{id}`,
    tags: ["Animais"],
    summary: "Busca um animal",
    request: { params: idParamSchema },
    responses: {
      200: {
        description: "Animal encontrado.",
        content: json(respostaAnimalSchema, {
          success: true,
          data: exemploAnimal,
          message: "Animal encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroAnimaisValidacao),
      404: erro("Animal não encontrado.", exemploErroAnimalNaoEncontrado),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/animais`,
    tags: ["Animais"],
    summary: "Cria um animal",
    request: {
      body: {
        description: "Dados do animal.",
        content: json(criarAnimalSchema, {
          nome: "Thor",
          especie: "CACHORRO",
          clienteId: 42,
        }),
      },
    },
    responses: {
      201: {
        description: "Animal criado.",
        content: json(respostaAnimalSchema, {
          success: true,
          data: exemploAnimal,
          message: "Animal criado com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroAnimaisValidacao),
      422: {
        description:
          "Validação de domínio: VALIDATION_ERROR, CLIENTE_NAO_ENCONTRADO (details clienteId) ou CLIENTE_INATIVO.",
        content: {
          "application/json": {
            schema: respostaErroSchema,
            examples: {
              validacao: { value: exemploErroAnimaisValidacao },
              clienteNaoEncontrado: { value: exemploErroClienteNaoEncontrado },
              clienteInativo: { value: exemploErroClienteInativo },
            },
          },
        },
      },
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/animais/{id}`,
    tags: ["Animais"],
    summary: "Atualiza parcialmente um animal",
    request: {
      params: idParamSchema,
      body: {
        description:
          "Campos a alterar; `clienteId` e `ativo` são rejeitados (campo desconhecido).",
        content: json(atualizarAnimalSchema, { pesoKg: "32.100" }),
      },
    },
    responses: {
      200: {
        description: "Animal atualizado.",
        content: json(respostaAnimalSchema, {
          success: true,
          data: { ...exemploAnimal, pesoKg: "32.100" },
          message: "Animal atualizado com sucesso.",
        }),
      },
      400: erro(
        "Corpo vazio/inválido; `clienteId` é campo desconhecido.",
        exemploErroAnimaisValidacao,
      ),
      404: erro("Animal não encontrado.", exemploErroAnimalNaoEncontrado),
      422: erro("Validação de domínio.", exemploErroAnimaisValidacao),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/animais/{id}/status`,
    tags: ["Animais"],
    summary: "Altera a situação do animal",
    description:
      "Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`.",
    request: {
      params: idParamSchema,
      body: {
        description: "Nova situação do animal.",
        content: json(statusAnimalSchema, { ativo: false }),
      },
    },
    responses: {
      200: {
        description: "Situação atualizada.",
        content: json(respostaStatusAnimalSchema, exemploStatusAnimal),
      },
      400: erro("`ativo` ausente ou não booleano.", exemploErroAnimaisValidacao),
      404: erro("Animal não encontrado.", exemploErroAnimalNaoEncontrado),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/clientes/{id}/animais`,
    tags: ["Animais"],
    summary: "Lista os animais do cliente",
    description:
      "Reutiliza a listagem de animais; 404 se o cliente não existir.",
    request: {
      params: idParamSchema,
      query: listarAnimaisDoClienteQuerySchema,
    },
    responses: {
      200: {
        description: "Lista paginada dos animais do cliente.",
        content: json(respostaListaAnimaisSchema, exemploListaAnimais),
      },
      400: erro("id/query inválidos.", exemploErroAnimaisValidacao),
      404: erro("Cliente não encontrado.", exemploErroClienteNaoEncontrado),
    },
  });
}
