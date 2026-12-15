import type { Request, Response } from "express";
import { z } from "zod";

import { API_PREFIX } from "../../../config/api";
import {
  NaoAutenticadoError,
  obterPrincipal,
  type Principal,
} from "../../auth";
import type { AlterarPapelUsuario } from "../application/use-cases/alterar-papel-usuario";
import type { AlterarStatusUsuario } from "../application/use-cases/alterar-status-usuario";
import type { AtualizarUsuario } from "../application/use-cases/atualizar-usuario";
import type { BuscarUsuario } from "../application/use-cases/buscar-usuario";
import type { CriarUsuario } from "../application/use-cases/criar-usuario";
import type { ListarUsuarios } from "../application/use-cases/listar-usuarios";
import {
  atualizarUsuarioSchema,
  criarUsuarioSchema,
  listarUsuariosQuerySchema,
  papelUsuarioSchema,
  statusUsuarioSchema,
  usuarioIdParamSchema,
} from "./usuario.schemas";

/** Envelope de erro do contrato para falhas de forma/formato (400). */
function responderErroValidacao(res: Response, erro: z.ZodError): void {
  const details: Array<{ field: string; message: string }> = [];

  for (const issue of erro.issues) {
    // Campo desconhecido não tem `path`: o nome vem em `keys`.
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

function validar<T>(schema: z.ZodType<T>, valor: unknown, res: Response): T | null {
  const resultado = schema.safeParse(valor);
  if (resultado.success) return resultado.data;

  responderErroValidacao(res, resultado.error);
  return null;
}

/**
 * O `autenticar` já garantiu o principal; a checagem existe para chamadas
 * diretas ao controller e responde 401 pelo mapeador de autorização.
 */
function exigirPrincipal(res: Response): Principal {
  const principal = obterPrincipal(res);
  if (!principal) throw new NaoAutenticadoError();

  return principal;
}

/**
 * Handlers HTTP do módulo Usuários.
 *
 * A borda só valida forma/formato (400) e delega regras de domínio e políticas
 * de objeto aos casos de uso. Papel e situação nunca são comparados aqui: a
 * autorização por rota vem de `autorizar(recurso, ação)` e a decisão sobre o
 * alvo vem de `src/modules/auth/domain/politicas.ts`.
 *
 * Nenhuma resposta inclui `senha`, `senhaHash` ou `username`.
 */
export class UsuarioController {
  constructor(
    private readonly listarUsuarios: ListarUsuarios,
    private readonly buscarUsuario: BuscarUsuario,
    private readonly criarUsuario: CriarUsuario,
    private readonly atualizarUsuario: AtualizarUsuario,
    private readonly alterarStatusUsuario: AlterarStatusUsuario,
    private readonly alterarPapelUsuario: AlterarPapelUsuario,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarUsuariosQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarUsuarios.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(usuarioIdParamSchema, req.params, res);
    if (!params) return;

    const usuario = await this.buscarUsuario.executar(params.id);
    res.status(200).json({
      success: true,
      data: usuario,
      message: "Usuário encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarUsuarioSchema, req.body, res);
    if (!corpo) return;

    const usuario = await this.criarUsuario.executar(
      corpo,
      exigirPrincipal(res),
    );
    res
      .status(201)
      .location(`${API_PREFIX}/usuarios/${usuario.id}`)
      .json({
        success: true,
        data: usuario,
        message: "Usuário criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(usuarioIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarUsuarioSchema, req.body, res);
    if (!corpo) return;

    const usuario = await this.atualizarUsuario.executar(
      params.id,
      corpo,
      exigirPrincipal(res),
    );
    res.status(200).json({
      success: true,
      data: usuario,
      message: "Usuário atualizado com sucesso.",
    });
  };

  alterarStatus = async (req: Request, res: Response): Promise<void> => {
    const params = validar(usuarioIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(statusUsuarioSchema, req.body, res);
    if (!corpo) return;

    const saida = await this.alterarStatusUsuario.executar(
      params.id,
      corpo,
      exigirPrincipal(res),
    );
    res.status(200).json({
      success: true,
      data: saida,
      message: saida.ativo
        ? "Usuário ativado com sucesso."
        : "Usuário desativado com sucesso.",
    });
  };

  alterarPapel = async (req: Request, res: Response): Promise<void> => {
    const params = validar(usuarioIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(papelUsuarioSchema, req.body, res);
    if (!corpo) return;

    const usuario = await this.alterarPapelUsuario.executar(
      params.id,
      corpo,
      exigirPrincipal(res),
    );
    res.status(200).json({
      success: true,
      data: usuario,
      message: "Papel do usuário atualizado com sucesso.",
    });
  };
}
