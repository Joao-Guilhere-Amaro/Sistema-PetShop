import { Cpf } from "../../../domain/shared/cpf";
import { Telefone } from "../../../domain/shared/telefone";
import {
  ValorInvalidoError,
  TextoInvalidoError,
} from "../../../domain/shared/errors";
import { textoOpcional, validarNome } from "../../../domain/shared/validacao";
import {
  ComissaoInvalidaError,
  DataDesligamentoInvalidaError,
} from "../../../domain/funcionario/errors";
import type { FuncionarioData } from "./funcionario.entity";

/** Tamanho máximo do cargo (texto livre; o banco não limita). */
export const TAMANHO_MAXIMO_CARGO = 60;

/** Tamanho máximo do termo de busca da listagem. */
export const TAMANHO_MAXIMO_BUSCA = 120;

/** Comissão usada quando o campo é omitido (`Decimal` tem default 0). */
export const COMISSAO_PADRAO = "0.00";

const COMISSAO_MAXIMA = 100;
const FORMATO_COMISSAO = /^\d{1,3}(\.\d{1,2})?$/;
const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Nome do funcionário, 2..120 e sem espaços nas bordas. */
export function validarNomeFuncionario(valor: string): string {
  return validarNome(valor, "nome");
}

/**
 * CPF com 11 dígitos e dígitos verificadores válidos.
 *
 * Normaliza para somente dígitos e devolve `null` quando ausente. A checagem de
 * "somente dígitos" é da borda (Zod, 400); aqui a regra é o dígito verificador
 * (422).
 */
export function normalizarCpf(
  valor: string | null | undefined,
): FuncionarioData["cpf"] {
  const texto = textoOpcional(valor, "cpf");
  if (texto === null) return null;

  return Cpf.criar(texto).valor;
}

/** Telefone brasileiro válido (10 ou 11 dígitos), devolvido só com dígitos. */
export function normalizarTelefone(
  valor: string | null | undefined,
): FuncionarioData["telefone"] {
  const texto = textoOpcional(valor, "telefone");
  if (texto === null) return null;

  return Telefone.criar(texto).valor;
}

/** Cargo: texto opcional com até 60 caracteres. */
export function normalizarCargo(
  valor: string | null | undefined,
): FuncionarioData["cargo"] {
  const texto = textoOpcional(valor, "cargo");
  if (texto === null) return null;
  if (texto.length > TAMANHO_MAXIMO_CARGO) {
    throw new TextoInvalidoError("cargo");
  }

  return texto;
}

/**
 * Comissão como string decimal, até 2 casas e na faixa `0`..`100`.
 *
 * Devolve sempre com 2 casas (`"12.5"` → `"12.50"`, `"0"` → `"0.00"`), no
 * formato do codec `pg/numeric@1`. Formato inválido (mais casas, sinal, sem
 * ponto válido) é erro de forma; faixa é regra de negócio (422).
 */
export function normalizarComissao(valor: string): string {
  if (typeof valor !== "string" || !FORMATO_COMISSAO.test(valor)) {
    throw new ValorInvalidoError("comissao");
  }

  const [inteiro, fracao = ""] = valor.split(".");
  const reais = Number(inteiro);
  const centavos = Number(fracao.padEnd(2, "0") || "0");

  if (reais > COMISSAO_MAXIMA || (reais === COMISSAO_MAXIMA && centavos > 0)) {
    throw new ComissaoInvalidaError();
  }

  return `${reais}.${String(centavos).padStart(2, "0")}`;
}

/**
 * Data de calendário `YYYY-MM-DD` válida (o dia precisa existir no calendário).
 *
 * Não há regra de futuro/passado: admissão futura e desligamento retroativo são
 * permitidos, desde que o desligamento não seja anterior à admissão.
 */
export function normalizarDataCalendario(
  valor: string,
  campo: string,
): string {
  if (typeof valor !== "string" || !FORMATO_DATA.test(valor)) {
    throw new ValorInvalidoError(campo);
  }

  const data = new Date(`${valor}T00:00:00.000Z`);
  if (
    Number.isNaN(data.getTime()) ||
    data.toISOString().slice(0, 10) !== valor
  ) {
    throw new ValorInvalidoError(campo);
  }

  return valor;
}

/** Data de calendário opcional: `null`, `undefined` ou vazio viram `null`. */
export function dataCalendarioOpcional(
  valor: string | null | undefined,
  campo: string,
): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") throw new ValorInvalidoError(campo);

  const texto = valor.trim();
  if (texto.length === 0) return null;

  return normalizarDataCalendario(texto, campo);
}

/**
 * `desligamento` não pode ser anterior a `admissao`.
 *
 * Espelha o CHECK `funcionario_periodo_valido`
 * (`prisma/contract/20-usuarios.prisma:76`).
 */
export function validarPeriodo(
  admissao: string | null,
  desligamento: string | null,
): void {
  if (admissao === null || desligamento === null) return;
  if (desligamento < admissao) throw new DataDesligamentoInvalidaError();
}
