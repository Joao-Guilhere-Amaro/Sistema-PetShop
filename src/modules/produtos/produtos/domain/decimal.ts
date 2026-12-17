import { ValorInvalidoError } from "../../../../domain/shared/errors";

const FORMATO_DECIMAL = /^-?\d+(?:\.(\d+))?$/;

/**
 * Valida e normaliza um decimal em string para a escala da coluna.
 *
 * Aceita sinal (para que o valor negativo seja rejeitado como regra de domínio
 * com 422, não como erro de forma); limita a escala e a quantidade de dígitos
 * inteiros ao `Decimal(precision, scale)` do contrato Prisma.
 */
export function normalizarDecimal(
  valor: string,
  casas: number,
  digitosInteiros: number,
  campo: string,
): string {
  if (typeof valor !== "string") throw new ValorInvalidoError(campo);

  const correspondencia = FORMATO_DECIMAL.exec(valor);
  if (!correspondencia) throw new ValorInvalidoError(campo);

  const fracaoInformada = correspondencia[1] ?? "";
  if (fracaoInformada.length > casas) {
    throw new ValorInvalidoError(campo);
  }

  const negativo = valor.startsWith("-");
  const semSinal = negativo ? valor.slice(1) : valor;
  const [parteInteira, parteFracionaria = ""] = semSinal.split(".");
  const inteiro = parteInteira.replace(/^0+/, "") || "0";

  if (inteiro.length > digitosInteiros) {
    throw new ValorInvalidoError(campo);
  }

  const fracao = parteFracionaria.padEnd(casas, "0");
  const normalizado = `${inteiro}.${fracao}`;

  if (negativo && !/^0(\.0+)?$/.test(normalizado)) {
    throw new ValorInvalidoError(campo);
  }

  return normalizado;
}

/** Converte um decimal em string (escala `casas`) para inteiro escalado. */
export function decimalParaEscalado(valor: string, casas: number): bigint {
  const correspondencia = /^(-?)(\d+)(?:\.(\d+))?$/.exec(valor);
  if (!correspondencia) throw new Error(`Decimal inválido: ${valor}`);

  const [, sinal, inteiro, fracaoInformada = ""] = correspondencia;
  if (fracaoInformada.length > casas) {
    throw new Error(`Decimal com escala acima de ${casas}: ${valor}`);
  }

  const fracao = fracaoInformada.padEnd(casas, "0");
  const escalado = BigInt(`${inteiro}${fracao}`);
  return sinal === "-" ? -escalado : escalado;
}

/** Formata um inteiro escalado como decimal em string com `casas` casas. */
export function escaladoParaDecimal(escalado: bigint, casas: number): string {
  const negativo = escalado < 0n;
  const absoluto = negativo ? -escalado : escalado;
  const texto = absoluto.toString().padStart(casas + 1, "0");
  const inteiro = texto.slice(0, -casas) || "0";
  const fracao = texto.slice(-casas);

  return `${negativo ? "-" : ""}${inteiro}.${fracao}`;
}
