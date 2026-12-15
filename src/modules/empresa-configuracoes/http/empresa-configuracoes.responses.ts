import { z } from "zod";

import { respostaErroSchema } from "../../clientes/http/cliente.responses";
import type {
  ConfiguracaoAgendamentoSaida,
  ConfiguracaoReciboSaida,
  ConfiguracaoSistemaSaida,
  EmpresaSaida,
  HorarioFuncionamentoSaida,
} from "../application/dto/empresa-configuracoes.dto";
import { DIAS_SEMANA, TEMAS_SISTEMA } from "../domain/types";

export { respostaErroSchema };

/**
 * Schemas Zod de resposta do módulo Empresa e configurações.
 *
 * São a fonte única do OpenAPI; os `satisfies` falham na compilação se o DTO do
 * caso de uso divergir. `RespostaErro` é reutilizada de Clientes, que já a
 * registra como componente.
 */

export const empresaSaidaSchema = z
  .object({
    razaoSocial: z.string().meta({ example: "PetManager Serviços Ltda" }),
    nomeFantasia: z.string().nullable().meta({ example: "PetManager" }),
    cnpj: z.string().meta({ example: "11222333000181" }),
    inscricaoEstadual: z.string().nullable(),
    email: z.string().nullable().meta({ example: "contato@petmanager.com" }),
    telefone: z.string().nullable().meta({ example: "82999990000" }),
    logradouro: z.string().nullable().meta({ example: "Rua das Flores" }),
    numero: z.string().nullable().meta({ example: "123" }),
    complemento: z.string().nullable(),
    bairro: z.string().nullable().meta({ example: "Centro" }),
    cidade: z.string().nullable().meta({ example: "Maceió" }),
    uf: z.string().nullable().meta({ example: "AL" }),
    cep: z.string().nullable().meta({ example: "57020-000" }),
    updatedAt: z.string().meta({ example: "2026-12-14T18:30:00.000Z" }),
  })
  .meta({
    id: "EmpresaSaida",
    description: "Empresa no formato do contrato.",
  }) satisfies z.ZodType<EmpresaSaida>;

export const configuracaoSistemaSaidaSchema = z
  .object({
    nomeSistema: z.string().meta({ example: "PetManager" }),
    fusoHorario: z.string().meta({ example: "America/Maceio" }),
    moeda: z.string().meta({ example: "BRL" }),
    tema: z.enum(TEMAS_SISTEMA).meta({ example: "SISTEMA" }),
    permiteVendaSemEstoque: z.boolean().meta({ example: false }),
    alertaEstoqueBaixo: z.boolean().meta({ example: true }),
    diasAlertaVencimento: z.number().int().meta({ example: 30 }),
    updatedAt: z.string().meta({ example: "2026-12-14T18:30:00.000Z" }),
  })
  .meta({
    id: "ConfiguracaoSistemaSaida",
    description: "Configuração geral no formato do contrato.",
  }) satisfies z.ZodType<ConfiguracaoSistemaSaida>;

export const configuracaoAgendamentoSaidaSchema = z
  .object({
    duracaoPadraoMinutos: z.number().int().meta({ example: 30 }),
    intervaloEntreAgendamentosMinutos: z.number().int().meta({ example: 0 }),
    antecedenciaMinimaMinutos: z.number().int().meta({ example: 0 }),
    diasAntecedenciaMaxima: z.number().int().meta({ example: 90 }),
    limiteCancelamentoHoras: z.number().int().meta({ example: 24 }),
    permiteEncaixe: z.boolean().meta({ example: true }),
    confirmacaoAutomatica: z.boolean().meta({ example: false }),
    updatedAt: z.string().meta({ example: "2026-12-14T18:30:00.000Z" }),
  })
  .meta({
    id: "ConfiguracaoAgendamentoSaida",
    description: "Configuração de agendamento no formato do contrato.",
  }) satisfies z.ZodType<ConfiguracaoAgendamentoSaida>;

export const configuracaoReciboSaidaSchema = z
  .object({
    cabecalho: z.string().nullable().meta({ example: "PetManager — Banho e Tosa" }),
    rodape: z.string().nullable().meta({ example: "Obrigado pela preferência!" }),
    exibirLogo: z.boolean().meta({ example: true }),
    exibirCnpj: z.boolean().meta({ example: true }),
    exibirEndereco: z.boolean().meta({ example: true }),
    exibirTelefone: z.boolean().meta({ example: true }),
    observacoesPadrao: z.string().nullable(),
    updatedAt: z.string().meta({ example: "2026-12-14T18:30:00.000Z" }),
  })
  .meta({
    id: "ConfiguracaoReciboSaida",
    description: "Configuração de recibo no formato do contrato.",
  }) satisfies z.ZodType<ConfiguracaoReciboSaida>;

