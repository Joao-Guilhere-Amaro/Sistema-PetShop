import type { Models } from '../../../../prisma/contract';

import { ValorInvalidoError } from '../../../domain/shared/errors';
import type { ItemVenda } from '../../vendas/domain/item-venda.entity';
import type { AgendamentoServico } from './agendamento-servico.entity';
import type { ServicoDadosAtualizacao } from './servico.types';
import {
  normalizarDescricao,
  normalizarDuracao,
  normalizarNome,
  normalizarPreco,
} from './servico-validacao';

/**
 * Dados escalares do model Prisma `Servico`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ServicoData = Pick<
  Models.public_Servico,
  'id' | 'nome' | 'descricao' | 'preco' | 'duracaoMinutos' | 'ativo' | 'createdAt' | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Servico` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface ServicoRelacionamentos {
  /** 1:N; alvo: `AgendamentoServico`. */
  itens: AgendamentoServico[];
  /** 1:N; alvo: `ItemVenda`. */
  itensVenda: ItemVenda[];
}

export type ServicoProps = ServicoData & Partial<ServicoRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Servico`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 *
 * Comportamento do módulo (Fase 2): atualização parcial e ativação/inativação.
 * O agregado clássico (`src/domain/servico/`) é preservado e continua
 * atendendo os serviços de domínio.
 */
export class Servico implements ServicoProps {
  id: ServicoData['id'];
  nome: ServicoData['nome'];
  descricao: ServicoData['descricao'];
  preco: ServicoData['preco'];
  duracaoMinutos: ServicoData['duracaoMinutos'];
  ativo: ServicoData['ativo'];
  createdAt: ServicoData['createdAt'];
  updatedAt: ServicoData['updatedAt'];
  itens?: AgendamentoServico[];
  itensVenda?: ItemVenda[];

  constructor(props: ServicoProps) {
    this.id = props.id;
    this.nome = props.nome;
    this.descricao = props.descricao;
    this.preco = props.preco;
    this.duracaoMinutos = props.duracaoMinutos;
    this.ativo = props.ativo;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.itens = props.itens;
    this.itensVenda = props.itensVenda;
  }

  /**
   * Aplica um PATCH parcial: valida e normaliza só os campos presentes.
   *
   * Alterar o preço aqui **não** toca em `AgendamentoServico` nem em
   * `ItemVenda`: o valor historicamente praticado fica congelado no snapshot
   * dessas tabelas.
   */
  atualizar(dados: ServicoDadosAtualizacao, agora: Date): void {
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError('body');
    }

    if (dados.nome !== undefined) this.nome = normalizarNome(dados.nome);
    if (dados.descricao !== undefined) {
      this.descricao = normalizarDescricao(dados.descricao);
    }
    if (dados.preco !== undefined) {
      this.preco = normalizarPreco(dados.preco) as ServicoData['preco'];
    }
    if (dados.duracaoMinutos !== undefined) {
      this.duracaoMinutos = normalizarDuracao(dados.duracaoMinutos);
    }

    this.updatedAt = agora;
  }

  /** Ativa/inativa. Devolve `false` quando o estado já é o pedido. */
  alterarStatus(ativo: boolean, agora: Date): boolean {
    if (this.ativo === ativo) return false;

    this.ativo = ativo;
    this.updatedAt = agora;
    return true;
  }
}
