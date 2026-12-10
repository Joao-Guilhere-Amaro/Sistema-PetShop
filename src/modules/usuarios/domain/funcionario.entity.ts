import type { Models } from '../../../../prisma/contract';

import type { Agendamento } from '../../servicos/domain/agendamento.entity';
import type { Venda } from '../../vendas/domain/venda.entity';
import type { User } from './user.entity';

/**
 * Dados escalares do model Prisma `Funcionario`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type FuncionarioData = Pick<
  Models.public_Funcionario,
  | 'id'
  | 'nome'
  | 'cpf'
  | 'cargo'
  | 'telefone'
  | 'comissao'
  | 'admissao'
  | 'desligamento'
  | 'ativo'
  | 'userId'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Funcionario` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface FuncionarioRelacionamentos {
  /** N:1 anulável; alvo: `User`. */
  user: User | null;
  /** 1:N; alvo: `Agendamento`. */
  agendamentos: Agendamento[];
  /** 1:N; alvo: `Venda`. */
  vendas: Venda[];
}

export type FuncionarioProps = FuncionarioData & Partial<FuncionarioRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Funcionario`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Funcionario implements FuncionarioProps {
  id: FuncionarioData['id'];
  nome: FuncionarioData['nome'];
  cpf: FuncionarioData['cpf'];
  cargo: FuncionarioData['cargo'];
  telefone: FuncionarioData['telefone'];
  comissao: FuncionarioData['comissao'];
  admissao: FuncionarioData['admissao'];
  desligamento: FuncionarioData['desligamento'];
  ativo: FuncionarioData['ativo'];
  userId: FuncionarioData['userId'];
  createdAt: FuncionarioData['createdAt'];
  updatedAt: FuncionarioData['updatedAt'];
  user?: User | null;
  agendamentos?: Agendamento[];
  vendas?: Venda[];

  constructor(props: FuncionarioProps) {
    this.id = props.id;
    this.nome = props.nome;
    this.cpf = props.cpf;
    this.cargo = props.cargo;
    this.telefone = props.telefone;
    this.comissao = props.comissao;
    this.admissao = props.admissao;
    this.desligamento = props.desligamento;
    this.ativo = props.ativo;
    this.userId = props.userId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.user = props.user;
    this.agendamentos = props.agendamentos;
    this.vendas = props.vendas;
  }
}
