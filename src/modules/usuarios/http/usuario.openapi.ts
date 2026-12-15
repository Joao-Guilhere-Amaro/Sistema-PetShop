import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  atualizarUsuarioSchema,
  criarUsuarioSchema,
  listarUsuariosQuerySchema,
  papelUsuarioSchema,
  statusUsuarioSchema,
  usuarioIdParamSchema,
} from "./usuario.schemas";
import {
  exemploErroEmailDuplicado,
  exemploErroNaoEncontradoUsuario,
  exemploErroSemPermissaoUsuario,
  exemploErroUltimoAdmin,
  exemploErroValidacaoUsuario,
  exemploListaUsuarios,
  exemploStatusUsuario,
  exemploUsuario,
  respostaErroUsuarioSchema,
  respostaListaUsuariosSchema,
  respostaStatusUsuarioSchema,
  respostaUsuarioSchema,
} from "./usuario.responses";

function json(schema: ZodType<any>, example: unknown) {
  return { "application/json": { schema, example } };
}

function erro(description: string, example: unknown) {
  return { description, content: json(respostaErroUsuarioSchema, example) };
}

const regraDeAutorizacao =
  "ADMIN e GERENTE acessam a superfície. GERENTE só cria/edita contas ATENDENTE, TOSADOR e VETERINARIO e nunca toca conta ADMIN; ADMIN cria/edita qualquer papel, inclusive ADMIN. Ninguém altera o próprio papel nem desativa a si mesmo (403 SEM_PERMISSAO).";

const regraDeUltimoAdmin =
  "Desativar ou rebaixar o último ADMIN ativo responde 409 ULTIMO_ADMIN. A contagem e a escrita acontecem na mesma transação, com bloqueio das linhas de ADMIN ativo.";

/**
 * Registra as rotas de Usuários no documento OpenAPI.
 *
 * Reutiliza os mesmos schemas Zod da validação HTTP e os schemas de resposta de
 * `usuario.responses.ts`; não há uma segunda definição das formas. A senha só
 * aparece no corpo do `POST`; nenhum schema de resposta a inclui.
 */
