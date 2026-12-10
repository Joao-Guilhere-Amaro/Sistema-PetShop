import type { Models } from '../../../../prisma/contract';

import type { MovimentacaoCaixa } from '../../caixa/domain/movimentacao-caixa.entity';
import type { Fornecedor } from '../../produtos/domain/fornecedor.entity';

/**
 * Dados escalares do model Prisma `Despesa`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type DespesaData = Pick<
  Models.public_Despesa,
  | 'id'
  | 'descricao'
  | 'categoria'
  | 'fornecedorId'
  | 'valor'
  | 'vencimento'
  | 'pagoEm'
  | 'status'
  | 'observacoes'
  | 'canceladaEm'
  | 'motivoCancelamento'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Despesa` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface DespesaRelacionamentos {
  /** N:1 anulável; alvo: `Fornecedor`. */
  fornecedor: Fornecedor | null;
  /** 1:N; alvo: `MovimentacaoCaixa`. */
  movimentacoesCaixa: MovimentacaoCaixa[];
}

export type DespesaProps = DespesaData & Partial<DespesaRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Despesa`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Despesa implements DespesaProps {
  id: DespesaData['id'];
  descricao: DespesaData['descricao'];
  categoria: DespesaData['categoria'];
  fornecedorId: DespesaData['fornecedorId'];
  valor: DespesaData['valor'];
  vencimento: DespesaData['vencimento'];
  pagoEm: DespesaData['pagoEm'];
  status: DespesaData['status'];
  observacoes: DespesaData['observacoes'];
  canceladaEm: DespesaData['canceladaEm'];
  motivoCancelamento: DespesaData['motivoCancelamento'];
  createdAt: DespesaData['createdAt'];
  updatedAt: DespesaData['updatedAt'];
  fornecedor?: Fornecedor | null;
  movimentacoesCaixa?: MovimentacaoCaixa[];

  constructor(props: DespesaProps) {
    this.id = props.id;
    this.descricao = props.descricao;
    this.categoria = props.categoria;
    this.fornecedorId = props.fornecedorId;
    this.valor = props.valor;
    this.vencimento = props.vencimento;
    this.pagoEm = props.pagoEm;
    this.status = props.status;
    this.observacoes = props.observacoes;
    this.canceladaEm = props.canceladaEm;
    this.motivoCancelamento = props.motivoCancelamento;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.fornecedor = props.fornecedor;
    this.movimentacoesCaixa = props.movimentacoesCaixa;
  }
}
