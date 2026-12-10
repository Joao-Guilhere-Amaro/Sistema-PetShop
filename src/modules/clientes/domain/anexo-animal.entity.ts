import type { Models } from '../../../../prisma/contract';

import type { Animal } from './animal.entity';

/**
 * Dados escalares do model Prisma `AnexoAnimal`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type AnexoAnimalData = Pick<
  Models.public_AnexoAnimal,
  'id' | 'animalId' | 'nome' | 'chave' | 'mimeType' | 'tamanhoBytes' | 'descricao' | 'createdAt' | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `AnexoAnimal` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface AnexoAnimalRelacionamentos {
  /** N:1; alvo: `Animal`. */
  animal: Animal;
}

export type AnexoAnimalProps = AnexoAnimalData & Partial<AnexoAnimalRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `AnexoAnimal`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class AnexoAnimal implements AnexoAnimalProps {
  id: AnexoAnimalData['id'];
  animalId: AnexoAnimalData['animalId'];
  nome: AnexoAnimalData['nome'];
  chave: AnexoAnimalData['chave'];
  mimeType: AnexoAnimalData['mimeType'];
  tamanhoBytes: AnexoAnimalData['tamanhoBytes'];
  descricao: AnexoAnimalData['descricao'];
  createdAt: AnexoAnimalData['createdAt'];
  updatedAt: AnexoAnimalData['updatedAt'];
  animal?: Animal;

  constructor(props: AnexoAnimalProps) {
    this.id = props.id;
    this.animalId = props.animalId;
    this.nome = props.nome;
    this.chave = props.chave;
    this.mimeType = props.mimeType;
    this.tamanhoBytes = props.tamanhoBytes;
    this.descricao = props.descricao;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.animal = props.animal;
  }
}
