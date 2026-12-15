import type { Clock } from "../../../../domain/shared/clock";
import { ConfiguracaoAgendamento } from "../../../configuracoes/domain/configuracao-agendamento.entity";
import { ConfiguracaoRecibo } from "../../../configuracoes/domain/configuracao-recibo.entity";
import { ConfiguracaoSistema } from "../../../configuracoes/domain/configuracao-sistema.entity";
import {
  HorarioFuncionamento,
  type HorarioFuncionamentoData,
} from "../../../configuracoes/domain/horario-funcionamento.entity";
import type { Empresa } from "../../../empresa/domain/empresa.entity";
import type {
  HorarioFuncionamentoEntrada,
  HorarioFuncionamentoFiltros,
} from "../../domain/types";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/**
 * Repositório em memória dos testes de caso de uso.
 *
 * Reproduz a ausência dos singletons (que vira 404), a substituição atômica da
 * lista de horários e a atribuição de `id`/timestamps que o Prisma faria.
 */
export class EmpresaConfiguracoesRepositorioEmMemoria
  implements EmpresaConfiguracoesRepository
{
  private empresa: Empresa | null = null;
  private sistema: ConfiguracaoSistema | null = null;
  private agendamento: ConfiguracaoAgendamento | null = null;
  private recibo: ConfiguracaoRecibo | null = null;
  private horarios: HorarioFuncionamento[] = [];
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  async buscarEmpresa(): Promise<Empresa | null> {
    return this.empresa;
  }

  async salvarEmpresa(empresa: Empresa): Promise<Empresa> {
    this.empresa = empresa;
    return empresa;
  }

  async buscarConfiguracaoSistema(): Promise<ConfiguracaoSistema | null> {
    return this.sistema;
  }

  async salvarConfiguracaoSistema(
    configuracao: ConfiguracaoSistema,
  ): Promise<ConfiguracaoSistema> {
    this.sistema = configuracao;
    return configuracao;
  }

  async buscarConfiguracaoAgendamento(): Promise<ConfiguracaoAgendamento | null> {
    return this.agendamento;
  }

  async salvarConfiguracaoAgendamento(
    configuracao: ConfiguracaoAgendamento,
  ): Promise<ConfiguracaoAgendamento> {
    this.agendamento = configuracao;
    return configuracao;
  }

  async buscarConfiguracaoRecibo(): Promise<ConfiguracaoRecibo | null> {
    return this.recibo;
  }

  async salvarConfiguracaoRecibo(
    configuracao: ConfiguracaoRecibo,
  ): Promise<ConfiguracaoRecibo> {
    this.recibo = configuracao;
    return configuracao;
  }

  async listarHorarios(
    filtros: HorarioFuncionamentoFiltros,
  ): Promise<HorarioFuncionamento[]> {
    return this.horarios.filter(
      (horario) =>
        (filtros.diaSemana === undefined ||
          horario.diaSemana === filtros.diaSemana) &&
        (filtros.aberto === undefined || horario.aberto === filtros.aberto),
    );
  }

  async substituirHorarios(
    entrada: HorarioFuncionamentoEntrada[],
  ): Promise<HorarioFuncionamento[]> {
    const agora = this.clock.agora();

    this.horarios = entrada.map(
      (item) =>
        new HorarioFuncionamento({
          id: this.proximoId++,
          diaSemana:
            item.diaSemana as HorarioFuncionamentoData["diaSemana"],
          aberto: item.aberto,
          abertura: item.abertura ?? null,
          fechamento: item.fechamento ?? null,
          createdAt: agora,
          updatedAt: agora,
        }),
    );

    return [...this.horarios];
  }
}
