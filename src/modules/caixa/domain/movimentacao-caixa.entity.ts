import type { Models } from '../../../../prisma/contract';

import type { Despesa } from '../../despesas/domain/despesa.entity';
import type { Pagamento } from '../../pagamentos/domain/pagamento.entity';
import type { Caixa } from './caixa.entity';

/**
 * Dados escalares do model Prisma `MovimentacaoCaixa`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type MovimentacaoCaixaData = Pick<
  Models.public_MovimentacaoCaixa,
  | 'id'
  | 'caixaId'
  | 'tipo'
  | 'valor'
  | 'descricao'
  | 'dataHora'
  | 'pagamentoId'
  | 'despesaId'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `MovimentacaoCaixa` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface MovimentacaoCaixaRelacionamentos {
  /** N:1; alvo: `Caixa`. */
  caixa: Caixa;
  /** N:1 anulável; alvo: `Pagamento`. */
  pagamento: Pagamento | null;
  /** N:1 anulável; alvo: `Despesa`. */
  despesa: Despesa | null;
}

export type MovimentacaoCaixaProps = MovimentacaoCaixaData & Partial<MovimentacaoCaixaRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `MovimentacaoCaixa`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class MovimentacaoCaixa implements MovimentacaoCaixaProps {
  id: MovimentacaoCaixaData['id'];
  caixaId: MovimentacaoCaixaData['caixaId'];
  tipo: MovimentacaoCaixaData['tipo'];
  valor: MovimentacaoCaixaData['valor'];
  descricao: MovimentacaoCaixaData['descricao'];
  dataHora: MovimentacaoCaixaData['dataHora'];
  pagamentoId: MovimentacaoCaixaData['pagamentoId'];
  despesaId: MovimentacaoCaixaData['despesaId'];
  createdAt: MovimentacaoCaixaData['createdAt'];
  updatedAt: MovimentacaoCaixaData['updatedAt'];
  caixa?: Caixa;
  pagamento?: Pagamento | null;
  despesa?: Despesa | null;

  constructor(props: MovimentacaoCaixaProps) {
    this.id = props.id;
    this.caixaId = props.caixaId;
    this.tipo = props.tipo;
    this.valor = props.valor;
    this.descricao = props.descricao;
    this.dataHora = props.dataHora;
    this.pagamentoId = props.pagamentoId;
    this.despesaId = props.despesaId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.caixa = props.caixa;
    this.pagamento = props.pagamento;
    this.despesa = props.despesa;
  }
}
