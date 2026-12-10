import type { Models } from '../../../../prisma/contract';

import type { LogAuditoria } from '../../auditoria/domain/log-auditoria.entity';
import type { Caixa } from '../../caixa/domain/caixa.entity';
import type { Compra } from '../../compras/domain/compra.entity';
import type { Estorno } from '../../pagamentos/domain/estorno.entity';
import type { MovimentacaoEstoque } from '../../produtos/domain/movimentacao-estoque.entity';
import type { Funcionario } from './funcionario.entity';

/**
 * Dados escalares do model Prisma `User`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type UserData = Pick<
  Models.public_User,
  'id' | 'email' | 'username' | 'name' | 'senhaHash' | 'papel' | 'ativo' | 'ultimoLogin' | 'createdAt' | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `User` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface UserRelacionamentos {
  /** 1:1 anulável; alvo: `Funcionario`. */
  funcionario: Funcionario | null;
  /** 1:N; alvo: `MovimentacaoEstoque`. */
  movimentacoesEstoque: MovimentacaoEstoque[];
  /** 1:N; alvo: `Compra`. */
  compras: Compra[];
  /** 1:N; alvo: `Caixa`. */
  caixas: Caixa[];
  /** 1:N; alvo: `Estorno`. */
  estornos: Estorno[];
  /** 1:N; alvo: `LogAuditoria`. */
  logsAuditoria: LogAuditoria[];
}

export type UserProps = UserData & Partial<UserRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `User`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class User implements UserProps {
  id: UserData['id'];
  email: UserData['email'];
  username: UserData['username'];
  name: UserData['name'];
  senhaHash: UserData['senhaHash'];
  papel: UserData['papel'];
  ativo: UserData['ativo'];
  ultimoLogin: UserData['ultimoLogin'];
  createdAt: UserData['createdAt'];
  updatedAt: UserData['updatedAt'];
  funcionario?: Funcionario | null;
  movimentacoesEstoque?: MovimentacaoEstoque[];
  compras?: Compra[];
  caixas?: Caixa[];
  estornos?: Estorno[];
  logsAuditoria?: LogAuditoria[];

  constructor(props: UserProps) {
    this.id = props.id;
    this.email = props.email;
    this.username = props.username;
    this.name = props.name;
    this.senhaHash = props.senhaHash;
    this.papel = props.papel;
    this.ativo = props.ativo;
    this.ultimoLogin = props.ultimoLogin;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.funcionario = props.funcionario;
    this.movimentacoesEstoque = props.movimentacoesEstoque;
    this.compras = props.compras;
    this.caixas = props.caixas;
    this.estornos = props.estornos;
    this.logsAuditoria = props.logsAuditoria;
  }
}
