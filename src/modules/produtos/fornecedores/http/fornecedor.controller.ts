import type { Request, Response } from "express";
import { z } from "zod";

import { API_PREFIX } from "../../../../config/api";
import type { AlterarStatusFornecedor } from "../application/use-cases/alterar-status-fornecedor";
import type { AtualizarFornecedor } from "../application/use-cases/atualizar-fornecedor";
import type { BuscarFornecedor } from "../application/use-cases/buscar-fornecedor";
import type { CriarFornecedor } from "../application/use-cases/criar-fornecedor";
import type { ListarFornecedores } from "../application/use-cases/listar-fornecedores";
import {
  atualizarFornecedorSchema,
  criarFornecedorSchema,
  fornecedorIdParamSchema,
  listarFornecedoresQuerySchema,
  statusFornecedorSchema,
} from "./fornecedor.schemas";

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
 * Handlers HTTP do módulo Fornecedores.
 *
 * A borda só valida forma/formato (400) e delega as regras de domínio aos
 * casos de uso. Os erros de domínio sobem para o middleware de erro.
 *
 * Nenhum handler registra em log corpo, query ou resposta: documento,
 * telefone e e-mail não saem do módulo (seção 1.7 do contrato).
 */
export class FornecedorController {
  constructor(
    private readonly listarFornecedores: ListarFornecedores,
    private readonly buscarFornecedor: BuscarFornecedor,
    private readonly criarFornecedor: CriarFornecedor,
    private readonly atualizarFornecedor: AtualizarFornecedor,
    private readonly alterarStatusFornecedor: AlterarStatusFornecedor,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarFornecedoresQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarFornecedores.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(fornecedorIdParamSchema, req.params, res);
    if (!params) return;

    const fornecedor = await this.buscarFornecedor.executar(params.id);
    res.status(200).json({
      success: true,
      data: fornecedor,
      message: "Fornecedor encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarFornecedorSchema, req.body, res);
    if (!corpo) return;

    const fornecedor = await this.criarFornecedor.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/fornecedores/${fornecedor.id}`)
      .json({
        success: true,
        data: fornecedor,
        message: "Fornecedor criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(fornecedorIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarFornecedorSchema, req.body, res);
    if (!corpo) return;

    const fornecedor = await this.atualizarFornecedor.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: fornecedor,
      message: "Fornecedor atualizado com sucesso.",
    });
  };

  alterarStatus = async (req: Request, res: Response): Promise<void> => {
    const params = validar(fornecedorIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(statusFornecedorSchema, req.body, res);
    if (!corpo) return;

    const saida = await this.alterarStatusFornecedor.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: saida,
      message: saida.ativo
        ? "Fornecedor ativado com sucesso."
        : "Fornecedor inativado com sucesso.",
    });
  };
}
