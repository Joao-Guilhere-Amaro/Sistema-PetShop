import type { Models } from '../../../../prisma/contract';

/**
 * Dados escalares do model Prisma `Funcionario`.
 *
 * Os tipos derivam do contrato Prisma e preservam os codecs: `admissao` e
 * `desligamento` são datas de calendário (`YYYY-MM-DD`) e `comissao` é decimal
 * como string — nunca `Date` nem `number`.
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
 * Entidade de domínio do módulo Funcionários.
 *
 * É uma projeção do model Prisma usada pela Application; as regras de negócio
 * vivem em `funcionario.validacao.ts`. As relações (`user`, `agendamentos`,
 * `vendas`) não são carregadas aqui: o vínculo com usuário pertence ao módulo
 * Usuários e a agenda fica para a implementação posterior do endpoint 6.
 */
export class Funcionario implements FuncionarioData {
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

  constructor(props: FuncionarioData) {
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
  }
}
