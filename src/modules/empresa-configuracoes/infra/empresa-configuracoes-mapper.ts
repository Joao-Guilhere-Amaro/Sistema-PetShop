import type {
  ConfiguracaoAgendamentoData,
} from "../../configuracoes/domain/configuracao-agendamento.entity";
import { ConfiguracaoAgendamento } from "../../configuracoes/domain/configuracao-agendamento.entity";
import type {
  ConfiguracaoReciboData,
} from "../../configuracoes/domain/configuracao-recibo.entity";
import { ConfiguracaoRecibo } from "../../configuracoes/domain/configuracao-recibo.entity";
import type {
  ConfiguracaoSistemaData,
} from "../../configuracoes/domain/configuracao-sistema.entity";
import { ConfiguracaoSistema } from "../../configuracoes/domain/configuracao-sistema.entity";
import type {
  HorarioFuncionamentoData,
} from "../../configuracoes/domain/horario-funcionamento.entity";
import { HorarioFuncionamento } from "../../configuracoes/domain/horario-funcionamento.entity";
import type { EmpresaData } from "../../empresa/domain/empresa.entity";
import { Empresa } from "../../empresa/domain/empresa.entity";

export type EmpresaLinha = EmpresaData;
export type ConfiguracaoSistemaLinha = ConfiguracaoSistemaData;
export type ConfiguracaoAgendamentoLinha = ConfiguracaoAgendamentoData;
export type ConfiguracaoReciboLinha = ConfiguracaoReciboData;
export type HorarioFuncionamentoLinha = HorarioFuncionamentoData;

/** Converte a linha do banco na entidade do módulo. */
export function paraEntidadeEmpresa(linha: EmpresaLinha): Empresa {
  return new Empresa(linha);
}

/** Campos mutáveis do `update`; `createdAt` e `id` ficam de fora. */
export function paraEmpresaAtualizacao(empresa: Empresa) {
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
    cep: empresa.cep,
    updatedAt: empresa.updatedAt,
  };
}

export function paraEntidadeConfiguracaoSistema(
  linha: ConfiguracaoSistemaLinha,
): ConfiguracaoSistema {
  return new ConfiguracaoSistema(linha);
}

export function paraSistemaAtualizacao(configuracao: ConfiguracaoSistema) {
  return {
    nomeSistema: configuracao.nomeSistema,
    fusoHorario: configuracao.fusoHorario,
    moeda: configuracao.moeda,
    tema: configuracao.tema,
    permiteVendaSemEstoque: configuracao.permiteVendaSemEstoque,
    alertaEstoqueBaixo: configuracao.alertaEstoqueBaixo,
    diasAlertaVencimento: configuracao.diasAlertaVencimento,
    updatedAt: configuracao.updatedAt,
  };
}

export function paraEntidadeConfiguracaoAgendamento(
  linha: ConfiguracaoAgendamentoLinha,
): ConfiguracaoAgendamento {
  return new ConfiguracaoAgendamento(linha);
}

export function paraAgendamentoAtualizacao(
  configuracao: ConfiguracaoAgendamento,
) {
  return {
    duracaoPadraoMinutos: configuracao.duracaoPadraoMinutos,
    intervaloEntreAgendamentosMinutos:
      configuracao.intervaloEntreAgendamentosMinutos,
    antecedenciaMinimaMinutos: configuracao.antecedenciaMinimaMinutos,
    diasAntecedenciaMaxima: configuracao.diasAntecedenciaMaxima,
    limiteCancelamentoHoras: configuracao.limiteCancelamentoHoras,
    permiteEncaixe: configuracao.permiteEncaixe,
    confirmacaoAutomatica: configuracao.confirmacaoAutomatica,
    updatedAt: configuracao.updatedAt,
  };
}

export function paraEntidadeConfiguracaoRecibo(
  linha: ConfiguracaoReciboLinha,
): ConfiguracaoRecibo {
  return new ConfiguracaoRecibo(linha);
}

export function paraReciboAtualizacao(configuracao: ConfiguracaoRecibo) {
  return {
    cabecalho: configuracao.cabecalho,
    rodape: configuracao.rodape,
    exibirLogo: configuracao.exibirLogo,
    exibirCnpj: configuracao.exibirCnpj,
    exibirEndereco: configuracao.exibirEndereco,
    exibirTelefone: configuracao.exibirTelefone,
    observacoesPadrao: configuracao.observacoesPadrao,
    updatedAt: configuracao.updatedAt,
  };
}

/** `Time` do Postgres volta com segundos; o wire e a entidade usam `HH:mm`. */
function horaMinuto(valor: string | null): string | null {
  return valor === null ? null : valor.slice(0, 5);
}

export function paraEntidadeHorario(
  linha: HorarioFuncionamentoLinha,
): HorarioFuncionamento {
  return new HorarioFuncionamento({
    ...linha,
    abertura: horaMinuto(linha.abertura),
    fechamento: horaMinuto(linha.fechamento),
  });
}
