import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";

import { criarRegistroOpenApi } from "./registry";

/** Versão do documento gerado; o Swagger UI consome OpenAPI 3.0. */
export const OPENAPI_VERSION = "3.0.3";

/**
 * Gera o documento OpenAPI a partir do registro de schemas Zod.
 *
 * Não importa Express, Prisma nem abre conexão: é seguro rodar no script de
 * build (`npm run openapi`) e em testes.
 */
export function gerarDocumentoOpenApi() {
  const registro = criarRegistroOpenApi();
  const gerador = new OpenApiGeneratorV3(registro.definitions);

  return gerador.generateDocument({
    openapi: OPENAPI_VERSION,
    info: {
      title: "PetManager API",
      version: "1.0.0",
      description: "API do PetManager. Contrato em docs/contratos.",
    },
  });
}
