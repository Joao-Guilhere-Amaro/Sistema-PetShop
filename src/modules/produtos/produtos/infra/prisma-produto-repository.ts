import {
  and,
  or,
  orderByField,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import { ehViolacaoDeUnicidade } from "../../../../infra/prisma/unicidade";
import type {
  MovimentacaoFiltros,
  MovimentacaoPaginada,
  ProdutoAtualizacao,
  ProdutoCriacao,
  ProdutoFiltros,
  ProdutoPaginado,
  ProdutoRepository,
} from "../application/ports/produto-repository";
import { decimalParaEscalado, escaladoParaDecimal } from "../domain/decimal";
import {
  ProdutoCodigoBarrasDuplicadoError,
  ProdutoSkuDuplicadoError,
} from "../domain/errors";
import type {
  CategoriaResumo,
  FornecedorResumo,
  Produto,
  ProdutoComEstoque,
} from "../domain/produto";
import { dbPadrao, type ProdutoDatabase } from "./database";
import {
  paraAtualizacao,
  paraCriacao,
  paraEntidade,
  paraEntidadeMovimentacao,
} from "./produto-mapper";

const INDICE_SKU = "Produto_sku_key";
const INDICE_CODIGO_BARRAS = "Produto_codigoBarras_key";

/**
 * Repositório Prisma do submódulo Produtos.
 *
 * O saldo é derivado de `MovimentacaoEstoque` (nunca uma coluna) e é calculado
 * por agregação no banco. `Produto` não tem exclusão lógica; desativar só
 * troca `ativo`. A unicidade de SKU/código de barras é do banco e é traduzida
 * para os erros de domínio correspondentes.
 */
export class PrismaProdutoRepository implements ProdutoRepository {
  constructor(private readonly db: ProdutoDatabase = dbPadrao) {}

  async listar(filtros: ProdutoFiltros): Promise<ProdutoPaginado> {
    const colecao = this.db.orm.public.Produto.where((produto) => {
      const condicoes: Condition[] = [];

      if (filtros.ativo !== undefined) {
        condicoes.push(produto.ativo.eq(filtros.ativo));
      }
      if (filtros.categoriaId !== undefined) {
        condicoes.push(produto.categoriaId.eq(filtros.categoriaId));
      }
      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;
        condicoes.push(
          or(
            produto.nome.ilike(termo),
            produto.descricao.ilike(termo),
            produto.sku.ilike(termo),
            produto.codigoBarras.ilike(termo),
          ),
        );
      }

      return and(...condicoes);
    });

    if (filtros.estoque === undefined) {
      const { total } = await colecao.aggregate((agregado) => ({
        total: agregado.count(),
      }));

      const linhas = await colecao
        .orderBy([
          orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
            "nome",
            "precoVenda",
            "precoCusto",
            "createdAt",
          ] as const),
          (produto) =>
            filtros.ordem === "asc"
              ? produto.id.asc()
              : produto.id.desc(),
        ])
        .limit(filtros.limit)
        .offset((filtros.page - 1) * filtros.limit)
        .all();

      return { itens: await this.montarItens(linhas), total };
    }

    // O filtro por saldo exige o cálculo antes do recorte: busca os produtos
    // que casam os demais filtros, filtra pelo saldo e só então pagina.
    const linhas = await colecao
      .orderBy([
        orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
          "nome",
          "precoVenda",
          "precoCusto",
          "createdAt",
        ] as const),
        (produto) =>
          filtros.ordem === "asc" ? produto.id.asc() : produto.id.desc(),
      ])
      .all();
    const estoques = await this.estoquesPorProduto(
      linhas.map((produto) => produto.id),
    );
    const filtradas = linhas.filter((produto) =>
      this.casaFiltroEstoque(
        produto,
        filtros.estoque!,
        estoques.get(produto.id) ?? 0n,
      ),
    );
    const total = filtradas.length;
    const inicio = (filtros.page - 1) * filtros.limit;
    const pagina = filtradas.slice(inicio, inicio + filtros.limit);

    return {
      itens: await this.montarItens(pagina, estoques),
      total,
    };
  }

  async buscarPorId(id: number): Promise<ProdutoComEstoque | null> {
    const linha = await this.db.orm.public.Produto.where((produto) =>
      produto.id.eq(id),
    ).first();
    if (!linha) return null;

    const [item] = await this.montarItens([linha]);
    return item ?? null;
  }

  async buscarPorSku(sku: string): Promise<Produto | null> {
    const linha = await this.db.orm.public.Produto.where((produto) =>
      produto.sku.eq(sku),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async buscarPorCodigoBarras(codigoBarras: string): Promise<Produto | null> {
    const linha = await this.db.orm.public.Produto.where((produto) =>
      produto.codigoBarras.eq(codigoBarras),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async criar(dados: ProdutoCriacao): Promise<Produto> {
    try {
      const linha = await this.db.orm.public.Produto.create(
        paraCriacao(dados),
      );
      return paraEntidade(linha);
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_SKU)) {
        throw new ProdutoSkuDuplicadoError();
      }
      if (ehViolacaoDeUnicidade(erro, INDICE_CODIGO_BARRAS)) {
        throw new ProdutoCodigoBarrasDuplicadoError();
      }
      throw erro;
    }
  }

  async atualizar(
    id: number,
    dados: ProdutoAtualizacao,
  ): Promise<Produto | null> {
    try {
      const linha = await this.db.orm.public.Produto.where((produto) =>
        produto.id.eq(id),
      ).update(paraAtualizacao(dados));

      return linha ? paraEntidade(linha) : null;
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_SKU)) {
        throw new ProdutoSkuDuplicadoError();
      }
      if (ehViolacaoDeUnicidade(erro, INDICE_CODIGO_BARRAS)) {
        throw new ProdutoCodigoBarrasDuplicadoError();
      }
      throw erro;
    }
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Produto | null> {
    const atual = await this.db.orm.public.Produto.where((produto) =>
      produto.id.eq(id),
    ).first();
    if (!atual) return null;

    // Idempotente: repetir o estado atual não regrava `updatedAt`.
    if (atual.ativo === ativo) return paraEntidade(atual);

    const linha = await this.db.orm.public.Produto.where((produto) =>
      produto.id.eq(id),
    ).update({ ativo });

    return linha ? paraEntidade(linha) : null;
  }

  async buscarCategoria(id: number) {
    const linha = await this.db.orm.public.CategoriaProduto.where((categoria) =>
      categoria.id.eq(id),
    ).first();

    return linha ? { id: linha.id, ativo: linha.ativo } : null;
  }

  async buscarFornecedor(id: number) {
    const linha = await this.db.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.eq(id),
    ).first();

    return linha ? { id: linha.id, ativo: linha.ativo } : null;
  }

  async listarMovimentacoes(
    filtros: MovimentacaoFiltros,
  ): Promise<MovimentacaoPaginada> {
    const colecao = this.db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => {
        const condicoes: Condition[] = [
          movimentacao.produtoId.eq(filtros.produtoId),
        ];

        if (filtros.de !== undefined) {
          condicoes.push(movimentacao.dataHora.gte(filtros.de));
        }
        if (filtros.ate !== undefined) {
          condicoes.push(movimentacao.dataHora.lte(filtros.ate));
        }
        if (filtros.tipo !== undefined) {
          condicoes.push(movimentacao.tipo.eq(filtros.tipo));
        }

        return and(...condicoes);
      },
    );

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        (movimentacao) => movimentacao.dataHora.desc(),
        (movimentacao) => movimentacao.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraEntidadeMovimentacao), total };
  }

  private async montarItens(
    linhas: Produto[],
    estoques?: Map<number, bigint>,
  ): Promise<ProdutoComEstoque[]> {
    if (linhas.length === 0) return [];

    const categoriaIds = [
      ...new Set(
        linhas
          .map((produto) => produto.categoriaId)
          .filter((id): id is number => id !== null),
      ),
    ];
    const fornecedorIds = [
      ...new Set(
        linhas
          .map((produto) => produto.fornecedorId)
          .filter((id): id is number => id !== null),
      ),
    ];

    const categorias = new Map<number, CategoriaResumo>();
    if (categoriaIds.length > 0) {
      const linhasCategoria = await this.db.orm.public.CategoriaProduto.where(
        (categoria) => categoria.id.in(categoriaIds),
      ).all();
      for (const categoria of linhasCategoria) {
        categorias.set(categoria.id, {
          id: categoria.id,
          nome: categoria.nome,
          ativo: categoria.ativo,
        });
      }
    }

    const fornecedores = new Map<number, FornecedorResumo>();
    if (fornecedorIds.length > 0) {
      const linhasFornecedor = await this.db.orm.public.Fornecedor.where(
        (fornecedor) => fornecedor.id.in(fornecedorIds),
      ).all();
      for (const fornecedor of linhasFornecedor) {
        fornecedores.set(fornecedor.id, {
          id: fornecedor.id,
          razaoSocial: fornecedor.razaoSocial,
          nomeFantasia: fornecedor.nomeFantasia,
          ativo: fornecedor.ativo,
        });
      }
    }

    const mapaEstoques =
      estoques ??
      (await this.estoquesPorProduto(linhas.map((produto) => produto.id)));

    return linhas.map((produto) => ({
      ...produto,
      categoria:
        produto.categoriaId === null
          ? null
          : categorias.get(produto.categoriaId) ?? null,
      fornecedor:
        produto.fornecedorId === null
          ? null
          : fornecedores.get(produto.fornecedorId) ?? null,
      estoqueAtual: escaladoParaDecimal(
        mapaEstoques.get(produto.id) ?? 0n,
        3,
      ),
    }));
  }

  private async estoquesPorProduto(
    ids: number[],
  ): Promise<Map<number, bigint>> {
    const mapa = new Map<number, bigint>();
    if (ids.length === 0) return mapa;

    const agregados = await this.db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => movimentacao.produtoId.in(ids),
    )
      .groupBy("produtoId", "tipo")
      .aggregate((agregado) => ({
        quantidade: agregado.sum("quantidade"),
      }));

    for (const agregado of agregados) {
      const quantidade = agregado.quantidade;
      if (quantidade === null) continue;

      const valor = decimalParaEscalado(quantidade as string, 3);
      const sinal =
        agregado.tipo === "ENTRADA" || agregado.tipo === "AJUSTE_ENTRADA"
          ? 1n
          : -1n;
      mapa.set(
        agregado.produtoId,
        (mapa.get(agregado.produtoId) ?? 0n) + sinal * valor,
      );
    }

    return mapa;
  }

  private casaFiltroEstoque(
    produto: Produto,
    filtro: "COM_ESTOQUE" | "SEM_ESTOQUE" | "ABAIXO_MINIMO",
    saldo: bigint,
  ): boolean {
    switch (filtro) {
      case "COM_ESTOQUE":
        return saldo > 0n;
      case "SEM_ESTOQUE":
        return saldo <= 0n;
      case "ABAIXO_MINIMO":
        return (
          saldo <
          decimalParaEscalado(produto.estoqueMinimo as string, 3)
        );
    }
  }
}
