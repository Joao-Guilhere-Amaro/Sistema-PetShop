import type { Models } from '../../../../prisma/contract';

import type { Compra } from '../../compras/domain/compra.entity';
import type { Despesa } from '../../despesas/domain/despesa.entity';
import type { Produto } from './produto.entity';

/**
 * Dados escalares do model Prisma `Fornecedor`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type FornecedorData = Pick<
  Models.public_Fornecedor,
  | 'id'
  | 'razaoSocial'
  | 'nomeFantasia'
  | 'cnpj'
  | 'inscricaoEstadual'
  | 'email'
  | 'telefone'
  | 'logradouro'
  | 'numero'
  | 'complemento'
  | 'bairro'
  | 'cidade'
  | 'uf'
  | 'cep'
  | 'observacoes'
  | 'ativo'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Fornecedor` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface FornecedorRelacionamentos {
  /** 1:N; alvo: `Produto`. */
  produtos: Produto[];
  /** 1:N; alvo: `Compra`. */
  compras: Compra[];
  /** 1:N; alvo: `Despesa`. */
  despesas: Despesa[];
}

export type FornecedorProps = FornecedorData & Partial<FornecedorRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Fornecedor`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Fornecedor implements FornecedorProps {
  id: FornecedorData['id'];
  razaoSocial: FornecedorData['razaoSocial'];
  nomeFantasia: FornecedorData['nomeFantasia'];
  cnpj: FornecedorData['cnpj'];
  inscricaoEstadual: FornecedorData['inscricaoEstadual'];
  email: FornecedorData['email'];
  telefone: FornecedorData['telefone'];
  logradouro: FornecedorData['logradouro'];
  numero: FornecedorData['numero'];
  complemento: FornecedorData['complemento'];
  bairro: FornecedorData['bairro'];
  cidade: FornecedorData['cidade'];
  uf: FornecedorData['uf'];
  cep: FornecedorData['cep'];
  observacoes: FornecedorData['observacoes'];
  ativo: FornecedorData['ativo'];
  createdAt: FornecedorData['createdAt'];
  updatedAt: FornecedorData['updatedAt'];
  produtos?: Produto[];
  compras?: Compra[];
  despesas?: Despesa[];

  constructor(props: FornecedorProps) {
    this.id = props.id;
    this.razaoSocial = props.razaoSocial;
    this.nomeFantasia = props.nomeFantasia;
    this.cnpj = props.cnpj;
    this.inscricaoEstadual = props.inscricaoEstadual;
    this.email = props.email;
    this.telefone = props.telefone;
    this.logradouro = props.logradouro;
    this.numero = props.numero;
    this.complemento = props.complemento;
    this.bairro = props.bairro;
    this.cidade = props.cidade;
    this.uf = props.uf;
    this.cep = props.cep;
    this.observacoes = props.observacoes;
    this.ativo = props.ativo;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.produtos = props.produtos;
    this.compras = props.compras;
    this.despesas = props.despesas;
  }
}
