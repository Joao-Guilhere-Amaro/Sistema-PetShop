import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  atualizarFuncionarioSchema,
  criarFuncionarioSchema,
  funcionarioIdParamSchema,
  listarFuncionariosQuerySchema,
  statusFuncionarioSchema,
} from "./funcionario.schemas";
import {
  exemploErroCpfDuplicado,
  exemploErroNaoEncontradoFuncionario,
  exemploErroValidacaoFuncionario,
  exemploFuncionario,
  exemploListaFuncionarios,
  exemploStatusFuncionario,
  respostaErroFuncionarioSchema,
  respostaFuncionarioSchema,
  respostaListaFuncionariosSchema,
  respostaStatusFuncionarioSchema,
} from "./funcionario.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroFuncionarioSchema, example) };
}

/**
 * Registra as rotas de Funcionários (endpoints 1 a 5) no documento OpenAPI.
 *
 * Reutiliza os mesmos schemas Zod da validação HTTP e os schemas de resposta de
 * `funcionario.responses.ts`; não há uma segunda definição das formas. O
 * endpoint 6 (`/funcionarios/:id/agendamentos`) fica como implementação
 * posterior e não é registrado aqui.
 */
export function registrarRotasDeFuncionarios(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/funcionarios`,
    tags: ["Funcionários"],
    summary: "Lista funcionários",
    description:
      "Listagem paginada com busca, filtro por situação/cargo e período de admissão. `cpf` e `comissao` são omitidos para o papel ATENDENTE.",
    request: { query: listarFuncionariosQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de funcionários.",
        content: json(respostaListaFuncionariosSchema, exemploListaFuncionarios),
      },
      400: erro("Query inválida.", exemploErroValidacaoFuncionario),
      422: erro(
        "Período de admissão invertido.",
        exemploErroValidacaoFuncionario,
      ),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/funcionarios/{id}`,
    tags: ["Funcionários"],
    summary: "Busca um funcionário",
    request: { params: funcionarioIdParamSchema },
    responses: {
      200: {
        description: "Funcionário encontrado.",
        content: json(respostaFuncionarioSchema, {
          success: true,
          data: exemploFuncionario,
          message: "Funcionário encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroValidacaoFuncionario),
      404: erro(
        "Funcionário não encontrado.",
        exemploErroNaoEncontradoFuncionario,
      ),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/funcionarios`,
    tags: ["Funcionários"],
    summary: "Cria um funcionário",
    description:
      "`email`, `ativo`, `desligamento` e `userId` não são aceitos: campo desconhecido responde 400.",
    request: {
      body: {
        description: "Dados do funcionário.",
        content: json(criarFuncionarioSchema, {
          nome: "Ana Paula Ribeiro",
          cpf: "52998224725",
          cargo: "Banhista",
          telefone: "82999123401",
          comissao: "12.50",
          admissao: "2025-03-10",
        }),
      },
    },
    responses: {
      201: {
        description: "Funcionário criado.",
        content: json(respostaFuncionarioSchema, {
          success: true,
          data: exemploFuncionario,
          message: "Funcionário criado com sucesso.",
        }),
      },
      400: erro("Corpo inválido ou campo desconhecido.", exemploErroValidacaoFuncionario),
      409: erro("CPF já cadastrado.", exemploErroCpfDuplicado),
      422: erro(
        "CPF, telefone, nome, cargo, comissão ou data inválidos.",
        exemploErroValidacaoFuncionario,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/funcionarios/{id}`,
    tags: ["Funcionários"],
    summary: "Atualiza parcialmente um funcionário",
    description:
      "Único caminho para `desligamento` (`YYYY-MM-DD` ou `null`). Funcionário ativo não aceita data de desligamento (422).",
    request: {
      params: funcionarioIdParamSchema,
      body: {
        description:
          "Campos a alterar; omitir mantém o valor e `null` limpa o opcional.",
        content: json(atualizarFuncionarioSchema, {
          cargo: "Tosadora",
          comissao: "15.00",
        }),
      },
    },
    responses: {
      200: {
        description: "Funcionário atualizado.",
        content: json(respostaFuncionarioSchema, {
          success: true,
          data: { ...exemploFuncionario, cargo: "Tosadora", comissao: "15.00" },
          message: "Funcionário atualizado com sucesso.",
        }),
      },
      400: erro("Corpo vazio ou inválido.", exemploErroValidacaoFuncionario),
      404: erro(
        "Funcionário não encontrado.",
        exemploErroNaoEncontradoFuncionario,
      ),
      409: erro("CPF já cadastrado.", exemploErroCpfDuplicado),
      422: erro(
        "CPF, telefone, nome, comissão ou período inválidos.",
        exemploErroValidacaoFuncionario,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/funcionarios/{id}/status`,
    tags: ["Funcionários"],
    summary: "Altera a situação do funcionário",
    description:
      "Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`. Altera só `ativo` e nunca toca `desligamento`; ativar com desligamento preenchido responde 422.",
    request: {
      params: funcionarioIdParamSchema,
      body: {
        description: "Nova situação do funcionário.",
        content: json(statusFuncionarioSchema, { ativo: false }),
      },
    },
    responses: {
      200: {
        description: "Situação atualizada.",
        content: json(respostaStatusFuncionarioSchema, exemploStatusFuncionario),
      },
      400: erro("`ativo` ausente ou não booleano.", exemploErroValidacaoFuncionario),
      404: erro(
        "Funcionário não encontrado.",
        exemploErroNaoEncontradoFuncionario,
      ),
      422: erro(
        "Funcionário com desligamento preenchido não pode ser ativado.",
        exemploErroValidacaoFuncionario,
      ),
    },
  });
}
