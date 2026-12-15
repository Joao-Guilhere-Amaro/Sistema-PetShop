import {
  and,
  or,
  orderByField,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import { ehViolacaoDeUnicidade } from "../../../infra/prisma/unicidade";
import type {
  FuncionarioAtualizacao,
  FuncionarioCriacao,
  FuncionarioFiltros,
  FuncionarioPaginado,
  FuncionarioRepository,
} from "../application/ports/funcionario-repository";
import type { Funcionario } from "../domain/funcionario.entity";
import { FuncionarioCpfDuplicadoError } from "../domain/errors";
import { dbPadrao, type FuncionarioDatabase } from "./database";
import { paraAtualizacao, paraCriacao, paraEntidade } from "./funcionario-mapper";

/** Índice único de `Funcionario.cpf` (`prisma/contract/20-usuarios.prisma:59`). */
const INDICE_CPF = "Funcionario_cpf_key";

/**
 * Repositório Prisma do módulo Funcionários.
 *
 * Não há exclusão lógica: `Funcionario` não tem `deletedAt`, então toda linha
 * existe. Desligar é `ativo = false`. A unicidade de `cpf` é global (vale
 * também para desligados) e vira `409 FUNCIONARIO_CPF_DUPLICADO`.
 */
export class PrismaFuncionarioRepository implements FuncionarioRepository {
  constructor(private readonly db: FuncionarioDatabase = dbPadrao) {}

  async listar(filtros: FuncionarioFiltros): Promise<FuncionarioPaginado> {
    const colecao = this.db.orm.public.Funcionario.where((funcionario) => {
      const condicoes: Condition[] = [];

      if (filtros.ativo !== undefined) {
        condicoes.push(funcionario.ativo.eq(filtros.ativo));
      }
      if (filtros.cargo !== undefined) {
        condicoes.push(funcionario.cargo.ilike(filtros.cargo));
      }
      if (filtros.admissaoDe !== undefined) {
        condicoes.push(funcionario.admissao.gte(filtros.admissaoDe));
      }
      if (filtros.admissaoAte !== undefined) {
        condicoes.push(funcionario.admissao.lte(filtros.admissaoAte));
      }
      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;
        const digitos = filtros.busca.replace(/\D/g, "");

        const condicoesBusca: Condition[] = [
          funcionario.nome.ilike(termo),
          funcionario.cargo.ilike(termo),
          funcionario.cpf.ilike(termo),
        ];

        // `busca` também casa CPF por dígitos, ignorando máscara.
        if (digitos.length > 0) {
          condicoesBusca.push(funcionario.cpf.ilike(`%${digitos}%`));
        }

        condicoes.push(or(...condicoesBusca));
      }

      // Sem filtros, `and()` vazio vale TRUE e a listagem devolve tudo.
      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
          "nome",
          "admissao",
          "createdAt",
        ] as const),
        (funcionario) =>
          filtros.ordem === "asc"
            ? funcionario.id.asc()
            : funcionario.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraEntidade), total };
  }

  async buscarPorId(id: number): Promise<Funcionario | null> {
    const linha = await this.db.orm.public.Funcionario.where((funcionario) =>
      funcionario.id.eq(id),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async criar(dados: FuncionarioCriacao): Promise<Funcionario> {
    try {
      const linha = await this.db.orm.public.Funcionario.create(
        paraCriacao(dados),
      );
      return paraEntidade(linha);
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_CPF)) {
        throw new FuncionarioCpfDuplicadoError();
      }
      throw erro;
    }
  }

  async atualizar(
    id: number,
    dados: FuncionarioAtualizacao,
  ): Promise<Funcionario | null> {
    try {
      const linha = await this.db.orm.public.Funcionario.where((funcionario) =>
        funcionario.id.eq(id),
      ).update(paraAtualizacao(dados));

      return linha ? paraEntidade(linha) : null;
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_CPF)) {
        throw new FuncionarioCpfDuplicadoError();
      }
      throw erro;
    }
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Funcionario | null> {
    const atual = await this.buscarPorId(id);
    if (!atual) return null;

    // Idempotente: repetir o estado atual não regrava `updatedAt`. A rota
    // nunca toca `desligamento` (decisão D2).
    if (atual.ativo === ativo) return atual;

    const linha = await this.db.orm.public.Funcionario.where((funcionario) =>
      funcionario.id.eq(id),
    ).update({ ativo });

    return linha ? paraEntidade(linha) : null;
  }
}
