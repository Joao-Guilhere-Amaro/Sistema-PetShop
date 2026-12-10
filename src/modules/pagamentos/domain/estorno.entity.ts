import type { Models } from '../../../../prisma/contract';

import type { User } from '../../usuarios/domain/user.entity';
import type { Pagamento } from './pagamento.entity';

/**
 * Dados escalares do model Prisma `Estorno`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type EstornoData = Pick<
  Models.public_Estorno,
  'id' | 'pagamentoId' | 'valor' | 'motivo' | 'estornadoEm' | 'usuarioId' | 'createdAt' | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Estorno` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface EstornoRelacionamentos {
  /** N:1; alvo: `Pagamento`. */
  pagamento: Pagamento;
  /** N:1 anulável; alvo: `User`. */
  usuario: User | null;
}

export type EstornoProps = EstornoData & Partial<EstornoRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Estorno`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Estorno implements EstornoProps {
  id: EstornoData['id'];
  pagamentoId: EstornoData['pagamentoId'];
  valor: EstornoData['valor'];
  motivo: EstornoData['motivo'];
  estornadoEm: EstornoData['estornadoEm'];
  usuarioId: EstornoData['usuarioId'];
  createdAt: EstornoData['createdAt'];
  updatedAt: EstornoData['updatedAt'];
  pagamento?: Pagamento;
  usuario?: User | null;

  constructor(props: EstornoProps) {
    this.id = props.id;
    this.pagamentoId = props.pagamentoId;
    this.valor = props.valor;
    this.motivo = props.motivo;
    this.estornadoEm = props.estornadoEm;
    this.usuarioId = props.usuarioId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.pagamento = props.pagamento;
    this.usuario = props.usuario;
  }
}
