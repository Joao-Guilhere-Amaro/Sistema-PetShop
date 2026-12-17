import { ValorInvalidoError } from "../../../../../domain/shared/errors";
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
} from "../../domain/produto.validacao";
import type {
  AtualizarProdutoInput,
  ProdutoSaida,
} from "../dto/produto.dto";
import { paraProdutoSaida } from "../dto/produto.dto";
import type {
  ProdutoAtualizacao,
  ProdutoRepository,
} from "../ports/produto-repository";
import { validarIdProduto, validarIdReferencia } from "../validacao";

/** `PATCH /produtos/:id`. */
export class AtualizarProduto {
  constructor(private readonly produtos: ProdutoRepository) {}

  async executar(
    id: number,
    input: AtualizarProdutoInput,
  ): Promise<ProdutoSaida> {
    validarIdProduto(id);

    const dados = this.normalizar(input);
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError("body");
    }

    if (dados.categoriaId !== undefined && dados.categoriaId !== null) {
      validarIdReferencia(dados.categoriaId, "categoriaId");
      const categoria = await this.produtos.buscarCategoria(dados.categoriaId);
      if (!categoria) throw new CategoriaProdutoNaoEncontradaError();
      if (!categoria.ativo) throw new CategoriaProdutoInativaError();
    }
    if (dados.fornecedorId !== undefined && dados.fornecedorId !== null) {
      validarIdReferencia(dados.fornecedorId, "fornecedorId");
      const fornecedor = await this.produtos.buscarFornecedor(
        dados.fornecedorId,
      );
      if (!fornecedor) {
        throw new FornecedorNaoEncontradoError(String(dados.fornecedorId));
      }
      if (!fornecedor.ativo) throw new FornecedorInativoError();
    }

    if (dados.sku !== undefined && dados.sku !== null) {
      const existente = await this.produtos.buscarPorSku(dados.sku);
      if (existente && existente.id !== id) {
        throw new ProdutoSkuDuplicadoError();
      }
    }
    if (dados.codigoBarras !== undefined && dados.codigoBarras !== null) {
      const existente = await this.produtos.buscarPorCodigoBarras(
        dados.codigoBarras,
      );
      if (existente && existente.id !== id) {
        throw new ProdutoCodigoBarrasDuplicadoError();
      }
    }

    const atualizado = await this.produtos.atualizar(id, dados);
    if (!atualizado) throw new ProdutoNaoEncontradoError(String(id));

    const produto = await this.produtos.buscarPorId(id);
    if (!produto) throw new ProdutoNaoEncontradoError(String(id));

    return paraProdutoSaida(produto);
  }

  private normalizar(input: AtualizarProdutoInput): ProdutoAtualizacao {
    const dados: ProdutoAtualizacao = {};

    if (input.nome !== undefined) dados.nome = normalizarNome(input.nome);
    if (input.descricao !== undefined) {
      dados.descricao = normalizarDescricao(input.descricao);
    }
    if (input.sku !== undefined) dados.sku = normalizarSku(input.sku);
    if (input.codigoBarras !== undefined) {
      dados.codigoBarras = normalizarCodigoBarras(input.codigoBarras);
    }
    if (input.precoCusto !== undefined) {
      dados.precoCusto = normalizarPreco(input.precoCusto, "precoCusto");
    }
    if (input.precoVenda !== undefined) {
      dados.precoVenda = normalizarPreco(input.precoVenda, "precoVenda");
    }
    if (input.estoqueMinimo !== undefined) {
      dados.estoqueMinimo = normalizarEstoqueMinimo(input.estoqueMinimo);
    }
    if (input.categoriaId !== undefined) {
      dados.categoriaId = input.categoriaId;
    }
    if (input.fornecedorId !== undefined) {
      dados.fornecedorId = input.fornecedorId;
    }

    return dados;
  }
}
