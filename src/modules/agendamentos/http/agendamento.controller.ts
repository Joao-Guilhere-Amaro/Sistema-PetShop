import type { Request, Response } from "express";
import { z } from "zod";

import { API_PREFIX } from "../../../config/api";
import type { AtualizarAgendamento } from "../application/use-cases/atualizar-agendamento";
import type { BuscarAgendamento } from "../application/use-cases/buscar-agendamento";
import type { CancelarAgendamento } from "../application/use-cases/cancelar-agendamento";
import type { ConcluirAgendamento } from "../application/use-cases/concluir-agendamento";
import type { ConfirmarAgendamento } from "../application/use-cases/confirmar-agendamento";
import type { ConsultarDisponibilidade } from "../application/use-cases/consultar-disponibilidade";
import type { CriarAgendamento } from "../application/use-cases/criar-agendamento";
import type { CriarBloqueioAgenda } from "../application/use-cases/criar-bloqueio-agenda";
import type { IniciarAgendamento } from "../application/use-cases/iniciar-agendamento";
import type { ListarAgendamentos } from "../application/use-cases/listar-agendamentos";
import type { ListarBloqueiosAgenda } from "../application/use-cases/listar-bloqueios-agenda";
import type { RegistrarNaoComparecimento } from "../application/use-cases/registrar-nao-comparecimento";
import type { RemoverBloqueioAgenda } from "../application/use-cases/remover-bloqueio-agenda";
import {
  agendamentoIdParamSchema,
  atualizarAgendamentoSchema,
  cancelarAgendamentoSchema,
  consultarDisponibilidadeQuerySchema,
  criarAgendamentoSchema,
  criarBloqueioSchema,
  iniciarAgendamentoSchema,
  listarAgendamentosQuerySchema,
  listarBloqueiosQuerySchema,
  observacaoAgendamentoSchema,
} from "./agendamento.schemas";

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

/** Handlers HTTP do módulo Agendamentos (inclui `/bloqueios-agenda`). */
export class AgendamentoController {
  constructor(
    private readonly listarAgendamentos: ListarAgendamentos,
    private readonly buscarAgendamento: BuscarAgendamento,
    private readonly criarAgendamento: CriarAgendamento,
    private readonly atualizarAgendamento: AtualizarAgendamento,
    private readonly confirmarAgendamento: ConfirmarAgendamento,
    private readonly cancelarAgendamento: CancelarAgendamento,
    private readonly iniciarAgendamento: IniciarAgendamento,
    private readonly concluirAgendamento: ConcluirAgendamento,
    private readonly registrarNaoComparecimento: RegistrarNaoComparecimento,
    private readonly consultarDisponibilidade: ConsultarDisponibilidade,
    private readonly listarBloqueiosAgenda: ListarBloqueiosAgenda,
    private readonly criarBloqueioAgenda: CriarBloqueioAgenda,
    private readonly removerBloqueioAgenda: RemoverBloqueioAgenda,
  ) {}

  listar = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarAgendamentosQuerySchema, req.query, res);
    if (!query) return;
    const saida = await this.listarAgendamentos.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  buscar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const agendamento = await this.buscarAgendamento.executar(params.id);
    res.status(200).json({
      success: true,
      data: agendamento,
      message: "Agendamento encontrado.",
    });
  };

  criar = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarAgendamentoSchema, req.body, res);
    if (!corpo) return;
    const agendamento = await this.criarAgendamento.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/agendamentos/${agendamento.id}`)
      .json({
        success: true,
        data: agendamento,
        message: "Agendamento criado com sucesso.",
      });
  };

  atualizar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(atualizarAgendamentoSchema, req.body, res);
    if (!corpo) return;
    const agendamento = await this.atualizarAgendamento.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: agendamento,
      message: "Agendamento atualizado com sucesso.",
    });
  };

  confirmar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(observacaoAgendamentoSchema, req.body ?? {}, res);
    if (!corpo) return;
    const agendamento = await this.confirmarAgendamento.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: agendamento,
      message: "Agendamento confirmado com sucesso.",
    });
  };

  cancelar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(cancelarAgendamentoSchema, req.body, res);
    if (!corpo) return;
    const agendamento = await this.cancelarAgendamento.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: agendamento,
      message: "Agendamento cancelado com sucesso.",
    });
  };

  iniciar = async (req: Request, res: Response): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(iniciarAgendamentoSchema, req.body ?? {}, res);
    if (!corpo) return;
    const agendamento = await this.iniciarAgendamento.executar(params.id);
    res.status(200).json({
      success: true,
      data: agendamento,
      message: "Atendimento iniciado com sucesso.",
    });
  };

  concluir = async (req: Request, res: Response): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(observacaoAgendamentoSchema, req.body ?? {}, res);
    if (!corpo) return;
    const agendamento = await this.concluirAgendamento.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: agendamento,
      message: "Atendimento concluído com sucesso.",
    });
  };

  naoComparecimento = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const corpo = validar(observacaoAgendamentoSchema, req.body ?? {}, res);
    if (!corpo) return;
    const agendamento = await this.registrarNaoComparecimento.executar(
      params.id,
      corpo,
    );
    res.status(200).json({
      success: true,
      data: agendamento,
      message: "Não comparecimento registrado com sucesso.",
    });
  };

  disponibilidade = async (req: Request, res: Response): Promise<void> => {
    const query = validar(
      consultarDisponibilidadeQuerySchema,
      req.query,
      res,
    );
    if (!query) return;
    const horarios = await this.consultarDisponibilidade.executar(query);
    res.status(200).json({ success: true, data: horarios });
  };

  listarBloqueios = async (req: Request, res: Response): Promise<void> => {
    const query = validar(listarBloqueiosQuerySchema, req.query, res);
    if (!query) return;
    const saida = await this.listarBloqueiosAgenda.executar(query);
    res.status(200).json({ success: true, data: saida.itens, meta: saida.meta });
  };

  criarBloqueio = async (req: Request, res: Response): Promise<void> => {
    const corpo = validar(criarBloqueioSchema, req.body, res);
    if (!corpo) return;
    const bloqueio = await this.criarBloqueioAgenda.executar(corpo);
    res
      .status(201)
      .location(`${API_PREFIX}/bloqueios-agenda/${bloqueio.id}`)
      .json({
        success: true,
        data: bloqueio,
        message: "Bloqueio criado com sucesso.",
      });
  };

  removerBloqueio = async (req: Request, res: Response): Promise<void> => {
    const params = validar(agendamentoIdParamSchema, req.params, res);
    if (!params) return;
    const saida = await this.removerBloqueioAgenda.executar(params.id);
    res.status(200).json({
      success: true,
      data: saida,
      message: "Bloqueio excluído com sucesso.",
    });
  };
}
