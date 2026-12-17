import type { Request, Response } from "express";

import { API_PREFIX } from "../../../../config/api";
import type { AtualizarCategoriaProduto } from "../application/use-cases/atualizar-categoria-produto";
import type { BuscarCategoriaProduto } from "../application/use-cases/buscar-categoria-produto";
import type { CriarCategoriaProduto } from "../application/use-cases/criar-categoria-produto";
import type { ListarCategoriasProdutos } from "../application/use-cases/listar-categorias-produtos";
import {
  atualizarCategoriaProdutoSchema,
  criarCategoriaProdutoSchema,
  idParamSchema,
  listarCategoriasProdutosQuerySchema,
} from "./categoria-produto.schemas";
import { validar } from "./validacao";

/**
 * Handlers HTTP do submódulo Categorias.
 *
 * A borda só valida forma/formato (400); as regras de domínio ficam nos casos
 * de uso e sobem para o middleware de erro.
 */
export class CategoriaProdutoController {
  constructor(
    private readonly listarCategorias: ListarCategoriasProdutos,
    private readonly buscarCategoria: BuscarCategoriaProduto,
    private readonly criarCategoria: CriarCategoriaProduto,
    private readonly atualizarCategoria: AtualizarCategoriaProduto,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(
      listarCategoriasProdutosQuerySchema,
      req.query,
      res,
    );
    if (!query) return;

    const saida = await this.listarCategorias.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const categoria = await this.buscarCategoria.executar(params.id);
    res.status(200).json({
      success: true,
      data: categoria,
      message: "Categoria encontrada.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarCategoriaProdutoSchema, req.body, res);
    if (!corpo) return;

    const categoria = await this.criarCategoria.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/categorias-produtos/${categoria.id}`)
      .json({
        success: true,
        data: categoria,
        message: "Categoria criada com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarCategoriaProdutoSchema, req.body, res);
    if (!corpo) return;

    const categoria = await this.atualizarCategoria.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: categoria,
      message: "Categoria atualizada com sucesso.",
    });
  };
}
