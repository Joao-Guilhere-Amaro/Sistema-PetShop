import { and, orderByField, type Condition } from "@prisma/orm-postgres/orm-client";

import { FuncionarioNaoEncontradoError } from "../../../domain/funcionario/errors";
import type { StatusAgendamento } from "../../../domain/agendamento/status-agendamento";
import {
  STATUS_QUE_OCUPAM_AGENDA,
  statusOcupaAgenda,
} from "../domain/agendamento.validacao";
import {
  AgendamentoConflitoHorarioError,
  AgendamentoNaoEditavelError,
  AgendamentoStatusInvalidoError,
} from "../domain/errors";
import type { Agendamento } from "../domain/agendamento.entity";
import type {
  AgendamentoAtualizacao,
  AgendamentoCriacao,
  AgendamentoFiltros,
  AgendamentoPaginado,
  AgendamentoRepository,
  AgendamentoStatusAtualizacao,
} from "../application/ports/agendamento-repository";
import {
  paraAtualizacao,
  paraCriacao,
  paraEntidade,
  paraItemCriacao,
} from "./agendamento-mapper";
import { dbPadrao, type AgendamentosDatabase } from "./database";

type DbTransacao = Parameters<
  Parameters<AgendamentosDatabase["transaction"]>[0]
>[0];

/**
 * Repositório Prisma do módulo Agendamentos.
 *
 * Criação, alteração e remoção de itens rodam em transação. O funcionário é
 * bloqueado com `FOR UPDATE` e o conflito é reconferido dentro da transação
 * (D5); sem funcionário não há checagem de conflito.
 */
export class PrismaAgendamentoRepository implements AgendamentoRepository {
  constructor(private readonly db: AgendamentosDatabase = dbPadrao) {}

