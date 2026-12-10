import type { Models } from '../../../../prisma/contract';

import type { User } from '../../usuarios/domain/user.entity';
import type { MovimentacaoCaixa } from './movimentacao-caixa.entity';

/**
 * Dados escalares do model Prisma `Caixa`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type CaixaData = Pick<
  Models.public_Caixa,
  | 'id'
  | 'usuarioId'
  | 'dataAbertura'
  | 'dataFechamento'
  | 'status'
  | 'valorAbertura'
  | 'valorFechamento'
  | 'observacoes'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Caixa` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface CaixaRelacionamentos {
  /** N:1 anulável; alvo: `User`. */
  usuario: User | null;
  /** 1:N; alvo: `MovimentacaoCaixa`. */
  movimentacoes: MovimentacaoCaixa[];
}

export type CaixaProps = CaixaData & Partial<CaixaRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Caixa`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Caixa implements CaixaProps {
  id: CaixaData['id'];
  usuarioId: CaixaData['usuarioId'];
  dataAbertura: CaixaData['dataAbertura'];
  dataFechamento: CaixaData['dataFechamento'];
  status: CaixaData['status'];
  valorAbertura: CaixaData['valorAbertura'];
  valorFechamento: CaixaData['valorFechamento'];
  observacoes: CaixaData['observacoes'];
  createdAt: CaixaData['createdAt'];
  updatedAt: CaixaData['updatedAt'];
  usuario?: User | null;
  movimentacoes?: MovimentacaoCaixa[];

  constructor(props: CaixaProps) {
    this.id = props.id;
    this.usuarioId = props.usuarioId;
    this.dataAbertura = props.dataAbertura;
    this.dataFechamento = props.dataFechamento;
    this.status = props.status;
    this.valorAbertura = props.valorAbertura;
    this.valorFechamento = props.valorFechamento;
    this.observacoes = props.observacoes;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.usuario = props.usuario;
    this.movimentacoes = props.movimentacoes;
  }
}
