import { z } from "zod";

import type {
  AlterarStatusUsuarioSaida,
  MetaPaginacao,
  UsuarioSaida,
} from "../application/dto/usuario.dto";

/**
 * Schemas Zod de resposta.
 *
 * São a fonte única do OpenAPI: as rotas registram estes mesmos objetos, e os
 * `satisfies` abaixo falham em tempo de compilação se o DTO do caso de uso
 * divergir da forma documentada. Nenhum schema inclui `senha`, `senhaHash`,
 * `username` ou relações internas.
 */

export const papelUsuarioSaidaSchema = z
  .enum(["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"])
  .meta({ id: "PapelUsuario", description: "Papel do enum PapelUsuario." });

export const metaPaginacaoUsuarioSchema = z
  .object({
    page: z.number().int().meta({ example: 1 }),
    limit: z.number().int().meta({ example: 20 }),
    total: z.number().int().meta({ example: 1 }),
    totalPages: z.number().int().meta({ example: 1 }),
  })
  .meta({
    id: "MetaPaginacaoUsuario",
    description: "Metadados de paginação do contrato.",
  }) satisfies z.ZodType<MetaPaginacao>;

export const usuarioSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 7 }),
    nome: z.string().meta({ example: "Ana Paula Ribeiro" }),
    email: z.string().meta({ example: "ana@petmanager.local" }),
    papel: papelUsuarioSaidaSchema.meta({ example: "ATENDENTE" }),
    ativo: z.boolean().meta({ example: true }),
    possuiFuncionario: z.boolean().meta({ example: true }),
    createdAt: z.string().meta({ example: "2026-12-12T13:57:18.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-12T14:10:02.000Z" }),
  })
  .meta({
    id: "UsuarioSaida",
    description: "Usuário no formato do contrato, sem credenciais.",
  }) satisfies z.ZodType<UsuarioSaida>;

export const alterarStatusUsuarioSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 7 }),
    ativo: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-12T14:20:00.000Z" }),
  })
  .meta({
    id: "AlterarStatusUsuarioSaida",
    description: "Resultado de PATCH /usuarios/:id/status.",
  }) satisfies z.ZodType<AlterarStatusUsuarioSaida>;

export const detalheErroUsuarioSchema = z
  .object({
    field: z.string().meta({ example: "senha" }),
    message: z.string().meta({ example: "A senha deve ter entre 10 e 128 caracteres." }),
  })
  .meta({
    id: "DetalheErroUsuario",
    description: "Campo e motivo de uma falha de validação.",
  });

export const codigoErroUsuarioSchema = z
  .enum([
    "VALIDATION_ERROR",
    "USUARIO_NAO_ENCONTRADO",
    "EMAIL_JA_CADASTRADO",
    "FUNCIONARIO_JA_VINCULADO",
    "ULTIMO_ADMIN",
    "NAO_AUTENTICADO",
    "SEM_PERMISSAO",
    "ERRO_INTERNO",
  ])
  .meta({
    id: "CodigoErroUsuario",
    description: "Código estável do registro de erros do contrato.",
  });

export const respostaErroUsuarioSchema = z
  .object({
    success: z.literal(false),
    error: z.object({
      code: codigoErroUsuarioSchema,
      message: z.string().meta({ example: "Um ou mais campos são inválidos." }),
      details: z.array(detalheErroUsuarioSchema).optional(),
    }),
  })
  .meta({
    id: "RespostaErroUsuario",
    description: "Envelope de erro do contrato.",
  });

export const respostaUsuarioSchema = z
  .object({
    success: z.literal(true),
    data: usuarioSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Usuário encontrado." }),
  })
  .meta({
    id: "RespostaUsuario",
    description: "Envelope de sucesso com um usuário.",
  });

export const respostaListaUsuariosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(usuarioSaidaSchema),
    meta: metaPaginacaoUsuarioSchema,
  })
  .meta({
    id: "RespostaListaUsuarios",
    description: "Envelope de listagem paginada de usuários.",
  });

export const respostaStatusUsuarioSchema = z
  .object({
    success: z.literal(true),
    data: alterarStatusUsuarioSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Usuário desativado com sucesso." }),
  })
  .meta({
    id: "RespostaStatusUsuario",
    description: "Envelope de sucesso da alteração de situação.",
  });

/** Exemplo reutilizado nos exemplos de sucesso. */
export const exemploUsuario: UsuarioSaida = {
  id: 7,
  nome: "Ana Paula Ribeiro",
  email: "ana@petmanager.local",
  papel: "ATENDENTE",
  ativo: true,
  possuiFuncionario: true,
  createdAt: "2026-12-12T13:57:18.000Z",
  updatedAt: "2026-12-12T14:10:02.000Z",
};

export const exemploListaUsuarios = {
  success: true as const,
  data: [exemploUsuario],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploStatusUsuario = {
  success: true as const,
  data: {
    id: 7,
    ativo: false,
    updatedAt: "2026-12-12T14:20:00.000Z",
  },
  message: "Usuário desativado com sucesso.",
};

export const exemploErroValidacaoUsuario = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      {
        field: "senha",
        message: "A senha deve ter entre 10 e 128 caracteres.",
      },
    ],
  },
};

export const exemploErroNaoEncontradoUsuario = {
  success: false as const,
  error: {
    code: "USUARIO_NAO_ENCONTRADO" as const,
    message: "Usuário não encontrado.",
  },
};

export const exemploErroEmailDuplicado = {
  success: false as const,
  error: {
    code: "EMAIL_JA_CADASTRADO" as const,
    message: "Já existe um usuário com este e-mail.",
  },
};

export const exemploErroSemPermissaoUsuario = {
  success: false as const,
  error: {
    code: "SEM_PERMISSAO" as const,
    message: "Seu perfil não tem permissão para esta operação.",
  },
};

export const exemploErroUltimoAdmin = {
  success: false as const,
  error: {
    code: "ULTIMO_ADMIN" as const,
    message: "Não é possível desativar o último ADMIN ativo.",
  },
};
