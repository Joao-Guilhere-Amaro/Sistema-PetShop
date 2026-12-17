import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";
import { z } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  atualizarCompraSchema,
  cancelarCompraSchema,
  compraIdParamSchema,
  criarCompraSchema,
  listarComprasQuerySchema,
  listarRecebimentosQuerySchema,
  receberCompraSchema,
} from "./compra.schemas";
import {
  exemploCompra,
  exemploErroCompraConflito,
  exemploErroCompraNaoEncontrada,
  exemploErroCompraNumeroDuplicado,
  exemploErroIdempotencia,
  exemploErroValidacaoCompra,
  exemploListaCompras,
  exemploListaRecebimentos,
  exemploRecebimento,
  respostaCompraSchema,
  respostaErroSchema,
  respostaListaComprasSchema,
  respostaListaRecebimentosSchema,
  respostaRecebimentoSchema,
} from "./compra.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

const cabecalhoIdempotencia = z.object({
  "Idempotency-Key": z
    .string()
    .optional()
    .meta({ description: "Chave opcional de idempotência da operação." }),
});

/** Registra as rotas de Compras no documento OpenAPI. */
export function registrarRotasDeCompras(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/compras`,
    tags: ["Compras"],
    summary: "Lista compras",
    description:
      "Listagem paginada com filtros de período de compra, fornecedor e status.",
    request: { query: listarComprasQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de compras.",
        content: json(respostaListaComprasSchema, exemploListaCompras),
      },
      400: erro("Query inválida.", exemploErroValidacaoCompra),
      422: erro("Período invertido.", exemploErroValidacaoCompra),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/compras/{id}`,
    tags: ["Compras"],
    summary: "Busca uma compra",
    request: { params: compraIdParamSchema },
    responses: {
      200: {
        description: "Compra encontrada.",
        content: json(respostaCompraSchema, {
          success: true,
          data: exemploCompra,
          message: "Compra encontrada.",
        }),
      },
      400: erro("id inválido.", exemploErroValidacaoCompra),
      404: erro("Compra não encontrada.", exemploErroCompraNaoEncontrada),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/compras`,
    tags: ["Compras"],
    summary: "Cria uma compra",
    description:
      "A compra nasce PENDENTE; totais e subtotais são calculados pelo servidor.",
    request: {
      headers: cabecalhoIdempotencia,
      body: {
        description: "Dados da compra.",
        content: json(criarCompraSchema, {
          fornecedorId: 3,
          numero: "NF-1234",
          itens: [
            { produtoId: 8, quantidade: "10.000", custoUnitario: "25.00" },
          ],
          desconto: "0.00",
          acrescimo: "0.00",
          observacoes: "Reposição semanal.",
        }),
      },
    },
    responses: {
      201: {
        description: "Compra criada.",
        content: json(respostaCompraSchema, {
          success: true,
          data: exemploCompra,
          message: "Compra criada com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacaoCompra),
      409: erro("Número já cadastrado.", exemploErroCompraNumeroDuplicado),
      422: erro("Regra de negócio ou referência inválida.", exemploErroValidacaoCompra),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/compras/{id}`,
    tags: ["Compras"],
    summary: "Atualiza parcialmente uma compra",
    description:
      "Só compra PENDENTE é editável. Após o primeiro recebimento, itens e valores financeiros ficam travados.",
    request: {
      params: compraIdParamSchema,
      body: {
        description: "Campos a alterar.",
        content: json(atualizarCompraSchema, {
          observacoes: "Entrega às terças.",
          desconto: "10.00",
        }),
      },
    },
    responses: {
      200: {
        description: "Compra atualizada.",
        content: json(respostaCompraSchema, {
          success: true,
          data: exemploCompra,
          message: "Compra atualizada com sucesso.",
        }),
      },
      400: erro("Corpo vazio ou inválido.", exemploErroValidacaoCompra),
      404: erro("Compra não encontrada.", exemploErroCompraNaoEncontrada),
      409: erro("Status não editável.", exemploErroCompraConflito),
      422: erro("Regra de negócio ou referência inválida.", exemploErroValidacaoCompra),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/compras/{id}/recebimentos`,
    tags: ["Compras"],
    summary: "Registra um recebimento",
    description:
      "Recebimento total ou parcial, atômico: grava o recebimento, itens, movimentações de ENTRADA e atualiza o status da compra. Não cria pagamento.",
    request: {
      params: compraIdParamSchema,
      headers: cabecalhoIdempotencia,
      body: {
        description: "Itens e quantidades recebidas.",
        content: json(receberCompraSchema, {
          itens: [{ itemCompraId: 11, quantidade: "4.000" }],
        }),
      },
    },
    responses: {
      201: {
        description: "Recebimento registrado.",
        content: json(respostaRecebimentoSchema, {
          success: true,
          data: exemploRecebimento,
          message: "Recebimento registrado com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacaoCompra),
      404: erro("Compra não encontrada.", exemploErroCompraNaoEncontrada),
      409: erro(
        "Status incompatível ou chave de idempotência reutilizada.",
        exemploErroIdempotencia,
      ),
      422: erro("Quantidade ou item inválido.", exemploErroValidacaoCompra),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/compras/{id}/cancelamentos`,
    tags: ["Compras"],
    summary: "Cancela uma compra",
    description:
      "Cancela logicamente a compra com motivo obrigatório. Compra recebida ou com recebimento não pode ser cancelada.",
    request: {
      params: compraIdParamSchema,
      headers: cabecalhoIdempotencia,
      body: {
        description: "Motivo do cancelamento.",
        content: json(cancelarCompraSchema, {
          motivo: "Fornecedor não tem o produto em estoque.",
        }),
      },
    },
    responses: {
      200: {
        description: "Compra cancelada.",
        content: json(respostaCompraSchema, {
          success: true,
          data: {
            ...exemploCompra,
            status: "CANCELADA",
            motivoCancelamento: "Fornecedor não tem o produto em estoque.",
            canceladaEm: "2026-12-17T16:00:00.000Z",
          },
          message: "Compra cancelada com sucesso.",
        }),
      },
      400: erro("Corpo inválido.", exemploErroValidacaoCompra),
      404: erro("Compra não encontrada.", exemploErroCompraNaoEncontrada),
      409: erro("Status incompatível.", exemploErroCompraConflito),
      422: erro("Motivo inválido.", exemploErroValidacaoCompra),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/compras/{id}/recebimentos`,
    tags: ["Compras"],
    summary: "Lista o histórico de recebimentos",
    request: {
      params: compraIdParamSchema,
      query: listarRecebimentosQuerySchema,
    },
    responses: {
      200: {
        description: "Histórico de recebimentos.",
        content: json(
          respostaListaRecebimentosSchema,
          exemploListaRecebimentos,
        ),
      },
      400: erro("id ou paginação inválidos.", exemploErroValidacaoCompra),
      404: erro("Compra não encontrada.", exemploErroCompraNaoEncontrada),
    },
  });
}
