import type { Models } from '../../../../prisma/contract';

import type { Agendamento } from '../../servicos/domain/agendamento.entity';
import type { AnexoAnimal } from './anexo-animal.entity';
import type { Cliente } from './cliente.entity';

/**
 * Dados escalares do model Prisma `Animal`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type AnimalData = Pick<
  Models.public_Animal,
  | 'id'
  | 'nome'
  | 'especie'
  | 'raca'
  | 'sexo'
  | 'nascimento'
  | 'pesoKg'
  | 'castrado'
  | 'pelagem'
  | 'observacoes'
  | 'alerta'
  | 'clienteId'
  | 'ativo'
  | 'deletedAt'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Animal` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface AnimalRelacionamentos {
  /** N:1; alvo: `Cliente`. */
  cliente: Cliente;
  /** 1:N; alvo: `AnexoAnimal`. */
  anexos: AnexoAnimal[];
  /** 1:N; alvo: `Agendamento`. */
  agendamentos: Agendamento[];
}

export type AnimalProps = AnimalData & Partial<AnimalRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Animal`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Animal implements AnimalProps {
  id: AnimalData['id'];
  nome: AnimalData['nome'];
  especie: AnimalData['especie'];
  raca: AnimalData['raca'];
  sexo: AnimalData['sexo'];
  nascimento: AnimalData['nascimento'];
  pesoKg: AnimalData['pesoKg'];
  castrado: AnimalData['castrado'];
  pelagem: AnimalData['pelagem'];
  observacoes: AnimalData['observacoes'];
  alerta: AnimalData['alerta'];
  clienteId: AnimalData['clienteId'];
  ativo: AnimalData['ativo'];
  deletedAt: AnimalData['deletedAt'];
  createdAt: AnimalData['createdAt'];
  updatedAt: AnimalData['updatedAt'];
  cliente?: Cliente;
  anexos?: AnexoAnimal[];
  agendamentos?: Agendamento[];

  constructor(props: AnimalProps) {
    this.id = props.id;
    this.nome = props.nome;
    this.especie = props.especie;
    this.raca = props.raca;
    this.sexo = props.sexo;
    this.nascimento = props.nascimento;
    this.pesoKg = props.pesoKg;
    this.castrado = props.castrado;
    this.pelagem = props.pelagem;
    this.observacoes = props.observacoes;
    this.alerta = props.alerta;
    this.clienteId = props.clienteId;
    this.ativo = props.ativo;
    this.deletedAt = props.deletedAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.cliente = props.cliente;
    this.anexos = props.anexos;
    this.agendamentos = props.agendamentos;
  }
}
