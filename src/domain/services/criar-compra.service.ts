import { Compra } from "../compra/compra";
import { CompraSemItensError } from "../compra/errors";
import { ItemCompra } from "../compra/item-compra";
import { FornecedorNaoEncontradoError } from "../fornecedor/errors";
import type { CompraRepository } from "../ports/compra-repository";
import type { FornecedorRepository } from "../ports/fornecedor-repository";
import type { GeradorId } from "../ports/gerador-id";
import type { ProdutoRepository } from "../ports/produto-repository";
import { ProdutoNaoEncontradoError } from "../produto/errors";
import { Quantidade } from "../produto/quantidade";
import type { Clock } from "../shared/clock";
import { validarId } from "../shared/validacao";

export interface CriarCompraItemCommand {
  produtoId: string;
  quantidade: number;
  custoUnitario: number;
}

export interface CriarCompraCommand {
  fornecedorId: string;
  numero?: string | null;
  itens: readonly CriarCompraItemCommand[];
  desconto?: number;
  acrescimo?: number;
  observacoes?: string | null;
  usuarioId?: string | null;
}

/**
 * Cria a compra com fornecedor ativo, itens congelados e total calculado.
 * A geração das entradas de estoque no recebimento é Application; o domínio
 * fornece a origem identificável e as regras de status.
 */
export class CriarCompraService {
  constructor(
    private readonly fornecedores: FornecedorRepository,
    private readonly produtos: ProdutoRepository,
    private readonly compras: CompraRepository,
    private readonly geradorId: GeradorId,
    private readonly clock: Clock,
  ) {}

  async executar(command: CriarCompraCommand): Promise<Compra> {
    const fornecedorId = validarId(command.fornecedorId, "fornecedorId");
    const itensCommand = command.itens ?? [];
    if (itensCommand.length === 0) throw new CompraSemItensError();

    const fornecedor = await this.fornecedores.buscarPorId(fornecedorId);
    if (!fornecedor) {
      throw new FornecedorNaoEncontradoError(fornecedorId);
    }
    fornecedor.garantirAtivo();

    const itens: ItemCompra[] = [];
    for (const item of itensCommand) {
      const produtoId = validarId(item.produtoId, "produtoId");
      const produto = await this.produtos.buscarPorId(produtoId);
      if (!produto) throw new ProdutoNaoEncontradoError(produtoId);

      itens.push(
        ItemCompra.criar({
          produtoId,
          quantidade: Quantidade.criar(item.quantidade, produto.unidade),
          custoUnitario: item.custoUnitario,
        }),
      );
    }

    const compra = Compra.criar({
      id: this.geradorId.gerar(),
      fornecedorId,
      numero: command.numero,
      dataCompra: this.clock.agora(),
      itens,
      desconto: command.desconto,
      acrescimo: command.acrescimo,
      observacoes: command.observacoes,
      usuarioId: command.usuarioId,
    });

    await this.compras.salvar(compra);
    return compra;
  }
}
