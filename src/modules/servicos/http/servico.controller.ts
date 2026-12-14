import type { Request, Response } from "express";

import { API_PREFIX } from "../../../config/api";
import type { AlterarStatusServico } from "../application/use-cases/alterar-status-servico";
import type { AtualizarServico } from "../application/use-cases/atualizar-servico";
import type { BuscarServico } from "../application/use-cases/buscar-servico";
import type { CriarServico } from "../application/use-cases/criar-servico";
import type { ListarServicos } from "../application/use-cases/listar-servicos";
import {
  atualizarServicoSchema,
  criarServicoSchema,
  idParamSchema,
  listarServicosQuerySchema,
  statusServicoSchema,
} from "./servico.schemas";
import { validar } from "./validacao";

/**
 * Handlers HTTP do módulo Serviços.
 *
 * A borda só valida forma/formato (400); as regras de domínio ficam nos casos
 * de uso e sobem para o middleware de erro do passo 5.
 */
export class ServicoController {
  constructor(
    private readonly listarServicos: ListarServicos,
    private readonly buscarServico: BuscarServico,
    private readonly criarServico: CriarServico,
    private readonly atualizarServico: AtualizarServico,
    private readonly alterarStatusServico: AlterarStatusServico,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarServicosQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarServicos.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const servico = await this.buscarServico.executar(params.id);
    res.status(200).json({
      success: true,
      data: servico,
      message: "Serviço encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarServicoSchema, req.body, res);
    if (!corpo) return;

    const servico = await this.criarServico.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/servicos/${servico.id}`)
      .json({
        success: true,
        data: servico,
        message: "Serviço criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarServicoSchema, req.body, res);
    if (!corpo) return;

    const servico = await this.atualizarServico.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: servico,
      message: "Serviço atualizado com sucesso.",
    });
  };

  alterarStatus = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(statusServicoSchema, req.body, res);
    if (!corpo) return;

    const saida = await this.alterarStatusServico.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: saida,
      message: saida.ativo
        ? "Serviço ativado com sucesso."
        : "Serviço inativado com sucesso.",
    });
  };
}
