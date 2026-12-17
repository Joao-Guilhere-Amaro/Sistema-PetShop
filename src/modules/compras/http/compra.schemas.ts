import { z } from "zod";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras semânticas — unidade/precisão, produto inativo, desconto maior que o
 * subtotal, transições de status, quantidade recebida acima do saldo — ficam
 * no domínio e respondem 422/409.
 */
const decimal = z
  .string()
  .regex(/^-?\d+(\.\d+)?$/, 'Use um decimal com ponto (ex.: "10.00").');

const dataIso = z.string().refine(
  (valor) => !Number.isNaN(new Date(valor).getTime()),
  { message: "Data inválida; use ISO 8601." },
);

const idPositivo = z
  .number({ message: "Informe um inteiro positivo." })
  .int("Informe um inteiro positivo.")
  .min(1, "Informe um inteiro positivo.");

const statusCompra = z.enum(["PENDENTE", "RECEBIDA", "CANCELADA"]);

const observacoes = z.string().max(1000).nullable().optional();

const itemCompraSchema = z
  .object({
    produtoId: idPositivo,
    quantidade: decimal,
    custoUnitario: decimal,
  })
  .strict();

export const compraIdParamSchema = z
  .object({
    id: z.coerce
      .number({ message: "id deve ser um inteiro." })
      .int("id deve ser um inteiro.")
      .min(1, "id deve ser maior que zero."),
  })
  .strict();

export const listarComprasQuerySchema = z
  .object({
    de: dataIso.optional(),
    ate: dataIso.optional(),
    fornecedorId: z.coerce.number().int().min(1).optional(),
    status: statusCompra.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const criarCompraSchema = z
  .object({
    fornecedorId: idPositivo,
    numero: z.string().max(60).nullable().optional(),
    itens: z.array(itemCompraSchema),
    desconto: decimal.optional(),
    acrescimo: decimal.optional(),
    observacoes,
  })
  .strict();

export const atualizarCompraSchema = z
  .object({
    fornecedorId: idPositivo.optional(),
    itens: z.array(itemCompraSchema).optional(),
    desconto: decimal.optional(),
    acrescimo: decimal.optional(),
    observacoes,
  })
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

const recebimentoItemSchema = z
  .object({
    itemCompraId: idPositivo,
    quantidade: decimal,
  })
  .strict();

export const receberCompraSchema = z
  .object({
    itens: z.array(recebimentoItemSchema),
  })
  .strict();

export const cancelarCompraSchema = z
  .object({
    motivo: z.string().max(500),
  })
  .strict();

export const listarRecebimentosQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export type ListarComprasQuery = z.infer<typeof listarComprasQuerySchema>;
export type CriarCompraCorpo = z.infer<typeof criarCompraSchema>;
export type AtualizarCompraCorpo = z.infer<typeof atualizarCompraSchema>;
export type ReceberCompraCorpo = z.infer<typeof receberCompraSchema>;
export type CancelarCompraCorpo = z.infer<typeof cancelarCompraSchema>;
export type ListarRecebimentosQuery = z.infer<
  typeof listarRecebimentosQuerySchema
>;
