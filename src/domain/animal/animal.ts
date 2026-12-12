import { ValorInvalidoError } from "../shared/errors";
import {
  copiarData,
  motivoOpcional,
  textoOpcional,
  validarData,
  validarId,
} from "../shared/validacao";
import {
  AnimalInativoError,
  AnimalJaAtivoError,
  AnimalJaInativoError,
  AnimalSemResponsavelError,
  IdentificacaoAnimalInvalidaError,
  PesoAnimalInvalidoError,
  TransferenciaParaMesmoResponsavelError,
} from "./errors";
import { HistoricoResponsavel } from "./historico-responsavel";
import { IdentificacaoAnimal } from "./identificacao-animal";
import type { IdentificacaoAnimalProps } from "./identificacao-animal";
import { STATUS_ANIMAL } from "./status-animal";
import type { StatusAnimal } from "./status-animal";

export interface AnimalCriacaoProps {
  id: string;
  identificacao: IdentificacaoAnimalProps;
  responsavelId: string;
  pesoKg?: number | null;
  castrado?: boolean;
  observacoes?: string | null;
  alerta?: string | null;
  criadoEm: Date;
}

export interface AnimalReconstituicaoProps {
  id: string;
  identificacao: IdentificacaoAnimal;
  responsavelId: string;
  pesoKg: number | null;
  castrado: boolean;
  observacoes: string | null;
  alerta: string | null;
  status: StatusAnimal;
  historicoResponsaveis: readonly HistoricoResponsavel[];
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

interface AnimalProps {
  id: string;
  identificacao: IdentificacaoAnimal;
  responsavelId: string;
  pesoKg: number | null;
  castrado: boolean;
  observacoes: string | null;
  alerta: string | null;
  status: StatusAnimal;
  historicoResponsaveis: HistoricoResponsavel[];
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

/**
 * Animal atendido pelo petshop. O responsável é referenciado por id
 * (fronteira entre agregados); a checagem de cliente ativo em operações
 * cruzadas fica nos domain services.
 */
export class Animal {
  private readonly _id: string;
  private readonly _identificacao: IdentificacaoAnimal;
  private _responsavelId: string;
  private readonly _pesoKg: number | null;
  private readonly _castrado: boolean;
  private readonly _observacoes: string | null;
  private readonly _alerta: string | null;
  private _status: StatusAnimal;
  private readonly _historicoResponsaveis: HistoricoResponsavel[];
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;
  private _desativadoEm: Date | null;
  private _motivoDesativacao: string | null;

  private constructor(props: AnimalProps) {
    this._id = props.id;
    this._identificacao = props.identificacao;
    this._responsavelId = props.responsavelId;
    this._pesoKg = props.pesoKg;
    this._castrado = props.castrado;
    this._observacoes = props.observacoes;
    this._alerta = props.alerta;
    this._status = props.status;
    this._historicoResponsaveis = props.historicoResponsaveis;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
    this._desativadoEm = props.desativadoEm;
    this._motivoDesativacao = props.motivoDesativacao;
  }

  static criar(props: AnimalCriacaoProps): Animal {
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Animal({
      id: validarId(props.id, "id"),
      identificacao: criarIdentificacao(props.identificacao, criadoEm),
      responsavelId: validarResponsavelId(props.responsavelId),
      pesoKg: validarPeso(props.pesoKg),
      castrado: validarCastrado(props.castrado),
      observacoes: textoOpcional(props.observacoes, "observacoes"),
      alerta: textoOpcional(props.alerta, "alerta"),
      status: STATUS_ANIMAL.ATIVO,
      historicoResponsaveis: [],
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
      desativadoEm: null,
      motivoDesativacao: null,
    });
  }

