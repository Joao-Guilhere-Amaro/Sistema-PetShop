import { CompraSemItensError } from "../../../../domain/compra/errors";
import { FornecedorInativoError } from "../../../../domain/fornecedor/errors";
import { FornecedorNaoEncontradoError } from "../../../../domain/fornecedor/errors";
import { ProdutoNaoEncontradoError } from "../../../../domain/produto/errors";
import type { Clock } from "../../../../domain/shared/clock";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import {
  calcularValoresFinanceiros,
  validarItensCompra,
  validarNumeroCompra,
  validarObservacoesCompra,
} from "../../domain/compra.validacao";
import type { CompraSaida, CriarCompraInput } from "../dto/compra.dto";
import { paraCompraSaida } from "../dto/compra.dto";
import { montarIdempotencia } from "../idempotencia";
import type {
  CompraCriacao,
  CompraRepository,
} from "../ports/compra-repository";
import type { ReferenciasDaCompraRepository } from "../ports/referencias-da-compra-repository";
import { validarIdPositivo } from "../validacao";

export interface ContextoDoAtor {
  usuarioId: number;
  chaveIdempotencia?: string;
}

/**
 * `POST /compras`.
 *
 * Fornecedor ativo, produtos existentes e ativos, itens com unidade congelada,
 * totais calculados no servidor e compra sempre PENDENTE.
 */
export class CriarCompra {
  constructor(
    private readonly compras: CompraRepository,
    private readonly referencias: ReferenciasDaCompraRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    input: CriarCompraInput,
    contexto: ContextoDoAtor,
  ): Promise<CompraSaida> {
    validarIdPositivo(input.fornecedorId, "fornecedorId");
    if (!Number.isInteger(contexto.usuarioId) || contexto.usuarioId < 1) {
      throw new ValorInvalidoError("usuarioId");
    }
    if (!Array.isArray(input.itens) || input.itens.length === 0) {
      throw new CompraSemItensError();
    }

    const numero = validarNumeroCompra(input.numero);
    const observacoes = validarObservacoesCompra(input.observacoes);

    const fornecedor = await this.referencias.buscarFornecedor(
      input.fornecedorId,
    );
    if (!fornecedor) {
      throw new FornecedorNaoEncontradoError(String(input.fornecedorId));
    }
    if (!fornecedor.ativo) throw new FornecedorInativoError();

    const ids = [...new Set(input.itens.map((item) => item.produtoId))];
    for (const id of ids) validarIdPositivo(id, "produtoId");
    const produtos = await this.referencias.buscarProdutos(ids);
    const porId = new Map(produtos.map((produto) => [produto.id, produto]));
    for (const id of ids) {
      if (!porId.has(id)) throw new ProdutoNaoEncontradoError(String(id));
    }

    const itens = validarItensCompra(input.itens, porId);
    const valores = calcularValoresFinanceiros(
      itens,
      input.desconto,
      input.acrescimo,
    );

    const dados: CompraCriacao = {
      fornecedorId: input.fornecedorId,
      numero,
      dataCompra: this.clock.agora(),
      usuarioId: contexto.usuarioId,
      desconto: valores.desconto,
      acrescimo: valores.acrescimo,
      valorTotal: valores.valorTotal,
      observacoes,
      itens,
    };

    const idempotencia = montarIdempotencia(
      contexto.chaveIdempotencia,
      "criar-compra",
      "compras",
      input,
    );

    return this.compras.criar(dados, paraCompraSaida, idempotencia);
  }
}
