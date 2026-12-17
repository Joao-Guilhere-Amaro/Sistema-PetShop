import type { Clock } from "../../../../domain/shared/clock";
import type { BloqueioAgenda } from "../../domain/bloqueio-agenda.entity";
import type {
  BloqueioAgendaCriacao,
  BloqueioAgendaFiltros,
  BloqueioAgendaPaginado,
  BloqueioAgendaRepository,
} from "../ports/bloqueio-agenda-repository";

export class BloqueioAgendaRepositorioEmMemoria
  implements BloqueioAgendaRepository
{
  private readonly bloqueios: BloqueioAgenda[] = [];
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  async listar(
    filtros: BloqueioAgendaFiltros,
  ): Promise<BloqueioAgendaPaginado> {
    const filtrados = this.bloqueios
      .filter(
        (bloqueio) =>
          (filtros.de === undefined ||
            bloqueio.inicio.getTime() >= filtros.de.getTime()) &&
          (filtros.ate === undefined ||
            bloqueio.inicio.getTime() <= filtros.ate.getTime()) &&
          (filtros.funcionarioId === undefined ||
            bloqueio.funcionarioId === filtros.funcionarioId),
      )
      .sort((a, b) => {
        const porInicio = a.inicio.getTime() - b.inicio.getTime();
        return porInicio !== 0 ? porInicio : a.id - b.id;
      });
    const inicio = (filtros.page - 1) * filtros.limit;
    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<BloqueioAgenda | null> {
    return this.bloqueios.find((bloqueio) => bloqueio.id === id) ?? null;
  }

  async listarNoIntervalo(
    inicio: Date,
    fim: Date,
    funcionarioId?: number,
  ): Promise<BloqueioAgenda[]> {
    return this.bloqueios.filter(
      (bloqueio) =>
        bloqueio.inicio.getTime() < fim.getTime() &&
        bloqueio.fim.getTime() > inicio.getTime() &&
        (funcionarioId === undefined ||
          bloqueio.funcionarioId === funcionarioId),
    );
  }

  async criar(dados: BloqueioAgendaCriacao): Promise<BloqueioAgenda> {
    const agora = this.clock.agora();
    const bloqueio: BloqueioAgenda = {
      id: this.proximoId++,
      funcionarioId: dados.funcionarioId,
      inicio: dados.inicio,
      fim: dados.fim,
      motivo: dados.motivo,
      createdAt: agora,
      updatedAt: agora,
    };
    this.bloqueios.push(bloqueio);
    return bloqueio;
  }

  async remover(id: number): Promise<boolean> {
    const indice = this.bloqueios.findIndex((bloqueio) => bloqueio.id === id);
    if (indice === -1) return false;
    this.bloqueios.splice(indice, 1);
    return true;
  }
}
