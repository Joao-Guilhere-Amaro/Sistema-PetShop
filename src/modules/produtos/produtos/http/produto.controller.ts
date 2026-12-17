import type { Request, Response } from "express";

import { API_PREFIX } from "../../../../config/api";
import type { AlterarStatusProduto } from "../application/use-cases/alterar-status-produto";
import type { AtualizarProduto } from "../application/use-cases/atualizar-produto";
import type { BuscarProduto } from "../application/use-cases/buscar-produto";
import type { CriarProduto } from "../application/use-cases/criar-produto";
import type { ListarMovimentacoesProduto } from "../application/use-cases/listar-movimentacoes-produto";
import type { ListarProdutos } from "../application/use-cases/listar-produtos";
import {
  atualizarProdutoSchema,
  criarProdutoSchema,
  idParamSchema,
  listarMovimentacoesProdutoQuerySchema,
  listarProdutosQuerySchema,
  statusProdutoSchema,
} from "./produto.schemas";
import { validar } from "./validacao";

/**
 * Handlers HTTP do submódulo Produtos.
 *
 * A borda só valida forma/formato (400); as regras de domínio ficam nos casos
 * de uso e sobem para o middleware de erro.
 */
export class ProdutoController {
  constructor(
    private readonly listarProdutos: ListarProdutos,
    private readonly buscarProduto: BuscarProduto,
    private readonly criarProduto: CriarProduto,
    private readonly atualizarProduto: AtualizarProduto,
    private readonly alterarStatusProduto: AlterarStatusProduto,
    private readonly listarMovimentacoesProduto: ListarMovimentacoesProduto,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarProdutosQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarProdutos.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const produto = await this.buscarProduto.executar(params.id);
    res.status(200).json({
      success: true,
      data: produto,
      message: "Produto encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarProdutoSchema, req.body, res);
    if (!corpo) return;

    const produto = await this.criarProduto.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/produtos/${produto.id}`)
      .json({
        success: true,
        data: produto,
        message: "Produto criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarProdutoSchema, req.body, res);
    if (!corpo) return;

    const produto = await this.atualizarProduto.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: produto,
      message: "Produto atualizado com sucesso.",
    });
  };

  alterarStatus = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(statusProdutoSchema, req.body, res);
    if (!corpo) return;

    const saida = await this.alterarStatusProduto.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: saida,
      message: saida.ativo
        ? "Produto ativado com sucesso."
        : "Produto inativado com sucesso.",
    });
  };

  listarMovimentacoes = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const query = validar(
      listarMovimentacoesProdutoQuerySchema,
      req.query,
      res,
    );
    if (!query) return;

    const saida = await this.listarMovimentacoesProduto.executar(
      params.id,
      query,
    );
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };
}
