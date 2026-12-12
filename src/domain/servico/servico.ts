import { Preco } from "../shared/preco";
import {
  copiarData,
  motivoOpcional,
  validarData,
  validarId,
  validarNome,
} from "../shared/validacao";
import {
  DescricaoServicoInvalidaError,
  DuracaoServicoInvalidaError,
  ServicoInativoError,
  ServicoJaAtivoError,
  ServicoJaInativoError,
} from "./errors";
import { STATUS_SERVICO } from "./status-servico";
import type { StatusServico } from "./status-servico";

export interface ServicoCriacaoProps {
  id: string;
  nome: string;
  descricao: string;
  preco: number;
  duracaoMinutos: number;
  criadoEm: Date;
}

export interface ServicoReconstituicaoProps {
  id: string;
  nome: string;
  descricao: string;
  preco: number;
  duracaoMinutos: number;
  status: StatusServico;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

interface ServicoProps {
  id: string;
  nome: string;
  descricao: string;
  preco: Preco;
  duracaoMinutos: number;
  status: StatusServico;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

/**
 * Serviço do catálogo. O preço e a duração atuais são usados para gerar os
 * snapshots dos agendamentos; alterações posteriores não reescrevem o passado.
 *
 * A descrição é obrigatória e, junto de preço e duração, forma as
 * características validadas do cadastro.
 */
export class Servico {
  private readonly _id: string;
  private readonly _nome: string;
  private readonly _descricao: string;
  private _preco: Preco;
  private readonly _duracaoMinutos: number;
  private _status: StatusServico;
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;
  private _desativadoEm: Date | null;
  private _motivoDesativacao: string | null;

  private constructor(props: ServicoProps) {
    this._id = props.id;
    this._nome = props.nome;
    this._descricao = props.descricao;
    this._preco = props.preco;
    this._duracaoMinutos = props.duracaoMinutos;
    this._status = props.status;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
    this._desativadoEm = props.desativadoEm;
    this._motivoDesativacao = props.motivoDesativacao;
  }

  static criar(props: ServicoCriacaoProps): Servico {
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Servico({
      id: validarId(props.id, "id"),
      nome: validarNome(props.nome, "nome"),
      descricao: validarDescricao(props.descricao),
      preco: Preco.criar(props.preco),
      duracaoMinutos: validarDuracao(props.duracaoMinutos),
      status: STATUS_SERVICO.ATIVO,
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
      desativadoEm: null,
      motivoDesativacao: null,
    });
  }

  static reconstituir(props: ServicoReconstituicaoProps): Servico {
    return new Servico({
      id: props.id,
      nome: props.nome,
      descricao: props.descricao,
      preco: Preco.reconstituir(props.preco),
      duracaoMinutos: props.duracaoMinutos,
      status: props.status,
      criadoEm: copiarData(props.criadoEm),
      atualizadoEm: copiarData(props.atualizadoEm),
      desativadoEm: props.desativadoEm ? copiarData(props.desativadoEm) : null,
      motivoDesativacao: props.motivoDesativacao,
    });
  }

  get id(): string {
    return this._id;
  }

  get nome(): string {
    return this._nome;
  }

  get descricao(): string {
    return this._descricao;
  }

  get preco(): Preco {
    return this._preco;
  }

  get duracaoMinutos(): number {
    return this._duracaoMinutos;
  }

  get status(): StatusServico {
    return this._status;
  }

  get ativo(): boolean {
    return this._status === STATUS_SERVICO.ATIVO;
  }

  get criadoEm(): Date {
    return copiarData(this._criadoEm);
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  get desativadoEm(): Date | null {
    return this._desativadoEm ? copiarData(this._desativadoEm) : null;
  }

  get motivoDesativacao(): string | null {
    return this._motivoDesativacao;
  }

  alterarPreco(novoPreco: number, data: Date): void {
    const preco = Preco.criar(novoPreco);
    const quando = validarData(data, "data");
    if (preco.equals(this._preco)) return;

    this._preco = preco;
    this._atualizadoEm = quando;
  }

  podeSerAgendado(): boolean {
    return this.ativo;
  }

  garantirAtivo(): void {
    if (!this.podeSerAgendado()) throw new ServicoInativoError();
  }

  desativar(data: Date, motivo: string | null = null): void {
    if (!this.ativo) throw new ServicoJaInativoError();

    const quando = validarData(data, "data");
    const motivoValidado = motivoOpcional(motivo);

    this._status = STATUS_SERVICO.INATIVO;
    this._desativadoEm = quando;
    this._motivoDesativacao = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  ativar(data: Date): void {
    if (this.ativo) throw new ServicoJaAtivoError();

    const quando = validarData(data, "data");
    this._status = STATUS_SERVICO.ATIVO;
    this._desativadoEm = null;
    this._motivoDesativacao = null;
    this._atualizadoEm = copiarData(quando);
  }
}

function validarDescricao(valor: unknown): string {
  if (typeof valor !== "string") {
    throw new DescricaoServicoInvalidaError();
  }

  const descricao = valor.trim();
  if (descricao.length < 3 || descricao.length > 500) {
    throw new DescricaoServicoInvalidaError();
  }
  return descricao;
}

function validarDuracao(valor: unknown): number {
  if (
    typeof valor !== "number" ||
    !Number.isInteger(valor) ||
    valor <= 0
  ) {
    throw new DuracaoServicoInvalidaError();
  }
  return valor;
}
