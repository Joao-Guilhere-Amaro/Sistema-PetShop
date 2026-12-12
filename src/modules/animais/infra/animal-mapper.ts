import { Animal } from "../domain/animal.entity";
import type { AnimalData } from "../domain/animal.entity";
import type { AnimalDadosCriacao } from "../domain/animal.types";

/** Linha escalar de `Animal` como sai do Prisma. */
export type AnimalLinha = AnimalData;

/** Converte a linha do banco na entidade do módulo. */
export function paraEntidade(linha: AnimalLinha): Animal {
  return new Animal(linha);
}

/** Dados de criação no formato do `create`; `id`/datas ficam no banco. */
export function paraCriacao(dados: AnimalDadosCriacao) {
  return {
    nome: dados.nome,
    especie: dados.especie,
    raca: dados.raca,
    sexo: dados.sexo,
    nascimento: dados.nascimento,
    pesoKg: dados.pesoKg as AnimalData["pesoKg"],
    castrado: dados.castrado,
    pelagem: dados.pelagem,
    observacoes: dados.observacoes,
    alerta: dados.alerta,
    clienteId: dados.clienteId,
    ativo: dados.ativo,
  };
}

/**
 * Campos mutáveis da entidade para o `update`.
 *
 * `clienteId` (transferência) e `createdAt` não mudam aqui; `updatedAt` vem da
 * entidade para o retorno refletir o momento validado no domain.
 */
export function paraAtualizacao(animal: Animal) {
  return {
    nome: animal.nome,
    especie: animal.especie,
    raca: animal.raca,
    sexo: animal.sexo,
    nascimento: animal.nascimento,
    pesoKg: animal.pesoKg,
    castrado: animal.castrado,
    pelagem: animal.pelagem,
    observacoes: animal.observacoes,
    alerta: animal.alerta,
    ativo: animal.ativo,
    updatedAt: animal.updatedAt,
  };
}
