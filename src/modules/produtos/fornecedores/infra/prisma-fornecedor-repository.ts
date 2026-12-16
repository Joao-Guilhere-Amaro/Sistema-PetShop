import {
  and,
  or,
  orderByField,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import { ehViolacaoDeUnicidade } from "../../../../infra/prisma/unicidade";
import type {
  FornecedorAtualizacao,
  FornecedorCriacao,
  FornecedorFiltros,
  FornecedorPaginado,
  FornecedorRepository,
} from "../application/ports/fornecedor-repository";
import type { Fornecedor } from "../domain/fornecedor.entity";
import { DocumentoDuplicadoError } from "../domain/errors";
import { dbPadrao, type FornecedorDatabase } from "./database";
import {
  paraAtualizacao,
  paraCriacao,
  paraEntidade,
} from "./fornecedor-mapper";

/** Nome da constraint única de `Fornecedor.cnpj` (visto em `pet_shop_test`). */
const CONSTRAINT_DOCUMENTO = "Fornecedor_cnpj_key";

/**
 * Repositório Prisma do módulo Fornecedores.
 *
 * Não há exclusão lógica: `Fornecedor` não tem `deletedAt`, então nada é
 * filtrado por situação. Desativar só troca `ativo`, preservando o histórico.
 */
export class PrismaFornecedorRepository implements FornecedorRepository {
  constructor(private readonly db: FornecedorDatabase = dbPadrao) {}

  async listar(filtros: FornecedorFiltros): Promise<FornecedorPaginado> {
    const colecao = this.db.orm.public.Fornecedor.where((fornecedor) => {
      const condicoes: Condition[] = [];

      if (filtros.ativo !== undefined) {
        condicoes.push(fornecedor.ativo.eq(filtros.ativo));
      }
      if (filtros.uf !== undefined) {
        condicoes.push(fornecedor.uf.eq(filtros.uf));
      }
      if (filtros.cidade !== undefined) {
        condicoes.push(fornecedor.cidade.ilike(filtros.cidade));
      }
      if (filtros.criadoDe !== undefined) {
        condicoes.push(fornecedor.createdAt.gte(filtros.criadoDe));
      }
      if (filtros.criadoAte !== undefined) {
        condicoes.push(fornecedor.createdAt.lte(filtros.criadoAte));
      }
      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;
        const digitos = filtros.busca.replace(/\D/g, "");

        const condicoesBusca: Condition[] = [
          fornecedor.razaoSocial.ilike(termo),
          fornecedor.nomeFantasia.ilike(termo),
          fornecedor.email.ilike(termo),
          fornecedor.telefone.ilike(termo),
          fornecedor.cnpj.ilike(termo),
        ];

        // `busca` também casa telefone/documento por dígitos, ignorando máscara.
        if (digitos.length > 0) {
          const termoDigitos = `%${digitos}%`;
          condicoesBusca.push(
            fornecedor.telefone.ilike(termoDigitos),
            fornecedor.cnpj.ilike(termoDigitos),
          );
        }

        condicoes.push(or(...condicoesBusca));
      }

      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
          "razaoSocial",
          "createdAt",
        ] as const),
        (fornecedor) =>
          filtros.ordem === "asc"
            ? fornecedor.id.asc()
            : fornecedor.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraEntidade), total };
  }

  async buscarPorId(id: number): Promise<Fornecedor | null> {
    const linha = await this.db.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.eq(id),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async criar(dados: FornecedorCriacao): Promise<Fornecedor> {
    try {
      const linha = await this.db.orm.public.Fornecedor.create(paraCriacao(dados));
      return paraEntidade(linha);
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, CONSTRAINT_DOCUMENTO)) {
        throw new DocumentoDuplicadoError();
      }
      throw erro;
    }
  }

  async atualizar(
    id: number,
    dados: FornecedorAtualizacao,
  ): Promise<Fornecedor | null> {
    try {
      const linha = await this.db.orm.public.Fornecedor.where((fornecedor) =>
        fornecedor.id.eq(id),
      ).update(paraAtualizacao(dados));

      return linha ? paraEntidade(linha) : null;
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, CONSTRAINT_DOCUMENTO)) {
        throw new DocumentoDuplicadoError();
      }
      throw erro;
    }
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Fornecedor | null> {
    const atual = await this.buscarPorId(id);
    if (!atual) return null;

    // Idempotente: repetir o estado atual não regrava `updatedAt`.
    if (atual.ativo === ativo) return atual;

    const linha = await this.db.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.eq(id),
    ).update({ ativo });

    return linha ? paraEntidade(linha) : null;
  }
}
