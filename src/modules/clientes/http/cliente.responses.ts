import { z } from "zod";

import type {
  AlterarStatusClienteSaida,
  ClienteSaida,
  MetaPaginacao,
} from "../application/dto/cliente.dto";

/**
 * Schemas Zod de resposta.
 *
 * São a fonte única do OpenAPI: as rotas registram estes mesmos objetos, e os
 * `satisfies` abaixo falham em tempo de compilação se o DTO do caso de uso
 * divergir da forma documentada.
 */

export const metaPaginacaoSchema = z
  .object({
    page: z.number().int().meta({ example: 1 }),
    limit: z.number().int().meta({ example: 20 }),
    total: z.number().int().meta({ example: 1 }),
    totalPages: z.number().int().meta({ example: 1 }),
  })
  .meta({
    id: "MetaPaginacao",
    description: "Metadados de paginação do contrato.",
  }) satisfies z.ZodType<MetaPaginacao>;

export const clienteSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 42 }),
    nome: z.string().meta({ example: "Marina Souza" }),
    cpfCnpj: z.string().nullable().meta({ example: "52998224725" }),
    email: z.string().nullable().meta({ example: "marina@email.com" }),
    telefone: z.string().meta({ example: "82999123401" }),
    whatsapp: z.boolean().meta({ example: true }),
    logradouro: z.string().nullable().meta({ example: "Rua das Acácias" }),
    numero: z.string().nullable().meta({ example: "120" }),
    complemento: z.string().nullable(),
    bairro: z.string().nullable().meta({ example: "Centro" }),
    cidade: z.string().nullable().meta({ example: "Maceió" }),
    uf: z.string().nullable().meta({ example: "AL" }),
    cep: z.string().nullable().meta({ example: "57020-000" }),
    observacoes: z.string().nullable(),
    ativo: z.boolean().meta({ example: true }),
    createdAt: z.string().meta({ example: "2026-12-12T13:57:18.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-12T13:57:18.000Z" }),
  })
  .meta({
    id: "ClienteSaida",
    description: "Cliente no formato do contrato.",
  }) satisfies z.ZodType<ClienteSaida>;

export const alterarStatusClienteSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 42 }),
    ativo: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-12T14:20:00.000Z" }),
  })
  .meta({
    id: "AlterarStatusClienteSaida",
    description: "Resultado de PATCH /clientes/:id/status.",
  }) satisfies z.ZodType<AlterarStatusClienteSaida>;

export const detalheErroSchema = z
  .object({
    field: z.string().meta({ example: "telefone" }),
    message: z.string().meta({ example: "Use somente dígitos, sem máscara." }),
  })
  .meta({
    id: "DetalheErro",
    description: "Campo e motivo de uma falha de validação.",
  });

