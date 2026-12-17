import { CompraNaoEncontradaError } from "../../../../domain/compra/errors";
import { FornecedorInativoError } from "../../../../domain/fornecedor/errors";
import { FornecedorNaoEncontradoError } from "../../../../domain/fornecedor/errors";
import { ProdutoNaoEncontradoError } from "../../../../domain/produto/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import {
  calcularSubtotalItemCentavos,
  calcularValoresFinanceiros,
  validarEdicaoCompra,
  validarItensCompra,
  validarObservacoesCompra,
} from "../../domain/compra.validacao";
import type {
  AtualizarCompraInput,
  CompraSaida,
  ItemCompraInput,
} from "../dto/compra.dto";
import { paraCompraSaida } from "../dto/compra.dto";
import type {
  CompraAtualizacao,
  CompraRepository,
} from "../ports/compra-repository";
import type { ReferenciasDaCompraRepository } from "../ports/referencias-da-compra-repository";
import { validarIdPositivo } from "../validacao";

/**
 * `PATCH /compras/:id`.
 *
 * Só compra PENDENTE é editável. Depois do primeiro recebimento, itens e
 * valores financeiros ficam travados; fornecedor e observações continuam
 * editáveis enquanto a compra estiver PENDENTE (D4).
 */
export class AtualizarCompra {
  constructor(
    private readonly compras: CompraRepository,
    private readonly referencias: ReferenciasDaCompraRepository,
  ) {}

  async executar(
    id: number,
    input: AtualizarCompraInput,
  ): Promise<CompraSaida> {
    validarIdPositivo(id);
    if (!input || Object.keys(input).length === 0) {
      throw new ValorInvalidoError("body");
    }

    const alteraItens = input.itens !== undefined;
    const alteraValores =
      input.desconto !== undefined || input.acrescimo !== undefined;
    const bloqueiaPorRecebimento = alteraItens || alteraValores;

    const atual = await this.compras.buscarPorId(id);
    if (!atual) throw new CompraNaoEncontradaError(String(id));
    validarEdicaoCompra(atual, bloqueiaPorRecebimento);

    let fornecedorId: number | undefined;
    if (input.fornecedorId !== undefined) {
      validarIdPositivo(input.fornecedorId, "fornecedorId");
      const fornecedor = await this.referencias.buscarFornecedor(
        input.fornecedorId,
      );
      if (!fornecedor) {
        throw new FornecedorNaoEncontradoError(String(input.fornecedorId));
      }
      if (!fornecedor.ativo) throw new FornecedorInativoError();
      fornecedorId = input.fornecedorId;
    }

    let itensNormalizados: ReturnType<typeof validarItensCompra> | undefined;
    if (input.itens !== undefined) {
      if (!Array.isArray(input.itens) || input.itens.length === 0) {
        throw new ValorInvalidoError("itens");
      }
      const itensInput: ItemCompraInput[] = input.itens;
      const ids = [...new Set(itensInput.map((item) => item.produtoId))];
      for (const produtoId of ids) {
        validarIdPositivo(produtoId, "produtoId");
      }
      const produtos = await this.referencias.buscarProdutos(ids);
      const porId = new Map(produtos.map((produto) => [produto.id, produto]));
      for (const produtoId of ids) {
        if (!porId.has(produtoId)) {
          throw new ProdutoNaoEncontradoError(String(produtoId));
        }
      }
      itensNormalizados = validarItensCompra(itensInput, porId);
    }

    const observacoes =
      input.observacoes !== undefined
        ? validarObservacoesCompra(input.observacoes)
        : undefined;

    const atualizado = await this.compras.atualizar(id, (compra) => {
      validarEdicaoCompra(compra, bloqueiaPorRecebimento);

      const itensBase = itensNormalizados
        ? itensNormalizados.map((item) => ({
            subtotalCentavos: item.subtotalCentavos,
          }))
        : compra.itens.map((item) => ({
            subtotalCentavos: calcularSubtotalItemCentavos(
              item.quantidade,
              item.custoUnitario,
            ),
          }));

      const valores = calcularValoresFinanceiros(
        itensBase,
        input.desconto !== undefined ? input.desconto : compra.discountAmount,
        input.acrescimo !== undefined
          ? input.acrescimo
          : compra.additionAmount,
      );

      const dados: CompraAtualizacao = {};
      if (fornecedorId !== undefined) dados.fornecedorId = fornecedorId;
      if (observacoes !== undefined) dados.observacoes = observacoes;
      if (itensNormalizados !== undefined) dados.itens = itensNormalizados;
      if (bloqueiaPorRecebimento) {
        dados.desconto = valores.desconto;
        dados.acrescimo = valores.acrescimo;
        dados.valorTotal = valores.valorTotal;
      }
      return dados;
    });

    if (!atualizado) throw new CompraNaoEncontradaError(String(id));
    return paraCompraSaida(atualizado);
  }
}
