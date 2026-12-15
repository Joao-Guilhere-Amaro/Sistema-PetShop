/**
 * Tipos e vocabulário do módulo Empresa e configurações.
 *
 * A instalação é single-tenant: os singletons são identificados pelo recurso
 * (`sistema`, `agendamento`, `recibo`) e os horários pelo dia da semana. Nenhum
 * `id` de empresa trafega no wire (ver `docs/contratos/empresa-configuracoes.md`).
 */

/** Ordem canônica da semana, a mesma do enum `DiaSemana` do Prisma. */
export const DIAS_SEMANA = [
  "SEGUNDA",
  "TERCA",
  "QUARTA",
  "QUINTA",
  "SEXTA",
  "SABADO",
  "DOMINGO",
] as const;

export type DiaSemana = (typeof DIAS_SEMANA)[number];

/** Valores do enum `TemaSistema` do Prisma. */
export const TEMAS_SISTEMA = ["CLARO", "ESCURO", "SISTEMA"] as const;

export type TemaSistema = (typeof TEMAS_SISTEMA)[number];

export type ConfiguracaoRecurso = "sistema" | "agendamento" | "recibo";

/** Campos mutáveis de `PATCH /empresa`; ausente = não alterar. */
export interface EmpresaAtualizacao {
  razaoSocial?: string;
  nomeFantasia?: string | null;
  cnpj?: string;
  inscricaoEstadual?: string | null;
  email?: string | null;
  telefone?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
}

/** Campos mutáveis de `PATCH /configuracoes`. */
export interface ConfiguracaoSistemaAtualizacao {
  nomeSistema?: string;
  fusoHorario?: string;
  moeda?: string;
  tema?: TemaSistema;
  permiteVendaSemEstoque?: boolean;
  alertaEstoqueBaixo?: boolean;
  diasAlertaVencimento?: number;
}

/** Campos mutáveis de `PATCH /configuracoes/agendamento`. */
export interface ConfiguracaoAgendamentoAtualizacao {
  duracaoPadraoMinutos?: number;
  intervaloEntreAgendamentosMinutos?: number;
  antecedenciaMinimaMinutos?: number;
  diasAntecedenciaMaxima?: number;
  limiteCancelamentoHoras?: number;
  permiteEncaixe?: boolean;
  confirmacaoAutomatica?: boolean;
}

/** Campos mutáveis de `PATCH /configuracoes/recibo`. */
export interface ConfiguracaoReciboAtualizacao {
  cabecalho?: string | null;
  rodape?: string | null;
  exibirLogo?: boolean;
  exibirCnpj?: boolean;
  exibirEndereco?: boolean;
  exibirTelefone?: boolean;
  observacoesPadrao?: string | null;
}

/** Item bruto de `PUT /horarios-funcionamento` (dia ainda não validado). */
export interface HorarioFuncionamentoBruto {
  diaSemana: string;
  aberto: boolean;
  abertura?: string | null;
  fechamento?: string | null;
}

/** Item de horário já validado e normalizado pelo domain. */
export interface HorarioFuncionamentoEntrada {
  diaSemana: DiaSemana;
  aberto: boolean;
  abertura?: string | null;
  fechamento?: string | null;
}

/** Filtros de `GET /horarios-funcionamento`. */
export interface HorarioFuncionamentoFiltros {
  diaSemana?: DiaSemana;
  aberto?: boolean;
}
