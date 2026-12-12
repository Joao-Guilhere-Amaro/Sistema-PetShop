import { Cnpj } from "../../../domain/shared/cnpj";
import { Cpf } from "../../../domain/shared/cpf";
import { Email } from "../../../domain/shared/email";
import { ValorInvalidoError } from "../../../domain/shared/errors";
import { Telefone } from "../../../domain/shared/telefone";
import { textoOpcional, validarNome } from "../../../domain/shared/validacao";
import type { ClienteData } from "./cliente.entity";

/** Nome do tutor, já normalizado (2..120 caracteres). */
export function validarNomeCliente(valor: string): string {
  return validarNome(valor, "nome");
}

/**
 * CPF (11 dígitos) ou CNPJ (14 dígitos), com dígitos verificadores válidos.
 *
 * Normaliza para somente dígitos e devolve `null` quando ausente. A checagem
 * de "somente dígitos" é da borda (Zod, 400); aqui a regra é o dígito
 * verificador (422).
 */
export function normalizarCpfCnpj(
  valor: string | null | undefined,
): string | null {
  const texto = textoOpcional(valor, "cpfCnpj");
  if (texto === null) return null;

  if (texto.length === 11) return Cpf.criar(texto).valor;
  if (texto.length === 14) return Cnpj.criar(texto).valor;

  throw new ValorInvalidoError("cpfCnpj");
}

/** E-mail normalizado (minúsculo, sem espaços nas bordas). */
export function normalizarEmail(
  valor: string | null | undefined,
): string | null {
  const texto = textoOpcional(valor, "email");
  if (texto === null) return null;

  return Email.criar(texto).valor;
}

/** Telefone brasileiro válido, devolvido só com dígitos. */
export function normalizarTelefone(valor: string): string {
  return Telefone.criar(valor).valor;
}

/** UF com exatamente duas letras, em maiúsculas. */
export function normalizarUf(
  valor: string | null | undefined,
): ClienteData["uf"] {
  const texto = textoOpcional(valor, "uf");
  if (texto === null) return null;

  const uf = texto.toUpperCase();
  if (!/^[A-Z]{2}$/.test(uf)) throw new ValorInvalidoError("uf");

  return uf as ClienteData["uf"];
}

/** CEP com 8 dígitos, armazenado no formato `00000-000`. */
export function normalizarCep(
  valor: string | null | undefined,
): ClienteData["cep"] {
  const texto = textoOpcional(valor, "cep");
  if (texto === null) return null;

  const digitos = texto.replace(/\D/g, "");
  if (digitos.length !== 8) throw new ValorInvalidoError("cep");

  return `${digitos.slice(0, 5)}-${digitos.slice(5)}` as ClienteData["cep"];
}
