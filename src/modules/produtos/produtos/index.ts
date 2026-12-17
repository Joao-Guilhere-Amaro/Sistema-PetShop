import type { ProdutoRepository } from "./application/ports/produto-repository";
import { AlterarStatusProduto } from "./application/use-cases/alterar-status-produto";
import { AtualizarProduto } from "./application/use-cases/atualizar-produto";
import { BuscarProduto } from "./application/use-cases/buscar-produto";
import { CriarProduto } from "./application/use-cases/criar-produto";
import { ListarMovimentacoesProduto } from "./application/use-cases/listar-movimentacoes-produto";
import { ListarProdutos } from "./application/use-cases/listar-produtos";
import { ProdutoController } from "./http/produto.controller";
import { criarProdutoRouter } from "./http/produto.routes";
import { PrismaProdutoRepository } from "./infra/prisma-produto-repository";

export { tratarErrosDeProduto } from "./http/produto-error-handler";

/**
 * Composition root do submódulo Produtos.
 *
 * Monta o repositório Prisma, os casos de uso, o controller e o router. O
 * `src/index.ts` registra o router em `/api/v1/produtos` e o middleware de erro
 * depois dele. Os testes injetam um repositório em memória.
 */
export function criarModuloProdutos(
  produtos: ProdutoRepository = new PrismaProdutoRepository(),
) {
  const controller = new ProdutoController(
    new ListarProdutos(produtos),
    new BuscarProduto(produtos),
    new CriarProduto(produtos),
    new AtualizarProduto(produtos),
    new AlterarStatusProduto(produtos),
    new ListarMovimentacoesProduto(produtos),
  );

  return {
    router: criarProdutoRouter(controller),
    controller,
  };
}
