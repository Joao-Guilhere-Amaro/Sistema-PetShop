import {
  copiarData,
  dataOpcional,
  textoOpcional,
  validarData,
  validarNome,
} from "../shared/validacao";
import { IdentificacaoAnimalInvalidaError } from "./errors";

/** Espécies aceitas pelo petshop. */
export const ESPECIES = [
  "CACHORRO",
  "GATO",
  "AVE",
  "ROEDOR",
  "REPTIL",
  "OUTRO",
] as const;

export type Especie = (typeof ESPECIES)[number];

export const SEXOS_ANIMAL = ["MACHO", "FEMEA"] as const;

export type SexoAnimal = (typeof SEXOS_ANIMAL)[number];

export interface IdentificacaoAnimalProps {
  nome: string;
  especie: Especie;
  raca?: string | null;
  sexo?: SexoAnimal | null;
  nascimento?: Date | null;
}

interface IdentificacaoNormalizada {
  nome: string;
  especie: Especie;
  raca: string | null;
  sexo: SexoAnimal | null;
  nascimento: Date | null;
}

/**
 * Identificação do animal como value object imutável. A data de nascimento
 * só pode ser validada contra uma data de referência recebida por parâmetro,
 * nunca contra o relógio do sistema.
 */
export class IdentificacaoAnimal {
  private readonly _nome: string;
  private readonly _especie: Especie;
  private readonly _raca: string | null;
  private readonly _sexo: SexoAnimal | null;
  private readonly _nascimento: Date | null;

  private constructor(props: IdentificacaoNormalizada) {
    this._nome = props.nome;
    this._especie = props.especie;
    this._raca = props.raca;
    this._sexo = props.sexo;
    this._nascimento = props.nascimento ? copiarData(props.nascimento) : null;
    Object.freeze(this);
  }

  static criar(
    props: IdentificacaoAnimalProps,
    hoje: Date,
  ): IdentificacaoAnimal {
    const referencia = validarData(hoje, "hoje");
    const nome = validarNome(props.nome, "nome");

    if (!(ESPECIES as readonly string[]).includes(props.especie)) {
      throw new IdentificacaoAnimalInvalidaError(
        "a espécie informada não é válida.",
      );
    }

    if (
      props.sexo !== null &&
      props.sexo !== undefined &&
      !(SEXOS_ANIMAL as readonly string[]).includes(props.sexo)
    ) {
      throw new IdentificacaoAnimalInvalidaError(
        "o sexo informado não é válido.",
      );
    }

    const raca = textoOpcional(props.raca, "raca");
    const nascimento = dataOpcional(props.nascimento, "nascimento");

    if (nascimento !== null) {
      if (nascimento.getTime() > referencia.getTime()) {
        throw new IdentificacaoAnimalInvalidaError(
          "a data de nascimento não pode estar no futuro.",
        );
      }
      if (nascimento.getFullYear() < 1900) {
        throw new IdentificacaoAnimalInvalidaError(
          "a data de nascimento é anterior a 1900.",
        );
      }
    }

    return new IdentificacaoAnimal({
      nome,
      especie: props.especie,
      raca,
      sexo: props.sexo ?? null,
      nascimento,
    });
  }

  static reconstituir(
    props: IdentificacaoAnimalProps,
  ): IdentificacaoAnimal {
    return new IdentificacaoAnimal({
      nome: props.nome,
      especie: props.especie,
      raca: props.raca ?? null,
      sexo: props.sexo ?? null,
      nascimento: props.nascimento ? copiarData(props.nascimento) : null,
    });
  }

  get nome(): string {
    return this._nome;
  }

  get especie(): Especie {
    return this._especie;
  }

  get raca(): string | null {
    return this._raca;
  }

  get sexo(): SexoAnimal | null {
    return this._sexo;
  }

  get nascimento(): Date | null {
    return this._nascimento ? copiarData(this._nascimento) : null;
  }

  equals(outro: IdentificacaoAnimal): boolean {
    return (
      outro instanceof IdentificacaoAnimal &&
      outro._nome === this._nome &&
      outro._especie === this._especie &&
      outro._raca === this._raca &&
      outro._sexo === this._sexo &&
      mesmaData(outro._nascimento, this._nascimento)
    );
  }
}

function mesmaData(a: Date | null, b: Date | null): boolean {
  if (a === null || b === null) return a === b;
  return a.getTime() === b.getTime();
}
