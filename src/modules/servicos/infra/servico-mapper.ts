import type { ServicoCriacao } from "../application/ports/servico-repository";
import { Servico } from "../domain/servico.entity";
import type { ServicoData } from "../domain/servico.entity";

/** Linha escalar de `Servico` como sai do Prisma. */
export type ServicoLinha = ServicoData;

/** Converte a linha do banco na entidade do módulo. */
export function paraEntidade(linha: ServicoLinha): Servico {
  return new Servico(linha);
}

/** Dados de criação no formato do `create`; `id`/datas ficam no banco. */
export function paraCriacao(dados: ServicoCriacao) {
  return {
    nome: dados.nome,
    descricao: dados.descricao,
    preco: dados.preco as ServicoData["preco"],
    duracaoMinutos: dados.duracaoMinutos,
    ativo: dados.ativo,
  };
}

/**
 * Campos mutáveis da entidade para o `update`.
 *
 * `createdAt` não muda aqui; `updatedAt` vem da entidade para o retorno
 * refletir o momento validado no domain.
 */
export function paraAtualizacao(servico: Servico) {
  return {
    nome: servico.nome,
    descricao: servico.descricao,
    preco: servico.preco,
    duracaoMinutos: servico.duracaoMinutos,
    ativo: servico.ativo,
    updatedAt: servico.updatedAt,
  };
}
