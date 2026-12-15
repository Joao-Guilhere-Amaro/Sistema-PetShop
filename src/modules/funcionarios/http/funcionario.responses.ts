import { z } from "zod";

import type {
  AlterarStatusFuncionarioSaida,
  FuncionarioSaida,
  MetaPaginacao,
} from "../application/dto/funcionario.dto";

/**
 * Schemas Zod de resposta.
 *
 * São a fonte única do OpenAPI: as rotas registram estes mesmos objetos, e os
 * `satisfies` abaixo falham em tempo de compilação se o DTO do caso de uso
 * divergir da forma documentada.
 *
 * `cpf` e `comissao` são opcionais porque o papel `ATENDENTE` os recebe
 * omitidos (decisão aprovada).
 */

export const metaPaginacaoFuncionarioSchema = z
  .object({
    page: z.number().int().meta({ example: 1 }),
    limit: z.number().int().meta({ example: 20 }),
    total: z.number().int().meta({ example: 1 }),
    totalPages: z.number().int().meta({ example: 1 }),
  })
  .meta({
    id: "MetaPaginacaoFuncionario",
    description: "Metadados de paginação do contrato.",
  }) satisfies z.ZodType<MetaPaginacao>;

export const funcionarioSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 3 }),
    nome: z.string().meta({ example: "Ana Paula Ribeiro" }),
    cpf: z
      .string()
      .nullable()
      .optional()
      .meta({ example: "52998224725", description: "Omitido para ATENDENTE." }),
    cargo: z.string().nullable().meta({ example: "Banhista" }),
    telefone: z.string().nullable().meta({ example: "82999123401" }),
    comissao: z
      .string()
      .optional()
      .meta({ example: "12.50", description: "Omitida para ATENDENTE." }),
    admissao: z.string().nullable().meta({ example: "2025-03-10" }),
    desligamento: z.string().nullable().meta({ example: null }),
    ativo: z.boolean().meta({ example: true }),
    possuiUsuario: z.boolean().meta({ example: true }),
    createdAt: z.string().meta({ example: "2025-03-10T11:00:00.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-12T14:10:02.000Z" }),
  })
  .meta({
    id: "FuncionarioSaida",
    description: "Funcionário no formato do contrato.",
  }) satisfies z.ZodType<FuncionarioSaida>;

export const alterarStatusFuncionarioSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 3 }),
    ativo: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-12T14:20:00.000Z" }),
  })
  .meta({
    id: "AlterarStatusFuncionarioSaida",
    description: "Resultado de PATCH /funcionarios/:id/status.",
  }) satisfies z.ZodType<AlterarStatusFuncionarioSaida>;

export const detalheErroFuncionarioSchema = z
  .object({
    field: z.string().meta({ example: "cpf" }),
    message: z.string().meta({ example: "O CPF informado é inválido." }),
  })
  .meta({
    id: "DetalheErroFuncionario",
    description: "Campo e motivo de uma falha de validação.",
  });

export const codigoErroFuncionarioSchema = z
  .enum([
    "VALIDATION_ERROR",
    "FUNCIONARIO_NAO_ENCONTRADO",
    "FUNCIONARIO_CPF_DUPLICADO",
    "NAO_AUTENTICADO",
    "SEM_PERMISSAO",
    "ERRO_INTERNO",
  ])
  .meta({
    id: "CodigoErroFuncionario",
    description: "Código estável do registro de erros do contrato.",
  });

export const respostaErroFuncionarioSchema = z
  .object({
    success: z.literal(false),
    error: z.object({
      code: codigoErroFuncionarioSchema,
      message: z.string().meta({ example: "Um ou mais campos são inválidos." }),
      details: z.array(detalheErroFuncionarioSchema).optional(),
    }),
  })
  .meta({
    id: "RespostaErroFuncionario",
    description: "Envelope de erro do contrato.",
  });

export const respostaFuncionarioSchema = z
  .object({
    success: z.literal(true),
    data: funcionarioSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Funcionário encontrado." }),
  })
  .meta({
    id: "RespostaFuncionario",
    description: "Envelope de sucesso com um funcionário.",
  });

export const respostaListaFuncionariosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(funcionarioSaidaSchema),
    meta: metaPaginacaoFuncionarioSchema,
  })
  .meta({
    id: "RespostaListaFuncionarios",
    description: "Envelope de listagem paginada de funcionários.",
  });

export const respostaStatusFuncionarioSchema = z
  .object({
    success: z.literal(true),
    data: alterarStatusFuncionarioSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Funcionário desligado com sucesso." }),
  })
  .meta({
    id: "RespostaStatusFuncionario",
    description: "Envelope de sucesso da alteração de situação.",
  });

/** Exemplo reutilizado nos exemplos de sucesso (visão ADMIN/GERENTE). */
export const exemploFuncionario: FuncionarioSaida = {
  id: 3,
  nome: "Ana Paula Ribeiro",
  cpf: "52998224725",
  cargo: "Banhista",
  telefone: "82999123401",
  comissao: "12.50",
  admissao: "2025-03-10",
  desligamento: null,
  ativo: true,
  possuiUsuario: true,
  createdAt: "2025-03-10T11:00:00.000Z",
  updatedAt: "2026-12-12T14:10:02.000Z",
};

export const exemploListaFuncionarios = {
  success: true as const,
  data: [exemploFuncionario],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploStatusFuncionario = {
  success: true as const,
  data: {
    id: 3,
    ativo: false,
    updatedAt: "2026-12-12T14:20:00.000Z",
  },
  message: "Funcionário desligado com sucesso.",
};

export const exemploErroValidacaoFuncionario = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      {
        field: "cpf",
        message: "O CPF informado é inválido.",
      },
    ],
  },
};

export const exemploErroNaoEncontradoFuncionario = {
  success: false as const,
  error: {
    code: "FUNCIONARIO_NAO_ENCONTRADO" as const,
    message: "Funcionário não encontrado.",
  },
};

export const exemploErroCpfDuplicado = {
  success: false as const,
  error: {
    code: "FUNCIONARIO_CPF_DUPLICADO" as const,
    message: "Já existe um funcionário com este CPF.",
  },
};
