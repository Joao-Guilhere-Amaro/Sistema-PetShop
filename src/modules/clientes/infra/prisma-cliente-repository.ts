import { and, or, orderByField, type Condition } from "@prisma/orm-postgres/orm-client";

import { db } from "../../../../prisma/db";
import { ehViolacaoDeUnicidade } from "../../../infra/prisma/unicidade";
import type {
  ClienteAtualizacao,
  ClienteCriacao,
  ClienteFiltros,
  ClientePaginado,
  ClienteRepository,
} from "../application/ports/cliente-repository";
import type { Cliente } from "../domain/cliente.entity";
import { CpfCnpjDuplicadoError } from "../domain/errors";
import { paraAtualizacao, paraCriacao, paraEntidade } from "./cliente-mapper";

/**
 * Repositório Prisma do módulo Clientes.
 *
 * Exclusão lógica: registros com `deletedAt` preenchido são invisíveis em
 * todas as operações.
 */
export class PrismaClienteRepository implements ClienteRepository {
  async listar(filtros: ClienteFiltros): Promise<ClientePaginado> {
    const colecao = db.orm.public.Cliente.where((cliente) => {
      const condicoes: Condition[] = [cliente.deletedAt.isNull()];

      if (filtros.ativo !== undefined) {
        condicoes.push(cliente.ativo.eq(filtros.ativo));
      }
      if (filtros.uf !== undefined) {
        condicoes.push(cliente.uf.eq(filtros.uf));
      }
      if (filtros.cidade !== undefined) {
        condicoes.push(cliente.cidade.ilike(filtros.cidade));
      }
      if (filtros.criadoDe !== undefined) {
        condicoes.push(cliente.createdAt.gte(filtros.criadoDe));
      }
      if (filtros.criadoAte !== undefined) {
        condicoes.push(cliente.createdAt.lte(filtros.criadoAte));
      }
      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;
        const digitos = filtros.busca.replace(/\D/g, "");

        const condicoesBusca: Condition[] = [
          cliente.nome.ilike(termo),
          cliente.email.ilike(termo),
          cliente.telefone.ilike(termo),
          cliente.cpfCnpj.ilike(termo),
        ];

        // `busca` também casa telefone/CPF-CNPJ por dígitos, ignorando máscara.
        if (digitos.length > 0) {
          const termoDigitos = `%${digitos}%`;
          condicoesBusca.push(
            cliente.telefone.ilike(termoDigitos),
            cliente.cpfCnpj.ilike(termoDigitos),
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
          "nome",
          "createdAt",
        ] as const),
        (cliente) =>
          filtros.ordem === "asc"
            ? cliente.id.asc()
            : cliente.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraEntidade), total };
  }

  async buscarPorId(id: number): Promise<Cliente | null> {
    const linha = await db.orm.public.Cliente.where((cliente) =>
      and(cliente.id.eq(id), cliente.deletedAt.isNull()),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async criar(dados: ClienteCriacao): Promise<Cliente> {
    try {
      const linha = await db.orm.public.Cliente.create(paraCriacao(dados));
      return paraEntidade(linha);
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, "cliente_cpfcnpj")) {
        throw new CpfCnpjDuplicadoError();
      }
      throw erro;
    }
  }

  async atualizar(
    id: number,
    dados: ClienteAtualizacao,
  ): Promise<Cliente | null> {
    try {
      const linha = await db.orm.public.Cliente.where((cliente) =>
        and(cliente.id.eq(id), cliente.deletedAt.isNull()),
      ).update(paraAtualizacao(dados));

      return linha ? paraEntidade(linha) : null;
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, "cliente_cpfcnpj")) {
        throw new CpfCnpjDuplicadoError();
      }
      throw erro;
    }
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Cliente | null> {
    const atual = await this.buscarPorId(id);
    if (!atual) return null;

    // Idempotente: repetir o estado atual não regrava `updatedAt`.
    if (atual.ativo === ativo) return atual;

    const linha = await db.orm.public.Cliente.where((cliente) =>
      cliente.id.eq(id),
    ).update({ ativo });

    return linha ? paraEntidade(linha) : null;
  }
}