export const horarioFuncionamentoSaidaSchema = z
  .object({
    diaSemana: z.enum(DIAS_SEMANA).meta({ example: "SEGUNDA" }),
    aberto: z.boolean().meta({ example: true }),
    abertura: z.string().nullable().meta({ example: "08:00" }),
    fechamento: z.string().nullable().meta({ example: "18:00" }),
  })
  .meta({
    id: "HorarioFuncionamentoSaida",
    description: "Horário de funcionamento de um dia da semana.",
  }) satisfies z.ZodType<HorarioFuncionamentoSaida>;

export const respostaEmpresaSchema = z
  .object({
    success: z.literal(true),
    data: empresaSaidaSchema,
    message: z.string().optional().meta({ example: "Empresa encontrada." }),
  })
  .meta({
    id: "RespostaEmpresa",
    description: "Envelope de sucesso com a empresa.",
  });

export const respostaConfiguracaoSistemaSchema = z
  .object({
    success: z.literal(true),
    data: configuracaoSistemaSaidaSchema,
    message: z
      .string()
      .optional()
      .meta({ example: "Configurações encontradas." }),
  })
  .meta({
    id: "RespostaConfiguracaoSistema",
    description: "Envelope de sucesso com a configuração geral.",
  });

export const respostaConfiguracaoAgendamentoSchema = z
  .object({
    success: z.literal(true),
    data: configuracaoAgendamentoSaidaSchema,
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaConfiguracaoAgendamento",
    description: "Envelope de sucesso com a configuração de agendamento.",
  });

export const respostaConfiguracaoReciboSchema = z
  .object({
    success: z.literal(true),
    data: configuracaoReciboSaidaSchema,
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaConfiguracaoRecibo",
    description: "Envelope de sucesso com a configuração de recibo.",
  });

export const respostaHorariosFuncionamentoSchema = z
  .object({
    success: z.literal(true),
    data: z.array(horarioFuncionamentoSaidaSchema),
    message: z.string().optional(),
  })
  .meta({
    id: "RespostaHorariosFuncionamento",
    description: "Envelope de sucesso com os horários de funcionamento.",
  });

export const exemploEmpresa: EmpresaSaida = {
  razaoSocial: "PetManager Serviços Ltda",
  nomeFantasia: "PetManager",
  cnpj: "11222333000181",
  inscricaoEstadual: null,
  email: "contato@petmanager.com",
  telefone: "82999990000",
  logradouro: "Rua das Flores",
  numero: "123",
  complemento: null,
  bairro: "Centro",
  cidade: "Maceió",
  uf: "AL",
  cep: "57020-000",
  updatedAt: "2026-12-14T18:30:00.000Z",
};

export const exemploConfiguracaoSistema: ConfiguracaoSistemaSaida = {
  nomeSistema: "PetManager",
  fusoHorario: "America/Maceio",
  moeda: "BRL",
  tema: "SISTEMA",
  permiteVendaSemEstoque: false,
  alertaEstoqueBaixo: true,
  diasAlertaVencimento: 30,
  updatedAt: "2026-12-14T18:30:00.000Z",
};

export const exemploConfiguracaoAgendamento: ConfiguracaoAgendamentoSaida = {
  duracaoPadraoMinutos: 30,
  intervaloEntreAgendamentosMinutos: 0,
  antecedenciaMinimaMinutos: 0,
  diasAntecedenciaMaxima: 90,
  limiteCancelamentoHoras: 24,
  permiteEncaixe: true,
  confirmacaoAutomatica: false,
  updatedAt: "2026-12-14T18:30:00.000Z",
};

export const exemploConfiguracaoRecibo: ConfiguracaoReciboSaida = {
  cabecalho: "PetManager — Banho e Tosa",
  rodape: "Obrigado pela preferência!",
  exibirLogo: true,
  exibirCnpj: true,
  exibirEndereco: true,
  exibirTelefone: true,
  observacoesPadrao: null,
  updatedAt: "2026-12-14T18:30:00.000Z",
};

export const exemploHorariosFuncionamento: HorarioFuncionamentoSaida[] = [
  {
    diaSemana: "SEGUNDA",
    aberto: true,
    abertura: "08:00",
    fechamento: "18:00",
  },
  {
    diaSemana: "DOMINGO",
    aberto: false,
    abertura: null,
    fechamento: null,
  },
];

export const exemploErroEmpresaConfiguracoesValidacao = {
  success: false as const,
  error: {
    code: "VALIDATION_ERROR" as const,
    message: "Um ou mais campos são inválidos.",
    details: [{ field: "cnpj", message: "CNPJ inválido." }],
  },
};

export const exemploErroEmpresaNaoConfigurada = {
  success: false as const,
  error: {
    code: "EMPRESA_NAO_CONFIGURADA" as const,
    message: "Empresa não configurada nesta instalação.",
  },
};

export const exemploErroConfiguracaoNaoEncontrada = {
  success: false as const,
  error: {
    code: "CONFIGURACAO_NAO_ENCONTRADA" as const,
    message: "Configuração não encontrada nesta instalação.",
  },
};