  async listar(filtros: AgendamentoFiltros): Promise<AgendamentoPaginado> {
    const colecao = this.db.orm.public.Agendamento.where((agendamento) => {
      const condicoes: Condition[] = [];
      if (filtros.de !== undefined) {
        condicoes.push(agendamento.inicio.gte(filtros.de));
      }
      if (filtros.ate !== undefined) {
        condicoes.push(agendamento.inicio.lte(filtros.ate));
      }
      if (filtros.funcionarioId !== undefined) {
        condicoes.push(
          agendamento.funcionarioId.eq(filtros.funcionarioId),
        );
      }
      if (filtros.status !== undefined) {
        condicoes.push(
          agendamento.status.eq(filtros.status as Agendamento["status"]),
        );
      }
      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
          "inicio",
          "createdAt",
        ] as const),
        (agendamento) =>
          filtros.ordem === "asc"
            ? agendamento.id.asc()
            : agendamento.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: await this.comItens(linhas), total };
  }

  async buscarPorId(id: number): Promise<Agendamento | null> {
    const linha = await this.db.orm.public.Agendamento.where((agendamento) =>
      agendamento.id.eq(id),
    ).first();
    if (!linha) return null;
    const itens = await this.db.orm.public.AgendamentoServico.where((item) =>
      item.agendamentoId.eq(id),
    )
      .orderBy((item) => item.id.asc())
      .all();
    return paraEntidade(linha, itens);
  }

  async criar(dados: AgendamentoCriacao): Promise<Agendamento> {
    return this.db.transaction(async (tx) => {
      if (dados.funcionarioId !== null) {
        const funcionario = await tx.orm.public.Funcionario.where((item) =>
          item.id.eq(dados.funcionarioId as number),
        )
          .forUpdate()
          .first();
        if (!funcionario) {
          throw new FuncionarioNaoEncontradoError(String(dados.funcionarioId));
        }
        await this.garantirSemConflito(
          tx,
          dados.funcionarioId,
          dados.inicio,
          dados.fim,
          null,
        );
      }

      const linha = await tx.orm.public.Agendamento.create(paraCriacao(dados));
      const itens = [];
      for (const item of dados.itens) {
        const criado = await tx.orm.public.AgendamentoServico.create({
          agendamentoId: linha.id,
          ...paraItemCriacao(item),
        });
        itens.push(criado);
      }
      return paraEntidade(linha, itens);
    });
  }

  async atualizar(
    id: number,
    dados: AgendamentoAtualizacao,
  ): Promise<Agendamento | null> {
    return this.db.transaction(async (tx) => {
      const atual = await tx.orm.public.Agendamento.where((agendamento) =>
        agendamento.id.eq(id),
      )
        .forUpdate()
        .first();
      if (!atual) return null;
      if (atual.status !== "AGENDADO" && atual.status !== "CONFIRMADO") {
        throw new AgendamentoNaoEditavelError(atual.status);
      }

      const funcionarioId =
        dados.funcionarioId !== undefined
          ? dados.funcionarioId
          : atual.funcionarioId;
      const inicio = dados.inicio ?? atual.inicio;
      const fim = dados.fim ?? atual.fim;

      if (funcionarioId !== null && funcionarioId !== undefined) {
        const funcionario = await tx.orm.public.Funcionario.where((item) =>
          item.id.eq(funcionarioId),
        )
          .forUpdate()
          .first();
        if (!funcionario) {
          throw new FuncionarioNaoEncontradoError(String(funcionarioId));
        }
        if (
          dados.funcionarioId !== undefined ||
          dados.inicio !== undefined ||
          dados.fim !== undefined
        ) {
          await this.garantirSemConflito(
            tx,
            funcionarioId,
            inicio,
            fim,
            id,
          );
        }
      }

      const atualizacao = paraAtualizacao(dados);
      if (Object.keys(atualizacao).length > 0) {
        await tx.orm.public.Agendamento.where((agendamento) =>
          agendamento.id.eq(id),
        ).update(atualizacao);
      }

      if (dados.itens !== undefined) {
        await tx.orm.public.AgendamentoServico.where((item) =>
          item.agendamentoId.eq(id),
        ).deleteAll();
        for (const item of dados.itens) {
          await tx.orm.public.AgendamentoServico.create({
            agendamentoId: id,
            ...paraItemCriacao(item),
          });
        }
      }

      const linha = await tx.orm.public.Agendamento.where((agendamento) =>
        agendamento.id.eq(id),
      ).first();
      if (!linha) return null;
      const itens = await tx.orm.public.AgendamentoServico.where((item) =>
        item.agendamentoId.eq(id),
      )
        .orderBy((item) => item.id.asc())
        .all();
      return paraEntidade(linha, itens);
    });
  }

  async alterarStatus(
    id: number,
    dados: AgendamentoStatusAtualizacao,
    statusEsperado: StatusAgendamento,
  ): Promise<Agendamento | null> {
    const linha = await this.db.orm.public.Agendamento.where((agendamento) =>
      and(
        agendamento.id.eq(id),
        agendamento.status.eq(statusEsperado as Agendamento["status"]),
      ),
    ).update({
      status: dados.status as Agendamento["status"],
      ...(dados.canceladoEm !== undefined
        ? { canceladoEm: dados.canceladoEm }
        : {}),
      ...(dados.motivoCancelamento !== undefined
        ? { motivoCancelamento: dados.motivoCancelamento }
        : {}),
      ...(dados.observacoes !== undefined
        ? { observacoes: dados.observacoes }
        : {}),
    });
    if (!linha) {
      const atual = await this.db.orm.public.Agendamento.where((agendamento) =>
        agendamento.id.eq(id),
      ).first();
      if (!atual) return null;
      throw new AgendamentoStatusInvalidoError(
        atual.status as StatusAgendamento,
        dados.status,
      );
    }
    const itens = await this.db.orm.public.AgendamentoServico.where((item) =>
      item.agendamentoId.eq(id),
    )
      .orderBy((item) => item.id.asc())
      .all();
    return paraEntidade(linha, itens);
  }

  async listarNoIntervalo(
    inicio: Date,
    fim: Date,
    funcionarioId?: number,
  ): Promise<Agendamento[]> {
    const linhas = await this.db.orm.public.Agendamento.where((agendamento) => {
      const condicoes: Condition[] = [
        agendamento.inicio.lt(fim),
        agendamento.fim.gt(inicio),
      ];
      if (funcionarioId !== undefined) {
        condicoes.push(agendamento.funcionarioId.eq(funcionarioId));
      }
      return and(...condicoes);
    })
      .orderBy((agendamento) => agendamento.inicio.asc())
      .all();
    return this.comItens(linhas);
  }

  private async comItens(
    linhas: Array<Parameters<typeof paraEntidade>[0]>,
  ): Promise<Agendamento[]> {
    if (linhas.length === 0) return [];
    const ids = linhas.map((linha) => linha.id);
    const itens = await this.db.orm.public.AgendamentoServico.where((item) =>
      item.agendamentoId.in(ids),
    )
      .orderBy((item) => item.id.asc())
      .all();

    const porAgendamento = new Map<
      number,
      Array<(typeof itens)[number]>
    >();
    for (const item of itens) {
      const atuais = porAgendamento.get(item.agendamentoId) ?? [];
      atuais.push(item);
      porAgendamento.set(item.agendamentoId, atuais);
    }
    return linhas.map((linha) =>
      paraEntidade(linha, porAgendamento.get(linha.id) ?? []),
    );
  }

  private async garantirSemConflito(
    tx: DbTransacao,
    funcionarioId: number,
    inicio: Date,
    fim: Date,
    ignorarAgendamentoId: number | null,
  ): Promise<void> {
    const configuracao = await tx.orm.public.ConfiguracaoAgendamento.where(
      (item) => item.id.eq(1),
    ).first();
    const intervaloMs =
      Math.max(0, configuracao?.intervaloEntreAgendamentosMinutos ?? 0) *
      60_000;

    const agendamentos = await tx.orm.public.Agendamento.where((agendamento) => {
      const condicoes: Condition[] = [
        agendamento.funcionarioId.eq(funcionarioId),
        agendamento.status.in(
          [...STATUS_QUE_OCUPAM_AGENDA] as Agendamento["status"][],
        ),
        agendamento.inicio.lt(new Date(fim.getTime() + intervaloMs)),
        agendamento.fim.gt(new Date(inicio.getTime() - intervaloMs)),
      ];
      return and(...condicoes);
    })
      .orderBy((agendamento) => agendamento.id.asc())
      .all();

    if (
      agendamentos.some(
        (agendamento) =>
          agendamento.id !== ignorarAgendamentoId &&
          statusOcupaAgenda(agendamento.status as StatusAgendamento),
      )
    ) {
      throw new AgendamentoConflitoHorarioError();
    }

    const bloqueios = await tx.orm.public.BloqueioAgenda.where((bloqueio) =>
      and(
        bloqueio.funcionarioId.eq(funcionarioId),
        bloqueio.inicio.lt(new Date(fim.getTime() + intervaloMs)),
        bloqueio.fim.gt(new Date(inicio.getTime() - intervaloMs)),
      ),
    ).all();
    if (bloqueios.length > 0) throw new AgendamentoConflitoHorarioError();
  }
}
