import type { CategoriaProdutoRepository } from "./application/ports/categoria-produto-repository";
import { AtualizarCategoriaProduto } from "./application/use-cases/atualizar-categoria-produto";
import { BuscarCategoriaProduto } from "./application/use-cases/buscar-categoria-produto";
import { CriarCategoriaProduto } from "./application/use-cases/criar-categoria-produto";
import { ListarCategoriasProdutos } from "./application/use-cases/listar-categorias-produtos";
import { CategoriaProdutoController } from "./http/categoria-produto.controller";
import { criarCategoriaProdutoRouter } from "./http/categoria-produto.routes";
import { PrismaCategoriaProdutoRepository } from "./infra/prisma-categoria-produto-repository";

export { tratarErrosDeCategoriaProduto } from "./http/categoria-produto-error-handler";

/**
 * Composition root do submódulo Categorias.
 *
 * Monta o repositório Prisma, os casos de uso, o controller e o router. O
 * `src/index.ts` registra o router em `/api/v1/categorias-produtos` e o
 * middleware de erro depois dele. Os testes injetam um repositório em memória.
 */
export function criarModuloCategoriasProdutos(
  categorias: CategoriaProdutoRepository = new PrismaCategoriaProdutoRepository(),
) {
  const controller = new CategoriaProdutoController(
    new ListarCategoriasProdutos(categorias),
    new BuscarCategoriaProduto(categorias),
    new CriarCategoriaProduto(categorias),
    new AtualizarCategoriaProduto(categorias),
  );

  return {
    router: criarCategoriaProdutoRouter(controller),
    controller,
  };
}
