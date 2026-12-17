import { and, type Condition } from "@prisma/orm-postgres/orm-client";

import type { StatusAgendamento } from "../../../domain/agendamento/status-agendamento";
import { FuncionarioNaoEncontradoError } from "../../../domain/funcionario/errors";
import { statusOcupaAgenda } from "../domain/agendamento.validacao";
import { BloqueioAgendaConflitoHorarioError } from "../domain/errors";
import type { BloqueioAgenda } from "../domain/bloqueio-agenda.entity";
import type {
  BloqueioAgendaCriacao,
  BloqueioAgendaFiltros,
  BloqueioAgendaPaginado,
  BloqueioAgendaRepository,
} from "../application/ports/bloqueio-agenda-repository";
import { paraCriacao, paraEntidade } from "./bloqueio-agenda-mapper";
import { dbPadrao, type AgendamentosDatabase } from "./database";

export class PrismaBloqueioAgendaRepository
  implements BloqueioAgendaRepository
{
  constructor(private readonly db: AgendamentosDatabase = dbPadrao) {}

  async listar(
    filtros: BloqueioAgendaFiltros,
  ): Promise<BloqueioAgendaPaginado> {
    const colecao = this.db.orm.public.BloqueioAgenda.where((bloqueio) => {
      const condicoes: Condition[] = [];
      if (filtros.de !== undefined) {
        condicoes.push(bloqueio.inicio.gte(filtros.de));
      }
      if (filtros.ate !== undefined) {
        condicoes.push(bloqueio.inicio.lte(filtros.ate));
      }
      if (filtros.funcionarioId !== undefined) {
        condicoes.push(bloqueio.funcionarioId.eq(filtros.funcionarioId));
      }
      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));
    const linhas = await colecao
      .orderBy([(bloqueio) => bloqueio.inicio.asc(), (bloqueio) => bloqueio.id.asc()])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();
    return { itens: linhas.map(paraEntidade), total };
  }

  async buscarPorId(id: number): Promise<BloqueioAgenda | null> {
    const linha = await this.db.orm.public.BloqueioAgenda.where((bloqueio) =>
      bloqueio.id.eq(id),
    ).first();
    return linha ? paraEntidade(linha) : null;
  }

  async listarNoIntervalo(
    inicio: Date,
    fim: Date,
    funcionarioId?: number,
  ): Promise<BloqueioAgenda[]> {
    const linhas = await this.db.orm.public.BloqueioAgenda.where((bloqueio) => {
      const condicoes: Condition[] = [
        bloqueio.inicio.lt(fim),
        bloqueio.fim.gt(inicio),
      ];
      if (funcionarioId !== undefined) {
        condicoes.push(bloqueio.funcionarioId.eq(funcionarioId));
      }
      return and(...condicoes);
    }).all();
    return linhas.map(paraEntidade);
  }

  async criar(dados: BloqueioAgendaCriacao): Promise<BloqueioAgenda> {
    return this.db.transaction(async (tx) => {
      const funcionario = await tx.orm.public.Funcionario.where((item) =>
        item.id.eq(dados.funcionarioId),
      )
        .forUpdate()
        .first();
      if (!funcionario) {
        throw new FuncionarioNaoEncontradoError(String(dados.funcionarioId));
      }

      const agendamentos = await tx.orm.public.Agendamento.where(
        (agendamento) =>
          and(
            agendamento.funcionarioId.eq(dados.funcionarioId),
            agendamento.inicio.lt(dados.fim),
            agendamento.fim.gt(dados.inicio),
          ),
      ).all();
      if (
        agendamentos.some((agendamento) =>
          statusOcupaAgenda(agendamento.status as StatusAgendamento),
        )
      ) {
        throw new BloqueioAgendaConflitoHorarioError();
      }

      const bloqueios = await tx.orm.public.BloqueioAgenda.where((bloqueio) =>
        and(
          bloqueio.funcionarioId.eq(dados.funcionarioId),
          bloqueio.inicio.lt(dados.fim),
          bloqueio.fim.gt(dados.inicio),
        ),
      ).all();
      if (bloqueios.length > 0) {
        throw new BloqueioAgendaConflitoHorarioError();
      }

      const linha = await tx.orm.public.BloqueioAgenda.create(
        paraCriacao(dados),
      );
      return paraEntidade(linha);
    });
  }

  async remover(id: number): Promise<boolean> {
    const existe = await this.buscarPorId(id);
    if (!existe) return false;
    await this.db.orm.public.BloqueioAgenda.where((bloqueio) =>
      bloqueio.id.eq(id),
    ).deleteAll();
    return true;
  }
}
