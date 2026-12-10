import type { Models } from '../../../../prisma/contract';

import type { User } from '../../usuarios/domain/user.entity';

/**
 * Dados escalares do model Prisma `LogAuditoria`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type LogAuditoriaData = Pick<
  Models.public_LogAuditoria,
  | 'id'
  | 'acao'
  | 'entidade'
  | 'entidadeId'
  | 'descricao'
  | 'dadosAnteriores'
  | 'dadosNovos'
  | 'ip'
  | 'userAgent'
  | 'usuarioId'
  | 'criadoEm'
>;

/**
 * Relacionamentos do model Prisma `LogAuditoria` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface LogAuditoriaRelacionamentos {
  /** N:1 anulável; alvo: `User`. */
  usuario: User | null;
}

export type LogAuditoriaProps = LogAuditoriaData & Partial<LogAuditoriaRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `LogAuditoria`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class LogAuditoria implements LogAuditoriaProps {
  id: LogAuditoriaData['id'];
  acao: LogAuditoriaData['acao'];
  entidade: LogAuditoriaData['entidade'];
  entidadeId: LogAuditoriaData['entidadeId'];
  descricao: LogAuditoriaData['descricao'];
  dadosAnteriores: LogAuditoriaData['dadosAnteriores'];
  dadosNovos: LogAuditoriaData['dadosNovos'];
  ip: LogAuditoriaData['ip'];
  userAgent: LogAuditoriaData['userAgent'];
  usuarioId: LogAuditoriaData['usuarioId'];
  criadoEm: LogAuditoriaData['criadoEm'];
  usuario?: User | null;

  constructor(props: LogAuditoriaProps) {
    this.id = props.id;
    this.acao = props.acao;
    this.entidade = props.entidade;
    this.entidadeId = props.entidadeId;
    this.descricao = props.descricao;
    this.dadosAnteriores = props.dadosAnteriores;
    this.dadosNovos = props.dadosNovos;
    this.ip = props.ip;
    this.userAgent = props.userAgent;
    this.usuarioId = props.usuarioId;
    this.criadoEm = props.criadoEm;
    this.usuario = props.usuario;
  }
}