export function registrarRotasDeUsuarios(registro: OpenAPIRegistry): void {
  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/usuarios`,
    tags: ["Usuários"],
    summary: "Lista usuários",
    description:
      "Listagem paginada com busca por nome/e-mail e filtros por papel e situação. Nunca devolve senha, hash, tokens ou username.",
    request: { query: listarUsuariosQuerySchema },
    responses: {
      200: {
        description: "Lista paginada de usuários.",
        content: json(respostaListaUsuariosSchema, exemploListaUsuarios),
      },
      400: erro("Query inválida.", exemploErroValidacaoUsuario),
    },
  });

  registro.registerPath({
    method: "get",
    path: `${API_PREFIX}/usuarios/{id}`,
    tags: ["Usuários"],
    summary: "Busca um usuário",
    request: { params: usuarioIdParamSchema },
    responses: {
      200: {
        description: "Usuário encontrado.",
        content: json(respostaUsuarioSchema, {
          success: true,
          data: exemploUsuario,
          message: "Usuário encontrado.",
        }),
      },
      400: erro("id inválido.", exemploErroValidacaoUsuario),
      404: erro("Usuário não encontrado.", exemploErroNaoEncontradoUsuario),
    },
  });

  registro.registerPath({
    method: "post",
    path: `${API_PREFIX}/usuarios`,
    tags: ["Usuários"],
    summary: "Cria um usuário",
    description: `A senha só entra neste endpoint: 10..128 caracteres, validada no Zod antes do hash (400) e revalidada no domínio (422 como defesa). O hash scrypt nunca aparece na resposta. O e-mail é normalizado para minúsculas e é único (409 EMAIL_JA_CADASTRADO, sem revelar a conta existente). \`funcionarioId\` é opcional; um funcionário já vinculado responde 409 FUNCIONARIO_JA_VINCULADO. ${regraDeAutorizacao}`,
    request: {
      body: {
        description: "Dados de acesso e vínculo opcional.",
        content: json(criarUsuarioSchema, {
          nome: "Ana Paula Ribeiro",
          email: "ana@petmanager.local",
          senha: "senha-com-10-ou-mais",
          papel: "ATENDENTE",
          funcionarioId: 3,
        }),
      },
    },
    responses: {
      201: {
        description: "Usuário criado.",
        content: json(respostaUsuarioSchema, {
          success: true,
          data: exemploUsuario,
          message: "Usuário criado com sucesso.",
        }),
      },
      400: erro(
        "Corpo inválido ou campo desconhecido.",
        exemploErroValidacaoUsuario,
      ),
      403: erro(
        "Papel não atribuível pelo perfil autenticado.",
        exemploErroSemPermissaoUsuario,
      ),
      409: erro("E-mail já cadastrado.", exemploErroEmailDuplicado),
      422: erro(
        "Senha fraca, e-mail inválido, nome inválido ou funcionário inexistente.",
        exemploErroValidacaoUsuario,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/usuarios/{id}`,
    tags: ["Usuários"],
    summary: "Atualiza parcialmente um usuário",
    description:
      "Altera somente dados cadastrais (nome e e-mail). Papel e situação têm rotas próprias; senha não é aceita (troca de senha é fluxo futuro). Campo desconhecido, inclusive senha/papel/ativo, responde 400. E-mail duplicado responde 409.",
    request: {
      params: usuarioIdParamSchema,
      body: {
        description: "Campos a alterar; omitir mantém o valor.",
        content: json(atualizarUsuarioSchema, {
          nome: "Ana Paula Lima",
          email: "ana.lima@petmanager.local",
        }),
      },
    },
    responses: {
      200: {
        description: "Usuário atualizado.",
        content: json(respostaUsuarioSchema, {
          success: true,
          data: {
            ...exemploUsuario,
            nome: "Ana Paula Lima",
            email: "ana.lima@petmanager.local",
          },
          message: "Usuário atualizado com sucesso.",
        }),
      },
      400: erro(
        "Corpo vazio, inválido ou com campo imutável.",
        exemploErroValidacaoUsuario,
      ),
      403: erro(
        "Perfil sem permissão sobre esta conta.",
        exemploErroSemPermissaoUsuario,
      ),
      404: erro("Usuário não encontrado.", exemploErroNaoEncontradoUsuario),
      409: erro("E-mail já cadastrado.", exemploErroEmailDuplicado),
      422: erro(
        "Nome ou e-mail inválido.",
        exemploErroValidacaoUsuario,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/usuarios/{id}/status`,
    tags: ["Usuários"],
    summary: "Altera a situação do usuário",
    description: `Idempotente: repetir o estado atual devolve 200 sem regravar \`updatedAt\`. A desativação vale na hora, porque o resolvedor de token relê o banco a cada requisição. ${regraDeUltimoAdmin} Desativar a si mesmo responde 403 SEM_PERMISSAO.`,
    request: {
      params: usuarioIdParamSchema,
      body: {
        description: "Nova situação da conta.",
        content: json(statusUsuarioSchema, { ativo: false }),
      },
    },
    responses: {
      200: {
        description: "Situação atualizada.",
        content: json(respostaStatusUsuarioSchema, exemploStatusUsuario),
      },
      400: erro("`ativo` ausente ou não booleano.", exemploErroValidacaoUsuario),
      403: erro(
        "Autoalteração ou conta ADMIN fora do alcance do GERENTE.",
        exemploErroSemPermissaoUsuario,
      ),
      404: erro("Usuário não encontrado.", exemploErroNaoEncontradoUsuario),
      409: erro(
        "A operação deixaria a instalação sem ADMIN ativo.",
        exemploErroUltimoAdmin,
      ),
    },
  });

  registro.registerPath({
    method: "patch",
    path: `${API_PREFIX}/usuarios/{id}/papel`,
    tags: ["Usuários"],
    summary: "Altera o papel do usuário",
    description: `ADMIN pode atribuir qualquer papel; GERENTE só ATENDENTE, TOSADOR e VETERINARIO (403 caso contrário). Ninguém altera o próprio papel (403). ${regraDeUltimoAdmin} Repetir o papel atual é no-op. ${regraDeAutorizacao}`,
    request: {
      params: usuarioIdParamSchema,
      body: {
        description: "Novo papel do usuário.",
        content: json(papelUsuarioSchema, { papel: "TOSADOR" }),
      },
    },
    responses: {
      200: {
        description: "Papel atualizado.",
        content: json(respostaUsuarioSchema, {
          success: true,
          data: { ...exemploUsuario, papel: "TOSADOR" },
          message: "Papel do usuário atualizado com sucesso.",
        }),
      },
      400: erro("`papel` ausente ou fora do enum.", exemploErroValidacaoUsuario),
      403: erro(
        "Autoalteração ou papel não atribuível pelo perfil.",
        exemploErroSemPermissaoUsuario,
      ),
      404: erro("Usuário não encontrado.", exemploErroNaoEncontradoUsuario),
      409: erro(
        "Rebaixamento deixaria a instalação sem ADMIN ativo.",
        exemploErroUltimoAdmin,
      ),
    },
  });
}
