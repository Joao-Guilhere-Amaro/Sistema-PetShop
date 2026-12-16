import { z } from "zod";

import {
  metaPaginacaoSchema,
  respostaErroSchema,
} from "../../../clientes/http/cliente.responses";
import type {
  AlterarStatusFornecedorSaida,
  FornecedorSaida,
} from "../application/dto/fornecedor.dto";

/**
 * Schemas Zod de resposta do módulo Fornecedores.
 *
 * São a fonte única do OpenAPI: as rotas registram estes mesmos objetos, e os
 * `satisfies` abaixo falham em tempo de compilação se o DTO do caso de uso
 * divergir da forma documentada. O envelope de erro é o compartilhado em
 * `cliente.responses.ts` (registro único de códigos).
 */
export { respostaErroSchema };

export const fornecedorSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 12 }),
    razaoSocial: z
      .string()
      .meta({ example: "Distribuidora Pet Alimentos Ltda" }),
    nomeFantasia: z.string().nullable().meta({ example: "Pet Alimentos" }),
    documento: z.string().nullable().meta({ example: "11222333000181" }),
    inscricaoEstadual: z.string().nullable().meta({ example: "123456789" }),
    email: z
      .string()
      .nullable()
      .meta({ example: "comercial@petalimentos.com.br" }),
    telefone: z.string().nullable().meta({ example: "82999123401" }),
    logradouro: z.string().nullable().meta({ example: "Rodovia BR-104" }),
    numero: z.string().nullable().meta({ example: "2500" }),
    complemento: z.string().nullable().meta({ example: "Galpão 3" }),
    bairro: z.string().nullable().meta({ example: "Tabuleiro do Martins" }),
    cidade: z.string().nullable().meta({ example: "Maceió" }),
    uf: z.string().nullable().meta({ example: "AL" }),
    cep: z.string().nullable().meta({ example: "57081-000" }),
    observacoes: z.string().nullable().meta({ example: "Entrega às terças." }),
    ativo: z.boolean().meta({ example: true }),
    createdAt: z.string().meta({ example: "2026-12-15T13:57:18.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-15T13:57:18.000Z" }),
  })
  .meta({
    id: "FornecedorSaida",
    description: "Fornecedor no formato do contrato.",
  }) satisfies z.ZodType<FornecedorSaida>;

export const alterarStatusFornecedorSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 12 }),
    ativo: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-15T14:20:00.000Z" }),
  })
  .meta({
    id: "AlterarStatusFornecedorSaida",
    description: "Resultado de PATCH /fornecedores/:id/status.",
  }) satisfies z.ZodType<AlterarStatusFornecedorSaida>;

export const respostaFornecedorSchema = z
  .object({
    success: z.literal(true),
    data: fornecedorSaidaSchema,
    message: z.string().optional().meta({ example: "Fornecedor encontrado." }),
  })
  .meta({
    id: "RespostaFornecedor",
    description: "Envelope de sucesso com um fornecedor.",
  });

export const respostaListaFornecedoresSchema = z
  .object({
    success: z.literal(true),
    data: z.array(fornecedorSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaFornecedores",
    description: "Envelope de listagem paginada de fornecedores.",
  });

export const respostaStatusFornecedorSchema = z
  .object({
    success: z.literal(true),
    data: alterarStatusFornecedorSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Fornecedor inativado com sucesso." }),
  })
  .meta({
    id: "RespostaStatusFornecedor",
    description: "Envelope de sucesso da alteração de situação.",
  });

/** Exemplo reutilizado nos exemplos de sucesso. */
export const exemploFornecedor: FornecedorSaida = {
  id: 12,
  razaoSocial: "Distribuidora Pet Alimentos Ltda",
  nomeFantasia: "Pet Alimentos",
  documento: "11222333000181",
  inscricaoEstadual: "123456789",
  email: "comercial@petalimentos.com.br",
  telefone: "82999123401",
  logradouro: "Rodovia BR-104",
  numero: "2500",
  complemento: "Galpão 3",
  bairro: "Tabuleiro do Martins",
  cidade: "Maceió",
  uf: "AL",
  cep: "57081-000",
  observacoes: "Entrega às terças.",
  ativo: true,
  createdAt: "2026-12-15T13:57:18.000Z",
  updatedAt: "2026-12-15T13:57:18.000Z",
};

export const exemploListaFornecedores = {
  success: true as const,
  data: [exemploFornecedor],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploStatusFornecedor = {
  success: true as const,
  data: {
    id: 12,
    ativo: false,
    updatedAt: "2026-12-15T14:20:00.000Z",
  },
  message: "Fornecedor inativado com sucesso.",
};

export const exemploErroValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      {
        field: "documento",
        message: "Documento inválido.",
      },
    ],
  },
};

export const exemploErroNaoEncontrado = {
  success: false as const,
  error: {
    code: "FORNECEDOR_NAO_ENCONTRADO" as const,
    message: "Fornecedor não encontrado.",
  },
};

export const exemploErroDuplicado = {
  success: false as const,
  error: {
    code: "DOCUMENTO_DUPLICADO" as const,
    message: "Já existe um fornecedor com este documento.",
  },
};
