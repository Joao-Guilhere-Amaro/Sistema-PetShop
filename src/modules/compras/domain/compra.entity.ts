import type { Models } from '../../../../prisma/contract';

import type { Fornecedor } from '../../produtos/domain/fornecedor.entity';
import type { MovimentacaoEstoque } from '../../produtos/domain/movimentacao-estoque.entity';
import type { User } from '../../usuarios/domain/user.entity';
import type { ItemCompra } from './item-compra.entity';

/**
 * Dados escalares do model Prisma `Compra`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type CompraData = Pick<
  Models.public_Compra,
  | 'id'
  | 'numero'
  | 'fornecedorId'
  | 'dataCompra'
  | 'dataRecebimento'
  | 'status'
  | 'valorTotal'
  | 'observacoes'
  | 'usuarioId'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Compra` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface CompraRelacionamentos {
  /** N:1; alvo: `Fornecedor`. */
  fornecedor: Fornecedor;
  /** N:1 anulável; alvo: `User`. */
  usuario: User | null;
  /** 1:N; alvo: `ItemCompra`. */
  itens: ItemCompra[];
  /** 1:N; alvo: `MovimentacaoEstoque`. */
  movimentacoes: MovimentacaoEstoque[];
}

export type CompraProps = CompraData & Partial<CompraRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Compra`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Compra implements CompraProps {
  id: CompraData['id'];
  numero: CompraData['numero'];
  fornecedorId: CompraData['fornecedorId'];
  dataCompra: CompraData['dataCompra'];
  dataRecebimento: CompraData['dataRecebimento'];
  status: CompraData['status'];
  valorTotal: CompraData['valorTotal'];
  observacoes: CompraData['observacoes'];
  usuarioId: CompraData['usuarioId'];
  createdAt: CompraData['createdAt'];
  updatedAt: CompraData['updatedAt'];
  fornecedor?: Fornecedor;
  usuario?: User | null;
  itens?: ItemCompra[];
  movimentacoes?: MovimentacaoEstoque[];

  constructor(props: CompraProps) {
    this.id = props.id;
    this.numero = props.numero;
    this.fornecedorId = props.fornecedorId;
    this.dataCompra = props.dataCompra;
    this.dataRecebimento = props.dataRecebimento;
    this.status = props.status;
    this.valorTotal = props.valorTotal;
    this.observacoes = props.observacoes;
    this.usuarioId = props.usuarioId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.fornecedor = props.fornecedor;
    this.usuario = props.usuario;
    this.itens = props.itens;
    this.movimentacoes = props.movimentacoes;
  }
}
