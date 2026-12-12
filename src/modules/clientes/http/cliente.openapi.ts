import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  atualizarClienteSchema,
  clienteIdParamSchema,
  criarClienteSchema,
  listarClientesQuerySchema,
  statusClienteSchema,
} from "./cliente.schemas";
import {
  exemploCliente,
  exemploErroDuplicado,
  exemploErroNaoEncontrado,
  exemploErroValidacao,
  exemploListaClientes,
  exemploStatusCliente,
  respostaClienteSchema,
  respostaErroSchema,
  respostaListaClientesSchema,
  respostaStatusClienteSchema,
} from "./cliente.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

/**
 * Registra as rotas de Clientes (endpoints 1 a 5) no documento OpenAPI.
 *
 * Reutiliza os mesmos schemas Zod da validação HTTP e os schemas de resposta
 * de `cliente.responses.ts`; não há uma segunda definição das formas.
 */
export function registrarRotasDeClientes(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/clientes`,
    tags: ["Clientes"],
    summary: "Lista clientes",
    description: "Listagem paginada com busca e filtros.",
    request: { query: listarClientesQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de clientes.",
        content: json(respostaListaClientesSchema, exemploListaClientes),
      },
      400: erro("Query inválida.", exemploErroValidacao),
      422: erro("Período de criação invertido.", exemploErroValidacao),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/clientes/{id}`,
    tags: ["Clientes"],
    summary: "Busca um cliente",
    request: { params: clienteIdParamSchema },
    responses: {
      200: {
        description: "Cliente encontrado.",
        content: json(respostaClienteSchema, {
          success: true,
          data: exemploCliente,
          message: "Cliente encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroValidacao),
      404: erro("Cliente não encontrado.", exemploErroNaoEncontrado),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/clientes`,
    tags: ["Clientes"],
    summary: "Cria um cliente",
    request: {
      body: {
        description: "Dados do cliente.",
        content: json(criarClienteSchema, {
          nome: "Marina Souza",
          telefone: "82999123401",
          cpfCnpj: "52998224725",
          email: "marina@email.com",
          whatsapp: true,
        }),
      },
    },
    responses: {
      201: {
        description: "Cliente criado.",
        content: json(respostaClienteSchema, {
          success: true,
          data: exemploCliente,
          message: "Cliente criado com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacao),
      409: erro("CPF/CNPJ já cadastrado.", exemploErroDuplicado),
      422: erro(
        "CPF/CNPJ, e-mail, telefone, UF, CEP ou nome inválidos.",
        exemploErroValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/clientes/{id}`,
    tags: ["Clientes"],
    summary: "Atualiza parcialmente um cliente",
    request: {
      params: clienteIdParamSchema,
      body: {
        description:
          "Campos a alterar; omitir mantém o valor e `null` limpa o opcional.",
        content: json(atualizarClienteSchema, { nome: "Marina Lima" }),
      },
    },
    responses: {
      200: {
        description: "Cliente atualizado.",
        content: json(respostaClienteSchema, {
          success: true,
          data: { ...exemploCliente, nome: "Marina Lima" },
          message: "Cliente atualizado com sucesso.",
        }),
      },
      400: erro("Corpo vazio ou inválido.", exemploErroValidacao),
      404: erro("Cliente não encontrado.", exemploErroNaoEncontrado),
      409: erro("CPF/CNPJ já cadastrado.", exemploErroDuplicado),
      422: erro(
        "CPF/CNPJ, e-mail, telefone, UF, CEP ou nome inválidos.",
        exemploErroValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/clientes/{id}/status`,
    tags: ["Clientes"],
    summary: "Altera a situação do cliente",
    description:
      "Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`.",
    request: {
      params: clienteIdParamSchema,
      body: {
        description: "Nova situação do cliente.",
        content: json(statusClienteSchema, { ativo: false }),
      },
    },
    responses: {
      200: {
        description: "Situação atualizada.",
        content: json(respostaStatusClienteSchema, exemploStatusCliente),
      },
      400: erro("`ativo` ausente ou não booleano.", exemploErroValidacao),
      404: erro("Cliente não encontrado.", exemploErroNaoEncontrado),
    },
  });
}
