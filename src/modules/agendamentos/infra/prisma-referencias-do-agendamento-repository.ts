import { and } from "@prisma/orm-postgres/orm-client";

import type {
  AnimalDoAgendamento,
  ClienteDoAgendamento,
  FuncionarioDoAgendamento,
  ReferenciasDoAgendamentoRepository,
  ServicoDoAgendamento,
} from "../application/ports/referencias-do-agendamento-repository";
import { dbPadrao, type AgendamentosDatabase } from "./database";

export class PrismaReferenciasDoAgendamentoRepository
  implements ReferenciasDoAgendamentoRepository
{
  constructor(private readonly db: AgendamentosDatabase = dbPadrao) {}

  async buscarCliente(id: number): Promise<ClienteDoAgendamento | null> {
    const linha = await this.db.orm.public.Cliente.where((cliente) =>
      and(cliente.id.eq(id), cliente.deletedAt.isNull()),
    ).first();
    return linha ? { id: linha.id, ativo: linha.ativo } : null;
  }

  async buscarAnimal(id: number): Promise<AnimalDoAgendamento | null> {
    const linha = await this.db.orm.public.Animal.where((animal) =>
      and(animal.id.eq(id), animal.deletedAt.isNull()),
    ).first();
    return linha
      ? { id: linha.id, clienteId: linha.clienteId, ativo: linha.ativo }
      : null;
  }

  async buscarFuncionario(
    id: number,
  ): Promise<FuncionarioDoAgendamento | null> {
    const linha = await this.db.orm.public.Funcionario.where((funcionario) =>
      funcionario.id.eq(id),
    ).first();
    return linha
      ? {
          id: linha.id,
          ativo: linha.ativo && linha.desligamento === null,
        }
      : null;
  }

  async listarFuncionariosAtivos(): Promise<FuncionarioDoAgendamento[]> {
    const linhas = await this.db.orm.public.Funcionario.where((funcionario) =>
      and(funcionario.ativo.eq(true), funcionario.desligamento.isNull()),
    ).all();
    return linhas.map((linha) => ({ id: linha.id, ativo: linha.ativo }));
  }

  async buscarServicos(
    ids: readonly number[],
  ): Promise<ServicoDoAgendamento[]> {
    if (ids.length === 0) return [];
    const linhas = await this.db.orm.public.Servico.where((servico) =>
      servico.id.in(ids),
    ).all();
    return linhas.map((linha) => ({
      id: linha.id,
      preco: String(linha.preco),
      duracaoMinutos: linha.duracaoMinutos,
      ativo: linha.ativo,
    }));
  }
}
