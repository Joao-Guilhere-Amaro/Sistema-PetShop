import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

import { registrarRotasDeAnimais } from "../modules/animais/http/animal.openapi";
import { registrarRotasDeClientes } from "../modules/clientes/http/cliente.openapi";
import { registrarRotasDeEmpresaConfiguracoes } from "../modules/empresa-configuracoes/http/empresa-configuracoes.openapi";
import { registrarRotasDeServicos } from "../modules/servicos/http/servico.openapi";

/**
 * Registro do documento OpenAPI.
 *
 * Cada módulo adiciona as suas rotas aqui. O registro é reconstruído a cada
 * geração, então não há estado global compartilhado entre execuções.
 */
export function criarRegistroOpenApi(): OpenAPIRegistry {
  const registro = new OpenAPIRegistry();
  registrarRotasDeClientes(registro);
  registrarRotasDeAnimais(registro);
  registrarRotasDeServicos(registro);
  registrarRotasDeEmpresaConfiguracoes(registro);
  return registro;
}