export const codigoErroSchema = z
  .enum([
    "VALIDATION_ERROR",
    "CLIENTE_NAO_ENCONTRADO",
    "CPF_CNPJ_DUPLICADO",
    "CLIENTE_INATIVO",
    "ANIMAL_NAO_ENCONTRADO",
    "ANIMAL_INATIVO",
    "ANEXO_NAO_ENCONTRADO",
    "SERVICO_NAO_ENCONTRADO",
    "SERVICO_NOME_DUPLICADO",
    "SERVICO_INATIVO",
    "EMPRESA_NAO_CONFIGURADA",
    "CONFIGURACAO_NAO_ENCONTRADA",
    "NAO_AUTENTICADO",
    "CREDENCIAIS_INVALIDAS",
    "RATE_LIMITED",
    "SEM_PERMISSAO",
    "ULTIMO_ADMIN",
    "FUNCIONARIO_JA_VINCULADO",
    "FORNECEDOR_NAO_ENCONTRADO",
    "FORNECEDOR_INATIVO",
    "DOCUMENTO_DUPLICADO",
    "CATEGORIA_NAO_ENCONTRADA",
    "CATEGORIA_INATIVA",
    "CATEGORIA_NOME_DUPLICADO",
    "PRODUTO_NAO_ENCONTRADO",
    "PRODUTO_SKU_DUPLICADO",
    "PRODUTO_CODIGO_BARRAS_DUPLICADO",
    "PRODUTO_INATIVO",
    "AGENDAMENTO_NAO_ENCONTRADO",
    "AGENDAMENTO_CONFLITO_HORARIO",
    "AGENDAMENTO_STATUS_INVALIDO",
    "FUNCIONARIO_NAO_ENCONTRADO",
    "FUNCIONARIO_DESLIGADO",
    "BLOQUEIO_NAO_ENCONTRADO",
    "BLOQUEIO_CONFLITO_HORARIO",
    "COMPRA_NAO_ENCONTRADO",
    "COMPRA_NUMERO_DUPLICADO",
    "COMPRA_STATUS_CONFLITO",
    "ITEM_COMPRA_NAO_ENCONTRADO",
    "QUANTIDADE_RECEBIDA_EXCEDE_ITEM",
    "IDEMPOTENCIA_CONFLITO",
    "ERRO_INTERNO",
  ])
  .meta({
    id: "CodigoErro",
    description: "Código estável do registro de erros do contrato.",
  });

export const respostaErroSchema = z
  .object({
    success: z.literal(false),
    error: z.object({
      code: codigoErroSchema,
      message: z.string().meta({ example: "Um ou mais campos são inválidos." }),
      details: z.array(detalheErroSchema).optional(),
    }),
  })
  .meta({
    id: "RespostaErro",
    description: "Envelope de erro do contrato.",
  });

export const respostaClienteSchema = z
  .object({
    success: z.literal(true),
    data: clienteSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Cliente encontrado." }),
  })
  .meta({
    id: "RespostaCliente",
    description: "Envelope de sucesso com um cliente.",
  });

export const respostaListaClientesSchema = z
  .object({
    success: z.literal(true),
    data: z.array(clienteSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaClientes",
    description: "Envelope de listagem paginada de clientes.",
  });

export const respostaStatusClienteSchema = z
  .object({
    success: z.literal(true),
    data: alterarStatusClienteSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Cliente inativado com sucesso." }),
  })
  .meta({
    id: "RespostaStatusCliente",
    description: "Envelope de sucesso da alteração de situação.",
  });

/** Exemplo reutilizado nos exemplos de sucesso. */
export const exemploCliente: ClienteSaida = {
  id: 42,
  nome: "Marina Souza",
  cpfCnpj: "52998224725",
  email: "marina@email.com",
  telefone: "82999123401",
  whatsapp: true,
  logradouro: "Rua das Acácias",
  numero: "120",
  complemento: null,
  bairro: "Centro",
  cidade: "Maceió",
  uf: "AL",
  cep: "57020-000",
  observacoes: null,
  ativo: true,
  createdAt: "2026-12-12T13:57:18.000Z",
  updatedAt: "2026-12-12T13:57:18.000Z",
};

export const exemploListaClientes = {
  success: true as const,
  data: [exemploCliente],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploStatusCliente = {
  success: true as const,
  data: {
    id: 42,
    ativo: false,
    updatedAt: "2026-12-12T14:20:00.000Z",
  },
  message: "Cliente inativado com sucesso.",
};

export const exemploErroValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      {
        field: "telefone",
        message: "Use somente dígitos, sem máscara.",
      },
    ],
  },
};

export const exemploErroNaoEncontrado = {
  success: false as const,
  error: {
    code: "CLIENTE_NAO_ENCONTRADO" as const,
    message: "Cliente não encontrado.",
  },
};

export const exemploErroDuplicado = {
  success: false as const,
  error: {
    code: "CPF_CNPJ_DUPLICADO" as const,
    message: "Já existe um cliente com este CPF/CNPJ.",
  },
};
