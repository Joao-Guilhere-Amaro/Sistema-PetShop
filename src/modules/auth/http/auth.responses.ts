import { z } from "zod";

import { respostaErroSchema } from "../../clientes/http/cliente.responses";
import { ORDEM_DE_PAPEIS } from "../domain/permissoes";
import {
  CODIGO_RATE_LIMITED,
  MENSAGEM_RATE_LIMITED,
} from "./limitador-de-login.middleware";

export { respostaErroSchema };

/** Usuário exposto pelo login — nunca inclui senha nem hash. */
export const usuarioAutenticadoSchema = z
  .object({
    id: z.number().int().meta({ example: 1 }),
    nome: z.string().meta({ example: "Administrador" }),
    email: z.string().meta({ example: "admin@petmanager.local" }),
    papel: z.enum(ORDEM_DE_PAPEIS).meta({ example: "ADMIN" }),
  })
  .meta({
    id: "UsuarioAutenticado",
    description: "Dados públicos do usuário autenticado.",
  });

export const loginSaidaSchema = z
  .object({
    token: z.string().meta({ example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }),
    expiraEm: z.string().meta({ example: "2026-12-16T02:00:00.000Z" }),
    usuario: usuarioAutenticadoSchema,
  })
  .meta({
    id: "LoginSaida",
    description: "Token de acesso e dados públicos do usuário.",
  });

export const respostaLoginSchema = z
  .object({
    success: z.literal(true),
    data: loginSaidaSchema,
    message: z.string().optional().meta({ example: "Autenticado." }),
  })
  .meta({
    id: "RespostaLogin",
    description: "Envelope de sucesso do login.",
  });

export const exemploLogin = {
  success: true as const,
  data: {
    token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.assinatura",
    expiraEm: "2026-12-16T02:00:00.000Z",
    usuario: {
      id: 1,
      nome: "Administrador",
      email: "admin@petmanager.local",
      papel: "ADMIN" as const,
    },
  },
  message: "Autenticado.",
};

export const exemploErroCredenciais = {
  success: false as const,
  error: {
    code: "CREDENCIAIS_INVALIDAS" as const,
    message: "E-mail ou senha inválidos.",
  },
};

export const exemploErroLoginValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [{ field: "email", message: "E-mail inválido." }],
  },
};

export const exemploErroRateLimited = {
  success: false as const,
  error: {
    code: CODIGO_RATE_LIMITED,
    message: MENSAGEM_RATE_LIMITED,
  },
};
