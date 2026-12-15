import {
  and,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import type { ConfiguracaoAgendamento } from "../../configuracoes/domain/configuracao-agendamento.entity";
import type { ConfiguracaoRecibo } from "../../configuracoes/domain/configuracao-recibo.entity";
import type { ConfiguracaoSistema } from "../../configuracoes/domain/configuracao-sistema.entity";
import type {
  HorarioFuncionamento,
  HorarioFuncionamentoData,
} from "../../configuracoes/domain/horario-funcionamento.entity";
import type { Empresa } from "../../empresa/domain/empresa.entity";
import type {
  HorarioFuncionamentoEntrada,
  HorarioFuncionamentoFiltros,
} from "../domain/types";
import type { EmpresaConfiguracoesRepository } from "../application/ports/empresa-configuracoes-repository";
import { dbPadrao, type EmpresaConfiguracoesDatabase } from "./database";
import {
  paraAgendamentoAtualizacao,
  paraEmpresaAtualizacao,
  paraEntidadeConfiguracaoAgendamento,
  paraEntidadeConfiguracaoRecibo,
  paraEntidadeConfiguracaoSistema,
  paraEntidadeEmpresa,
  paraEntidadeHorario,
  paraReciboAtualizacao,
  paraSistemaAtualizacao,
} from "./empresa-configuracoes-mapper";

/** Id fixo das tabelas singleton (CHECK `id = 1` no contrato Prisma). */
const ID_SINGLETON = 1;

/**
 * Repositório Prisma das configurações da instalação.
 *
 * Não cria os singletons: eles vêm do seed; `update` devolvendo `null` significa
 * linha ausente e o caso de uso já a traduziu em 404 antes de chegar aqui.
 * `substituirHorarios` roda em uma transação (remoção dos dias atuais + criação
 * dos enviados): falha em qualquer item desfaz tudo, nunca há lista parcial.
 */
export class PrismaEmpresaConfiguracoesRepository
  implements EmpresaConfiguracoesRepository
{
  constructor(private readonly db: EmpresaConfiguracoesDatabase = dbPadrao) {}

  async buscarEmpresa(): Promise<Empresa | null> {
    const linha = await this.db.orm.public.Empresa.where((empresa) =>
      empresa.id.eq(ID_SINGLETON),
    ).first();

    return linha ? paraEntidadeEmpresa(linha) : null;
  }

  async salvarEmpresa(empresa: Empresa): Promise<Empresa> {
    const linha = await this.db.orm.public.Empresa.where((alvo) =>
      alvo.id.eq(ID_SINGLETON),
    ).update(paraEmpresaAtualizacao(empresa));

    if (!linha) {
      throw new Error("Empresa singular desapareceu durante a atualização.");
    }
    return paraEntidadeEmpresa(linha);
  }

  async buscarConfiguracaoSistema(): Promise<ConfiguracaoSistema | null> {
    const linha = await this.db.orm.public.ConfiguracaoSistema.where(
      (configuracao) => configuracao.id.eq(ID_SINGLETON),
    ).first();

    return linha ? paraEntidadeConfiguracaoSistema(linha) : null;
  }

  async salvarConfiguracaoSistema(
    configuracao: ConfiguracaoSistema,
  ): Promise<ConfiguracaoSistema> {
    const linha = await this.db.orm.public.ConfiguracaoSistema.where((alvo) =>
      alvo.id.eq(ID_SINGLETON),
    ).update(paraSistemaAtualizacao(configuracao));

    if (!linha) {
      throw new Error("Configuração do sistema desapareceu durante a atualização.");
    }
    return paraEntidadeConfiguracaoSistema(linha);
  }

  async buscarConfiguracaoAgendamento(): Promise<ConfiguracaoAgendamento | null> {
    const linha = await this.db.orm.public.ConfiguracaoAgendamento.where(
      (configuracao) => configuracao.id.eq(ID_SINGLETON),
    ).first();

    return linha ? paraEntidadeConfiguracaoAgendamento(linha) : null;
  }

  async salvarConfiguracaoAgendamento(
    configuracao: ConfiguracaoAgendamento,
  ): Promise<ConfiguracaoAgendamento> {
    const linha = await this.db.orm.public.ConfiguracaoAgendamento.where((alvo) =>
      alvo.id.eq(ID_SINGLETON),
    ).update(paraAgendamentoAtualizacao(configuracao));

    if (!linha) {
      throw new Error(
        "Configuração de agendamento desapareceu durante a atualização.",
      );
    }
    return paraEntidadeConfiguracaoAgendamento(linha);
  }

  async buscarConfiguracaoRecibo(): Promise<ConfiguracaoRecibo | null> {
    const linha = await this.db.orm.public.ConfiguracaoRecibo.where(
      (configuracao) => configuracao.id.eq(ID_SINGLETON),
    ).first();

    return linha ? paraEntidadeConfiguracaoRecibo(linha) : null;
  }

  async salvarConfiguracaoRecibo(
    configuracao: ConfiguracaoRecibo,
  ): Promise<ConfiguracaoRecibo> {
    const linha = await this.db.orm.public.ConfiguracaoRecibo.where((alvo) =>
      alvo.id.eq(ID_SINGLETON),
    ).update(paraReciboAtualizacao(configuracao));

    if (!linha) {
      throw new Error("Configuração de recibo desapareceu durante a atualização.");
    }
    return paraEntidadeConfiguracaoRecibo(linha);
  }

  async listarHorarios(
    filtros: HorarioFuncionamentoFiltros,
  ): Promise<HorarioFuncionamento[]> {
    const linhas = await this.db.orm.public.HorarioFuncionamento.where(
      (horario) => {
        const condicoes: Condition[] = [];

        if (filtros.diaSemana !== undefined) {
          condicoes.push(
            horario.diaSemana.eq(
              filtros.diaSemana as HorarioFuncionamentoData["diaSemana"],
            ),
          );
        }
        if (filtros.aberto !== undefined) {
          condicoes.push(horario.aberto.eq(filtros.aberto));
        }

        return and(...condicoes);
      },
    ).all();

    return linhas.map(paraEntidadeHorario);
  }

  async substituirHorarios(
    horarios: HorarioFuncionamentoEntrada[],
  ): Promise<HorarioFuncionamento[]> {
    return this.db.transaction(async (tx) => {
      await tx.orm.public.HorarioFuncionamento.where((horario) =>
        horario.id.gt(0),
      ).deleteAll();

      for (const item of horarios) {
        await tx.orm.public.HorarioFuncionamento.create({
          diaSemana:
            item.diaSemana as HorarioFuncionamentoData["diaSemana"],
          aberto: item.aberto,
          abertura: item.abertura ?? null,
          fechamento: item.fechamento ?? null,
        });
      }

      const linhas = await tx.orm.public.HorarioFuncionamento.all();
      return linhas.map(paraEntidadeHorario);
    });
  }
}
