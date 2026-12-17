/** Leitura mínima das referências usadas pelo módulo Agendamentos. */
export interface ClienteDoAgendamento {
  id: number;
  ativo: boolean;
}

export interface AnimalDoAgendamento {
  id: number;
  clienteId: number;
  ativo: boolean;
}

export interface FuncionarioDoAgendamento {
  id: number;
  ativo: boolean;
}

export interface ServicoDoAgendamento {
  id: number;
  /** Decimal do Prisma já como string (ex.: `"90.00"`). */
  preco: string;
  duracaoMinutos: number;
  ativo: boolean;
}

/**
 * Porta local de leitura de Clientes/Animais/Funcionários/Serviços.
 *
 * Não altera nem importa as portas clássicas dos outros módulos. A
 * implementação Prisma será criada na Fase 2 (step 3).
 */
export interface ReferenciasDoAgendamentoRepository {
  buscarCliente(id: number): Promise<ClienteDoAgendamento | null>;
  buscarAnimal(id: number): Promise<AnimalDoAgendamento | null>;
  buscarFuncionario(id: number): Promise<FuncionarioDoAgendamento | null>;
  listarFuncionariosAtivos(): Promise<FuncionarioDoAgendamento[]>;
  buscarServicos(ids: readonly number[]): Promise<ServicoDoAgendamento[]>;
}
