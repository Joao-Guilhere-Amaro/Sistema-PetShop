import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import type { Agendamento } from "../../domain/agendamento.entity";
import type {
  AgendamentoOrdenacao,
  DirecaoOrdenacao,
} from "../dto/agendamento.dto";

/** Filtros já normalizados da listagem. */
export interface AgendamentoFiltros {
  de?: Date;
  ate?: Date;
  funcionarioId?: number;
  status?: StatusAgendamento;
  page: number;
  limit: number;
  ordenarPor: AgendamentoOrdenacao;
  ordem: DirecaoOrdenacao;
}

export interface AgendamentoPaginado {
  itens: Agendamento[];
  total: number;
}

/** Snapshot de um serviço no momento de criar/alterar os itens. */
export interface AgendamentoItemCriacao {
  servicoId: number;
  precoAplicado: string;
  duracaoMinutos: number;
}

export interface AgendamentoCriacao {
  clienteId: number;
  animalId: number;
  funcionarioId: number | null;
  inicio: Date;
  fim: Date;
  status: StatusAgendamento;
  observacoes: string | null;
  itens: AgendamentoItemCriacao[];
}

/**
 * Alteração parcial: chave ausente não altera; `null` limpa `funcionarioId`
 * ou `observacoes`. `itens` substitui todos os itens e seus snapshots.
 */
export interface AgendamentoAtualizacao {
  clienteId?: number;
  animalId?: number;
  funcionarioId?: number | null;
  inicio?: Date;
  fim?: Date;
  observacoes?: string | null;
  itens?: AgendamentoItemCriacao[];
}

/** Alteração feita pelas ações de status. */
export interface AgendamentoStatusAtualizacao {
  status: StatusAgendamento;
  canceladoEm?: Date | null;
  motivoCancelamento?: string | null;
  observacoes?: string | null;
}

/**
 * Porta de persistência do módulo Agendamentos.
 *
 * Não reaproveita `src/domain/ports/agendamento-repository.ts` (id string,
 * foco no agregado clássico). `listarNoIntervalo` retorna todos os status; o
 * caso de uso filtra os que ocupam a agenda.
 *
 * A implementação real deve garantir o conflito de horário de forma atômica
 * (D5): os casos de uso fazem a checagem de regra e o repositório precisa
 * reconferir sob transação/bloqueio antes de gravar.
 */
export interface AgendamentoRepository {
  listar(filtros: AgendamentoFiltros): Promise<AgendamentoPaginado>;
  buscarPorId(id: number): Promise<Agendamento | null>;
  criar(dados: AgendamentoCriacao): Promise<Agendamento>;
  atualizar(
    id: number,
    dados: AgendamentoAtualizacao,
  ): Promise<Agendamento | null>;
  alterarStatus(
    id: number,
    dados: AgendamentoStatusAtualizacao,
    statusEsperado: StatusAgendamento,
  ): Promise<Agendamento | null>;
  listarNoIntervalo(
    inicio: Date,
    fim: Date,
    funcionarioId?: number,
  ): Promise<Agendamento[]>;
}
