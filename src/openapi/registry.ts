import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

import { registrarRotasDeAnimais } from "../modules/animais/http/animal.openapi";
import { registrarRotasDeAgendamentos } from "../modules/agendamentos/http/agendamento.openapi";
import { registrarRotasDeAutenticacao } from "../modules/auth/http/auth.openapi";
import { registrarRotasDeClientes } from "../modules/clientes/http/cliente.openapi";
import { registrarRotasDeCompras } from "../modules/compras/http/compra.openapi";
import { registrarRotasDeEmpresaConfiguracoes } from "../modules/empresa-configuracoes/http/empresa-configuracoes.openapi";
import { registrarRotasDeFuncionarios } from "../modules/funcionarios/http/funcionario.openapi";
import { registrarRotasDeFornecedores } from "../modules/produtos/fornecedores/http/fornecedor.openapi";
import { registrarRotasDeCategoriasProdutos } from "../modules/produtos/categorias/http/categoria-produto.openapi";
import { registrarRotasDeProdutos } from "../modules/produtos/produtos/http/produto.openapi";
import { registrarRotasDeServicos } from "../modules/servicos/http/servico.openapi";
import { registrarRotasDeUsuarios } from "../modules/usuarios/http/usuario.openapi";

/** Nome do esquema de segurança referenciado por todas as operações. */
export const ESQUEMA_DE_SEGURANCA = "bearerAuth";

/**
 * Registro do documento OpenAPI.
 *
 * Cada módulo adiciona as suas rotas aqui. O registro é reconstruído a cada
 * geração, então não há estado global compartilhado entre execuções.
 */
export function criarRegistroOpenApi(): OpenAPIRegistry {
  const registro = new OpenAPIRegistry();

  // Toda a API versionada exige Bearer token; `document.ts` aplica o requisito
  // a cada operação e acrescenta as respostas 401/403.
  registro.registerComponent("securitySchemes", ESQUEMA_DE_SEGURANCA, {
    type: "http",
    scheme: "bearer",
    description:
      "Token de acesso emitido pelo módulo de autenticação (Authorization: Bearer <token>).",
  });

  registrarRotasDeAutenticacao(registro);
  registrarRotasDeClientes(registro);
  registrarRotasDeAnimais(registro);
  registrarRotasDeServicos(registro);
  registrarRotasDeFuncionarios(registro);
  registrarRotasDeUsuarios(registro);
  registrarRotasDeEmpresaConfiguracoes(registro);
  registrarRotasDeFornecedores(registro);
  registrarRotasDeCategoriasProdutos(registro);
  registrarRotasDeProdutos(registro);
  registrarRotasDeAgendamentos(registro);
  registrarRotasDeCompras(registro);
  return registro;
}
