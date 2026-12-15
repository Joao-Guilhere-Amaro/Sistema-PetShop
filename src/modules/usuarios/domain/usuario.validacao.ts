import { Email } from "../../../domain/shared/email";
import { ValorInvalidoError } from "../../../domain/shared/errors";
import { validarNome } from "../../../domain/shared/validacao";
import { validarPapel } from "../../../domain/usuario/papel";
import type { Papel } from "../../../domain/usuario/papel";
import { SenhaFracaError } from "./errors";

/** Comprimento mínimo da senha no `POST /usuarios` (regra do domínio). */
export const SENHA_MINIMA = 10;

/** Comprimento máximo da senha no `POST /usuarios`. */
export const SENHA_MAXIMA = 128;

/** Tamanho máximo do termo de busca da listagem. */
export const TAMANHO_MAXIMO_BUSCA = 120;

/**
 * Nome de exibição, 2..120 e sem espaços nas bordas.
 *
 * Reaproveita `validarNome` do domínio compartilhado: nome curto ou ausente é
 * erro de regra (422), não de forma.
 */
export function validarNomeUsuario(valor: unknown): string {
  return validarNome(valor, "nome");
}

/**
 * E-mail normalizado para minúsculas e sem espaços nas bordas.
 *
 * O formato já passou pela borda (Zod, 400); aqui vale a regra completa do
 * objeto de valor `Email` (422). A normalização garante que a unicidade do
 * banco seja comparada em minúsculas.
 */
export function normalizarEmail(valor: unknown): string {
  return Email.criar(valor as string).valor;
}

/**
 * Senha em texto no momento da criação.
 *
 * Não há `trim`: espaços fazem parte da senha. O valor só existe em memória
 * até virar hash e nunca é devolvido nem registrado em log.
 */
export function validarSenha(valor: unknown): string {
  if (
    typeof valor !== "string" ||
    valor.length < SENHA_MINIMA ||
    valor.length > SENHA_MAXIMA
  ) {
    throw new SenhaFracaError();
  }

  return valor;
}

/** Papel do enum `PapelUsuario`; membro fora da lista é erro de domínio (422). */
export function validarPapelUsuario(valor: unknown): Papel {
  return validarPapel(valor);
}

/**
 * Identificador de funcionário para o vínculo opcional.
 *
 * `Funcionario.id` é `Int` positivo. O `null` é tratado pelo caso de uso como
 * "sem vínculo"; aqui só se valida o número.
 */
export function validarFuncionarioId(valor: unknown): number {
  if (!Number.isInteger(valor) || (valor as number) < 1) {
    throw new ValorInvalidoError("funcionarioId");
  }

  return valor as number;
}
