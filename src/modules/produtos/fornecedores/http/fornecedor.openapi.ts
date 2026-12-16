import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../../config/api";
import {
  atualizarFornecedorSchema,
  criarFornecedorSchema,
  fornecedorIdParamSchema,
  listarFornecedoresQuerySchema,
  statusFornecedorSchema,
} from "./fornecedor.schemas";
import {
  exemploErroDuplicado,
  exemploErroNaoEncontrado,
  exemploErroValidacao,
  exemploFornecedor,
  exemploListaFornecedores,
  exemploStatusFornecedor,
  respostaErroSchema,
  respostaFornecedorSchema,
  respostaListaFornecedoresSchema,
  respostaStatusFornecedorSchema,
} from "./fornecedor.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

/**
 * Registra as rotas de Fornecedores (endpoints 1 a 5) no documento OpenAPI.
 *
 * Reutiliza os mesmos schemas Zod da validação HTTP e os schemas de resposta de
 * `fornecedor.responses.ts`; não há uma segunda definição das formas.
 */
export function registrarRotasDeFornecedores(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/fornecedores`,
    tags: ["Fornecedores"],
    summary: "Lista fornecedores",
    description:
      "Listagem paginada com busca (razão social, nome fantasia, e-mail, telefone e documento) e filtros.",
    request: { query: listarFornecedoresQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de fornecedores.",
        content: json(
          respostaListaFornecedoresSchema,
          exemploListaFornecedores,
        ),
      },
      400: erro("Query inválida.", exemploErroValidacao),
      422: erro("Período de criação invertido.", exemploErroValidacao),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/fornecedores/{id}`,
    tags: ["Fornecedores"],
    summary: "Busca um fornecedor",
    request: { params: fornecedorIdParamSchema },
    responses: {
      200: {
        description: "Fornecedor encontrado.",
        content: json(respostaFornecedorSchema, {
          success: true,
          data: exemploFornecedor,
          message: "Fornecedor encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroValidacao),
      404: erro("Fornecedor não encontrado.", exemploErroNaoEncontrado),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/fornecedores`,
    tags: ["Fornecedores"],
    summary: "Cria um fornecedor",
    description: "O fornecedor nasce ativo; o documento é opcional e único.",
    request: {
      body: {
        description: "Dados do fornecedor.",
        content: json(criarFornecedorSchema, {
          razaoSocial: "Distribuidora Pet Alimentos Ltda",
          nomeFantasia: "Pet Alimentos",
          documento: "11222333000181",
          email: "comercial@petalimentos.com.br",
          telefone: "82999123401",
          uf: "AL",
          cep: "57081000",
        }),
      },
    },
    responses: {
      201: {
        description: "Fornecedor criado.",
        content: json(respostaFornecedorSchema, {
          success: true,
          data: exemploFornecedor,
          message: "Fornecedor criado com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacao),
      409: erro("Documento já cadastrado.", exemploErroDuplicado),
      422: erro(
        "Documento, e-mail, telefone, UF, CEP ou razão social inválidos.",
        exemploErroValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/fornecedores/{id}`,
    tags: ["Fornecedores"],
    summary: "Atualiza parcialmente um fornecedor",
    request: {
      params: fornecedorIdParamSchema,
      body: {
        description:
          "Campos a alterar; omitir mantém o valor e `null` limpa o opcional.",
        content: json(atualizarFornecedorSchema, {
          nomeFantasia: "Pet Alimentos Brasil",
        }),
      },
    },
    responses: {
      200: {
        description: "Fornecedor atualizado.",
        content: json(respostaFornecedorSchema, {
          success: true,
          data: { ...exemploFornecedor, nomeFantasia: "Pet Alimentos Brasil" },
          message: "Fornecedor atualizado com sucesso.",
        }),
      },
      400: erro("Corpo vazio ou inválido.", exemploErroValidacao),
      404: erro("Fornecedor não encontrado.", exemploErroNaoEncontrado),
      409: erro("Documento já cadastrado.", exemploErroDuplicado),
      422: erro(
        "Documento, e-mail, telefone, UF, CEP ou razão social inválidos.",
        exemploErroValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/fornecedores/{id}/status`,
    tags: ["Fornecedores"],
    summary: "Altera a situação do fornecedor",
    description:
      "Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`. Não existe `motivo`: a desativação preserva o histórico.",
    request: {
      params: fornecedorIdParamSchema,
      body: {
        description: "Nova situação do fornecedor.",
        content: json(statusFornecedorSchema, { ativo: false }),
      },
    },
    responses: {
      200: {
        description: "Situação atualizada.",
        content: json(
          respostaStatusFornecedorSchema,
          exemploStatusFornecedor,
        ),
      },
      400: erro("`ativo` ausente ou não booleano.", exemploErroValidacao),
      404: erro("Fornecedor não encontrado.", exemploErroNaoEncontrado),
    },
  });
}
