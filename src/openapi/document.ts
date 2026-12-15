import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";

import { API_PREFIX } from "../config/api";
import { ESQUEMA_DE_SEGURANCA, criarRegistroOpenApi } from "./registry";

/** Versão do documento gerado; o Swagger UI consome OpenAPI 3.0. */
export const OPENAPI_VERSION = "3.0.3";

/**
 * Operações públicas, que não recebem o Bearer padrão nem 401/403 genéricos.
 * Hoje só o login: ele emite o token e responde 401 `CREDENCIAIS_INVALIDAS`
 * por conta própria.
 */
export const ROTAS_PUBLICAS: ReadonlySet<string> = new Set([
  `${API_PREFIX}/auth/login`,
]);

const METODOS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
] as const;

type Operacao = {
  security?: unknown;
  responses?: Record<string, unknown>;
};

type DocumentoMutavel = {
  security?: unknown;
  paths?: Record<string, Record<string, unknown>>;
};

/** Requisito global: qualquer operação exige o Bearer token. */
export const SEGURANCA_BEARER: Array<Record<string, string[]>> = [
  { [ESQUEMA_DE_SEGURANCA]: [] },
];

function respostaDeErro(description: string, code: string, message: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/RespostaErro" },
        example: { success: false, error: { code, message } },
      },
    },
  };
}

/**
 * Aplica a autenticação a todas as operações sem repetir a declaração em cada
 * `registerPath`: segurança Bearer + respostas 401 `NAO_AUTENTICADO` e 403
 * `SEM_PERMISSAO` (ausentes nas respostas específicas dos módulos).
 *
 * A matriz de papéis por endpoint está em `docs/contratos/*.md` e no código em
 * `src/modules/auth/domain/permissoes.ts`.
 */
function aplicarAutenticacaoPadrao(documento: unknown): void {
  const alvo = documento as DocumentoMutavel;
  alvo.security = SEGURANCA_BEARER;

  for (const [caminho, item] of Object.entries(alvo.paths ?? {})) {
    if (ROTAS_PUBLICAS.has(caminho)) continue;

    for (const metodo of METODOS) {
      const valor = item[metodo];
      if (!valor || typeof valor !== "object") continue;

      const operacao = valor as Operacao;
      operacao.security = SEGURANCA_BEARER;
      operacao.responses ??= {};
      operacao.responses["401"] ??= respostaDeErro(
        "Credencial ausente ou inválida.",
        "NAO_AUTENTICADO",
        "Credencial ausente ou inválida.",
      );
      operacao.responses["403"] ??= respostaDeErro(
        "Perfil sem permissão para a operação.",
        "SEM_PERMISSAO",
        "Seu perfil não tem permissão para esta operação.",
      );
    }
  }
}

/**
 * Gera o documento OpenAPI a partir do registro de schemas Zod.
 *
 * Não importa Express, Prisma nem abre conexão: é seguro rodar no script de
 * build (`npm run openapi`) e em testes.
 */
export function gerarDocumentoOpenApi() {
  const registro = criarRegistroOpenApi();
  const gerador = new OpenApiGeneratorV3(registro.definitions);

  const documento = gerador.generateDocument({
    openapi: OPENAPI_VERSION,
    info: {
      title: "PetManager API",
      version: "1.0.0",
      description:
        "API do PetManager. Contrato em docs/contratos. Todas as rotas exigem " +
        "Bearer token; os papéis autorizados por endpoint estão em " +
        "docs/contratos e em src/modules/auth/domain/permissoes.ts.",
    },
  });

  aplicarAutenticacaoPadrao(documento);
  return documento;
}
