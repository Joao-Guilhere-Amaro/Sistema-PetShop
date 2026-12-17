import type { Request, Response } from "express";
import { z } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  NaoAutenticadoError,
  obterPrincipal,
  type Principal,
} from "../../auth";
import type { AtualizarCompra } from "../application/use-cases/atualizar-compra";
import type { BuscarCompra } from "../application/use-cases/buscar-compra";
import type { CancelarCompra } from "../application/use-cases/cancelar-compra";
import type { CriarCompra } from "../application/use-cases/criar-compra";
import type { ListarCompras } from "../application/use-cases/listar-compras";
import type { ListarRecebimentosCompra } from "../application/use-cases/listar-recebimentos-compra";
import type { ReceberCompra } from "../application/use-cases/receber-compra";
import {
  atualizarCompraSchema,
  cancelarCompraSchema,
  compraIdParamSchema,
  criarCompraSchema,
  listarComprasQuerySchema,
  listarRecebimentosQuerySchema,
  receberCompraSchema,
} from "./compra.schemas";

/** Envelope de erro do contrato para falhas de forma/formato (400). */
function responderErroValidacao(res: Response, erro: z.ZodError): void {
  const details: Array<{ field: string; message: string }> = [];
  for (const issue of erro.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const chave of issue.keys) {
        details.push({
          field: chave,
          message: `Campo desconhecido: "${chave}".`,
        });
      }
      continue;
    }
    details.push({
      field: issue.path.join(".") || "(corpo)",
      message: issue.message,
    });
  }
  res.status(400).json({
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details,
    },
  });
}

function validar<T>(
  schema: z.ZodType<T>,
  valor: unknown,
  res: Response,
): T | null {
  const resultado = schema.safeParse(valor);
  if (resultado.success) return resultado.data;
  responderErroValidacao(res, resultado.error);
  return null;
}

function exigirPrincipal(res: Response): Principal {
  const principal = obterPrincipal(res);
  if (!principal) throw new NaoAutenticadoError();
  return principal;
}

/**
 * Lê o header `Idempotency-Key`. Devolve `null` quando enviou 400 por chave
 * inválida; `undefined` quando o header não foi enviado.
 */
function lerChaveIdempotencia(
  req: Request,
  res: Response,
): string | undefined | null {
  const bruta = req.header("Idempotency-Key");
  if (bruta === undefined) return undefined;
  const chave = bruta.trim();
  if (chave.length === 0 || chave.length > 200) {
    responderErroValidacao(
      res,
      new z.ZodError([
        {
          code: "custom",
          path: ["Idempotency-Key"],
          message: "Chave de idempotência inválida.",
        },
      ]),
    );
    return null;
  }
  return chave;
}

/** Handlers HTTP do módulo Compras. */
export class CompraController {
  constructor(
    private readonly listarCompras: ListarCompras,
    private readonly buscarCompra: BuscarCompra,
    private readonly criarCompra: CriarCompra,
    private readonly atualizarCompra: AtualizarCompra,
    private readonly receberCompra: ReceberCompra,
    private readonly cancelarCompra: CancelarCompra,
    private readonly listarRecebimentosCompra: ListarRecebimentosCompra,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarComprasQuerySchema, req.query, res);
    if (!query) return;
    const saida = await this.listarCompras.executar(query);
    res.status(200).json({
      success: true,
      data: saida.itens,
      meta: saida.meta,
    });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(compraIdParamSchema, req.params, res);
    if (!params) return;
    const compra = await this.buscarCompra.executar(params.id);
    res.status(200).json({
      success: true,
      data: compra,
      message: "Compra encontrada.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarCompraSchema, req.body, res);
    if (!corpo) return;
    const chave = lerChaveIdempotencia(req, res);
    if (chave === null) return;
    const principal = exigirPrincipal(res);

    const compra = await this.criarCompra.executar(corpo, {
      usuarioId: principal.usuarioId,
      chaveIdempotencia: chave,
    });

    res
      .status(201)
      .location(`${API_PREFIX}/compras/${compra.id}`)
      .json({
        success: true,
        data: compra,
        message: "Compra criada com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(compraIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(atualizarCompraSchema, req.body, res);
    if (!corpo) return;
    const compra = await this.atualizarCompra.executar(params.id, corpo);
    res.status(200).json({
      success: true,
      data: compra,
      message: "Compra atualizada com sucesso.",
    });
  };

  receber = async (req: Request, res: Response): Promise<void> => {
    const params = validar(compraIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(receberCompraSchema, req.body, res);
    if (!corpo) return;
    const chave = lerChaveIdempotencia(req, res);
    if (chave === null) return;
    const principal = exigirPrincipal(res);

    const recebimento = await this.receberCompra.executar(
      params.id,
      corpo,
      { usuarioId: principal.usuarioId, chaveIdempotencia: chave },
    );

    res.status(201).json({
      success: true,
      data: recebimento,
      message: "Recebimento registrado com sucesso.",
    });
  };

  cancelar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(compraIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(cancelarCompraSchema, req.body, res);
    if (!corpo) return;
    const chave = lerChaveIdempotencia(req, res);
    if (chave === null) return;
    const principal = exigirPrincipal(res);

    const compra = await this.cancelarCompra.executar(params.id, corpo, {
      usuarioId: principal.usuarioId,
      chaveIdempotencia: chave,
    });

    res.status(200).json({
      success: true,
      data: compra,
      message: "Compra cancelada com sucesso.",
    });
  };

  listarRecebimentos = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const params = validar(compraIdParamSchema, req.params, res);
    if (!params) return;
    const query = validar(listarRecebimentosQuerySchema, req.query, res);
    if (!query) return;
    const saida = await this.listarRecebimentosCompra.executar(
      params.id,
      query.page,
      query.limit,
    );
    res.status(200).json({
      success: true,
      data: saida.itens,
      meta: saida.meta,
    });
  };
}
