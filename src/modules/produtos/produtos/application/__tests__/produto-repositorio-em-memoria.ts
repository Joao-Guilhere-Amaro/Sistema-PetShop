import type { Clock } from "../../../../../domain/shared/clock";
import type { TipoMovimentacaoEstoque } from "../../../domain/enums";
import {
  decimalParaEscalado,
  escaladoParaDecimal,
} from "../../domain/decimal";
import {
  ProdutoCodigoBarrasDuplicadoError,
  ProdutoSkuDuplicadoError,
} from "../../domain/errors";
import type {
  CategoriaResumo,
  FornecedorResumo,
  MovimentacaoEstoque,
  Produto,
  ProdutoComEstoque,
} from "../../domain/produto";
import type {
  MovimentacaoFiltros,
  MovimentacaoPaginada,
  ProdutoAtualizacao,
  ProdutoCriacao,
  ProdutoFiltros,
  ProdutoPaginado,
  ProdutoRepository,
} from "../ports/produto-repository";

export interface DadosMovimentacaoEmMemoria {
  produtoId: number;
  tipo: TipoMovimentacaoEstoque;
  quantidade: string;
  custoUnitario?: string | null;
  motivo?: string | null;
  observacoes?: string | null;
  dataHora?: Date;
  usuarioId?: number | null;
  compraId?: number | null;
  vendaId?: number | null;
}

