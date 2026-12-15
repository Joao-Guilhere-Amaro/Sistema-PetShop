import type { ConfiguracaoAgendamento } from "../../../configuracoes/domain/configuracao-agendamento.entity";
import type { ConfiguracaoRecibo } from "../../../configuracoes/domain/configuracao-recibo.entity";
import type { ConfiguracaoSistema } from "../../../configuracoes/domain/configuracao-sistema.entity";
import type { HorarioFuncionamento } from "../../../configuracoes/domain/horario-funcionamento.entity";
import type { Empresa } from "../../../empresa/domain/empresa.entity";
import type {
  ConfiguracaoAgendamentoAtualizacao,
  ConfiguracaoReciboAtualizacao,
  ConfiguracaoSistemaAtualizacao,
  DiaSemana,
  EmpresaAtualizacao,
  HorarioFuncionamentoBruto,
  HorarioFuncionamentoFiltros,
  TemaSistema,
} from "../../domain/types";

/** Corpo de `PATCH /empresa`. */
export type AtualizarEmpresaInput = EmpresaAtualizacao;

/** Corpo de `PATCH /configuracoes`. */
export type AtualizarConfiguracaoSistemaInput = ConfiguracaoSistemaAtualizacao;

/** Corpo de `PATCH /configuracoes/agendamento`. */
export type AtualizarConfiguracaoAgendamentoInput =
  ConfiguracaoAgendamentoAtualizacao;

/** Corpo de `PATCH /configuracoes/recibo`. */
export type AtualizarConfiguracaoReciboInput = ConfiguracaoReciboAtualizacao;

/** Query de `GET /horarios-funcionamento`. */
export type ListarHorariosInput = HorarioFuncionamentoFiltros;

/** Corpo de `PUT /horarios-funcionamento`. */
export interface SubstituirHorariosInput {
  horarios: HorarioFuncionamentoBruto[];
}

/** Empresa no formato do contrato (seção 2.1). */
export interface EmpresaSaida {
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string;
  inscricaoEstadual: string | null;
  email: string | null;
  telefone: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  /** Formatado como `00000-000`, embora o banco guarde só dígitos. */
  cep: string | null;
  updatedAt: string;
}

/** Configuração geral no formato do contrato (seção 2.2). */
export interface ConfiguracaoSistemaSaida {
  nomeSistema: string;
  fusoHorario: string;
  moeda: string;
  tema: TemaSistema;
  permiteVendaSemEstoque: boolean;
  alertaEstoqueBaixo: boolean;
  diasAlertaVencimento: number;
  updatedAt: string;
}

/** Configuração de agendamento no formato do contrato (seção 2.3). */
export interface ConfiguracaoAgendamentoSaida {
  duracaoPadraoMinutos: number;
  intervaloEntreAgendamentosMinutos: number;
  antecedenciaMinimaMinutos: number;
  diasAntecedenciaMaxima: number;
  limiteCancelamentoHoras: number;
  permiteEncaixe: boolean;
  confirmacaoAutomatica: boolean;
  updatedAt: string;
}

/** Configuração de recibo no formato do contrato (seção 2.4). */
export interface ConfiguracaoReciboSaida {
  cabecalho: string | null;
  rodape: string | null;
  exibirLogo: boolean;
  exibirCnpj: boolean;
  exibirEndereco: boolean;
  exibirTelefone: boolean;
  observacoesPadrao: string | null;
  updatedAt: string;
}

/** Horário de funcionamento no formato do contrato (seção 2.5). */
export interface HorarioFuncionamentoSaida {
  diaSemana: DiaSemana;
  aberto: boolean;
  abertura: string | null;
  fechamento: string | null;
}

/** Converte `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

function formatarCep(cep: string | null): string | null {
  if (cep === null) return null;

  const digitos = cep.replace(/\D/g, "");
  if (digitos.length !== 8) return cep;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

function paraHoraMinuto(valor: string | null): string | null {
  return valor === null ? null : valor.slice(0, 5);
}

/** Projeta a entidade no DTO de saída do contrato. */
export function paraEmpresaSaida(empresa: Empresa): EmpresaSaida {
  return {
    razaoSocial: empresa.razaoSocial,
    nomeFantasia: empresa.nomeFantasia,
    cnpj: empresa.cnpj,
    inscricaoEstadual: empresa.inscricaoEstadual,
    email: empresa.email,
    telefone: empresa.telefone,
    logradouro: empresa.logradouro,
    numero: empresa.numero,
    complemento: empresa.complemento,
    bairro: empresa.bairro,
    cidade: empresa.cidade,
    uf: empresa.uf,
    cep: formatarCep(empresa.cep),
    updatedAt: paraDataIso(empresa.updatedAt),
  };
}

export function paraConfiguracaoSistemaSaida(
  configuracao: ConfiguracaoSistema,
): ConfiguracaoSistemaSaida {
  return {
    nomeSistema: configuracao.nomeSistema,
    fusoHorario: configuracao.fusoHorario,
    moeda: configuracao.moeda,
    tema: configuracao.tema,
    permiteVendaSemEstoque: configuracao.permiteVendaSemEstoque,
    alertaEstoqueBaixo: configuracao.alertaEstoqueBaixo,
    diasAlertaVencimento: configuracao.diasAlertaVencimento,
    updatedAt: paraDataIso(configuracao.updatedAt),
  };
}

export function paraConfiguracaoAgendamentoSaida(
  configuracao: ConfiguracaoAgendamento,
): ConfiguracaoAgendamentoSaida {
  return {
    duracaoPadraoMinutos: configuracao.duracaoPadraoMinutos,
    intervaloEntreAgendamentosMinutos:
      configuracao.intervaloEntreAgendamentosMinutos,
    antecedenciaMinimaMinutos: configuracao.antecedenciaMinimaMinutos,
    diasAntecedenciaMaxima: configuracao.diasAntecedenciaMaxima,
    limiteCancelamentoHoras: configuracao.limiteCancelamentoHoras,
    permiteEncaixe: configuracao.permiteEncaixe,
    confirmacaoAutomatica: configuracao.confirmacaoAutomatica,
    updatedAt: paraDataIso(configuracao.updatedAt),
  };
}

export function paraConfiguracaoReciboSaida(
  configuracao: ConfiguracaoRecibo,
): ConfiguracaoReciboSaida {
  return {
    cabecalho: configuracao.cabecalho,
    rodape: configuracao.rodape,
    exibirLogo: configuracao.exibirLogo,
    exibirCnpj: configuracao.exibirCnpj,
    exibirEndereco: configuracao.exibirEndereco,
    exibirTelefone: configuracao.exibirTelefone,
    observacoesPadrao: configuracao.observacoesPadrao,
    updatedAt: paraDataIso(configuracao.updatedAt),
  };
}

export function paraHorarioFuncionamentoSaida(
  horario: HorarioFuncionamento,
): HorarioFuncionamentoSaida {
  return {
    diaSemana: horario.diaSemana,
    aberto: horario.aberto,
    abertura: paraHoraMinuto(horario.abertura),
    fechamento: paraHoraMinuto(horario.fechamento),
  };
}
