import type { AgendamentoData } from "../../servicos/domain/agendamento.entity";
import type { AgendamentoServicoData } from "../../servicos/domain/agendamento-servico.entity";

/** Item de serviço congelado dentro de um agendamento. */
export type AgendamentoItem = AgendamentoServicoData;

/**
 * Agendamento do módulo novo.
 *
 * Reaproveita os tipos derivados do contrato Prisma já existentes no módulo
 * Serviços e carrega os itens junto, porque o contrato de Agendamentos sempre
 * devolve o agendamento completo.
 */
export type Agendamento = AgendamentoData & { itens: AgendamentoItem[] };
