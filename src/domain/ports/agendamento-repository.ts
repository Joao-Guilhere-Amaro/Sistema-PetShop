import type { Agendamento } from "../agendamento/agendamento";

export interface AgendamentoRepository {
  buscarPorId(id: string): Promise<Agendamento | null>;
  salvar(agendamento: Agendamento): Promise<void>;
}
