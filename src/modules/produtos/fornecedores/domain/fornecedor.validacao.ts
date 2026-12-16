import { Cnpj } from "../../../../domain/shared/cnpj";
import { Cpf } from "../../../../domain/shared/cpf";
import { Email } from "../../../../domain/shared/email";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { Telefone } from "../../../../domain/shared/telefone";
import {
  textoOpcional,
  validarNome,
} from "../../../../domain/shared/validacao";
import type { Fornecedor } from "./fornecedor.entity";

/**
 * Regras semânticas de Fornecedores (HTTP 422).
 *
 * A checagem de "somente dígitos" e os limites de tamanho dos textos são da
 * borda (Zod, 400); aqui ficam dígito verificador, e-mail, telefone/DDD, UF e
 * CEP, como em `src/modules/clientes/domain/cliente.validacao.ts:21-31`.
 */

/** Razão social já normalizada (2..120 caracteres). */
export function validarRazaoSocial(valor: string): string {
  return validarNome(valor, "razaoSocial");
}

/**
 * Documento do fornecedor: CPF (11 dígitos) ou CNPJ (14), com dígitos
 * verificadores válidos.
 *
 * Decisão D1: a coluna Prisma se chama `cnpj`, mas o wire usa `documento` e
 * aceita CPF. Devolve `null` quando ausente (o documento é opcional, como no
 * Prisma).
 */
export function normalizarDocumento(
  valor: string | null | undefined,
): string | null {
  const texto = textoOpcional(valor, "documento");
  if (texto === null) return null;

  if (texto.length === 11) return Cpf.criar(texto).valor;
  if (texto.length === 14) return Cnpj.criar(texto).valor;

  throw new ValorInvalidoError("documento");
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
export function normalizarTelefone(
  valor: string | null | undefined,
): string | null {
  const texto = textoOpcional(valor, "telefone");
  if (texto === null) return null;

  return Telefone.criar(texto).valor;
}

/** UF com exatamente duas letras, em maiúsculas. */
export function normalizarUf(
  valor: string | null | undefined,
): Fornecedor["uf"] {
  const texto = textoOpcional(valor, "uf");
  if (texto === null) return null;

  const uf = texto.toUpperCase();
  if (!/^[A-Z]{2}$/.test(uf)) throw new ValorInvalidoError("uf");

  return uf as Fornecedor["uf"];
}

/** CEP com 8 dígitos, armazenado no formato `00000-000`. */
export function normalizarCep(
  valor: string | null | undefined,
): Fornecedor["cep"] {
  const texto = textoOpcional(valor, "cep");
  if (texto === null) return null;

  const digitos = texto.replace(/\D/g, "");
  if (digitos.length !== 8) throw new ValorInvalidoError("cep");

  return `${digitos.slice(0, 5)}-${digitos.slice(5)}` as Fornecedor["cep"];
}
