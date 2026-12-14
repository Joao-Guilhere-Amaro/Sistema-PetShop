import { ServicoNaoEncontradoError } from "../../../../domain/servico/errors";
import type { Clock } from "../../../../domain/shared/clock";
import { ServicoNomeDuplicadoError } from "../../domain/errors";
import { normalizarNome } from "../../domain/servico-validacao";
import type { AtualizarServicoInput, ServicoSaida } from "../dto/servico.dto";
import { paraServicoSaida } from "../dto/servico.dto";
import type { ServicoRepository } from "../ports/servico-repository";
import { validarIdPositivo } from "../validacao";

/**
 * `PATCH /servicos/:id`.
 *
 * Altera nome, descrição, preço e duração; `ativo` tem rota própria. A
 * checagem de nome único ignora o próprio registro. O caso de uso não toca em
 * nenhuma outra tabela: alterar o preço não reescreve os snapshots de
 * agendamentos e vendas.
 */
export class AtualizarServico {
  constructor(
    private readonly servicos: ServicoRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    id: number,
    input: AtualizarServicoInput,
  ): Promise<ServicoSaida> {
    validarIdPositivo(id, "id");

    const servico = await this.servicos.buscarPorId(id);
    if (!servico) throw new ServicoNaoEncontradoError(String(id));

    if (input.nome !== undefined) {
      const nome = normalizarNome(input.nome);
      const existente = await this.servicos.buscarPorNome(nome);
      if (existente && existente.id !== id) {
        throw new ServicoNomeDuplicadoError(nome);
      }
    }

    servico.atualizar(input, this.clock.agora());

    const salvo = await this.servicos.salvar(servico);
    if (!salvo) throw new ServicoNaoEncontradoError(String(id));

    return paraServicoSaida(salvo);
  }
}
