import { z } from "zod";

import {
  metaPaginacaoSchema,
  respostaErroSchema,
} from "../../../clientes/http/cliente.responses";
import type { CategoriaProdutoSaida } from "../application/dto/categoria-produto.dto";

export { respostaErroSchema };

/**
 * Schemas Zod de resposta do submódulo Categorias.
 *
 * São a fonte única do OpenAPI; os `satisfies` falham na compilação se o DTO
 * do caso de uso divergir.
 */
export const categoriaProdutoSaidaSchema = z
  .object({
    id: z.number().int().meta({ example: 3 }),
    nome: z.string().meta({ example: "Rações" }),
    descricao: z
      .string()
      .nullable()
      .meta({ example: "Alimentos secos e úmidos." }),
    ativo: z.boolean().meta({ example: true }),
    createdAt: z.string().meta({ example: "2026-12-17T13:27:24.000Z" }),
    updatedAt: z.string().meta({ example: "2026-12-17T13:27:24.000Z" }),
  })
  .meta({
    id: "CategoriaProdutoSaida",
    description: "Categoria de produto no formato do contrato.",
  }) satisfies z.ZodType<CategoriaProdutoSaida>;

export const respostaCategoriaProdutoSchema = z
  .object({
    success: z.literal(true),
    data: categoriaProdutoSaidaSchema,
    message: z.string().optional().meta({ example: "Categoria encontrada." }),
  })
  .meta({
    id: "RespostaCategoriaProduto",
    description: "Envelope de sucesso com uma categoria.",
  });

export const respostaListaCategoriasProdutosSchema = z
  .object({
    success: z.literal(true),
    data: z.array(categoriaProdutoSaidaSchema),
    meta: metaPaginacaoSchema,
  })
  .meta({
    id: "RespostaListaCategoriasProdutos",
    description: "Envelope de listagem paginada de categorias.",
  });

export const exemploCategoriaProduto: CategoriaProdutoSaida = {
  id: 3,
  nome: "Rações",
  descricao: "Alimentos secos e úmidos.",
  ativo: true,
  createdAt: "2026-12-17T13:27:24.000Z",
  updatedAt: "2026-12-17T13:27:24.000Z",
};

export const exemploListaCategoriasProdutos = {
  success: true as const,
  data: [exemploCategoriaProduto],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const exemploErroCategoriasValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [{ field: "nome", message: "O nome deve ter entre 2 e 120 caracteres." }],
  },
};

export const exemploErroCategoriaNaoEncontrada = {
  success: false as const,
  error: {
    code: "CATEGORIA_NAO_ENCONTRADA" as const,
    message: "Categoria não encontrada.",
  },
};

export const exemploErroCategoriaNomeDuplicado = {
  success: false as const,
  error: {
    code: "CATEGORIA_NOME_DUPLICADO" as const,
    message: "Já existe uma categoria com este nome.",
  },
};
