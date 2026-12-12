import {
  and,
  or,
  orderByField,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import type {
  AnimalFiltros,
  AnimalPaginado,
  AnimalRepository,
} from "../application/ports/animal-repository";
import type { Animal } from "../domain/animal.entity";
import type { AnimalDadosCriacao } from "../domain/animal.types";
import { paraAtualizacao, paraCriacao, paraEntidade } from "./animal-mapper";
import { dbPadrao, type AnimalDatabase } from "./database";

/**
 * Repositório Prisma do módulo Animais.
 *
 * Exclusão lógica: registros com `deletedAt` preenchido são invisíveis em
 * listagem, busca e escrita. A criação não tem conflito de unicidade (não há
 * índice único além da PK), então não há tratamento de 409 aqui.
 */
export class PrismaAnimalRepository implements AnimalRepository {
  constructor(private readonly db: AnimalDatabase = dbPadrao) {}

  async listar(filtros: AnimalFiltros): Promise<AnimalPaginado> {
    const colecao = this.db.orm.public.Animal.where((animal) => {
      const condicoes: Condition[] = [animal.deletedAt.isNull()];

      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;
        condicoes.push(
          or(
            animal.nome.ilike(termo),
            animal.raca.ilike(termo),
            animal.pelagem.ilike(termo),
          ),
        );
      }
      if (filtros.clienteId !== undefined) {
        condicoes.push(animal.clienteId.eq(filtros.clienteId));
      }
      if (filtros.especie !== undefined) {
        condicoes.push(animal.especie.eq(filtros.especie));
      }
      if (filtros.sexo !== undefined) {
        condicoes.push(animal.sexo.eq(filtros.sexo));
      }
      if (filtros.ativo !== undefined) {
        condicoes.push(animal.ativo.eq(filtros.ativo));
      }
      if (filtros.castrado !== undefined) {
        condicoes.push(animal.castrado.eq(filtros.castrado));
      }

      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
          "nome",
          "createdAt",
        ] as const),
        (animal) =>
          filtros.ordem === "asc"
            ? animal.id.asc()
            : animal.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraEntidade), total };
  }

  async buscarPorId(id: number): Promise<Animal | null> {
    const linha = await this.db.orm.public.Animal.where((animal) =>
      and(animal.id.eq(id), animal.deletedAt.isNull()),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async criar(dados: AnimalDadosCriacao): Promise<Animal> {
    const linha = await this.db.orm.public.Animal.create(paraCriacao(dados));
    return paraEntidade(linha);
  }

  async salvar(animal: Animal): Promise<Animal | null> {
    const linha = await this.db.orm.public.Animal.where((alvo) =>
      and(alvo.id.eq(animal.id), alvo.deletedAt.isNull()),
    ).update(paraAtualizacao(animal));

    return linha ? paraEntidade(linha) : null;
  }
}
