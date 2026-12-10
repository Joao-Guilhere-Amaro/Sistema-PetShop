import type { Models } from '../../../../prisma/contract';

import type { Agendamento } from '../../servicos/domain/agendamento.entity';
import type { Venda } from '../../vendas/domain/venda.entity';
import type { Animal } from './animal.entity';

/**
 * Dados escalares do model Prisma `Cliente`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ClienteData = Pick<
  Models.public_Cliente,
  | 'id'
  | 'nome'
  | 'cpfCnpj'
  | 'email'
  | 'telefone'
  | 'whatsapp'
  | 'logradouro'
  | 'numero'
  | 'complemento'
  | 'bairro'
  | 'cidade'
  | 'uf'
  | 'cep'
  | 'observacoes'
  | 'ativo'
  | 'deletedAt'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Cliente` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface ClienteRelacionamentos {
  /** 1:N; alvo: `Animal`. */
  animais: Animal[];
  /** 1:N; alvo: `Agendamento`. */
  agendamentos: Agendamento[];
  /** 1:N; alvo: `Venda`. */
  vendas: Venda[];
}

export type ClienteProps = ClienteData & Partial<ClienteRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Cliente`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Cliente implements ClienteProps {
  id: ClienteData['id'];
  nome: ClienteData['nome'];
  cpfCnpj: ClienteData['cpfCnpj'];
  email: ClienteData['email'];
  telefone: ClienteData['telefone'];
  whatsapp: ClienteData['whatsapp'];
  logradouro: ClienteData['logradouro'];
  numero: ClienteData['numero'];
  complemento: ClienteData['complemento'];
  bairro: ClienteData['bairro'];
  cidade: ClienteData['cidade'];
  uf: ClienteData['uf'];
  cep: ClienteData['cep'];
  observacoes: ClienteData['observacoes'];
  ativo: ClienteData['ativo'];
  deletedAt: ClienteData['deletedAt'];
  createdAt: ClienteData['createdAt'];
  updatedAt: ClienteData['updatedAt'];
  animais?: Animal[];
  agendamentos?: Agendamento[];
  vendas?: Venda[];

  constructor(props: ClienteProps) {
    this.id = props.id;
    this.nome = props.nome;
    this.cpfCnpj = props.cpfCnpj;
    this.email = props.email;
    this.telefone = props.telefone;
    this.whatsapp = props.whatsapp;
    this.logradouro = props.logradouro;
    this.numero = props.numero;
    this.complemento = props.complemento;
    this.bairro = props.bairro;
    this.cidade = props.cidade;
    this.uf = props.uf;
    this.cep = props.cep;
    this.observacoes = props.observacoes;
    this.ativo = props.ativo;
    this.deletedAt = props.deletedAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.animais = props.animais;
    this.agendamentos = props.agendamentos;
    this.vendas = props.vendas;
  }
}
