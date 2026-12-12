import { z } from "zod";

import {
  metaPaginacaoSchema,
  respostaErroSchema,
} from "../../clientes/http/cliente.responses";
import type {
  AlterarStatusAnimalSaida,
  AnimalSaida,
} from "../application/dto/animal.dto";

export { respostaErroSchema };

/**
 * Schemas Zod de resposta do módulo Animais.
 *
 * São a fonte única do OpenAPI; os `satisfies` falham na compilação se o DTO
 * do caso de uso divergir. `MetaPaginacao` e `RespostaErro` são reutilizados
 * do módulo Clientes, que já os registra como componentes.
 */

export const animalSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 7 }),
    nome: z.string().meta({ example: "Thor" }),
    especie: z
      .enum(["CACHORRO", "GATO", "AVE", "ROEDOR", "REPTIL", "OUTRO"])
      .meta({ example: "CACHORRO" }),
    raca: z.string().nullable().meta({ example: "Golden Retriever" }),
    sexo: z
      .enum(["MACHO", "FEMEA"])
      .nullable()
      .meta({ example: "MACHO" }),
    nascimento: z.string().nullable().meta({ example: "2022-03-15" }),
    pesoKg: z.string().nullable().meta({ example: "31.500" }),
    castrado: z.boolean().meta({ example: true }),
    pelagem: z.string().nullable().meta({ example: "Dourada" }),
    observacoes: z.string().nullable(),
    alerta: z.string().nullable(),
    clienteId: z.number().int().meta({ example: 42 }),
    ativo: z.boolean().meta({ example: true }),
    createdAt: z.string().meta({ example: "2026-12-12T13:57:18.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-12T13:57:18.000Z" }),
  })
  .meta({
    id: "AnimalSaida",
    description: "Animal no formato do contrato.",
  }) satisfies z.ZodType<AnimalSaida>;

export const alterarStatusAnimalSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 7 }),
    ativo: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-12T14:20:00.000Z" }),
  })
  .meta({
    id: "AlterarStatusAnimalSaida",
    description: "Resultado de PATCH /animais/:id/status.",
  }) satisfies z.ZodType<AlterarStatusAnimalSaida>;

export const respostaAnimalSchema = z
  .object({
    success: z.literal(true),
    data: animalSaidaSchema,
    message: z.string().optional().meta({ example: "Animal encontrado." }),
  })
  .meta({
    id: "RespostaAnimal",
    description: "Envelope de sucesso com um animal.",
  });

export const respostaListaAnimaisSchema = z
  .object({
    success: z.literal(true),
    data: z.array(animalSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaAnimais",
    description: "Envelope de listagem paginada de animais.",
  });

export const respostaStatusAnimalSchema = z
  .object({
    success: z.literal(true),
    data: alterarStatusAnimalSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Animal inativado com sucesso." }),
  })
  .meta({
    id: "RespostaStatusAnimal",
    description: "Envelope de sucesso da alteração de situação.",
  });

export const exemploAnimal: AnimalSaida = {
  id: 7,
  nome: "Thor",
  especie: "CACHORRO",
  raca: "Golden Retriever",
  sexo: "MACHO",
  nascimento: "2022-03-15",
  pesoKg: "31.500",
  castrado: true,
  pelagem: "Dourada",
  observacoes: null,
  alerta: null,
  clienteId: 42,
  ativo: true,
  createdAt: "2026-12-12T13:57:18.000Z",
  updatedAt: "2026-12-12T13:57:18.000Z",
};

export const exemploListaAnimais = {
  success: true as const,
  data: [exemploAnimal],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploStatusAnimal = {
  success: true as const,
  data: {
    id: 7,
    ativo: false,
    updatedAt: "2026-12-12T14:20:00.000Z",
  },
  message: "Animal inativado com sucesso.",
};

export const exemploErroAnimaisValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [
      { field: "pesoKg", message: "O peso do animal deve ser um número maior que zero." },
    ],
  },
};

export const exemploErroAnimalNaoEncontrado = {
  success: false as const,
  error: {
    code: "ANIMAL_NAO_ENCONTRADO" as const,
    message: "Animal não encontrado.",
  },
};

export const exemploErroClienteNaoEncontrado = {
  success: false as const,
  error: {
    code: "CLIENTE_NAO_ENCONTRADO" as const,
    message: "O cliente informado não existe.",
    details: [
      { field: "clienteId", message: "O cliente informado não existe." },
    ],
  },
};

export const exemploErroClienteInativo = {
  success: false as const,
  error: {
    code: "CLIENTE_INATIVO" as const,
    message: "Cliente inativo não pode iniciar novas operações.",
  },
};
