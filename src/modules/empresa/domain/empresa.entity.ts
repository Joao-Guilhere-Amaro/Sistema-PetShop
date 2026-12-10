import type { Models } from '../../../../prisma/contract';

/**
 * Dados escalares do model Prisma `Empresa`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type EmpresaData = Pick<
  Models.public_Empresa,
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
  | 'createdAt'
  | 'updatedAt'
>;

export type EmpresaProps = EmpresaData;

/**
 * Entidade de domínio correspondente ao model Prisma `Empresa`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 */
export class Empresa implements EmpresaProps {
  id: EmpresaData['id'];
  razaoSocial: EmpresaData['razaoSocial'];
  nomeFantasia: EmpresaData['nomeFantasia'];
  cnpj: EmpresaData['cnpj'];
  inscricaoEstadual: EmpresaData['inscricaoEstadual'];
  email: EmpresaData['email'];
  telefone: EmpresaData['telefone'];
  logradouro: EmpresaData['logradouro'];
  numero: EmpresaData['numero'];
  complemento: EmpresaData['complemento'];
  bairro: EmpresaData['bairro'];
  cidade: EmpresaData['cidade'];
  uf: EmpresaData['uf'];
  cep: EmpresaData['cep'];
  createdAt: EmpresaData['createdAt'];
  updatedAt: EmpresaData['updatedAt'];

  constructor(props: EmpresaProps) {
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
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
