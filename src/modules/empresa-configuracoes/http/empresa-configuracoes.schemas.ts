import { z } from "zod";

import { DIAS_SEMANA, TEMAS_SISTEMA } from "../domain/types";

/**
 * Validação de forma e formato (HTTP 400).
 *
 * Regras de negócio — tamanhos, faixas, fuso IANA, CNPJ/e-mail/telefone/UF/CEP
 * válidos e as regras de horário — ficam no domain e respondem 422. A máscara
 * em CNPJ/telefone/CEP é recusada aqui (400), como em Clientes.
 */

const queryVazia = z.object({}).strict();

const textoOpcional = z.string().nullable();

export const empresaQuerySchema = queryVazia;
export const configuracaoQuerySchema = queryVazia;

const camposEmpresa = {
  razaoSocial: z.string(),
  nomeFantasia: textoOpcional,
  cnpj: z
    .string()
    .regex(/^\d{14}$/, "CNPJ deve ter 14 dígitos, sem máscara."),
  inscricaoEstadual: textoOpcional,
  email: textoOpcional,
  telefone: z
    .string()
    .regex(
      /^\d{10,11}$/,
      "Telefone deve ter 10 ou 11 dígitos, sem máscara.",
    )
    .nullable(),
  logradouro: textoOpcional,
  numero: textoOpcional,
  complemento: textoOpcional,
  bairro: textoOpcional,
  cidade: textoOpcional,
  uf: textoOpcional,
  cep: z
    .string()
    .regex(/^\d{8}$/, "CEP deve ter 8 dígitos, sem máscara.")
    .nullable(),
};

/** `PATCH /empresa`: todos os campos opcionais, ao menos um. */
export const atualizarEmpresaSchema = z
  .object(camposEmpresa)
  .partial()
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

/** `PATCH /configuracoes`: somente os campos da configuração do sistema. */
export const atualizarConfiguracaoSistemaSchema = z
  .object({
    nomeSistema: z.string(),
    fusoHorario: z.string(),
    moeda: z
      .string()
      .regex(/^[A-Za-z]{3}$/, "Moeda deve ter 3 letras (ex.: BRL)."),
    tema: z.enum(TEMAS_SISTEMA),
    permiteVendaSemEstoque: z.boolean(),
    alertaEstoqueBaixo: z.boolean(),
    diasAlertaVencimento: z.number().int(),
  })
  .partial()
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

/** `PATCH /configuracoes/agendamento`. */
export const atualizarConfiguracaoAgendamentoSchema = z
  .object({
    duracaoPadraoMinutos: z.number().int(),
    intervaloEntreAgendamentosMinutos: z.number().int(),
    antecedenciaMinimaMinutos: z.number().int(),
    diasAntecedenciaMaxima: z.number().int(),
    limiteCancelamentoHoras: z.number().int(),
    permiteEncaixe: z.boolean(),
    confirmacaoAutomatica: z.boolean(),
  })
  .partial()
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

/** `PATCH /configuracoes/recibo`. */
export const atualizarConfiguracaoReciboSchema = z
  .object({
    cabecalho: textoOpcional,
    rodape: textoOpcional,
    exibirLogo: z.boolean(),
    exibirCnpj: z.boolean(),
    exibirEndereco: z.boolean(),
    exibirTelefone: z.boolean(),
    observacoesPadrao: textoOpcional,
  })
  .partial()
  .strict()
  .refine((corpo) => Object.keys(corpo).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

const horarioSchema = z
  .object({
    // String no corpo: o dia inválido é regra de domínio (422), não 400.
    diaSemana: z.string(),
    aberto: z.boolean(),
    abertura: z.string().nullable().optional(),
    fechamento: z.string().nullable().optional(),
  })
  .strict();

/** `PUT /horarios-funcionamento`: substitui a lista inteira. */
export const substituirHorariosSchema = z
  .object({
    horarios: z.array(horarioSchema),
  })
  .strict();

/** `GET /horarios-funcionamento`: filtros opcionais. */
export const listarHorariosQuerySchema = z
  .object({
    diaSemana: z.enum(DIAS_SEMANA).optional(),
    aberto: z
      .enum(["true", "false"])
      .transform((valor) => valor === "true")
      .optional(),
  })
  .strict();

export type AtualizarEmpresaCorpo = z.infer<typeof atualizarEmpresaSchema>;
export type AtualizarConfiguracaoSistemaCorpo = z.infer<
  typeof atualizarConfiguracaoSistemaSchema
>;
export type AtualizarConfiguracaoAgendamentoCorpo = z.infer<
  typeof atualizarConfiguracaoAgendamentoSchema
>;
export type AtualizarConfiguracaoReciboCorpo = z.infer<
  typeof atualizarConfiguracaoReciboSchema
>;
export type SubstituirHorariosCorpo = z.infer<typeof substituirHorariosSchema>;
export type ListarHorariosQuery = z.infer<typeof listarHorariosQuerySchema>;
