import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  IdentificadorInvalidoError,
  MotivoInvalidoError,
  NomeInvalidoError,
  TextoInvalidoError,
} from "./errors";

const TAMANHO_MAXIMO_NOME = 120;

/** Cópia defensiva: `Date` é mutável e nunca deve vazar por referência. */
export function copiarData(data: Date): Date {
  return new Date(data.getTime());
}

export function validarId(valor: unknown, campo = "id"): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw new IdentificadorInvalidoError(campo);
  }
  return valor.trim();
}

export function validarNome(valor: unknown, campo = "nome"): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw new DadosObrigatoriosAusentesError(campo);
  }
  const nome = valor.trim();
  if (nome.length < 2 || nome.length > TAMANHO_MAXIMO_NOME) {
    throw new NomeInvalidoError(campo);
  }
  return nome;
}

export function textoOpcional(valor: unknown, campo: string): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") throw new TextoInvalidoError(campo);
  const texto = valor.trim();
  return texto.length === 0 ? null : texto;
}

export function validarData(valor: unknown, campo = "data"): Date {
  if (!(valor instanceof Date) || Number.isNaN(valor.getTime())) {
    throw new DataInvalidaError(campo);
  }
  return copiarData(valor);
}

export function dataOpcional(valor: unknown, campo = "data"): Date | null {
  if (valor === null || valor === undefined) return null;
  return validarData(valor, campo);
}

export function motivoObrigatorio(valor: unknown, campo = "motivo"): string {
  if (typeof valor !== "string" || valor.trim().length < 3) {
    throw new MotivoInvalidoError(campo);
  }
  return valor.trim();
}

export function motivoOpcional(valor: unknown, campo = "motivo"): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") throw new MotivoInvalidoError(campo);
  const motivo = valor.trim();
  if (motivo.length === 0) return null;
  if (motivo.length < 3) throw new MotivoInvalidoError(campo);
  return motivo;
}
