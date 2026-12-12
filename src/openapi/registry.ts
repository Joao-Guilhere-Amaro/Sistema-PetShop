import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

/**
 * Registro do documento OpenAPI.
 *
 * Cada módulo adiciona as suas rotas aqui. O registro é reconstruído a cada
 * geração, então não há estado global compartilhado entre execuções.
 */
export function criarRegistroOpenApi(): OpenAPIRegistry {
  return new OpenAPIRegistry();
}
