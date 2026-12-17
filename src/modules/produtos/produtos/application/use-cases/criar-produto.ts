import {
  CategoriaProdutoInativaError,
  CategoriaProdutoNaoEncontradaError,
} from "../../../categorias/domain/errors";
import {
  FornecedorInativoError,
  FornecedorNaoEncontradoError,
} from "../../../../../domain/fornecedor/errors";
import {
  ProdutoCodigoBarrasDuplicadoError,
  ProdutoNaoEncontradoError,
  ProdutoSkuDuplicadoError,
} from "../../domain/errors";
import {
  normalizarCodigoBarras,
  normalizarDescricao,
  normalizarEstoqueMinimo,
  normalizarNome,
  normalizarPreco,
  normalizarSku,
  normalizarUnidade,
} from "../../domain/produto.validacao";
import type {
  CriarProdutoInput,
  ProdutoSaida,
} from "../dto/produto.dto";
import { paraProdutoSaida } from "../dto/produto.dto";
import type {
  ProdutoCriacao,
  ProdutoRepository,
} from "../ports/produto-repository";
import { validarIdReferencia } from "../validacao";

/** `POST /produtos`. */
export class CriarProduto {
  constructor(private readonly produtos: ProdutoRepository) {}

  async executar(input: CriarProdutoInput): Promise<ProdutoSaida> {
    const nome = normalizarNome(input.nome);
    const descricao = normalizarDescricao(input.descricao);
    const sku = normalizarSku(input.sku);
    const codigoBarras = normalizarCodigoBarras(input.codigoBarras);
    const unidade = normalizarUnidade(input.unidade);
    const precoCusto = normalizarPreco(input.precoCusto, "precoCusto");
    const precoVenda = normalizarPreco(input.precoVenda, "precoVenda");
    const estoqueMinimo =
      input.estoqueMinimo === undefined
        ? "0.000"
        : normalizarEstoqueMinimo(input.estoqueMinimo);

    const categoriaId = input.categoriaId ?? null;
    const fornecedorId = input.fornecedorId ?? null;

    if (categoriaId !== null) {
      validarIdReferencia(categoriaId, "categoriaId");
      const categoria = await this.produtos.buscarCategoria(categoriaId);
      if (!categoria) throw new CategoriaProdutoNaoEncontradaError();
      if (!categoria.ativo) throw new CategoriaProdutoInativaError();
    }
    if (fornecedorId !== null) {
      validarIdReferencia(fornecedorId, "fornecedorId");
      const fornecedor = await this.produtos.buscarFornecedor(fornecedorId);
      if (!fornecedor) throw new FornecedorNaoEncontradoError(String(fornecedorId));
      if (!fornecedor.ativo) throw new FornecedorInativoError();
    }

    if (sku !== null) {
      const existente = await this.produtos.buscarPorSku(sku);
      if (existente) throw new ProdutoSkuDuplicadoError();
    }
    if (codigoBarras !== null) {
      const existente = await this.produtos.buscarPorCodigoBarras(codigoBarras);
      if (existente) throw new ProdutoCodigoBarrasDuplicadoError();
    }

    const dados: ProdutoCriacao = {
      nome,
      descricao,
      sku,
      codigoBarras,
      unidade,
      precoCusto,
      precoVenda,
      estoqueMinimo,
      ativo: true,
      categoriaId,
      fornecedorId,
    };

    const criado = await this.produtos.criar(dados);
    const produto = await this.produtos.buscarPorId(criado.id);
    if (!produto) throw new ProdutoNaoEncontradoError(String(criado.id));

    return paraProdutoSaida(produto);
  }
}
