import type { Servico } from "../servico/servico";

export interface ServicoRepository {
  buscarPorId(id: string): Promise<Servico | null>;
  salvar(servico: Servico): Promise<void>;
}
