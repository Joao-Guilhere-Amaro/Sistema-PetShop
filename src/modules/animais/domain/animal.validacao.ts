import {
  ESPECIES,
  SEXOS_ANIMAL,
} from "../../../domain/animal/identificacao-animal";
import {
  IdentificacaoAnimalInvalidaError,
  PesoAnimalInvalidoError,
} from "../../../domain/animal/errors";
import { textoOpcional, validarNome } from "../../../domain/shared/validacao";
import type { AnimalData } from "./animal.entity";

const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_PESO = /^\d+(\.\d{1,3})?$/;
const PESO_MAXIMO = 999.999;

/** Nome do animal, 2..120 e sem espaços nas bordas. */
export function normalizarNome(valor: string): string {
  return validarNome(valor, "nome");
}

/** Espécie precisa ser um dos valores do Prisma. */
export function normalizarEspecie(valor: string): AnimalData["especie"] {
  if (!(ESPECIES as readonly string[]).includes(valor)) {
    throw new IdentificacaoAnimalInvalidaError(
      "a espécie informada não é válida.",
    );
  }
  return valor as AnimalData["especie"];
}

/** Sexo nulo ou `MACHO`/`FEMEA`. */
export function normalizarSexo(
  valor: string | null,
): AnimalData["sexo"] {
  if (valor === null) return null;
  if (!(SEXOS_ANIMAL as readonly string[]).includes(valor)) {
    throw new IdentificacaoAnimalInvalidaError(
      "o sexo informado não é válido.",
    );
  }
  return valor as AnimalData["sexo"];
}

/** Data de calendário `YYYY-MM-DD`, não futura e a partir de 1900. */
export function normalizarNascimento(
  valor: string | null,
  hoje: Date,
): string | null {
  if (valor === null) return null;

  if (!FORMATO_DATA.test(valor)) {
    throw new IdentificacaoAnimalInvalidaError(
      "a data de nascimento deve estar no formato YYYY-MM-DD.",
    );
  }

  const data = new Date(`${valor}T00:00:00.000Z`);
  if (
    Number.isNaN(data.getTime()) ||
    data.toISOString().slice(0, 10) !== valor
  ) {
    throw new IdentificacaoAnimalInvalidaError(
      "a data de nascimento informada é inválida.",
    );
  }

  if (data.getTime() > hoje.getTime()) {
    throw new IdentificacaoAnimalInvalidaError(
      "a data de nascimento não pode estar no futuro.",
    );
  }
  if (data.getUTCFullYear() < 1900) {
    throw new IdentificacaoAnimalInvalidaError(
      "a data de nascimento é anterior a 1900.",
    );
  }

  return valor;
}

/** Peso decimal `> 0`, no máximo 3 casas e até 999.999; devolve 3 casas. */
export function normalizarPeso(valor: string | null): string | null {
  if (valor === null) return null;

  if (!FORMATO_PESO.test(valor)) throw new PesoAnimalInvalidoError();

  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0 || numero > PESO_MAXIMO) {
    throw new PesoAnimalInvalidoError();
  }

  return numero.toFixed(3);
}

/** Texto opcional: trim e vazio vira `null`. */
export function normalizarTextoOpcional(
  valor: string | null,
  campo: string,
): string | null {
  return textoOpcional(valor, campo);
}
