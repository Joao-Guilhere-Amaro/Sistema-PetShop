import type { Models } from '../../../../prisma/contract';

import type { MovimentacaoCaixa } from '../../caixa/domain/movimentacao-caixa.entity';
import type { Venda } from '../../vendas/domain/venda.entity';
import type { Estorno } from './estorno.entity';

/**
 * Dados escalares do model Prisma `Pagamento`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type PagamentoData = Pick<
  Models.public_Pagamento,
  | 'id'
  | 'vendaId'
  | 'forma'
  | 'status'
  | 'valor'
  | 'dataPagamento'
  | 'parcelas'
  | 'bandeira'
  | 'codigoAutorizacao'
  | 'observacoes'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Pagamento` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface PagamentoRelacionamentos {
  /** N:1; alvo: `Venda`. */
  venda: Venda;
  /** 1:N; alvo: `Estorno`. */
  estornos: Estorno[];
  /** 1:N; alvo: `MovimentacaoCaixa`. */
  movimentacoesCaixa: MovimentacaoCaixa[];
}

export type PagamentoProps = PagamentoData & Partial<PagamentoRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Pagamento`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Pagamento implements PagamentoProps {
  id: PagamentoData['id'];
  vendaId: PagamentoData['vendaId'];
  forma: PagamentoData['forma'];
  status: PagamentoData['status'];
  valor: PagamentoData['valor'];
  dataPagamento: PagamentoData['dataPagamento'];
  parcelas: PagamentoData['parcelas'];
  bandeira: PagamentoData['bandeira'];
  codigoAutorizacao: PagamentoData['codigoAutorizacao'];
  observacoes: PagamentoData['observacoes'];
  createdAt: PagamentoData['createdAt'];
  updatedAt: PagamentoData['updatedAt'];
  venda?: Venda;
  estornos?: Estorno[];
  movimentacoesCaixa?: MovimentacaoCaixa[];

  constructor(props: PagamentoProps) {
    this.id = props.id;
    this.vendaId = props.vendaId;
    this.forma = props.forma;
    this.status = props.status;
    this.valor = props.valor;
    this.dataPagamento = props.dataPagamento;
    this.parcelas = props.parcelas;
    this.bandeira = props.bandeira;
    this.codigoAutorizacao = props.codigoAutorizacao;
    this.observacoes = props.observacoes;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.venda = props.venda;
    this.estornos = props.estornos;
    this.movimentacoesCaixa = props.movimentacoesCaixa;
  }
}