function compararBig(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function escolher<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

/**
 * Repositório em memória dos testes de caso de uso de Produtos.
 *
 * Reproduz autoincremento, timestamps via `Clock`, unicidade de SKU/código de
 * barras, cálculo do saldo derivado, filtros (inclusive por estoque), ordenação
 * com desempate por `id`, paginação e movimentações.
 */
export class ProdutoRepositorioEmMemoria implements ProdutoRepository {
  private readonly produtos: Produto[] = [];
  private readonly movimentacoes: MovimentacaoEstoque[] = [];
  private readonly categorias = new Map<number, CategoriaResumo>();
  private readonly fornecedores = new Map<number, FornecedorResumo>();
  private proximoId = 1;
  private proximaMovimentacaoId = 1;

  constructor(private readonly clock: Clock) {}

  semearCategoria(id: number, nome = "Categoria", ativo = true): void {
    this.categorias.set(id, { id, nome, ativo });
  }

  semearFornecedor(
    id: number,
    ativo = true,
    razaoSocial = "Fornecedor Teste",
    nomeFantasia: string | null = null,
  ): void {
    this.fornecedores.set(id, {
      id,
      razaoSocial,
      nomeFantasia,
      ativo,
    });
  }

  semearMovimentacao(
    dados: DadosMovimentacaoEmMemoria,
  ): MovimentacaoEstoque {
    const agora = this.clock.agora();
    const movimentacao: MovimentacaoEstoque = {
      id: this.proximaMovimentacaoId++,
      produtoId: dados.produtoId,
      tipo: dados.tipo,
      quantidade: dados.quantidade as MovimentacaoEstoque["quantidade"],
      custoUnitario: (dados.custoUnitario ??
        null) as MovimentacaoEstoque["custoUnitario"],
      motivo: dados.motivo ?? null,
      observacoes: dados.observacoes ?? null,
      dataHora: dados.dataHora ?? agora,
      usuarioId: dados.usuarioId ?? null,
      compraId: dados.compraId ?? null,
      vendaId: dados.vendaId ?? null,
      createdAt: agora,
      updatedAt: agora,
    };

    this.movimentacoes.push(movimentacao);
    return movimentacao;
  }

  async listar(filtros: ProdutoFiltros): Promise<ProdutoPaginado> {
    const filtrados = this.produtos
      .filter((produto) => this.casaFiltros(produto, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));
    const inicio = (filtros.page - 1) * filtros.limit;

    return {
      itens: filtrados
        .slice(inicio, inicio + filtros.limit)
        .map((produto) => this.comEstoque(produto)),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<ProdutoComEstoque | null> {
    const produto = this.produtos.find((atual) => atual.id === id);
    return produto ? this.comEstoque(produto) : null;
  }

  async buscarPorSku(sku: string): Promise<Produto | null> {
    return this.produtos.find((produto) => produto.sku === sku) ?? null;
  }

  async buscarPorCodigoBarras(codigoBarras: string): Promise<Produto | null> {
    return (
      this.produtos.find(
        (produto) => produto.codigoBarras === codigoBarras,
      ) ?? null
    );
  }

  async criar(dados: ProdutoCriacao): Promise<Produto> {
    this.garantirUnicos(dados.sku, dados.codigoBarras, null);

    const agora = this.clock.agora();
    const produto: Produto = {
      id: this.proximoId++,
      nome: dados.nome,
      descricao: dados.descricao,
      sku: dados.sku,
      codigoBarras: dados.codigoBarras,
      unidade: dados.unidade,
      precoCusto: dados.precoCusto as Produto["precoCusto"],
      precoVenda: dados.precoVenda as Produto["precoVenda"],
      estoqueMinimo: dados.estoqueMinimo as Produto["estoqueMinimo"],
      ativo: dados.ativo,
      categoriaId: dados.categoriaId,
      fornecedorId: dados.fornecedorId,
      createdAt: agora,
      updatedAt: agora,
    };

    this.produtos.push(produto);
    return produto;
  }

  async atualizar(
    id: number,
    dados: ProdutoAtualizacao,
  ): Promise<Produto | null> {
    const indice = this.produtos.findIndex((produto) => produto.id === id);
    if (indice === -1) return null;

    const atual = this.produtos[indice];

    if (dados.sku !== undefined) {
      this.garantirUnicos(dados.sku, undefined, id);
    }
    if (dados.codigoBarras !== undefined) {
      this.garantirUnicos(undefined, dados.codigoBarras, id);
    }

    const alterado = Object.keys(dados).some((chave) => {
      const campo = chave as keyof ProdutoAtualizacao;
      return dados[campo] !== atual[campo as keyof Produto];
    });
    if (!alterado) return atual;

    const atualizado = {
      ...atual,
      nome: escolher(dados.nome, atual.nome),
      descricao: escolher(dados.descricao, atual.descricao),
      sku: escolher(dados.sku, atual.sku),
      codigoBarras: escolher(dados.codigoBarras, atual.codigoBarras),
      precoCusto: escolher(dados.precoCusto, atual.precoCusto as string),
      precoVenda: escolher(dados.precoVenda, atual.precoVenda as string),
      estoqueMinimo: escolher(dados.estoqueMinimo, atual.estoqueMinimo as string),
      categoriaId: escolher(dados.categoriaId, atual.categoriaId),
      fornecedorId: escolher(dados.fornecedorId, atual.fornecedorId),
      updatedAt: this.clock.agora(),
    } as Produto;

    this.produtos[indice] = atualizado;
    return atualizado;
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Produto | null> {
    const indice = this.produtos.findIndex((produto) => produto.id === id);
    if (indice === -1) return null;

    const atual = this.produtos[indice];
    if (atual.ativo === ativo) return atual;

    const atualizado: Produto = {
      ...atual,
      ativo,
      updatedAt: this.clock.agora(),
    };
    this.produtos[indice] = atualizado;
    return atualizado;
  }

  async buscarCategoria(id: number) {
    const categoria = this.categorias.get(id);
    return categoria ? { id: categoria.id, ativo: categoria.ativo } : null;
  }

  async buscarFornecedor(id: number) {
    const fornecedor = this.fornecedores.get(id);
    return fornecedor
      ? { id: fornecedor.id, ativo: fornecedor.ativo }
      : null;
  }

  async listarMovimentacoes(
    filtros: MovimentacaoFiltros,
  ): Promise<MovimentacaoPaginada> {
    const filtradas = this.movimentacoes
      .filter((movimentacao) => {
        if (movimentacao.produtoId !== filtros.produtoId) return false;
        if (filtros.tipo !== undefined && movimentacao.tipo !== filtros.tipo) {
          return false;
        }
        if (
          filtros.de !== undefined &&
          movimentacao.dataHora.getTime() < filtros.de.getTime()
        ) {
          return false;
        }
        if (
          filtros.ate !== undefined &&
          movimentacao.dataHora.getTime() > filtros.ate.getTime()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const porData = b.dataHora.getTime() - a.dataHora.getTime();
        return porData !== 0 ? porData : b.id - a.id;
      });

    const inicio = (filtros.page - 1) * filtros.limit;
    return {
      itens: filtradas.slice(inicio, inicio + filtros.limit),
      total: filtradas.length,
    };
  }

  private garantirUnicos(
    sku: string | null | undefined,
    codigoBarras: string | null | undefined,
    ignorarId: number | null,
  ): void {
    if (
      sku !== undefined &&
      sku !== null &&
      this.produtos.some(
        (produto) => produto.id !== ignorarId && produto.sku === sku,
      )
    ) {
      throw new ProdutoSkuDuplicadoError();
    }
    if (
      codigoBarras !== undefined &&
      codigoBarras !== null &&
      this.produtos.some(
        (produto) =>
          produto.id !== ignorarId &&
          produto.codigoBarras === codigoBarras,
      )
    ) {
      throw new ProdutoCodigoBarrasDuplicadoError();
    }
  }

  private casaFiltros(produto: Produto, filtros: ProdutoFiltros): boolean {
    if (filtros.ativo !== undefined && produto.ativo !== filtros.ativo) {
      return false;
    }
    if (
      filtros.categoriaId !== undefined &&
      produto.categoriaId !== filtros.categoriaId
    ) {
      return false;
    }
    if (filtros.busca !== undefined) {
      const termo = filtros.busca.toLocaleLowerCase("pt-BR");
      const casa = [
        produto.nome,
        produto.descricao ?? "",
        produto.sku ?? "",
        produto.codigoBarras ?? "",
      ].some((valor) =>
        valor.toLocaleLowerCase("pt-BR").includes(termo),
      );
      if (!casa) return false;
    }
    if (filtros.estoque !== undefined) {
      const saldo = this.estoqueEscalado(produto.id);
      if (filtros.estoque === "COM_ESTOQUE" && saldo <= 0n) return false;
      if (filtros.estoque === "SEM_ESTOQUE" && saldo > 0n) return false;
      if (filtros.estoque === "ABAIXO_MINIMO") {
        const minimo = decimalParaEscalado(produto.estoqueMinimo as string, 3);
        if (saldo >= minimo) return false;
      }
    }
    return true;
  }

  private comparar(
    a: Produto,
    b: Produto,
    filtros: ProdutoFiltros,
  ): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;
    const resultado = (() => {
      switch (filtros.ordenarPor) {
        case "precoVenda":
          return compararBig(
            decimalParaEscalado(a.precoVenda as string, 2),
            decimalParaEscalado(b.precoVenda as string, 2),
          );
        case "precoCusto":
          return compararBig(
            decimalParaEscalado(a.precoCusto as string, 2),
            decimalParaEscalado(b.precoCusto as string, 2),
          );
        case "createdAt":
          return a.createdAt.getTime() - b.createdAt.getTime();
        default:
          return a.nome.localeCompare(b.nome, "pt-BR");
      }
    })();

    if (resultado !== 0) return resultado * fator;
    return (a.id - b.id) * fator;
  }

  private estoqueEscalado(produtoId: number): bigint {
    let total = 0n;

    for (const movimentacao of this.movimentacoes) {
      if (movimentacao.produtoId !== produtoId) continue;
      const quantidade = decimalParaEscalado(
        movimentacao.quantidade as string,
        3,
      );
      if (
        movimentacao.tipo === "ENTRADA" ||
        movimentacao.tipo === "AJUSTE_ENTRADA"
      ) {
        total += quantidade;
      } else {
        total -= quantidade;
      }
    }

    return total;
  }

  private comEstoque(produto: Produto): ProdutoComEstoque {
    const categoria =
      produto.categoriaId === null
        ? null
        : this.categorias.get(produto.categoriaId) ?? null;
    const fornecedor =
      produto.fornecedorId === null
        ? null
        : this.fornecedores.get(produto.fornecedorId) ?? null;

    return {
      ...produto,
      categoria: categoria ? { ...categoria } : null,
      fornecedor: fornecedor ? { ...fornecedor } : null,
      estoqueAtual: escaladoParaDecimal(
        this.estoqueEscalado(produto.id),
        3,
      ),
    };
  }
}
