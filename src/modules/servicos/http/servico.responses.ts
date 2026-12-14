import { z } from "zod";

import {
  metaPaginacaoSchema,
  respostaErroSchema,
} from "../../clientes/http/cliente.responses";
import type {
  AlterarStatusServicoSaida,
  ServicoSaida,
} from "../application/dto/servico.dto";

export { respostaErroSchema };

/**
 * Schemas Zod de resposta do módulo Serviços.
 *
 * São a fonte única do OpenAPI; os `satisfies` falham na compilação se o DTO
 * do caso de uso divergir. `MetaPaginacao` e `RespostaErro` são reutilizados
 * do módulo Clientes, que já os registra como componentes.
 */

export const servicoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 12 }),
    nome: z.string().meta({ example: "Banho e tosa pequeno porte" }),
    descricao: z
      .string()
      .nullable()
      .meta({ example: "Banho, secagem e tosa higiênica." }),
    preco: z.string().meta({ example: "90.00" }),
    duracaoMinutos: z.number().int().meta({ example: 120 }),
    ativo: z.boolean().meta({ example: true }),
    createdAt: z.string().meta({ example: "2026-12-12T13:57:18.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-12T13:57:18.000Z" }),
  })
  .meta({
    id: "ServicoSaida",
    description: "Serviço no formato do contrato.",
  }) satisfies z.ZodType<ServicoSaida>;

export const alterarStatusServicoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 12 }),
    ativo: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-13T09:00:00.000Z" }),
  })
  .meta({
    id: "AlterarStatusServicoSaida",
    description: "Resultado de PATCH /servicos/:id/status.",
  }) satisfies z.ZodType<AlterarStatusServicoSaida>;

export const respostaServicoSchema = z
  .object({
    success: z.literal(true),
    data: servicoSaidaSchema,
    message: z.string().optional().meta({ example: "Serviço encontrado." }),
  })
  .meta({
    id: "RespostaServico",
    description: "Envelope de sucesso com um serviço.",
  });

export const respostaListaServicosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(servicoSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaServicos",
    description: "Envelope de listagem paginada de serviços.",
  });

export const respostaStatusServicoSchema = z
  .object({
    success: z.literal(true),
    data: alterarStatusServicoSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Serviço inativado com sucesso." }),
  })
  .meta({
    id: "RespostaStatusServico",
    description: "Envelope de sucesso da alteração de situação.",
  });

export const exemploServico: ServicoSaida = {
  id: 12,
  nome: "Banho e tosa pequeno porte",
  descricao: "Banho, secagem e tosa higiênica.",
  preco: "90.00",
  duracaoMinutos: 120,
  ativo: true,
  createdAt: "2026-12-12T13:57:18.000Z",
  updatedAt: "2026-12-12T13:57:18.000Z",
};

export const exemploListaServicos = {
  success: true as const,
  data: [exemploServico],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploStatusServico = {
  success: true as const,
  data: {
    id: 12,
    ativo: false,
    updatedAt: "2026-12-13T09:00:00.000Z",
  },
  message: "Serviço inativado com sucesso.",
};

export const exemploErroServicosValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      { field: "preco", message: "O preço informado é inválido." },
    ],
  },
};

export const exemploErroServicoNaoEncontrado = {
  success: false as const,
  error: {
    code: "SERVICO_NAO_ENCONTRADO" as const,
    message: "Serviço não encontrado.",
  },
};

export const exemploErroServicoNomeDuplicado = {
  success: false as const,
  error: {
    code: "SERVICO_NOME_DUPLICADO" as const,
    message: "Já existe um serviço com este nome.",
  },
};
