import type { ConfiguracaoAgendamento } from "../../../configuracoes/domain/configuracao-agendamento.entity";
import type { ConfiguracaoRecibo } from "../../../configuracoes/domain/configuracao-recibo.entity";
import type { ConfiguracaoSistema } from "../../../configuracoes/domain/configuracao-sistema.entity";
import type { HorarioFuncionamento } from "../../../configuracoes/domain/horario-funcionamento.entity";
import type { Empresa } from "../../../empresa/domain/empresa.entity";
import type {
  HorarioFuncionamentoEntrada,
  HorarioFuncionamentoFiltros,
} from "../../domain/types";

/**
 * Porta única das configurações da instalação.
 *
 * Não há `criar`: os singletons `Empresa` e `Configuracao*` vêm do seed. Um
 * `buscar*` devolvendo `null` significa instalação não configurada e vira 404
 * no caso de uso. A substituição dos horários é atômica na implementação
 * Prisma; a porta só declara a operação de lista inteira.
 */
export interface EmpresaConfiguracoesRepository {
  buscarEmpresa(): Promise<Empresa | null>;
  salvarEmpresa(empresa: Empresa): Promise<Empresa>;

  buscarConfiguracaoSistema(): Promise<ConfiguracaoSistema | null>;
  salvarConfiguracaoSistema(
    configuracao: ConfiguracaoSistema,
  ): Promise<ConfiguracaoSistema>;

  buscarConfiguracaoAgendamento(): Promise<ConfiguracaoAgendamento | null>;
  salvarConfiguracaoAgendamento(
    configuracao: ConfiguracaoAgendamento,
  ): Promise<ConfiguracaoAgendamento>;

  buscarConfiguracaoRecibo(): Promise<ConfiguracaoRecibo | null>;
  salvarConfiguracaoRecibo(
    configuracao: ConfiguracaoRecibo,
  ): Promise<ConfiguracaoRecibo>;

  listarHorarios(
    filtros: HorarioFuncionamentoFiltros,
  ): Promise<HorarioFuncionamento[]>;

  /** Substitui a lista inteira; `[]` remove todos os dias. */
  substituirHorarios(
    horarios: HorarioFuncionamentoEntrada[],
  ): Promise<HorarioFuncionamento[]>;
}
