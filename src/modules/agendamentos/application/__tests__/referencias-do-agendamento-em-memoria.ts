import type {
  AnimalDoAgendamento,
  ClienteDoAgendamento,
  FuncionarioDoAgendamento,
  ReferenciasDoAgendamentoRepository,
  ServicoDoAgendamento,
} from "../ports/referencias-do-agendamento-repository";

export class ReferenciasDoAgendamentoEmMemoria
  implements ReferenciasDoAgendamentoRepository
{
  private readonly clientes = new Map<number, ClienteDoAgendamento>();
  private readonly animais = new Map<number, AnimalDoAgendamento>();
  private readonly funcionarios = new Map<number, FuncionarioDoAgendamento>();
  private readonly servicos = new Map<number, ServicoDoAgendamento>();

  adicionarCliente(cliente: ClienteDoAgendamento): void {
    this.clientes.set(cliente.id, cliente);
  }

  adicionarAnimal(animal: AnimalDoAgendamento): void {
    this.animais.set(animal.id, animal);
  }

  adicionarFuncionario(funcionario: FuncionarioDoAgendamento): void {
    this.funcionarios.set(funcionario.id, funcionario);
  }

  adicionarServico(servico: ServicoDoAgendamento): void {
    this.servicos.set(servico.id, servico);
  }

  async buscarCliente(id: number): Promise<ClienteDoAgendamento | null> {
    return this.clientes.get(id) ?? null;
  }

  async buscarAnimal(id: number): Promise<AnimalDoAgendamento | null> {
    return this.animais.get(id) ?? null;
  }

  async buscarFuncionario(
    id: number,
  ): Promise<FuncionarioDoAgendamento | null> {
    return this.funcionarios.get(id) ?? null;
  }

  async listarFuncionariosAtivos(): Promise<FuncionarioDoAgendamento[]> {
    return [...this.funcionarios.values()].filter(
      (funcionario) => funcionario.ativo,
    );
  }

  async buscarServicos(
    ids: readonly number[],
  ): Promise<ServicoDoAgendamento[]> {
    return ids.flatMap((id) => {
      const servico = this.servicos.get(id);
      return servico ? [servico] : [];
    });
  }
}
