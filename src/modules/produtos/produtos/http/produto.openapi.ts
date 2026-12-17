import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../../config/api";
import {
  atualizarProdutoSchema,
  criarProdutoSchema,
  idParamSchema,
  listarMovimentacoesProdutoQuerySchema,
  listarProdutosQuerySchema,
  statusProdutoSchema,
} from "./produto.schemas";
import {
  exemploErroProdutoCategoriaReferencia,
  exemploErroProdutoCodigoBarrasDuplicado,
  exemploErroProdutoFornecedorReferencia,
  exemploErroProdutoNaoEncontrado,
  exemploErroProdutoSkuDuplicado,
  exemploErroProdutosValidacao,
  exemploListaMovimentacoesProduto,
  exemploListaProdutos,
  exemploProduto,
  exemploStatusProduto,
  respostaErroSchema,
  respostaListaMovimentacoesProdutoSchema,
  respostaListaProdutosSchema,
  respostaProdutoSchema,
  respostaStatusProdutoSchema,
} from "./produto.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

/** Registra as seis rotas de Produtos no documento OpenAPI. */
export function registrarRotasDeProdutos(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/produtos`,
    tags: ["Produtos"],
    summary: "Lista produtos",
    description:
      "Listagem paginada com busca, filtro por categoria e situação e filtro por `estoque` calculado a partir das movimentações. O saldo (`estoqueAtual`) é sempre derivado pelo backend.",
    request: { query: listarProdutosQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de produtos.",
        content: json(respostaListaProdutosSchema, exemploListaProdutos),
      },
      400: erro("Query inválida.", exemploErroProdutosValidacao),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/produtos`,
    tags: ["Produtos"],
    summary: "Cria um produto",
    description:
      "`nome`, `precoCusto`, `precoVenda` e `unidade` são obrigatórios. O produto nasce ativo e com saldo `\"0.000\"`; `estoqueAtual` não é aceito no corpo. Categoria e fornecedor informados precisam existir e estar ativos.",
    request: {
      body: {
        description: "Dados do produto.",
        content: json(criarProdutoSchema, {
          nome: "Ração Premium 15 kg",
          descricao: "Ração seca para cães adultos.",
          sku: "RAC-015",
          codigoBarras: null,
          unidade: "PACOTE",
          precoCusto: "120.00",
          precoVenda: "179.90",
          estoqueMinimo: "5.000",
          categoriaId: 3,
          fornecedorId: 12,
        }),
      },
    },
    responses: {
      201: {
        description: "Produto criado.",
        content: json(respostaProdutoSchema, {
          success: true,
          data: exemploProduto,
          message: "Produto criado com sucesso.",
        }),
      },
      400: erro(
        "Corpo inválido, campo desconhecido, enum fora da lista ou JSON malformado.",
        exemploErroProdutosValidacao,
      ),
      409: erro(
        "SKU ou código de barras já cadastrado.",
        exemploErroProdutoSkuDuplicado,
      ),
      422: erro(
        "Validação de domínio: nome, preços, estoque mínimo ou referências inexistentes/inativas.",
        exemploErroProdutoCategoriaReferencia,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/produtos/{id}`,
    tags: ["Produtos"],
    summary: "Busca um produto",
    description:
      "Retorna o produto completo, com `estoqueAtual` derivado e os resumos de categoria e fornecedor.",
    request: { params: idParamSchema },
    responses: {
      200: {
        description: "Produto encontrado.",
        content: json(respostaProdutoSchema, {
          success: true,
          data: exemploProduto,
          message: "Produto encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroProdutosValidacao),
      404: erro(
        "Produto não encontrado.",
        exemploErroProdutoNaoEncontrado,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/produtos/{id}`,
    tags: ["Produtos"],
    summary: "Atualiza parcialmente um produto",
    description:
      "`ativo` é rejeitado aqui (use `/status`) e `unidade` é imutável após a criação. Alterar preços não reescreve valores históricos.",
    request: {
      params: idParamSchema,
      body: {
        description:
          "Campos a alterar; `ativo`, `unidade`, `id`, `estoqueAtual`, `createdAt`, `updatedAt` e `empresaId` são rejeitados.",
        content: json(atualizarProdutoSchema, { precoVenda: "189.90" }),
      },
    },
    responses: {
      200: {
        description: "Produto atualizado.",
        content: json(respostaProdutoSchema, {
          success: true,
          data: { ...exemploProduto, precoVenda: "189.90" },
          message: "Produto atualizado com sucesso.",
        }),
      },
      400: erro(
        "Corpo vazio/inválido ou campo imutável/desconhecido.",
        exemploErroProdutosValidacao,
      ),
      404: erro(
        "Produto não encontrado.",
        exemploErroProdutoNaoEncontrado,
      ),
      409: erro(
        "SKU ou código de barras já pertence a outro produto.",
        exemploErroProdutoCodigoBarrasDuplicado,
      ),
      422: erro(
        "Validação de domínio ou referência inexistente/inativa.",
        exemploErroProdutoFornecedorReferencia,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/produtos/{id}/status`,
    tags: ["Produtos"],
    summary: "Altera a situação do produto",
    description:
      "Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`. Não aceita `motivo`; o produto inativo preserva o histórico.",
    request: {
      params: idParamSchema,
      body: {
        description: "Nova situação do produto.",
        content: json(statusProdutoSchema, { ativo: false }),
      },
    },
    responses: {
      200: {
        description: "Situação atualizada.",
        content: json(respostaStatusProdutoSchema, exemploStatusProduto),
      },
      400: erro(
        "`ativo` ausente ou não booleano.",
        exemploErroProdutosValidacao,
      ),
      404: erro(
        "Produto não encontrado.",
        exemploErroProdutoNaoEncontrado,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/produtos/{id}/movimentacoes`,
    tags: ["Produtos"],
    summary: "Lista o histórico de estoque do produto",
    description:
      "Somente leitura; entradas e saídas vêm de Compras/Vendas e ajustes manuais. Ordenação fixa por `dataHora` e `id` decrescentes.",
    request: {
      params: idParamSchema,
      query: listarMovimentacoesProdutoQuerySchema,
    },
    responses: {
      200: {
        description: "Histórico paginado de movimentações.",
        content: json(
          respostaListaMovimentacoesProdutoSchema,
          exemploListaMovimentacoesProduto,
        ),
      },
      400: erro(
        "id/query inválidos ou enum fora da lista.",
        exemploErroProdutosValidacao,
      ),
      404: erro(
        "Produto não encontrado.",
        exemploErroProdutoNaoEncontrado,
      ),
      422: erro(
        "Período invertido (`de > ate`).",
        exemploErroProdutosValidacao,
      ),
    },
  });
}
