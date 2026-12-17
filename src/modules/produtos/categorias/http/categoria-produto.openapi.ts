import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../../config/api";
import {
  atualizarCategoriaProdutoSchema,
  criarCategoriaProdutoSchema,
  idParamSchema,
  listarCategoriasProdutosQuerySchema,
} from "./categoria-produto.schemas";
import {
  exemploCategoriaProduto,
  exemploErroCategoriaNaoEncontrada,
  exemploErroCategoriaNomeDuplicado,
  exemploErroCategoriasValidacao,
  exemploListaCategoriasProdutos,
  respostaCategoriaProdutoSchema,
  respostaListaCategoriasProdutosSchema,
  respostaErroSchema,
} from "./categoria-produto.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

/** Registra as quatro rotas de Categorias no documento OpenAPI. */
export function registrarRotasDeCategoriasProdutos(
  registro: OpenAPIRegistry,
): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/categorias-produtos`,
    tags: ["Categorias de Produtos"],
    summary: "Lista categorias de produtos",
    description:
      "Listagem paginada com busca por nome/descrição e filtro por situação.",
    request: { query: listarCategoriasProdutosQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de categorias.",
        content: json(
          respostaListaCategoriasProdutosSchema,
          exemploListaCategoriasProdutos,
        ),
      },
      400: erro(
        "Query inválida.",
        exemploErroCategoriasValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/categorias-produtos`,
    tags: ["Categorias de Produtos"],
    summary: "Cria uma categoria de produto",
    description:
      "A categoria nasce ativa; o nome é único inclusive entre inativas.",
    request: {
      body: {
        description: "Dados da categoria.",
        content: json(criarCategoriaProdutoSchema, {
          nome: "Rações",
          descricao: "Alimentos secos e úmidos.",
        }),
      },
    },
    responses: {
      201: {
        description: "Categoria criada.",
        content: json(respostaCategoriaProdutoSchema, {
          success: true,
          data: exemploCategoriaProduto,
          message: "Categoria criada com sucesso.",
        }),
      },
      400: erro(
        "Corpo inválido, campo desconhecido ou JSON malformado.",
        exemploErroCategoriasValidacao,
      ),
      409: erro(
        "Já existe categoria com este nome.",
        exemploErroCategoriaNomeDuplicado,
      ),
      422: erro(
        "Validação de domínio: nome fora de 2..120.",
        exemploErroCategoriasValidacao,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/categorias-produtos/{id}`,
    tags: ["Categorias de Produtos"],
    summary: "Busca uma categoria de produto",
    request: { params: idParamSchema },
    responses: {
      200: {
        description: "Categoria encontrada.",
        content: json(respostaCategoriaProdutoSchema, {
          success: true,
          data: exemploCategoriaProduto,
          message: "Categoria encontrada.",
        }),
      },
      400: erro("id inválido.", exemploErroCategoriasValidacao),
      404: erro(
        "Categoria não encontrada.",
        exemploErroCategoriaNaoEncontrada,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/categorias-produtos/{id}`,
    tags: ["Categorias de Produtos"],
    summary: "Atualiza parcialmente uma categoria de produto",
    description:
      "Aceita nome, descrição e ativo; corpo vazio é rejeitado com 400.",
    request: {
      params: idParamSchema,
      body: {
        description: "Campos a alterar.",
        content: json(atualizarCategoriaProdutoSchema, {
          nome: "Alimentos",
          descricao: null,
          ativo: false,
        }),
      },
    },
    responses: {
      200: {
        description: "Categoria atualizada.",
        content: json(respostaCategoriaProdutoSchema, {
          success: true,
          data: exemploCategoriaProduto,
          message: "Categoria atualizada com sucesso.",
        }),
      },
      400: erro(
        "Corpo vazio/inválido ou campo imutável/desconhecido.",
        exemploErroCategoriasValidacao,
      ),
      404: erro(
        "Categoria não encontrada.",
        exemploErroCategoriaNaoEncontrada,
      ),
      409: erro(
        "Novo nome já pertence a outra categoria.",
        exemploErroCategoriaNomeDuplicado,
      ),
      422: erro(
        "Validação de domínio: nome fora de 2..120.",
        exemploErroCategoriasValidacao,
      ),
    },
  });
}
