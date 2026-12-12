import {
  copiarData,
  motivoObrigatorio,
  validarData,
  validarId,
} from "../shared/validacao";
import { TransferenciaParaMesmoResponsavelError } from "./errors";

export interface HistoricoResponsavelProps {
  responsavelAnteriorId: string;
  novoResponsavelId: string;
  data: Date;
  motivo: string;
}

/**
 * Registro imutável de uma transferência de responsável.
 *
 * Uma vez criado, não expõe setters nem coleções mutáveis: o histórico do
 * animal é somente-anexado e nunca sobrescrito.
 */
export class HistoricoResponsavel {
  private readonly _responsavelAnteriorId: string;
  private readonly _novoResponsavelId: string;
  private readonly _data: Date;
  private readonly _motivo: string;

  private constructor(props: HistoricoResponsavelProps) {
    this._responsavelAnteriorId = props.responsavelAnteriorId;
    this._novoResponsavelId = props.novoResponsavelId;
    this._data = copiarData(props.data);
    this._motivo = props.motivo;
    Object.freeze(this);
  }

  static criar(props: HistoricoResponsavelProps): HistoricoResponsavel {
    const responsavelAnteriorId = validarId(
      props.responsavelAnteriorId,
      "responsavelAnteriorId",
    );
    const novoResponsavelId = validarId(
      props.novoResponsavelId,
      "novoResponsavelId",
    );

    if (responsavelAnteriorId === novoResponsavelId) {
      throw new TransferenciaParaMesmoResponsavelError();
    }

    return new HistoricoResponsavel({
      responsavelAnteriorId,
      novoResponsavelId,
      data: validarData(props.data, "data"),
      motivo: motivoObrigatorio(props.motivo, "motivo"),
    });
  }

  static reconstituir(
    props: HistoricoResponsavelProps,
  ): HistoricoResponsavel {
    return new HistoricoResponsavel({
      responsavelAnteriorId: props.responsavelAnteriorId,
      novoResponsavelId: props.novoResponsavelId,
      data: copiarData(props.data),
      motivo: props.motivo,
    });
  }

  get responsavelAnteriorId(): string {
    return this._responsavelAnteriorId;
  }

  get novoResponsavelId(): string {
    return this._novoResponsavelId;
  }

  get data(): Date {
    return copiarData(this._data);
  }

  get motivo(): string {
    return this._motivo;
  }

  equals(outro: HistoricoResponsavel): boolean {
    return (
      outro instanceof HistoricoResponsavel &&
      outro._responsavelAnteriorId === this._responsavelAnteriorId &&
      outro._novoResponsavelId === this._novoResponsavelId &&
      outro._data.getTime() === this._data.getTime() &&
      outro._motivo === this._motivo
    );
  }
}
