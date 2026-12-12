/**
 * Versão da API, fonte única do prefixo versionado.
 *
 * Usada no mount das rotas (`src/index.ts`), no header `Location` dos
 * controllers e nos paths do OpenAPI. Mudar a versão aqui atualiza todos os
 * pontos; rode `npm run openapi` para regravar `docs/openapi.json`.
 */
export const API_VERSION = "v1";

export const API_PREFIX = `/api/${API_VERSION}`;
