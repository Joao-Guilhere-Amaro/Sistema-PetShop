import type { Clock } from "../../../../../domain/shared/clock";
import type { CategoriaProduto } from "../../domain/categoria-produto";
import { mesmoNome } from "../../domain/categoria-produto.validacao";
import { CategoriaProdutoNomeDuplicadoError } from "../../domain/errors";
import type {
  CategoriaProdutoAtualizacao,
  CategoriaProdutoCriacao,
  CategoriaProdutoFiltros,
  CategoriaProdutoPaginado,
  CategoriaProdutoRepository,
} from "../ports/categoria-produto-repository";

function escolher<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

/**
 * Repositório em memória dos testes de caso de uso de Categorias.
 *
 * Reproduz autoincremento, timestamps via `Clock`, unicidade do nome
 * (inclusive entre inativas), ordenação com desempate por `id` e paginação.
 */
export class CategoriaProdutoRepositorioEmMemoria
  implements CategoriaProdutoRepository
{
  private readonly categorias: CategoriaProduto[] = [];
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  async listar(
    filtros: CategoriaProdutoFiltros,
  ): Promise<CategoriaProdutoPaginado> {
    const filtrados = this.categorias
      .filter((categoria) => this.casaFiltros(categoria, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;
    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<CategoriaProduto | null> {
    return this.categorias.find((categoria) => categoria.id === id) ?? null;
  }

  async buscarPorNome(nome: string): Promise<CategoriaProduto | null> {
    return (
      this.categorias.find((categoria) => mesmoNome(categoria.nome, nome)) ??
      null
    );
  }

  async criar(dados: CategoriaProdutoCriacao): Promise<CategoriaProduto> {
    if (await this.buscarPorNome(dados.nome)) {
      throw new CategoriaProdutoNomeDuplicadoError(dados.nome);
    }

    const agora = this.clock.agora();
    const categoria: CategoriaProduto = {
      id: this.proximoId++,
      nome: dados.nome,
      descricao: dados.descricao,
      ativo: dados.ativo,
      createdAt: agora,
      updatedAt: agora,
    };

    this.categorias.push(categoria);
    return categoria;
  }

  async atualizar(
    id: number,
    dados: CategoriaProdutoAtualizacao,
  ): Promise<CategoriaProduto | null> {
    const indice = this.categorias.findIndex(
      (categoria) => categoria.id === id,
    );
    if (indice === -1) return null;

    const atual = this.categorias[indice];

    if (dados.nome !== undefined) {
      const existente = await this.buscarPorNome(dados.nome);
      if (existente && existente.id !== id) {
        throw new CategoriaProdutoNomeDuplicadoError(dados.nome);
      }
    }

    const alterado =
      (dados.nome !== undefined && dados.nome !== atual.nome) ||
      (dados.descricao !== undefined && dados.descricao !== atual.descricao) ||
      (dados.ativo !== undefined && dados.ativo !== atual.ativo);
    if (!alterado) return atual;

    const atualizado: CategoriaProduto = {
      ...atual,
      nome: escolher(dados.nome, atual.nome),
      descricao: escolher(dados.descricao, atual.descricao),
      ativo: escolher(dados.ativo, atual.ativo),
      updatedAt: this.clock.agora(),
    };
    this.categorias[indice] = atualizado;

    return atualizado;
  }

  private casaFiltros(
    categoria: CategoriaProduto,
    filtros: CategoriaProdutoFiltros,
  ): boolean {
    if (filtros.ativo !== undefined && categoria.ativo !== filtros.ativo) {
      return false;
    }
    if (filtros.busca !== undefined) {
      const termo = filtros.busca.toLocaleLowerCase("pt-BR");
      const casa = [categoria.nome, categoria.descricao ?? ""].some((valor) =>
        valor.toLocaleLowerCase("pt-BR").includes(termo),
      );
      if (!casa) return false;
    }
    return true;
  }

  private comparar(
    a: CategoriaProduto,
    b: CategoriaProduto,
    filtros: CategoriaProdutoFiltros,
  ): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;
    const resultado =
      filtros.ordenarPor === "createdAt"
        ? a.createdAt.getTime() - b.createdAt.getTime()
        : a.nome.localeCompare(b.nome, "pt-BR");

    if (resultado !== 0) return resultado * fator;
    return (a.id - b.id) * fator;
  }
}
