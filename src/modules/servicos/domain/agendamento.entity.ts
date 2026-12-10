import type { Models } from '../../../../prisma/contract';

import type { Animal } from '../../clientes/domain/animal.entity';
import type { Cliente } from '../../clientes/domain/cliente.entity';
import type { Funcionario } from '../../usuarios/domain/funcionario.entity';
import type { AgendamentoServico } from './agendamento-servico.entity';

/**
 * Dados escalares do model Prisma `Agendamento`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type AgendamentoData = Pick<
  Models.public_Agendamento,
  | 'id'
  | 'clienteId'
  | 'animalId'
  | 'funcionarioId'
  | 'inicio'
  | 'fim'
  | 'status'
  | 'observacoes'
  | 'canceladoEm'
  | 'motivoCancelamento'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Agendamento` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface AgendamentoRelacionamentos {
  /** N:1; alvo: `Cliente`. */
  cliente: Cliente;
  /** N:1; alvo: `Animal`. */
  animal: Animal;
  /** N:1 anulável; alvo: `Funcionario`. */
  funcionario: Funcionario | null;
  /** 1:N; alvo: `AgendamentoServico`. */
  itens: AgendamentoServico[];
}

export type AgendamentoProps = AgendamentoData & Partial<AgendamentoRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Agendamento`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Agendamento implements AgendamentoProps {
  id: AgendamentoData['id'];
  clienteId: AgendamentoData['clienteId'];
  animalId: AgendamentoData['animalId'];
  funcionarioId: AgendamentoData['funcionarioId'];
  inicio: AgendamentoData['inicio'];
  fim: AgendamentoData['fim'];
  status: AgendamentoData['status'];
  observacoes: AgendamentoData['observacoes'];
  canceladoEm: AgendamentoData['canceladoEm'];
  motivoCancelamento: AgendamentoData['motivoCancelamento'];
  createdAt: AgendamentoData['createdAt'];
  updatedAt: AgendamentoData['updatedAt'];
  cliente?: Cliente;
  animal?: Animal;
  funcionario?: Funcionario | null;
  itens?: AgendamentoServico[];

  constructor(props: AgendamentoProps) {
    this.id = props.id;
    this.clienteId = props.clienteId;
    this.animalId = props.animalId;
    this.funcionarioId = props.funcionarioId;
    this.inicio = props.inicio;
    this.fim = props.fim;
    this.status = props.status;
    this.observacoes = props.observacoes;
    this.canceladoEm = props.canceladoEm;
    this.motivoCancelamento = props.motivoCancelamento;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.cliente = props.cliente;
    this.animal = props.animal;
    this.funcionario = props.funcionario;
    this.itens = props.itens;
  }
}
