import type { Models } from "../../../../prisma/contract";

/**
 * Dados escalares do model Prisma `Animal`.
 *
 * Derivados do contrato para preservar nomes, nulabilidade e codecs
 * (`nascimento` como data de calendário e `pesoKg` como string decimal).
 */
export type AnimalData = Pick<
  Models.public_Animal,
  | "id"
  | "nome"
  | "especie"
  | "raca"
  | "sexo"
  | "nascimento"
  | "pesoKg"
  | "castrado"
  | "pelagem"
  | "observacoes"
  | "alerta"
  | "clienteId"
  | "ativo"
  | "deletedAt"
  | "createdAt"
  | "updatedAt"
>;

export type AnimalProps = AnimalData;

/**
 * Entidade do módulo Animais: espelho do Prisma com o comportamento de
 * atualização adicionado na Fase 2.
 */
export class Animal implements AnimalProps {
  id: AnimalData["id"];
  nome: AnimalData["nome"];
  especie: AnimalData["especie"];
  raca: AnimalData["raca"];
  sexo: AnimalData["sexo"];
  nascimento: AnimalData["nascimento"];
  pesoKg: AnimalData["pesoKg"];
  castrado: AnimalData["castrado"];
  pelagem: AnimalData["pelagem"];
  observacoes: AnimalData["observacoes"];
  alerta: AnimalData["alerta"];
  clienteId: AnimalData["clienteId"];
  ativo: AnimalData["ativo"];
  deletedAt: AnimalData["deletedAt"];
  createdAt: AnimalData["createdAt"];
  updatedAt: AnimalData["updatedAt"];

  constructor(props: AnimalProps) {
    this.id = props.id;
    this.nome = props.nome;
    this.especie = props.especie;
    this.raca = props.raca;
    this.sexo = props.sexo;
    this.nascimento = props.nascimento;
    this.pesoKg = props.pesoKg;
    this.castrado = props.castrado;
    this.pelagem = props.pelagem;
    this.observacoes = props.observacoes;
    this.alerta = props.alerta;
    this.clienteId = props.clienteId;
    this.ativo = props.ativo;
    this.deletedAt = props.deletedAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
