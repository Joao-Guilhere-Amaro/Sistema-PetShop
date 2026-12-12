import { copiarData } from "../shared/validacao";
import {
  motivoObrigatorio,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import {
  AgendamentoCanceladoNaoPodeSerConcluidoError,
  AgendamentoConcluidoNaoPodeSerCanceladoError,
  AgendamentoJaCanceladoError,
  AgendamentoJaConcluidoError,
  AgendamentoSemAnimalError,
  AgendamentoSemClienteError,
  AgendamentoSemServicosError,
  DuracaoAgendamentoIncompativelError,
  IntervaloAgendamentoInvalidoError,
  ItemAgendamentoInvalidoError,
  ServicoDuplicadoNoAgendamentoError,
  TransicaoStatusAgendamentoInvalidaError,
} from "./errors";
import { ItemAgendamento } from "./item-agendamento";
import { STATUS_AGENDAMENTO, transicaoAgendamentoPermitida } from "./status-agendamento";
import type { StatusAgendamento } from "./status-agendamento";

export interface AgendamentoCriacaoProps {
  id: string;
  clienteId: string;
  animalId: string;
  funcionarioId?: string | null;
  inicio: Date;
  fim: Date;
  itens: readonly ItemAgendamento[];
  observacoes?: string | null;
  criadoEm: Date;
}

export interface AgendamentoReconstituicaoProps {
  id: string;
  clienteId: string;
  animalId: string;
  funcionarioId: string | null;
  inicio: Date;
  fim: Date;
  status: StatusAgendamento;
  itens: readonly ItemAgendamento[];
  observacoes: string | null;
  canceladoEm: Date | null;
  motivoCancelamento: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

interface AgendamentoProps {
  id: string;
  clienteId: string;
  animalId: string;
  funcionarioId: string | null;
  inicio: Date;
  fim: Date;
  status: StatusAgendamento;
  itens: ItemAgendamento[];
  observacoes: string | null;
  canceladoEm: Date | null;
  motivoCancelamento: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

/**
 * Agendamento com cliente, animal, funcionário opcional e um ou mais itens de
 * serviço congelados.
 *
 * Disponibilidade do funcionário no horário NÃO é verificada aqui: exige
 * consultar os demais agendamentos e garantias de concorrência no banco, o que
 * pertence à Application.
 */
export class Agendamento {
  private readonly _id: string;
  private readonly _clienteId: string;
  private readonly _animalId: string;
  private readonly _funcionarioId: string | null;
  private readonly _inicio: Date;
  private readonly _fim: Date;
  private _status: StatusAgendamento;
  private readonly _itens: ItemAgendamento[];
  private readonly _observacoes: string | null;
  private _canceladoEm: Date | null;
  private _motivoCancelamento: string | null;
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;

  private constructor(props: AgendamentoProps) {
    this._id = props.id;
    this._clienteId = props.clienteId;
    this._animalId = props.animalId;
    this._funcionarioId = props.funcionarioId;
    this._inicio = props.inicio;
    this._fim = props.fim;
    this._status = props.status;
    this._itens = props.itens;
    this._observacoes = props.observacoes;
    this._canceladoEm = props.canceladoEm;
    this._motivoCancelamento = props.motivoCancelamento;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
  }

  static criar(props: AgendamentoCriacaoProps): Agendamento {
    const clienteId = validarClienteId(props.clienteId);
    const animalId = validarAnimalId(props.animalId);
    const funcionarioId = normalizarFuncionarioId(props.funcionarioId);
    const itens = validarItens(props.itens);
    const inicio = validarData(props.inicio, "inicio");
    const fim = validarData(props.fim, "fim");
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    const intervaloMinutos = (fim.getTime() - inicio.getTime()) / 60000;
    if (intervaloMinutos <= 0) throw new IntervaloAgendamentoInvalidoError();

    const duracaoTotal = somarDuracoes(itens);
    if (
      !Number.isInteger(intervaloMinutos) ||
      intervaloMinutos !== duracaoTotal
    ) {
      throw new DuracaoAgendamentoIncompativelError();
    }

    return new Agendamento({
      id: validarId(props.id, "id"),
      clienteId,
      animalId,
      funcionarioId,
      inicio,
      fim,
      status: STATUS_AGENDAMENTO.AGENDADO,
      itens: [...itens],
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      canceladoEm: null,
      motivoCancelamento: null,
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
    });
  }

  static reconstituir(props: AgendamentoReconstituicaoProps): Agendamento {
    return new Agendamento({
      id: props.id,
      clienteId: props.clienteId,
      animalId: props.animalId,
      funcionarioId: props.funcionarioId,
      inicio: copiarData(props.inicio),
      fim: copiarData(props.fim),
      status: props.status,
      itens: [...props.itens],
      observacoes: props.observacoes,
      canceladoEm: props.canceladoEm ? copiarData(props.canceladoEm) : null,
      motivoCancelamento: props.motivoCancelamento,
      criadoEm: copiarData(props.criadoEm),
      atualizadoEm: copiarData(props.atualizadoEm),
    });
  }

  get id(): string {
    return this._id;
  }

  get clienteId(): string {
    return this._clienteId;
  }

  get animalId(): string {
    return this._animalId;
  }

  get funcionarioId(): string | null {
    return this._funcionarioId;
  }

  get inicio(): Date {
    return copiarData(this._inicio);
  }

  get fim(): Date {
    return copiarData(this._fim);
  }

  get status(): StatusAgendamento {
    return this._status;
  }

  /** Cópia congelada: os snapshots de serviço não podem ser sobrescritos. */
  get itens(): readonly ItemAgendamento[] {
    return Object.freeze([...this._itens]);
  }

  get duracaoTotalMinutos(): number {
    return somarDuracoes(this._itens);
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get canceladoEm(): Date | null {
    return this._canceladoEm ? copiarData(this._canceladoEm) : null;
  }

  get motivoCancelamento(): string | null {
    return this._motivoCancelamento;
  }

  get criadoEm(): Date {
    return copiarData(this._criadoEm);
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  confirmar(data: Date): void {
    this.transicionar(STATUS_AGENDAMENTO.CONFIRMADO, data);
  }

  iniciar(data: Date): void {
    this.transicionar(STATUS_AGENDAMENTO.EM_ANDAMENTO, data);
  }

  concluir(data: Date): void {
    if (this._status === STATUS_AGENDAMENTO.CANCELADO) {
      throw new AgendamentoCanceladoNaoPodeSerConcluidoError();
    }
    if (this._status === STATUS_AGENDAMENTO.CONCLUIDO) {
      throw new AgendamentoJaConcluidoError();
    }

    this.transicionar(STATUS_AGENDAMENTO.CONCLUIDO, data);
  }

  cancelar(data: Date, motivo: string): void {
    if (this._status === STATUS_AGENDAMENTO.CONCLUIDO) {
      throw new AgendamentoConcluidoNaoPodeSerCanceladoError();
    }
    if (this._status === STATUS_AGENDAMENTO.CANCELADO) {
      throw new AgendamentoJaCanceladoError();
    }

    const quando = validarData(data, "dataCancelamento");
    const motivoValidado = motivoObrigatorio(motivo, "motivoCancelamento");
    this.garantirTransicao(STATUS_AGENDAMENTO.CANCELADO);

    this._status = STATUS_AGENDAMENTO.CANCELADO;
    this._canceladoEm = quando;
    this._motivoCancelamento = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  marcarNaoCompareceu(data: Date): void {
    this.transicionar(STATUS_AGENDAMENTO.NAO_COMPARECEU, data);
  }

  private transicionar(para: StatusAgendamento, data: Date): void {
    const quando = validarData(data, "data");
    this.garantirTransicao(para);

    this._status = para;
    this._atualizadoEm = copiarData(quando);
  }

  private garantirTransicao(para: StatusAgendamento): void {
    if (!transicaoAgendamentoPermitida(this._status, para)) {
      throw new TransicaoStatusAgendamentoInvalidaError(this._status, para);
    }
  }
}

function validarClienteId(valor: unknown): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw new AgendamentoSemClienteError();
  }
  return valor.trim();
}

function validarAnimalId(valor: unknown): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw new AgendamentoSemAnimalError();
  }
  return valor.trim();
}

function normalizarFuncionarioId(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim().length === 0) return null;
  return validarId(valor, "funcionarioId");
}

function validarItens(
  itens: readonly ItemAgendamento[],
): readonly ItemAgendamento[] {
  if (!Array.isArray(itens) || itens.length === 0) {
    throw new AgendamentoSemServicosError();
  }

  const servicos = new Set<string>();
  const validados: ItemAgendamento[] = [];

  for (const item of itens) {
    if (!(item instanceof ItemAgendamento)) {
      throw new ItemAgendamentoInvalidoError(
        "todos os itens devem ser snapshots válidos de serviço.",
      );
    }

    const validado = ItemAgendamento.criar({
      servicoId: item.servicoId,
      precoAplicado: item.precoAplicado.valor,
      duracaoMinutos: item.duracaoMinutos,
    });

    if (servicos.has(validado.servicoId)) {
      throw new ServicoDuplicadoNoAgendamentoError();
    }
    servicos.add(validado.servicoId);
    validados.push(validado);
  }

  return validados;
}

function somarDuracoes(itens: readonly ItemAgendamento[]): number {
  return itens.reduce((total, item) => total + item.duracaoMinutos, 0);
}
