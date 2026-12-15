import {
  and,
  or,
  orderByField,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import { ehViolacaoDeUnicidade } from "../../../infra/prisma/unicidade";
import type {
  UsuarioAtualizacao,
  UsuarioCriacao,
  UsuarioFiltros,
  UsuarioPaginado,
  UsuarioRegistro,
  UsuarioRepository,
  VerificadorDeAlteracao,
} from "../application/ports/usuario-repository";
import type { Papel } from "../../../domain/usuario/papel";
import {
  EmailDuplicadoError,
  FuncionarioDoVinculoNaoEncontradoError,
} from "../domain/errors";
import { FuncionarioJaVinculadoError } from "../../auth";
import { User } from "../domain/user.entity";
import type { UserData } from "../domain/user.entity";
import { dbPadrao, type UsuarioDatabase } from "./database";
import {
  paraAtualizacao,
  paraCriacao,
  paraEntidade,
} from "./usuario-mapper";

/** Índice único de `User.email` (`prisma/contract/20-usuarios.prisma:28`). */
const INDICE_EMAIL = "User_email_key";

/** Índice único de `Funcionario.userId` (`prisma/contract/20-usuarios.prisma:67`). */
const INDICE_VINCULO = "Funcionario_userId_key";

/** Coluna Prisma correspondente à ordenação exposta no wire. */
const COLUNA_DE_ORDENACAO = {
  nome: "name",
  email: "email",
  createdAt: "createdAt",
} as const;

/**
 * Repositório Prisma do módulo Usuários.
 *
 * Garantias relevantes:
 * - e-mail único global vira `EmailDuplicadoError` (409), sem revelar a conta
 *   existente;
 * - vínculo funcionário↔usuário é 1:1 (`Funcionario.userId @unique`), criado
 *   na mesma transação da conta e traduzido para `FuncionarioJaVinculadoError`;
 * - a contagem de ADMINs ativos e a escrita de papel/situação ocorrem na mesma
 *   transação, com `FOR UPDATE` nas linhas de ADMIN ativo, para que duas
 *   requisições simultâneas não deixem a instalação sem ADMIN.
 */
export class PrismaUsuarioRepository implements UsuarioRepository {
  constructor(private readonly db: UsuarioDatabase = dbPadrao) {}

  async listar(filtros: UsuarioFiltros): Promise<UsuarioPaginado> {
    const colecao = this.db.orm.public.User.where((usuario) => {
      const condicoes: Condition[] = [];

      if (filtros.ativo !== undefined) {
        condicoes.push(usuario.ativo.eq(filtros.ativo));
      }
      if (filtros.papel !== undefined) {
        condicoes.push(usuario.papel.eq(filtros.papel as UserData["papel"]));
      }
      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;

        condicoes.push(
          or(
            usuario.name.ilike(termo),
            usuario.email.ilike(termo),
            usuario.username.ilike(termo),
          ),
        );
      }

      // Sem filtros, `and()` vazio vale TRUE e a listagem devolve tudo.
      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        orderByField(
          colecao,
          COLUNA_DE_ORDENACAO[filtros.ordenarPor],
          filtros.ordem,
          ["name", "email", "createdAt"] as const,
        ),
        (usuario) =>
          filtros.ordem === "asc" ? usuario.id.asc() : usuario.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return {
      itens: await this.comVinculo(linhas.map(paraEntidade)),
      total,
    };
  }

  async buscarPorId(id: number): Promise<UsuarioRegistro | null> {
    const linha = await this.db.orm.public.User.where((usuario) =>
      usuario.id.eq(id),
    ).first();

    if (!linha) return null;

    return this.registro(new User(linha), await this.possuiFuncionario(id));
  }

  async criar(dados: UsuarioCriacao): Promise<UsuarioRegistro> {
    return this.db.transaction(async (tx) => {
      let linha: UserData;

      try {
        linha = await tx.orm.public.User.create(paraCriacao(dados));
      } catch (erro) {
        if (ehViolacaoDeUnicidade(erro, INDICE_EMAIL)) {
          throw new EmailDuplicadoError();
        }
        throw erro;
      }

      if (dados.funcionarioId === null) {
        return this.registro(new User(linha), false);
      }

      const funcionario = await tx.orm.public.Funcionario.where((item) =>
        item.id.eq(dados.funcionarioId as number),
      )
        .forUpdate()
        .first();

      if (!funcionario) {
        throw new FuncionarioDoVinculoNaoEncontradoError();
      }
      if (funcionario.userId !== null) {
        throw new FuncionarioJaVinculadoError();
      }

      try {
        await tx.orm.public.Funcionario.where((item) =>
          item.id.eq(dados.funcionarioId as number),
        ).update({ userId: linha.id });
      } catch (erro) {
        if (ehViolacaoDeUnicidade(erro, INDICE_VINCULO)) {
          throw new FuncionarioJaVinculadoError();
        }
        throw erro;
      }

      return this.registro(new User(linha), true);
    });
  }

  async atualizar(
    id: number,
    dados: UsuarioAtualizacao,
  ): Promise<UsuarioRegistro | null> {
    let linha: UserData;

    try {
      const atualizada = await this.db.orm.public.User.where((usuario) =>
        usuario.id.eq(id),
      ).update(paraAtualizacao(dados));

      if (!atualizada) return null;
      linha = atualizada;
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_EMAIL)) {
        throw new EmailDuplicadoError();
      }
      throw erro;
    }

    return this.registro(new User(linha), await this.possuiFuncionario(id));
  }

  async alterarPapel(
    id: number,
    novoPapel: Papel,
    verificar: VerificadorDeAlteracao,
  ): Promise<UsuarioRegistro | null> {
    return this.db.transaction(async (tx) => {
      // Bloqueia todos os ADMINs ativos antes de contar. Duas transações
      // concorrentes serializam aqui; a segunda lê a contagem já atualizada.
      const adminsAtivos = await tx.orm.public.User.where((usuario) =>
        and(
          usuario.papel.eq("ADMIN" as UserData["papel"]),
          usuario.ativo.eq(true),
        ),
      )
        // Ordem fixa para que transações concorrentes adquiram os locks na
        // mesma sequência e não se matem por deadlock.
        .orderBy((usuario) => usuario.id.asc())
        .forUpdate()
        .all();

      const atual = await tx.orm.public.User.where((usuario) =>
        usuario.id.eq(id),
      ).first();
      if (!atual) return null;

      const alvo = paraEntidade(atual);
      verificar(alvo, adminsAtivos.length);

      let linha = atual;
      if (alvo.papel !== novoPapel) {
        const atualizada = await tx.orm.public.User.where((usuario) =>
          usuario.id.eq(id),
        ).update({ papel: novoPapel as UserData["papel"] });

        if (!atualizada) return null;
        linha = atualizada;
      }

      const vinculo = await tx.orm.public.Funcionario.where((item) =>
        item.userId.eq(id),
      ).first();

      return this.registro(new User(linha), vinculo !== null);
    });
  }

  async alterarStatus(
    id: number,
    ativo: boolean,
    verificar: VerificadorDeAlteracao,
  ): Promise<UsuarioRegistro | null> {
    return this.db.transaction(async (tx) => {
      const adminsAtivos = await tx.orm.public.User.where((usuario) =>
        and(
          usuario.papel.eq("ADMIN" as UserData["papel"]),
          usuario.ativo.eq(true),
        ),
      )
        // Ordem fixa para que transações concorrentes adquiram os locks na
        // mesma sequência e não se matem por deadlock.
        .orderBy((usuario) => usuario.id.asc())
        .forUpdate()
        .all();

      const atual = await tx.orm.public.User.where((usuario) =>
        usuario.id.eq(id),
      ).first();
      if (!atual) return null;

      const alvo = paraEntidade(atual);
      verificar(alvo, adminsAtivos.length);

      let linha = atual;
      if (alvo.ativo !== ativo) {
        const atualizada = await tx.orm.public.User.where((usuario) =>
          usuario.id.eq(id),
        ).update({ ativo });

        if (!atualizada) return null;
        linha = atualizada;
      }

      const vinculo = await tx.orm.public.Funcionario.where((item) =>
        item.userId.eq(id),
      ).first();

      return this.registro(new User(linha), vinculo !== null);
    });
  }

  private registro(
    usuario: User,
    possuiFuncionario: boolean,
  ): UsuarioRegistro {
    return { usuario, possuiFuncionario };
  }

  private async possuiFuncionario(usuarioId: number): Promise<boolean> {
    const vinculo = await this.db.orm.public.Funcionario.where((item) =>
      item.userId.eq(usuarioId),
    ).first();

    return vinculo !== null;
  }

  /** Completa a projeção da listagem com o vínculo de cada conta. */
  private async comVinculo(usuarios: User[]): Promise<UsuarioRegistro[]> {
    if (usuarios.length === 0) return [];

    const ids = usuarios.map((usuario) => usuario.id);
    const vinculos = await this.db.orm.public.Funcionario.where((item) =>
      item.userId.in(ids),
    ).all();
    const vinculados = new Set(
      vinculos
        .map((vinculo) => vinculo.userId)
        .filter((id): id is number => id !== null),
    );

    return usuarios.map((usuario) =>
      this.registro(usuario, vinculados.has(usuario.id)),
    );
  }
}
