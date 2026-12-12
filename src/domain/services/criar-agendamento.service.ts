import { Agendamento } from "../agendamento/agendamento";
import {
  AgendamentoSemServicosError,
  ServicoDuplicadoNoAgendamentoError,
} from "../agendamento/errors";
import { ItemAgendamento } from "../agendamento/item-agendamento";
import type { AnimalRepository } from "../ports/animal-repository";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import type { ClienteRepository } from "../ports/cliente-repository";
import type { FuncionarioRepository } from "../ports/funcionario-repository";
import type { GeradorId } from "../ports/gerador-id";
import type { ServicoRepository } from "../ports/servico-repository";
import { AnimalDeOutroClienteError, AnimalNaoEncontradoError } from "../animal/errors";
import { ClienteNaoEncontradoError } from "../cliente/errors";
import { FuncionarioNaoEncontradoError } from "../funcionario/errors";
import type { Clock } from "../shared/clock";
import { validarData, validarId } from "../shared/validacao";
import { ServicoNaoEncontradoError } from "../servico/errors";

export interface CriarAgendamentoCommand {
  clienteId: string;
  animalId: string;
  servicoIds: readonly string[];
  inicio: Date;
  funcionarioId?: string | null;
  observacoes?: string | null;
}

/**
 * Monta o agendamento a partir dos agregados existentes:
 * - cliente e animal precisam existir e estar ativos;
 * - o animal precisa pertencer ao cliente;
 * - funcionário, se informado, não pode estar desligado;
 * - serviços precisam existir e estar ativos;
 * - preço e duração de cada serviço são congelados nos itens.
 *
 * Disponibilidade do funcionário no horário é responsabilidade da Application,
 * com apoio de garantia de concorrência no banco.
 */
export class CriarAgendamentoService {
  constructor(
    private readonly clientes: ClienteRepository,
    private readonly animais: AnimalRepository,
    private readonly funcionarios: FuncionarioRepository,
    private readonly servicos: ServicoRepository,
    private readonly agendamentos: AgendamentoRepository,
    private readonly geradorId: GeradorId,
    private readonly clock: Clock,
  ) {}

  async executar(command: CriarAgendamentoCommand): Promise<Agendamento> {
    const clienteId = validarId(command.clienteId, "clienteId");
    const animalId = validarId(command.animalId, "animalId");
    const servicoIds = command.servicoIds ?? [];
    const inicio = validarData(command.inicio, "inicio");

    if (servicoIds.length === 0) throw new AgendamentoSemServicosError();

    const idsNormalizados = servicoIds.map((id) =>
      validarId(id, "servicoId"),
    );
    if (new Set(idsNormalizados).size !== idsNormalizados.length) {
      throw new ServicoDuplicadoNoAgendamentoError();
    }

    const cliente = await this.clientes.buscarPorId(clienteId);
    if (!cliente) throw new ClienteNaoEncontradoError(clienteId);
    cliente.garantirAtivo();

    const animal = await this.animais.buscarPorId(animalId);
    if (!animal) throw new AnimalNaoEncontradoError(animalId);
    animal.garantirAtivo();
    if (animal.responsavelId !== cliente.id) {
      throw new AnimalDeOutroClienteError(animal.id, cliente.id);
    }

    let funcionarioId: string | null = null;
    if (command.funcionarioId) {
      funcionarioId = validarId(command.funcionarioId, "funcionarioId");
      const funcionario =
        await this.funcionarios.buscarPorId(funcionarioId);
      if (!funcionario) {
        throw new FuncionarioNaoEncontradoError(funcionarioId);
      }
      funcionario.garantirAptoParaAtendimento();
    }

    const itens: ItemAgendamento[] = [];
    for (const servicoId of idsNormalizados) {
      const servico = await this.servicos.buscarPorId(servicoId);
      if (!servico) throw new ServicoNaoEncontradoError(servicoId);
      servico.garantirAtivo();

      itens.push(
        ItemAgendamento.criar({
          servicoId: servico.id,
          precoAplicado: servico.preco.valor,
          duracaoMinutos: servico.duracaoMinutos,
        }),
      );
    }

    const duracaoTotal = itens.reduce(
      (total, item) => total + item.duracaoMinutos,
      0,
    );
    const fim = new Date(inicio.getTime() + duracaoTotal * 60000);

    const agendamento = Agendamento.criar({
      id: this.geradorId.gerar(),
      clienteId,
      animalId,
      funcionarioId,
      inicio,
      fim,
      itens,
      observacoes: command.observacoes,
      criadoEm: this.clock.agora(),
    });

    await this.agendamentos.salvar(agendamento);
    return agendamento;
  }
}
