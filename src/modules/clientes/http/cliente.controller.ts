import type { Request, Response } from "express";
import { z } from "zod";

import { API_PREFIX } from "../../../config/api";
import type { AlterarStatusCliente } from "../application/use-cases/alterar-status-cliente";
import type { AtualizarCliente } from "../application/use-cases/atualizar-cliente";
import type { BuscarCliente } from "../application/use-cases/buscar-cliente";
import type { CriarCliente } from "../application/use-cases/criar-cliente";
import type { ListarClientes } from "../application/use-cases/listar-clientes";
import {
  atualizarClienteSchema,
  clienteIdParamSchema,
  criarClienteSchema,
  listarClientesQuerySchema,
  statusClienteSchema,
} from "./cliente.schemas";

/** Envelope de erro do contrato para falhas de forma/formato (400). */
function responderErroValidacao(res: Response, erro: z.ZodError): void {
  res.status(400).json({
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details: erro.issues.map((issue) => ({
        field: issue.path.join(".") || "(corpo)",
        message: issue.message,
      })),
    },
  });
}

function validar<T>(schema: z.ZodType<T>, valor: unknown, res: Response): T | null {
  const resultado = schema.safeParse(valor);
  if (resultado.success) return resultado.data;

  responderErroValidacao(res, resultado.error);
  return null;
}

/**
 * Handlers HTTP do módulo Clientes.
 *
 * A borda só valida forma/formato (400) e delega as regras de domínio aos
 * casos de uso. Os erros de domínio sobem para o middleware de erro do passo 5.
 */
export class ClienteController {
  constructor(
    private readonly listarClientes: ListarClientes,
    private readonly buscarCliente: BuscarCliente,
    private readonly criarCliente: CriarCliente,
    private readonly atualizarCliente: AtualizarCliente,
    private readonly alterarStatusCliente: AlterarStatusCliente,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarClientesQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarClientes.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(clienteIdParamSchema, req.params, res);
    if (!params) return;

    const cliente = await this.buscarCliente.executar(params.id);
    res.status(200).json({
      success: true,
      data: cliente,
      message: "Cliente encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarClienteSchema, req.body, res);
    if (!corpo) return;

    const cliente = await this.criarCliente.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/clientes/${cliente.id}`)
      .json({
        success: true,
        data: cliente,
        message: "Cliente criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(clienteIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarClienteSchema, req.body, res);
    if (!corpo) return;

    const cliente = await this.atualizarCliente.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: cliente,
      message: "Cliente atualizado com sucesso.",
    });
  };

  alterarStatus = async (req: Request, res: Response): Promise<void> => {
    const params = validar(clienteIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(statusClienteSchema, req.body, res);
    if (!corpo) return;

    const saida = await this.alterarStatusCliente.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: saida,
      message: saida.ativo
        ? "Cliente ativado com sucesso."
        : "Cliente inativado com sucesso.",
    });
  };
}
