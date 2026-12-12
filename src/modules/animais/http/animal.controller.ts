import type { Request, Response } from "express";

import { API_PREFIX } from "../../../config/api";
import type { AlterarStatusAnimal } from "../application/use-cases/alterar-status-animal";
import type { AtualizarAnimal } from "../application/use-cases/atualizar-animal";
import type { BuscarAnimal } from "../application/use-cases/buscar-animal";
import type { CriarAnimal } from "../application/use-cases/criar-animal";
import type { ListarAnimaisDoCliente } from "../application/use-cases/listar-animais-do-cliente";
import type { ListarAnimais } from "../application/use-cases/listar-animais";
import {
  atualizarAnimalSchema,
  criarAnimalSchema,
  idParamSchema,
  listarAnimaisDoClienteQuerySchema,
  listarAnimaisQuerySchema,
  statusAnimalSchema,
} from "./animal.schemas";
import { validar } from "./validacao";

/**
 * Handlers HTTP do módulo Animais.
 *
 * A borda só valida forma/formato (400); as regras de domínio ficam nos casos
 * de uso e sobem para o middleware de erro do passo 5.
 */
export class AnimalController {
  constructor(
    private readonly listarAnimais: ListarAnimais,
    private readonly buscarAnimal: BuscarAnimal,
    private readonly criarAnimal: CriarAnimal,
    private readonly atualizarAnimal: AtualizarAnimal,
    private readonly alterarStatusAnimal: AlterarStatusAnimal,
    private readonly listarAnimaisDoCliente: ListarAnimaisDoCliente,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarAnimaisQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarAnimais.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const animal = await this.buscarAnimal.executar(params.id);
    res.status(200).json({
      success: true,
      data: animal,
      message: "Animal encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarAnimalSchema, req.body, res);
    if (!corpo) return;

    const animal = await this.criarAnimal.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/animais/${animal.id}`)
      .json({
        success: true,
        data: animal,
        message: "Animal criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarAnimalSchema, req.body, res);
    if (!corpo) return;

    const animal = await this.atualizarAnimal.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: animal,
      message: "Animal atualizado com sucesso.",
    });
  };

  alterarStatus = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(statusAnimalSchema, req.body, res);
    if (!corpo) return;

    const saida = await this.alterarStatusAnimal.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: saida,
      message: saida.ativo
        ? "Animal ativado com sucesso."
        : "Animal inativado com sucesso.",
    });
  };

  /** `GET /clientes/:id/animais` (router com `mergeParams`). */
  listarDoCliente = async (req: Request, res: Response): Promise<void> => {
    const params = validar(idParamSchema, req.params, res);
    if (!params) return;

    const query = validar(listarAnimaisDoClienteQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarAnimaisDoCliente.executar(
      params.id,
      query,
    );
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };
}
