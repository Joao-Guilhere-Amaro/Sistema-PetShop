import type { Request, Response } from "express";
import { z } from "zod";

import { API_PREFIX } from "../../../config/api";
import { obterPrincipal } from "../../auth";
import type { OpcoesDeProjecao } from "../application/dto/funcionario.dto";
import type { AlterarStatusFuncionario } from "../application/use-cases/alterar-status-funcionario";
import type { AtualizarFuncionario } from "../application/use-cases/atualizar-funcionario";
import type { BuscarFuncionario } from "../application/use-cases/buscar-funcionario";
import type { CriarFuncionario } from "../application/use-cases/criar-funcionario";
import type { ListarFuncionarios } from "../application/use-cases/listar-funcionarios";
import {
  atualizarFuncionarioSchema,
  criarFuncionarioSchema,
  funcionarioIdParamSchema,
  listarFuncionariosQuerySchema,
  statusFuncionarioSchema,
} from "./funcionario.schemas";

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
 * Handlers HTTP do módulo Funcionários.
 *
 * A borda só valida forma/formato (400) e delega as regras de domínio aos casos
 * de uso. Os erros de domínio sobem para `tratarErrosDeFuncionario`.
 *
 * `ATENDENTE` é o único papel de leitura que não recebe `cpf` nem `comissao`
 * (decisão aprovada); a projeção é aplicada nas duas rotas `GET`.
 */
export class FuncionarioController {
  constructor(
    private readonly listarFuncionarios: ListarFuncionarios,
    private readonly buscarFuncionario: BuscarFuncionario,
    private readonly criarFuncionario: CriarFuncionario,
    private readonly atualizarFuncionario: AtualizarFuncionario,
    private readonly alterarStatusFuncionario: AlterarStatusFuncionario,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarFuncionariosQuerySchema, req.query, res);
    if (!query) return;

    const saida = await this.listarFuncionarios.executar(
      query,
      this.opcoesDeProjecao(res),
    );
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(funcionarioIdParamSchema, req.params, res);
    if (!params) return;

    const funcionario = await this.buscarFuncionario.executar(
      params.id,
      this.opcoesDeProjecao(res),
    );
    res.status(200).json({
      success: true,
      data: funcionario,
      message: "Funcionário encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarFuncionarioSchema, req.body, res);
    if (!corpo) return;

    const funcionario = await this.criarFuncionario.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/funcionarios/${funcionario.id}`)
      .json({
        success: true,
        data: funcionario,
        message: "Funcionário criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(funcionarioIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(atualizarFuncionarioSchema, req.body, res);
    if (!corpo) return;

    const funcionario = await this.atualizarFuncionario.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: funcionario,
      message: "Funcionário atualizado com sucesso.",
    });
  };

  alterarStatus = async (req: Request, res: Response): Promise<void> => {
    const params = validar(funcionarioIdParamSchema, req.params, res);
    if (!params) return;

    const corpo = validar(statusFuncionarioSchema, req.body, res);
    if (!corpo) return;

    const saida = await this.alterarStatusFuncionario.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: saida,
      message: saida.ativo
        ? "Funcionário ativado com sucesso."
        : "Funcionário desligado com sucesso.",
    });
  };

  private opcoesDeProjecao(res: Response): OpcoesDeProjecao {
    return {
      incluirDadosSensiveis: obterPrincipal(res)?.papel !== "ATENDENTE",
    };
  }
}
