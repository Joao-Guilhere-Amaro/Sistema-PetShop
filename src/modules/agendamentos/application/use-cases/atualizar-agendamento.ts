import {
  AnimalDeOutroClienteError,
  AnimalInativoError,
  AnimalNaoEncontradoError,
} from "../../../../domain/animal/errors";
import {
  ClienteInativoError,
  ClienteNaoEncontradoError,
} from "../../../../domain/cliente/errors";
import {
  FuncionarioDesligadoError,
  FuncionarioNaoEncontradoError,
} from "../../../../domain/funcionario/errors";
import {
  AgendamentoNaoEncontradoError,
} from "../../../../domain/agendamento/errors";
import {
  ServicoInativoError,
  ServicoNaoEncontradoError,
} from "../../../../domain/servico/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { textoOpcional } from "../../../../domain/shared/validacao";
import {
  calcularFim,
  interpretarData,
  montarItensDosServicos,
  validarListaDeServicos,
} from "../../domain/agendamento.validacao";
import { AgendamentoNaoEditavelError } from "../../domain/errors";
import type {
  AgendamentoSaida,
  AtualizarAgendamentoInput,
} from "../dto/agendamento.dto";
import { paraAgendamentoSaida } from "../dto/agendamento.dto";
import { garantirHorarioLivre } from "../conflito";
import type {
  AgendamentoAtualizacao,
  AgendamentoRepository,
} from "../ports/agendamento-repository";
import type { BloqueioAgendaRepository } from "../ports/bloqueio-agenda-repository";
import type { ConfiguracaoDaAgendaRepository } from "../ports/configuracao-da-agenda-repository";
import type { ReferenciasDoAgendamentoRepository } from "../ports/referencias-do-agendamento-repository";
import { validarIdPositivo } from "../validacao";

/** `PATCH /agendamentos/:id` (somente AGENDADO/CONFIRMADO, D3). */
export class AtualizarAgendamento {
  constructor(
    private readonly agendamentos: AgendamentoRepository,
    private readonly referencias: ReferenciasDoAgendamentoRepository,
    private readonly configuracao: ConfiguracaoDaAgendaRepository,
    private readonly bloqueios: BloqueioAgendaRepository,
  ) {}

  async executar(
    id: number,
    input: AtualizarAgendamentoInput,
  ): Promise<AgendamentoSaida> {
    validarIdPositivo(id);
    if (Object.keys(input).length === 0) {
      throw new ValorInvalidoError("body");
    }

    const atual = await this.agendamentos.buscarPorId(id);
    if (!atual) throw new AgendamentoNaoEncontradoError(String(id));
    if (atual.status !== "AGENDADO" && atual.status !== "CONFIRMADO") {
      throw new AgendamentoNaoEditavelError(atual.status);
    }

    const dados: AgendamentoAtualizacao = {};
    let clienteId = atual.clienteId;
    let animalId = atual.animalId;
    let funcionarioId = atual.funcionarioId;
    let inicio = atual.inicio;

    if (input.clienteId !== undefined) {
      validarIdPositivo(input.clienteId, "clienteId");
      clienteId = input.clienteId;
      dados.clienteId = clienteId;
    }
    if (input.animalId !== undefined) {
      validarIdPositivo(input.animalId, "animalId");
      animalId = input.animalId;
      dados.animalId = animalId;
    }
    if (input.clienteId !== undefined || input.animalId !== undefined) {
      const cliente = await this.referencias.buscarCliente(clienteId);
      if (!cliente) throw new ClienteNaoEncontradoError(String(clienteId));
      if (!cliente.ativo) throw new ClienteInativoError();
      const animal = await this.referencias.buscarAnimal(animalId);
      if (!animal) throw new AnimalNaoEncontradoError(String(animalId));
      if (!animal.ativo) throw new AnimalInativoError();
      if (animal.clienteId !== clienteId) {
        throw new AnimalDeOutroClienteError(
          String(animalId),
          String(clienteId),
        );
      }
    }

    if (input.funcionarioId !== undefined) {
      if (input.funcionarioId === null) {
        funcionarioId = null;
        dados.funcionarioId = null;
      } else {
        validarIdPositivo(input.funcionarioId, "funcionarioId");
        funcionarioId = input.funcionarioId;
        dados.funcionarioId = funcionarioId;
        const funcionario =
          await this.referencias.buscarFuncionario(funcionarioId);
        if (!funcionario) {
          throw new FuncionarioNaoEncontradoError(String(funcionarioId));
        }
        if (!funcionario.ativo) throw new FuncionarioDesligadoError();
      }
    }

    if (input.inicio !== undefined) {
      inicio = interpretarData(input.inicio, "inicio");
      dados.inicio = inicio;
    }

    let itensParaCalculo = atual.itens.map((item) => ({
      servicoId: item.servicoId,
      precoAplicado: String(item.precoAplicado),
      duracaoMinutos: item.duracaoMinutos,
    }));

    if (input.servicoIds !== undefined) {
      const servicoIds = validarListaDeServicos(input.servicoIds);
      const servicosEncontrados = await this.referencias.buscarServicos(
        servicoIds,
      );
      const porId = new Map(
        servicosEncontrados.map((servico) => [servico.id, servico]),
      );
      const servicos = servicoIds.map((servicoId) => {
        const servico = porId.get(servicoId);
        if (!servico) throw new ServicoNaoEncontradoError(String(servicoId));
        if (!servico.ativo) throw new ServicoInativoError();
        return servico;
      });
      const itens = montarItensDosServicos(servicos);
      itensParaCalculo = itens;
      dados.itens = itens;
    }

    if (input.observacoes !== undefined) {
      dados.observacoes = textoOpcional(input.observacoes, "observacoes");
    }

    const fim = calcularFim(inicio, itensParaCalculo);
    if (input.inicio !== undefined || input.servicoIds !== undefined) {
      dados.fim = fim;
    }

    if (
      input.funcionarioId !== undefined ||
      input.inicio !== undefined ||
      input.servicoIds !== undefined
    ) {
      await garantirHorarioLivre({
        agendamentos: this.agendamentos,
        bloqueios: this.bloqueios,
        configuracao: this.configuracao,
        funcionarioId,
        inicio,
        fim,
        ignorarAgendamentoId: id,
      });
    }

    const agendamento = await this.agendamentos.atualizar(id, dados);
    if (!agendamento) throw new AgendamentoNaoEncontradoError(String(id));

    return paraAgendamentoSaida(agendamento);
  }
}
