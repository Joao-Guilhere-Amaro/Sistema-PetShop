import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import { loginSchema } from "./auth.schemas";
import {
  exemploErroCredenciais,
  exemploErroLoginValidacao,
  exemploErroRateLimited,
  exemploLogin,
  respostaErroSchema,
  respostaLoginSchema,
} from "./auth.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroSchema, example) };
}

/**
 * Registra `POST /auth/login`.
 *
 * É a única operação pública (`security: []`): o token emitido aqui é o que
 * autentica as demais rotas. As respostas 403 não se aplicam a ela.
 */
export function registrarRotasDeAutenticacao(
  registro: OpenAPIRegistry,
): void {
  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/auth/login`,
    tags: ["Autenticação"],
    summary: "Autentica com e-mail e senha",
    description:
      "Rota pública. Devolve o token Bearer usado nas demais rotas. O papel " +
      "é lido do banco a cada requisição, então rebaixamento e desativação " +
      "valem imediatamente.",
    security: [],
    request: {
      body: {
        description: "Credenciais do usuário.",
        content: json(loginSchema, {
          email: "admin@petmanager.local",
          senha: "senha-de-exemplo",
        }),
      },
    },
    responses: {
      200: {
        description: "Credenciais válidas; token emitido.",
        content: json(respostaLoginSchema, exemploLogin),
      },
      400: erro("Corpo inválido (e-mail/senha ausentes ou malformados).", exemploErroLoginValidacao),
      401: erro("E-mail ou senha inválidos (ou conta inativa).", exemploErroCredenciais),
      429: {
        description:
          "Limite de tentativas excedido por IP ou por e-mail. A mensagem é " +
          "a mesma para qualquer e-mail.",
        headers: {
          "Retry-After": {
            description: "Segundos até uma nova tentativa ser aceita.",
            schema: { type: "integer", minimum: 1, example: 900 },
          },
        },
        content: json(respostaErroSchema, exemploErroRateLimited),
      },
      500: erro("Falha inesperada.", {
        success: false,
        error: { code: "ERRO_INTERNO", message: "Erro interno." },
      }),
    },
  });
}
