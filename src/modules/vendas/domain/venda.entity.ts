import type { Models } from '../../../../prisma/contract';

import type { Cliente } from '../../clientes/domain/cliente.entity';
import type { Pagamento } from '../../pagamentos/domain/pagamento.entity';
import type { MovimentacaoEstoque } from '../../produtos/domain/movimentacao-estoque.entity';
import type { Funcionario } from '../../usuarios/domain/funcionario.entity';
import type { ItemVenda } from './item-venda.entity';

/**
 * Dados escalares do model Prisma `Venda`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type VendaData = Pick<
  Models.public_Venda,
  | 'id'
  | 'numero'
  | 'dataVenda'
  | 'status'
  | 'clienteId'
  | 'funcionarioId'
  | 'subtotal'
  | 'desconto'
  | 'valorTotal'
  | 'observacoes'
  | 'canceladaEm'
  | 'motivoCancelamento'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Venda` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface VendaRelacionamentos {
  /** N:1 anulável; alvo: `Cliente`. */
  cliente: Cliente | null;
  /** N:1 anulável; alvo: `Funcionario`. */
  funcionario: Funcionario | null;
  /** 1:N; alvo: `ItemVenda`. */
  itens: ItemVenda[];
  /** 1:N; alvo: `MovimentacaoEstoque`. */
  movimentacoes: MovimentacaoEstoque[];
  /** 1:N; alvo: `Pagamento`. */
  pagamentos: Pagamento[];
}

export type VendaProps = VendaData & Partial<VendaRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Venda`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Venda implements VendaProps {
  id: VendaData['id'];
  numero: VendaData['numero'];
  dataVenda: VendaData['dataVenda'];
  status: VendaData['status'];
  clienteId: VendaData['clienteId'];
  funcionarioId: VendaData['funcionarioId'];
  subtotal: VendaData['subtotal'];
  desconto: VendaData['desconto'];
  valorTotal: VendaData['valorTotal'];
  observacoes: VendaData['observacoes'];
  canceladaEm: VendaData['canceladaEm'];
  motivoCancelamento: VendaData['motivoCancelamento'];
  createdAt: VendaData['createdAt'];
  updatedAt: VendaData['updatedAt'];
  cliente?: Cliente | null;
  funcionario?: Funcionario | null;
  itens?: ItemVenda[];
  movimentacoes?: MovimentacaoEstoque[];
  pagamentos?: Pagamento[];

  constructor(props: VendaProps) {
    this.id = props.id;
    this.numero = props.numero;
    this.dataVenda = props.dataVenda;
    this.status = props.status;
    this.clienteId = props.clienteId;
    this.funcionarioId = props.funcionarioId;
    this.subtotal = props.subtotal;
    this.desconto = props.desconto;
    this.valorTotal = props.valorTotal;
    this.observacoes = props.observacoes;
    this.canceladaEm = props.canceladaEm;
    this.motivoCancelamento = props.motivoCancelamento;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.cliente = props.cliente;
    this.funcionario = props.funcionario;
    this.itens = props.itens;
    this.movimentacoes = props.movimentacoes;
    this.pagamentos = props.pagamentos;
  }
}
