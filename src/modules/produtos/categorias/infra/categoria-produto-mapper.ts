import type { CategoriaProduto } from "../domain/categoria-produto";
import type { CategoriaProdutoCriacao } from "../application/ports/categoria-produto-repository";

/** Linha escalar de `CategoriaProduto` como sai do Prisma. */
export type CategoriaProdutoLinha = CategoriaProduto;

export function paraEntidade(linha: CategoriaProdutoLinha): CategoriaProduto {
  return linha;
}

/** Dados de criação no formato do `create`; `id`/datas ficam no banco. */
export function paraCriacao(dados: CategoriaProdutoCriacao) {
  return {
    nome: dados.nome,
    descricao: dados.descricao,
    ativo: dados.ativo,
  };
}

/** Dados de alteração no formato do `update`. */
export function paraAtualizacao(dados: Partial<CategoriaProduto>) {
  return dados;
}
