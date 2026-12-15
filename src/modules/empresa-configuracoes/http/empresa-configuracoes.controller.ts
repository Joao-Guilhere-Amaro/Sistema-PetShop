import type { Request, Response } from "express";

import type { AtualizarConfiguracaoAgendamento } from "../application/use-cases/atualizar-configuracao-agendamento";
import type { AtualizarConfiguracaoRecibo } from "../application/use-cases/atualizar-configuracao-recibo";
import type { AtualizarConfiguracaoSistema } from "../application/use-cases/atualizar-configuracao-sistema";
import type { AtualizarEmpresa } from "../application/use-cases/atualizar-empresa";
import type { ListarHorariosFuncionamento } from "../application/use-cases/listar-horarios-funcionamento";
import type { ObterConfiguracaoAgendamento } from "../application/use-cases/obter-configuracao-agendamento";
import type { ObterConfiguracaoRecibo } from "../application/use-cases/obter-configuracao-recibo";
import type { ObterConfiguracaoSistema } from "../application/use-cases/obter-configuracao-sistema";
import type { ObterEmpresa } from "../application/use-cases/obter-empresa";
import type { SubstituirHorariosFuncionamento } from "../application/use-cases/substituir-horarios-funcionamento";
import {
  atualizarConfiguracaoAgendamentoSchema,
  atualizarConfiguracaoReciboSchema,
  atualizarConfiguracaoSistemaSchema,
  atualizarEmpresaSchema,
  configuracaoQuerySchema,
  empresaQuerySchema,
  listarHorariosQuerySchema,
  substituirHorariosSchema,
} from "./empresa-configuracoes.schemas";
import { validar } from "./validacao";

/**
 * Handlers HTTP do módulo Empresa e configurações.
 *
 * A borda só valida forma/formato (400); as regras de domínio ficam nos casos
 * de uso e sobem para o middleware de erro.
 */
export class EmpresaConfiguracoesController {
  constructor(
    private readonly obterEmpresa: ObterEmpresa,
    private readonly atualizarEmpresa: AtualizarEmpresa,
    private readonly obterConfiguracaoSistema: ObterConfiguracaoSistema,
    private readonly atualizarConfiguracaoSistema: AtualizarConfiguracaoSistema,
    private readonly obterConfiguracaoAgendamento: ObterConfiguracaoAgendamento,
    private readonly atualizarConfiguracaoAgendamento: AtualizarConfiguracaoAgendamento,
    private readonly obterConfiguracaoRecibo: ObterConfiguracaoRecibo,
    private readonly atualizarConfiguracaoRecibo: AtualizarConfiguracaoRecibo,
    private readonly listarHorarios: ListarHorariosFuncionamento,
    private readonly substituirHorarios: SubstituirHorariosFuncionamento,
  ) {}

  obterEmpresaHandler = async (req: Request, res: Response): Promise<void> => {
    const query = validar(empresaQuerySchema, req.query, res);
    if (!query) return;

    const empresa = await this.obterEmpresa.executar();
    res.status(200).json({
      success: true,
      data: empresa,
      message: "Empresa encontrada.",
    });
  };

  atualizarEmpresaHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const corpo = validar(atualizarEmpresaSchema, req.body, res);
    if (!corpo) return;

    const empresa = await this.atualizarEmpresa.executar(corpo);
    res.status(200).json({
      success: true,
      data: empresa,
      message: "Empresa atualizada com sucesso.",
    });
  };

  obterConfiguracaoSistemaHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const query = validar(configuracaoQuerySchema, req.query, res);
    if (!query) return;

    const configuracao = await this.obterConfiguracaoSistema.executar();
    res.status(200).json({
      success: true,
      data: configuracao,
      message: "Configurações encontradas.",
    });
  };

  atualizarConfiguracaoSistemaHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const corpo = validar(atualizarConfiguracaoSistemaSchema, req.body, res);
    if (!corpo) return;

    const configuracao =
      await this.atualizarConfiguracaoSistema.executar(corpo);
    res.status(200).json({
      success: true,
      data: configuracao,
      message: "Configurações atualizadas com sucesso.",
    });
  };

  obterConfiguracaoAgendamentoHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const query = validar(configuracaoQuerySchema, req.query, res);
    if (!query) return;

    const configuracao =
      await this.obterConfiguracaoAgendamento.executar();
    res.status(200).json({
      success: true,
      data: configuracao,
      message: "Configuração de agendamento encontrada.",
    });
  };

  atualizarConfiguracaoAgendamentoHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const corpo = validar(
      atualizarConfiguracaoAgendamentoSchema,
      req.body,
      res,
    );
    if (!corpo) return;

    const configuracao =
      await this.atualizarConfiguracaoAgendamento.executar(corpo);
    res.status(200).json({
      success: true,
      data: configuracao,
      message: "Configuração de agendamento atualizada com sucesso.",
    });
  };

  obterConfiguracaoReciboHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const query = validar(configuracaoQuerySchema, req.query, res);
    if (!query) return;

    const configuracao = await this.obterConfiguracaoRecibo.executar();
    res.status(200).json({
      success: true,
      data: configuracao,
      message: "Configuração de recibo encontrada.",
    });
  };

  atualizarConfiguracaoReciboHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const corpo = validar(atualizarConfiguracaoReciboSchema, req.body, res);
    if (!corpo) return;

    const configuracao = await this.atualizarConfiguracaoRecibo.executar(corpo);
    res.status(200).json({
      success: true,
      data: configuracao,
      message: "Configuração de recibo atualizada com sucesso.",
    });
  };

  listarHorariosHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const query = validar(listarHorariosQuerySchema, req.query, res);
    if (!query) return;

    const horarios = await this.listarHorarios.executar(query);
    res.status(200).json({ success: true, data: horarios });
  };

  substituirHorariosHandler = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const corpo = validar(substituirHorariosSchema, req.body, res);
    if (!corpo) return;

    const horarios = await this.substituirHorarios.executar(corpo);
    res.status(200).json({
      success: true,
      data: horarios,
      message:
        horarios.length === 0
          ? "Horários de funcionamento removidos; nenhum dia cadastrado."
          : "Horários de funcionamento atualizados.",
    });
  };
}
