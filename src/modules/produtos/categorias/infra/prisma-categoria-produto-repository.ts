import {
  and,
  or,
  orderByField,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import { ehViolacaoDeUnicidade } from "../../../../infra/prisma/unicidade";
import type {
  CategoriaProdutoAtualizacao,
  CategoriaProdutoCriacao,
  CategoriaProdutoFiltros,
  CategoriaProdutoPaginado,
  CategoriaProdutoRepository,
} from "../application/ports/categoria-produto-repository";
import type { CategoriaProduto } from "../domain/categoria-produto";
import { CategoriaProdutoNomeDuplicadoError } from "../domain/errors";
import {
  paraAtualizacao,
  paraCriacao,
  paraEntidade,
} from "./categoria-produto-mapper";
import {
  dbPadrao,
  type CategoriaProdutoDatabase,
} from "./database";

const INDICE_NOME_UNICO = "CategoriaProduto_nome_key";

function literalParaIlike(valor: string): string {
  return valor.replace(/[\\%_]/g, (caractere) => `\\${caractere}`);
}

/**
 * Repositório Prisma do submódulo Categorias.
 *
 * `CategoriaProduto` não tem exclusão lógica: desativar é só `ativo = false`.
 * O nome é único em todo o catálogo (inclusive entre inativas); a violação do
 * índice `CategoriaProduto_nome_key` é traduzida para
 * `CategoriaProdutoNomeDuplicadoError` (409).
 */
export class PrismaCategoriaProdutoRepository
  implements CategoriaProdutoRepository
{
  constructor(
    private readonly db: CategoriaProdutoDatabase = dbPadrao,
  ) {}

  async listar(
    filtros: CategoriaProdutoFiltros,
  ): Promise<CategoriaProdutoPaginado> {
    const colecao = this.db.orm.public.CategoriaProduto.where((categoria) => {
      const condicoes: Condition[] = [];

      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;
        condicoes.push(
          or(categoria.nome.ilike(termo), categoria.descricao.ilike(termo)),
        );
      }
      if (filtros.ativo !== undefined) {
        condicoes.push(categoria.ativo.eq(filtros.ativo));
      }

      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
          "nome",
          "createdAt",
        ] as const),
        (categoria) =>
          filtros.ordem === "asc"
            ? categoria.id.asc()
            : categoria.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraEntidade), total };
  }

  async buscarPorId(id: number): Promise<CategoriaProduto | null> {
    const linha = await this.db.orm.public.CategoriaProduto.where((categoria) =>
      categoria.id.eq(id),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async buscarPorNome(nome: string): Promise<CategoriaProduto | null> {
    const linha = await this.db.orm.public.CategoriaProduto.where((categoria) =>
      categoria.nome.ilike(literalParaIlike(nome.trim())),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async criar(dados: CategoriaProdutoCriacao): Promise<CategoriaProduto> {
    try {
      const linha = await this.db.orm.public.CategoriaProduto.create(
        paraCriacao(dados),
      );
      return paraEntidade(linha);
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_NOME_UNICO)) {
        throw new CategoriaProdutoNomeDuplicadoError(dados.nome);
      }
      throw erro;
    }
  }

  async atualizar(
    id: number,
    dados: CategoriaProdutoAtualizacao,
  ): Promise<CategoriaProduto | null> {
    try {
      const linha = await this.db.orm.public.CategoriaProduto.where((categoria) =>
        categoria.id.eq(id),
      ).update(paraAtualizacao(dados));

      return linha ? paraEntidade(linha) : null;
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_NOME_UNICO)) {
        throw new CategoriaProdutoNomeDuplicadoError(dados.nome ?? "");
      }
      throw erro;
    }
  }
}
