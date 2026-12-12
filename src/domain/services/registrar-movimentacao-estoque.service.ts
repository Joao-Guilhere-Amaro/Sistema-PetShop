import { MovimentacaoEstoque } from "../estoque/movimentacao-estoque";
import type { OrigemMovimentacao } from "../estoque/origem-movimentacao";
import type { TipoMovimentacaoEstoque } from "../estoque/tipo-movimentacao-estoque";
import { Quantidade } from "../produto/quantidade";
import { ProdutoNaoEncontradoError } from "../produto/errors";
import type { MovimentacaoEstoqueRepository } from "../ports/movimentacao-estoque-repository";
import type { ProdutoRepository } from "../ports/produto-repository";
import type { GeradorId } from "../ports/gerador-id";
import type { Clock } from "../shared/clock";
import { validarId } from "../shared/validacao";

export interface RegistrarMovimentacaoEstoqueCommand {
  produtoId: string;
  tipo: TipoMovimentacaoEstoque;
  quantidade: number;
  origem: OrigemMovimentacao;
  custoUnitario?: number | null;
  observacoes?: string | null;
  usuarioId?: string | null;
}

/**
 * Cria a movimentação com a unidade do produto e uma origem identificável.
 * Saldo atual, concorrência e transação são responsabilidade da Application.
 */
export class RegistrarMovimentacaoEstoqueService {
  constructor(
    private readonly produtos: ProdutoRepository,
    private readonly movimentacoes: MovimentacaoEstoqueRepository,
    private readonly geradorId: GeradorId,
    private readonly clock: Clock,
  ) {}

  async executar(
    command: RegistrarMovimentacaoEstoqueCommand,
  ): Promise<MovimentacaoEstoque> {
    const produtoId = validarId(command.produtoId, "produtoId");
    const produto = await this.produtos.buscarPorId(produtoId);
    if (!produto) throw new ProdutoNaoEncontradoError(produtoId);

    const movimentacao = MovimentacaoEstoque.criar({
      id: this.geradorId.gerar(),
      produtoId,
      tipo: command.tipo,
      quantidade: Quantidade.criar(command.quantidade, produto.unidade),
      origem: command.origem,
      custoUnitario: command.custoUnitario,
      observacoes: command.observacoes,
      usuarioId: command.usuarioId,
      dataHora: this.clock.agora(),
    });

    await this.movimentacoes.salvar(movimentacao);
    return movimentacao;
  }
}
