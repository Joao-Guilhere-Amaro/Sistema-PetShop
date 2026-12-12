import type { Models } from "../../../../prisma/contract";
import { ValorInvalidoError } from "../../../domain/shared/errors";
import type { AnimalDadosAtualizacao } from "./animal.types";
import {
  normalizarEspecie,
  normalizarNascimento,
  normalizarNome,
  normalizarPeso,
  normalizarSexo,
  normalizarTextoOpcional,
} from "./animal.validacao";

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

  /** Aplica um PATCH parcial; valida e normaliza só os campos presentes. */
  atualizar(dados: AnimalDadosAtualizacao, agora: Date): void {
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError("body");
    }

    if (dados.nome !== undefined) this.nome = normalizarNome(dados.nome);
    if (dados.especie !== undefined) {
      this.especie = normalizarEspecie(dados.especie);
    }
    if (dados.raca !== undefined) {
      this.raca = normalizarTextoOpcional(dados.raca, "raca");
    }
    if (dados.sexo !== undefined) this.sexo = normalizarSexo(dados.sexo);
    if (dados.nascimento !== undefined) {
      this.nascimento = normalizarNascimento(dados.nascimento, agora);
    }
    if (dados.pesoKg !== undefined) {
      this.pesoKg = normalizarPeso(dados.pesoKg) as AnimalData["pesoKg"];
    }
    if (dados.castrado !== undefined) this.castrado = dados.castrado;
    if (dados.pelagem !== undefined) {
      this.pelagem = normalizarTextoOpcional(dados.pelagem, "pelagem");
    }
    if (dados.observacoes !== undefined) {
      this.observacoes = normalizarTextoOpcional(
        dados.observacoes,
        "observacoes",
      );
    }
    if (dados.alerta !== undefined) {
      this.alerta = normalizarTextoOpcional(dados.alerta, "alerta");
    }

    this.updatedAt = agora;
  }

  /** Ativa/inativa. Devolve `false` quando o estado já é o pedido. */
  alterarStatus(ativo: boolean, agora: Date): boolean {
    if (this.ativo === ativo) return false;

    this.ativo = ativo;
    this.updatedAt = agora;
    return true;
  }
}