  static reconstituir(props: AnimalReconstituicaoProps): Animal {
    return new Animal({
      id: props.id,
      identificacao: props.identificacao,
      responsavelId: props.responsavelId,
      pesoKg: props.pesoKg,
      castrado: props.castrado,
      observacoes: props.observacoes,
      alerta: props.alerta,
      status: props.status,
      historicoResponsaveis: [...props.historicoResponsaveis],
      criadoEm: copiarData(props.criadoEm),
      atualizadoEm: copiarData(props.atualizadoEm),
      desativadoEm: props.desativadoEm ? copiarData(props.desativadoEm) : null,
      motivoDesativacao: props.motivoDesativacao,
    });
  }

  get id(): string {
    return this._id;
  }

  get identificacao(): IdentificacaoAnimal {
    return this._identificacao;
  }

  get responsavelId(): string {
    return this._responsavelId;
  }

  get pesoKg(): number | null {
    return this._pesoKg;
  }

  get castrado(): boolean {
    return this._castrado;
  }

  get observacoes(): string | null {
    return this._observacoes;
  }

  get alerta(): string | null {
    return this._alerta;
  }

  get status(): StatusAnimal {
    return this._status;
  }

  get ativo(): boolean {
    return this._status === STATUS_ANIMAL.ATIVO;
  }

  /** Cópia congelada: impede alteração silenciosa do histórico. */
  get historicoResponsaveis(): readonly HistoricoResponsavel[] {
    return Object.freeze([...this._historicoResponsaveis]);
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

  transferirResponsavel(
    novoResponsavelId: string,
    data: Date,
    motivo: string,
  ): void {
    this.garantirAtivo();

    const novoId = validarResponsavelId(novoResponsavelId);
    if (novoId === this._responsavelId) {
      throw new TransferenciaParaMesmoResponsavelError();
    }

    const quando = validarData(data, "data");
    const registro = HistoricoResponsavel.criar({
      responsavelAnteriorId: this._responsavelId,
      novoResponsavelId: novoId,
      data: quando,
      motivo,
    });

    this._historicoResponsaveis.push(registro);
    this._responsavelId = novoId;
    this._atualizadoEm = copiarData(quando);
  }

  podeSerAtendido(): boolean {
    return this.ativo;
  }

  garantirAtivo(): void {
    if (!this.podeSerAtendido()) throw new AnimalInativoError();
  }

  desativar(data: Date, motivo: string | null = null): void {
    if (!this.ativo) throw new AnimalJaInativoError();

    // Valida tudo antes de mutar: uma operação rejeitada não pode deixar
    // o agregado em estado parcial.
    const quando = validarData(data, "data");
    const motivoValidado = motivoOpcional(motivo);

    this._status = STATUS_ANIMAL.INATIVO;
    this._desativadoEm = quando;
    this._motivoDesativacao = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  ativar(data: Date): void {
    if (this.ativo) throw new AnimalJaAtivoError();

    const quando = validarData(data, "data");
    this._status = STATUS_ANIMAL.ATIVO;
    this._desativadoEm = null;
    this._motivoDesativacao = null;
    this._atualizadoEm = copiarData(quando);
  }
}

function validarResponsavelId(valor: unknown): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw new AnimalSemResponsavelError();
  }
  return valor.trim();
}

function criarIdentificacao(
  valor: IdentificacaoAnimalProps,
  referencia: Date,
): IdentificacaoAnimal {
  if (valor === null || typeof valor !== "object") {
    throw new IdentificacaoAnimalInvalidaError(
      "a identificação do animal é obrigatória.",
    );
  }
  return IdentificacaoAnimal.criar(valor, referencia);
}

function validarCastrado(valor: boolean | undefined): boolean {
  if (valor === undefined) return false;
  if (typeof valor !== "boolean") throw new ValorInvalidoError("castrado");
  return valor;
}

function validarPeso(valor: number | null | undefined): number | null {
  if (valor === null || valor === undefined) return null;
  if (
    typeof valor !== "number" ||
    !Number.isFinite(valor) ||
    valor <= 0
  ) {
    throw new PesoAnimalInvalidoError();
  }
  return valor;
}
