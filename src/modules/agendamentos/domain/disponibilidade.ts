import { Temporal } from "temporal-polyfill";

import { ValorInvalidoError } from "../../../domain/shared/errors";
import type { DiaSemana } from "../../configuracoes/domain/enums";

export interface ConfiguracaoDisponibilidade {
  duracaoPadraoMinutos: number;
  intervaloEntreAgendamentosMinutos: number;
  antecedenciaMinimaMinutos: number;
  diasAntecedenciaMaxima: number;
  limiteCancelamentoHoras: number;
  permiteEncaixe: boolean;
  confirmacaoAutomatica: boolean;
}

export const CONFIGURACAO_AGENDAMENTO_PADRAO: ConfiguracaoDisponibilidade = {
  duracaoPadraoMinutos: 30,
  intervaloEntreAgendamentosMinutos: 0,
  antecedenciaMinimaMinutos: 0,
  diasAntecedenciaMaxima: 90,
  limiteCancelamentoHoras: 24,
  permiteEncaixe: true,
  confirmacaoAutomatica: false,
};

export const FUSO_HORARIO_PADRAO = "America/Maceio";

export interface HorarioFuncionamentoDisponibilidade {
  diaSemana: DiaSemana;
  aberto: boolean;
  abertura: string | null;
  fechamento: string | null;
}

export interface OcupacaoDisponibilidade {
  funcionarioId: number;
  inicio: Date;
  fim: Date;
}

export interface EntradaDisponibilidade {
  data: string;
  duracaoMinutos: number;
  fusoHorario: string;
  configuracao: ConfiguracaoDisponibilidade;
  horarios: readonly HorarioFuncionamentoDisponibilidade[];
  funcionariosAtivos: readonly number[];
  funcionarioSelecionado: number | null;
  ocupacoes: readonly OcupacaoDisponibilidade[];
  agora: Date;
}

export interface HorarioDisponivel {
  inicio: Date;
  fim: Date;
}

const DIAS_SEMANA: readonly DiaSemana[] = [
  "SEGUNDA",
  "TERCA",
  "QUARTA",
  "QUINTA",
  "SEXTA",
  "SABADO",
  "DOMINGO",
];

export interface IntervaloDoDia {
  diaSemana: DiaSemana;
  inicio: Date;
  fim: Date;
}

/** Interpreta `YYYY-MM-DD` no fuso e devolve o intervalo UTC do dia. */
export function intervaloDoDia(
  data: string,
  fusoHorario: string,
): IntervaloDoDia {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    throw new ValorInvalidoError("data");
  }

  let plainDate: Temporal.PlainDate;
  try {
    plainDate = Temporal.PlainDate.from(data, { overflow: "reject" });
  } catch {
    throw new ValorInvalidoError("data");
  }

  const diaSemana = DIAS_SEMANA[plainDate.dayOfWeek - 1] as DiaSemana;

  return {
    diaSemana,
    inicio: instanteNoFuso(plainDate, 0, fusoHorario),
    fim: instanteNoFuso(plainDate.add({ days: 1 }), 0, fusoHorario),
  };
}

/**
 * Gera os candidatos de início de um dia conforme a configuração da agenda.
 *
 * A grade parte da abertura e avança por `duracaoPadraoMinutos`; um candidato
 * só entra se couber até o fechamento, respeitar a antecedência/janela máxima,
 * e se ao menos um funcionário ativo elegível estiver livre no intervalo
 * (considerando `intervaloEntreAgendamentosMinutos` como folga dos dois lados).
 */
export function calcularHorariosDisponiveis(
  entrada: EntradaDisponibilidade,
): HorarioDisponivel[] {
  const {
    data,
    duracaoMinutos,
    fusoHorario,
    configuracao,
    horarios,
    funcionariosAtivos,
    funcionarioSelecionado,
    ocupacoes,
    agora,
  } = entrada;

  const plainDate = Temporal.PlainDate.from(data, { overflow: "reject" });
  const { diaSemana } = intervaloDoDia(data, fusoHorario);
  const horario = horarios.find((item) => item.diaSemana === diaSemana);
  if (!horario || !horario.aberto) return [];

  const abertura = minutosDoHorario(horario.abertura);
  const fechamento = minutosDoHorario(horario.fechamento);
  if (
    abertura === null ||
    fechamento === null ||
    fechamento <= abertura ||
    duracaoMinutos <= 0
  ) {
    return [];
  }

  const passo =
    Number.isInteger(configuracao.duracaoPadraoMinutos) &&
    configuracao.duracaoPadraoMinutos > 0
      ? configuracao.duracaoPadraoMinutos
      : duracaoMinutos;
  const intervaloMinutos =
    Number.isFinite(configuracao.intervaloEntreAgendamentosMinutos) &&
    configuracao.intervaloEntreAgendamentosMinutos > 0
      ? configuracao.intervaloEntreAgendamentosMinutos
      : 0;
  const intervaloMs = intervaloMinutos * 60_000;
  const minimoInicio = agora.getTime() + Math.max(
    0,
    configuracao.antecedenciaMinimaMinutos,
  ) * 60_000;
  const maximoInicio = agora.getTime() + Math.max(
    0,
    configuracao.diasAntecedenciaMaxima,
  ) * 86_400_000;

  const elegiveis =
    funcionarioSelecionado !== null
      ? [funcionarioSelecionado]
      : funcionariosAtivos;
  if (elegiveis.length === 0) return [];

  const resultado: HorarioDisponivel[] = [];
  for (
    let minuto = abertura;
    minuto + duracaoMinutos <= fechamento;
    minuto += passo
  ) {
    const inicio = instanteNoFuso(plainDate, minuto, fusoHorario);
    const fim = new Date(inicio.getTime() + duracaoMinutos * 60_000);

    if (inicio.getTime() < minimoInicio) continue;
    if (inicio.getTime() > maximoInicio) continue;

    const livre = elegiveis.some((funcionarioId) =>
      !ocupacoes.some(
        (ocupacao) =>
          ocupacao.funcionarioId === funcionarioId &&
          ocupacao.inicio.getTime() < fim.getTime() + intervaloMs &&
          ocupacao.fim.getTime() > inicio.getTime() - intervaloMs,
      ),
    );

    if (livre) resultado.push({ inicio, fim });
  }

  return resultado;
}

function minutosDoHorario(valor: string | null): number | null {
  if (!valor) return null;
  const partes = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(valor);
  if (!partes) return null;
  const hora = Number(partes[1]);
  const minuto = Number(partes[2]);
  if (hora > 23 || minuto > 59) return null;
  return hora * 60 + minuto;
}

function instanteNoFuso(
  plainDate: Temporal.PlainDate,
  minutosDoDia: number,
  fusoHorario: string,
): Date {
  const diasExtras = Math.floor(minutosDoDia / 1440);
  const restante = minutosDoDia - diasExtras * 1440;
  const dataLocal = plainDate.add({ days: diasExtras });
  try {
    const zoned = Temporal.ZonedDateTime.from({
      timeZone: fusoHorario,
      year: dataLocal.year,
      month: dataLocal.month,
      day: dataLocal.day,
      hour: Math.floor(restante / 60),
      minute: restante % 60,
      second: 0,
    });
    return new Date(zoned.epochMilliseconds);
  } catch {
    throw new ValorInvalidoError("fusoHorario");
  }
}
