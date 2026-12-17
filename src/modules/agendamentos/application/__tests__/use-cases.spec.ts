import { beforeEach, describe, expect, it } from "vitest";

import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import {
  AgendamentoNaoEncontradoError,
  AgendamentoSemServicosError,
  ServicoDuplicadoNoAgendamentoError,
} from "../../../../domain/agendamento/errors";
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
  ServicoInativoError,
  ServicoNaoEncontradoError,
} from "../../../../domain/servico/errors";
import type { Clock } from "../../../../domain/shared/clock";
import {
  MotivoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  CONFIGURACAO_AGENDAMENTO_PADRAO,
  type HorarioFuncionamentoDisponibilidade,
} from "../../domain/disponibilidade";
import {
  AgendamentoConflitoHorarioError,
  AgendamentoNaoEditavelError,
  AgendamentoStatusInvalidoError,
  BloqueioAgendaConflitoHorarioError,
  BloqueioAgendaNaoEncontradoError,
} from "../../domain/errors";
import {
  AgendamentoRepositorioEmMemoria,
} from "./agendamento-repositorio-em-memoria";
import {
  BloqueioAgendaRepositorioEmMemoria,
} from "./bloqueio-agenda-repositorio-em-memoria";
import {
  ConfiguracaoDaAgendaEmMemoria,
} from "./configuracao-da-agenda-em-memoria";
import {
  ReferenciasDoAgendamentoEmMemoria,
} from "./referencias-do-agendamento-em-memoria";
import {
  AtualizarAgendamento,
  BuscarAgendamento,
  CancelarAgendamento,
  ConcluirAgendamento,
  ConfirmarAgendamento,
  ConsultarDisponibilidade,
  CriarAgendamento,
  CriarBloqueioAgenda,
  IniciarAgendamento,
  ListarAgendamentos,
  ListarBloqueiosAgenda,
  RegistrarNaoComparecimento,
  RemoverBloqueioAgenda,
} from "../use-cases";
import type { CriarAgendamentoInput } from "../dto/agendamento.dto";

class RelogioSequencial implements Clock {
  private atual: Date;

  constructor(inicial: Date) {
    this.atual = new Date(inicial.getTime());
  }

  agora(): Date {
    const agora = new Date(this.atual.getTime());
    this.atual = new Date(this.atual.getTime() + 60_000);
    return agora;
  }
}

function prepararReferencias(): ReferenciasDoAgendamentoEmMemoria {
  const referencias = new ReferenciasDoAgendamentoEmMemoria();
  referencias.adicionarCliente({ id: 42, ativo: true });
  referencias.adicionarCliente({ id: 43, ativo: false });
  referencias.adicionarCliente({ id: 44, ativo: true });
  referencias.adicionarAnimal({ id: 7, clienteId: 42, ativo: true });
  referencias.adicionarAnimal({ id: 8, clienteId: 44, ativo: true });
  referencias.adicionarAnimal({ id: 9, clienteId: 42, ativo: false });
  referencias.adicionarFuncionario({ id: 3, ativo: true });
  referencias.adicionarFuncionario({ id: 4, ativo: true });
  referencias.adicionarFuncionario({ id: 5, ativo: false });
  referencias.adicionarServico({
    id: 2,
    preco: "90.00",
    duracaoMinutos: 60,
    ativo: true,
  });
  referencias.adicionarServico({
    id: 3,
    preco: "50.00",
    duracaoMinutos: 30,
    ativo: true,
  });
  referencias.adicionarServico({
    id: 4,
    preco: "30.00",
    duracaoMinutos: 15,
    ativo: false,
  });
  return referencias;
}

describe("Agendamentos — use cases", () => {
  let clock: Clock;
  let agendamentos: AgendamentoRepositorioEmMemoria;
  let referencias: ReferenciasDoAgendamentoEmMemoria;
  let configuracao: ConfiguracaoDaAgendaEmMemoria;
  let bloqueios: BloqueioAgendaRepositorioEmMemoria;
  let criar: CriarAgendamento;
  let buscar: BuscarAgendamento;
  let listar: ListarAgendamentos;
  let atualizar: AtualizarAgendamento;
  let confirmar: ConfirmarAgendamento;
  let cancelar: CancelarAgendamento;
  let iniciar: IniciarAgendamento;
  let concluir: ConcluirAgendamento;
  let naoComparecimento: RegistrarNaoComparecimento;
  let disponibilidade: ConsultarDisponibilidade;
  let listarBloqueios: ListarBloqueiosAgenda;
  let criarBloqueio: CriarBloqueioAgenda;
  let removerBloqueio: RemoverBloqueioAgenda;

  const base = {
    clienteId: 42,
    animalId: 7,
    funcionarioId: 3,
    inicio: "2026-12-18T13:00:00.000Z",
    servicoIds: [2],
  };

  beforeEach(() => {
    clock = new RelogioSequencial(AGORA);
    agendamentos = new AgendamentoRepositorioEmMemoria(clock);
    referencias = prepararReferencias();
    configuracao = new ConfiguracaoDaAgendaEmMemoria();
    bloqueios = new BloqueioAgendaRepositorioEmMemoria(clock);
    criar = new CriarAgendamento(
      agendamentos,
      referencias,
      configuracao,
      bloqueios,
    );
    buscar = new BuscarAgendamento(agendamentos);
    listar = new ListarAgendamentos(agendamentos);
    atualizar = new AtualizarAgendamento(
      agendamentos,
      referencias,
      configuracao,
      bloqueios,
    );
    confirmar = new ConfirmarAgendamento(agendamentos);
    cancelar = new CancelarAgendamento(agendamentos, clock);
    iniciar = new IniciarAgendamento(agendamentos);
    concluir = new ConcluirAgendamento(agendamentos);
    naoComparecimento = new RegistrarNaoComparecimento(agendamentos);
    disponibilidade = new ConsultarDisponibilidade(
      agendamentos,
      referencias,
      configuracao,
      bloqueios,
      clock,
    );
    listarBloqueios = new ListarBloqueiosAgenda(bloqueios);
    criarBloqueio = new CriarBloqueioAgenda(
      bloqueios,
      agendamentos,
      referencias,
    );
    removerBloqueio = new RemoverBloqueioAgenda(bloqueios);
  });

  async function criarBase(
    overrides: Partial<CriarAgendamentoInput> = {},
  ) {
    return criar.executar({ ...base, ...overrides });
  }

  describe("CriarAgendamento", () => {
    it("cria AGENDADO, calcula o fim e congela preço/duração dos serviços", async () => {
      const saida = await criar.executar({
        ...base,
        observacoes: "  Cliente prefere contato por WhatsApp.  ",
      });

      expect(saida).toMatchObject({
        id: 1,
        clienteId: 42,
        animalId: 7,
        funcionarioId: 3,
        inicio: "2026-12-18T13:00:00.000Z",
        fim: "2026-12-18T14:00:00.000Z",
        status: "AGENDADO",
        observacoes: "Cliente prefere contato por WhatsApp.",
        canceladoEm: null,
        motivoCancelamento: null,
      });
      expect(saida.itens).toEqual([
        expect.objectContaining({
          servicoId: 2,
          precoAplicado: "90.00",
          duracaoMinutos: 60,
        }),
      ]);
    });

    it("soma as durações dos serviços e preserva a ordem enviada", async () => {
      const saida = await criar.executar({
        ...base,
        servicoIds: [3, 2],
      });

      expect(saida.fim).toBe("2026-12-18T14:30:00.000Z");
      expect(saida.itens.map((item) => item.servicoId)).toEqual([3, 2]);
      expect(saida.itens.map((item) => item.precoAplicado)).toEqual([
        "50.00",
        "90.00",
      ]);
    });

    it("rejeita serviço vazio ou repetido", async () => {
      await expect(
        criar.executar({ ...base, servicoIds: [] }),
      ).rejects.toBeInstanceOf(AgendamentoSemServicosError);
      await expect(
        criar.executar({ ...base, servicoIds: [2, 2] }),
      ).rejects.toBeInstanceOf(ServicoDuplicadoNoAgendamentoError);
    });

    it("rejeita cliente/animal/funcionário/serviço inexistente ou inativo", async () => {
      await expect(
        criar.executar({ ...base, clienteId: 999 }),
      ).rejects.toBeInstanceOf(ClienteNaoEncontradoError);
      await expect(
        criar.executar({ ...base, clienteId: 43 }),
      ).rejects.toBeInstanceOf(ClienteInativoError);
      await expect(
        criar.executar({ ...base, animalId: 999 }),
      ).rejects.toBeInstanceOf(AnimalNaoEncontradoError);
      await expect(
        criar.executar({ ...base, animalId: 9 }),
      ).rejects.toBeInstanceOf(AnimalInativoError);
      await expect(
        criar.executar({ ...base, animalId: 8 }),
      ).rejects.toBeInstanceOf(AnimalDeOutroClienteError);
      await expect(
        criar.executar({ ...base, funcionarioId: 999 }),
      ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
      await expect(
        criar.executar({ ...base, funcionarioId: 5 }),
      ).rejects.toBeInstanceOf(FuncionarioDesligadoError);
      await expect(
        criar.executar({ ...base, servicoIds: [999] }),
      ).rejects.toBeInstanceOf(ServicoNaoEncontradoError);
      await expect(
        criar.executar({ ...base, servicoIds: [4] }),
      ).rejects.toBeInstanceOf(ServicoInativoError);
    });

    it("rejeita conflito com agendamento ocupante do mesmo funcionário", async () => {
      await criarBase();

      await expect(
        criar.executar({
          ...base,
          inicio: "2026-12-18T13:30:00.000Z",
        }),
      ).rejects.toBeInstanceOf(AgendamentoConflitoHorarioError);
    });

    it("permite mesmo horário para outro funcionário e para agendamento sem funcionário", async () => {
      await criarBase();

      const outro = await criar.executar({
        ...base,
        funcionarioId: 4,
        inicio: "2026-12-18T13:30:00.000Z",
      });
      const semFuncionario = await criar.executar({
        ...base,
        funcionarioId: null,
        inicio: "2026-12-18T13:30:00.000Z",
      });

      expect(outro.funcionarioId).toBe(4);
      expect(semFuncionario.funcionarioId).toBeNull();
    });

    it("agendamento CANCELADO não ocupa mais a agenda", async () => {
      const primeiro = await criarBase();
      await cancelar.executar(primeiro.id, { motivo: "Cliente desmarcou." });

      const segundo = await criarBase();
      expect(segundo.id).toBe(2);
    });

    it("respeita o intervalo entre agendamentos configurado", async () => {
      configuracao = new ConfiguracaoDaAgendaEmMemoria({
        configuracao: {
          ...CONFIGURACAO_AGENDAMENTO_PADRAO,
          intervaloEntreAgendamentosMinutos: 15,
        },
      });
      criar = new CriarAgendamento(
        agendamentos,
        referencias,
        configuracao,
        bloqueios,
      );
      await criarBase();

      await expect(
        criar.executar({
          ...base,
          inicio: "2026-12-18T14:10:00.000Z",
        }),
      ).rejects.toBeInstanceOf(AgendamentoConflitoHorarioError);

      const depois = await criar.executar({
        ...base,
        inicio: "2026-12-18T14:15:00.000Z",
      });
      expect(depois.id).toBe(2);
    });
  });

  describe("BuscarAgendamento e ListarAgendamentos", () => {
    it("busca por id e lança 404 para inexistente", async () => {
      const criado = await criarBase();
      const encontrado = await buscar.executar(criado.id);

      expect(encontrado.id).toBe(criado.id);
      expect(encontrado.itens).toHaveLength(1);
      await expect(buscar.executar(999)).rejects.toBeInstanceOf(
        AgendamentoNaoEncontradoError,
      );
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });

    it("lista com filtros, ordenação e paginação", async () => {
      const primeiro = await criar.executar({
        ...base,
        funcionarioId: null,
        inicio: "2026-12-18T13:00:00.000Z",
      });
      const segundo = await criar.executar({
        ...base,
        funcionarioId: 4,
        inicio: "2026-12-18T15:00:00.000Z",
      });
      const terceiro = await criar.executar({
        ...base,
        funcionarioId: null,
        inicio: "2026-12-19T13:00:00.000Z",
      });
      await confirmar.executar(terceiro.id);

      expect((await listar.executar()).itens.map((item) => item.id)).toEqual([
        primeiro.id,
        segundo.id,
        terceiro.id,
      ]);
      expect(
        (await listar.executar({ de: "2026-12-19T00:00:00.000Z" })).itens.map(
          (item) => item.id,
        ),
      ).toEqual([terceiro.id]);
      expect(
        (await listar.executar({ funcionarioId: 4 })).itens.map(
          (item) => item.id,
        ),
      ).toEqual([segundo.id]);
      expect(
        (await listar.executar({ status: "CONFIRMADO" })).itens.map(
          (item) => item.id,
        ),
      ).toEqual([terceiro.id]);
      expect(
        (await listar.executar({ page: 2, limit: 2 })).itens.map(
          (item) => item.id,
        ),
      ).toEqual([terceiro.id]);
      expect(
        (await listar.executar({ ordem: "desc" })).itens.map(
          (item) => item.id,
        ),
      ).toEqual([terceiro.id, segundo.id, primeiro.id]);
    });

    it("rejeita período invertido e paginação inválida", async () => {
      await expect(
        listar.executar({
          de: "2026-12-19T00:00:00.000Z",
          ate: "2026-12-18T00:00:00.000Z",
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(listar.executar({ page: 0 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(listar.executar({ limit: 101 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("AtualizarAgendamento", () => {
    it("altera somente os campos enviados e atualiza updatedAt", async () => {
      const criado = await criarBase();
      const atualizado = await atualizar.executar(criado.id, {
        observacoes: "  Novo recado  ",
      });

      expect(atualizado.observacoes).toBe("Novo recado");
      expect(atualizado.inicio).toBe(criado.inicio);
      expect(atualizado.updatedAt).not.toBe(criado.updatedAt);
    });

    it("recalcula fim ao mudar início ou serviços e regrava snapshots", async () => {
      const criado = await criarBase();

      const porInicio = await atualizar.executar(criado.id, {
        inicio: "2026-12-18T15:00:00.000Z",
      });
      expect(porInicio.fim).toBe("2026-12-18T16:00:00.000Z");

      const porServico = await atualizar.executar(criado.id, {
        servicoIds: [3],
      });
      expect(porServico.fim).toBe("2026-12-18T15:30:00.000Z");
      expect(porServico.itens).toEqual([
        expect.objectContaining({
          servicoId: 3,
          precoAplicado: "50.00",
          duracaoMinutos: 30,
        }),
      ]);
    });

    it("limpa funcionário com null e aceita o próprio horário sem conflito", async () => {
      const criado = await criarBase();
      const mesmo = await atualizar.executar(criado.id, {
        funcionarioId: 3,
        inicio: criado.inicio,
      });
      expect(mesmo.funcionarioId).toBe(3);

      const limpo = await atualizar.executar(criado.id, { funcionarioId: null });
      expect(limpo.funcionarioId).toBeNull();
    });

    it("rejeita conflito com outro agendamento, corpo vazio e status não editável", async () => {
      const primeiro = await criarBase();
      const segundo = await criar.executar({
        ...base,
        funcionarioId: 3,
        inicio: "2026-12-18T15:00:00.000Z",
      });

      await expect(
        atualizar.executar(primeiro.id, {
          inicio: "2026-12-18T15:30:00.000Z",
        }),
      ).rejects.toBeInstanceOf(AgendamentoConflitoHorarioError);
      await expect(atualizar.executar(primeiro.id, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );

      await cancelar.executar(primeiro.id, { motivo: "Cliente desmarcou." });
      await expect(
        atualizar.executar(primeiro.id, { observacoes: "x" }),
      ).rejects.toBeInstanceOf(AgendamentoNaoEditavelError);
      expect(segundo.id).toBe(2);
    });

    it("lança 404 quando o agendamento não existe", async () => {
      await expect(
        atualizar.executar(999, { observacoes: "x" }),
      ).rejects.toBeInstanceOf(AgendamentoNaoEncontradoError);
    });

    it("valida cliente/animal/serviço ao alterar referências", async () => {
      const criado = await criarBase();

      await expect(
        atualizar.executar(criado.id, { clienteId: 43 }),
      ).rejects.toBeInstanceOf(ClienteInativoError);
      await expect(
        atualizar.executar(criado.id, { animalId: 8 }),
      ).rejects.toBeInstanceOf(AnimalDeOutroClienteError);
      await expect(
        atualizar.executar(criado.id, { animalId: 9 }),
      ).rejects.toBeInstanceOf(AnimalInativoError);
      await expect(
        atualizar.executar(criado.id, { servicoIds: [4] }),
      ).rejects.toBeInstanceOf(ServicoInativoError);

      const inalterado = await buscar.executar(criado.id);
      expect(inalterado.animalId).toBe(7);
      expect(inalterado.itens[0].servicoId).toBe(2);
    });
  });

  describe("ações de status", () => {
    it("confirma com observação e rejeita confirmar de novo", async () => {
      const criado = await criarBase();
      const confirmado = await confirmar.executar(criado.id, {
        observacoes: "Cliente confirmou por WhatsApp.",
      });

      expect(confirmado.status).toBe("CONFIRMADO");
      expect(confirmado.observacoes).toBe("Cliente confirmou por WhatsApp.");
      await expect(confirmar.executar(criado.id)).rejects.toBeInstanceOf(
        AgendamentoStatusInvalidoError,
      );
    });

    it("inicia somente depois de confirmar", async () => {
      const criado = await criarBase();
      await expect(iniciar.executar(criado.id)).rejects.toBeInstanceOf(
        AgendamentoStatusInvalidoError,
      );

      await confirmar.executar(criado.id);
      const emAndamento = await iniciar.executar(criado.id);
      expect(emAndamento.status).toBe("EM_ANDAMENTO");
    });

    it("conclui somente em andamento e grava observação", async () => {
      const criado = await criarBase();
      await expect(concluir.executar(criado.id)).rejects.toBeInstanceOf(
        AgendamentoStatusInvalidoError,
      );

      await confirmar.executar(criado.id);
      await iniciar.executar(criado.id);
      const concluido = await concluir.executar(criado.id, {
        observacoes: "Atendimento concluído.",
      });
      expect(concluido.status).toBe("CONCLUIDO");
      expect(concluido.observacoes).toBe("Atendimento concluído.");
    });

    it("cancela com motivo e grava canceladoEm", async () => {
      const criado = await criarBase();
      const cancelado = await cancelar.executar(criado.id, {
        motivo: "Cliente desmarcou.",
      });

      expect(cancelado.status).toBe("CANCELADO");
      expect(cancelado.motivoCancelamento).toBe("Cliente desmarcou.");
      expect(cancelado.canceladoEm).not.toBeNull();
    });

    it("rejeita motivo curto e cancelar status final", async () => {
      const criado = await criarBase();
      await expect(
        cancelar.executar(criado.id, { motivo: "ab" }),
      ).rejects.toBeInstanceOf(MotivoInvalidoError);

      await confirmar.executar(criado.id);
      await iniciar.executar(criado.id);
      await concluir.executar(criado.id);
      await expect(
        cancelar.executar(criado.id, { motivo: "Cliente desmarcou." }),
      ).rejects.toBeInstanceOf(AgendamentoStatusInvalidoError);
    });

    it("registra não comparecimento só em AGENDADO/CONFIRMADO", async () => {
      const criado = await criarBase();
      const naoCompareceu = await naoComparecimento.executar(criado.id, {
        observacoes: "Cliente não apareceu.",
      });
      expect(naoCompareceu.status).toBe("NAO_COMPARECEU");
      expect(naoCompareceu.observacoes).toBe("Cliente não apareceu.");

      const outro = await criarBase({ inicio: "2026-12-18T15:00:00.000Z" });
      await confirmar.executar(outro.id);
      await iniciar.executar(outro.id);
      await expect(
        naoComparecimento.executar(outro.id),
      ).rejects.toBeInstanceOf(AgendamentoStatusInvalidoError);
    });

    it("ações lançam 404 para agendamento inexistente", async () => {
      await expect(confirmar.executar(999)).rejects.toBeInstanceOf(
        AgendamentoNaoEncontradoError,
      );
      await expect(
        cancelar.executar(999, { motivo: "Cliente desmarcou." }),
      ).rejects.toBeInstanceOf(AgendamentoNaoEncontradoError);
      await expect(iniciar.executar(999)).rejects.toBeInstanceOf(
        AgendamentoNaoEncontradoError,
      );
      await expect(concluir.executar(999)).rejects.toBeInstanceOf(
        AgendamentoNaoEncontradoError,
      );
      await expect(naoComparecimento.executar(999)).rejects.toBeInstanceOf(
        AgendamentoNaoEncontradoError,
      );
    });
  });

  describe("bloqueios de agenda", () => {
    const bloqueioBase = {
      funcionarioId: 3,
      inicio: "2026-12-18T10:00:00.000Z",
      fim: "2026-12-18T11:00:00.000Z",
      motivo: "Almoço",
    };

    it("cria, lista, filtra e remove bloqueio", async () => {
      const criado = await criarBloqueio.executar(bloqueioBase);
      const segundo = await criarBloqueio.executar({
        ...bloqueioBase,
        funcionarioId: 4,
        inicio: "2026-12-19T10:00:00.000Z",
        fim: "2026-12-19T11:00:00.000Z",
      });

      expect(criado).toMatchObject({
        id: 1,
        funcionarioId: 3,
        motivo: "Almoço",
      });
      const lista = await listarBloqueios.executar({
        funcionarioId: 4,
        page: 1,
        limit: 20,
      });
      expect(lista.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
      expect(lista.itens.map((item) => item.id)).toEqual([segundo.id]);

      const removido = await removerBloqueio.executar(criado.id);
      expect(removido).toEqual({ id: criado.id });
      await expect(
        removerBloqueio.executar(criado.id),
      ).rejects.toBeInstanceOf(BloqueioAgendaNaoEncontradoError);
    });

    it("rejeita funcionário inválido, intervalo invertido e motivo curto", async () => {
      await expect(
        criarBloqueio.executar({ ...bloqueioBase, funcionarioId: 999 }),
      ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
      await expect(
        criarBloqueio.executar({ ...bloqueioBase, funcionarioId: 5 }),
      ).rejects.toBeInstanceOf(FuncionarioDesligadoError);
      await expect(
        criarBloqueio.executar({
          ...bloqueioBase,
          inicio: bloqueioBase.fim,
          fim: bloqueioBase.inicio,
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        criarBloqueio.executar({ ...bloqueioBase, motivo: "ab" }),
      ).rejects.toBeInstanceOf(MotivoInvalidoError);
    });

    it("rejeita sobreposição com agendamento ou outro bloqueio do funcionário", async () => {
      await criarBase();
      await expect(
        criarBloqueio.executar({ ...bloqueioBase, inicio: "2026-12-18T13:30:00.000Z", fim: "2026-12-18T14:30:00.000Z" }),
      ).rejects.toBeInstanceOf(BloqueioAgendaConflitoHorarioError);

      await criarBloqueio.executar(bloqueioBase);
      await expect(
        criarBloqueio.executar({ ...bloqueioBase, inicio: "2026-12-18T10:30:00.000Z", fim: "2026-12-18T11:30:00.000Z" }),
      ).rejects.toBeInstanceOf(BloqueioAgendaConflitoHorarioError);
    });

    it("rejeita período invertido na listagem", async () => {
      await expect(
        listarBloqueios.executar({
          de: "2026-12-19T00:00:00.000Z",
          ate: "2026-12-18T00:00:00.000Z",
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("ConsultarDisponibilidade", () => {
    const AGORA_DISP = new Date("2026-01-15T10:00:00.000Z"); // 07:00 em America/Maceio (QUINTA)
    const QUINTA: HorarioFuncionamentoDisponibilidade = {
      diaSemana: "QUINTA",
      aberto: true,
      abertura: "08:00",
      fechamento: "12:00",
    };

    beforeEach(() => {
      clock = new RelogioFixo(AGORA_DISP);
      agendamentos = new AgendamentoRepositorioEmMemoria(clock);
      referencias = prepararReferencias();
      configuracao = new ConfiguracaoDaAgendaEmMemoria({
        configuracao: {
          ...CONFIGURACAO_AGENDAMENTO_PADRAO,
          duracaoPadraoMinutos: 60,
        },
        horarios: [QUINTA],
        fusoHorario: "America/Maceio",
      });
      bloqueios = new BloqueioAgendaRepositorioEmMemoria(clock);
      criar = new CriarAgendamento(
        agendamentos,
        referencias,
        configuracao,
        bloqueios,
      );
      disponibilidade = new ConsultarDisponibilidade(
        agendamentos,
        referencias,
        configuracao,
        bloqueios,
        clock,
      );
    });

    it("devolve horários na grade da configuração no fuso da agenda", async () => {
      const horarios = await disponibilidade.executar({
        data: "2026-01-15",
        funcionarioId: 3,
      });

      expect(horarios.map((horario) => horario.inicio)).toEqual([
        "2026-01-15T11:00:00.000Z", // 08:00 local
        "2026-01-15T12:00:00.000Z",
        "2026-01-15T13:00:00.000Z",
        "2026-01-15T14:00:00.000Z",
      ]);
      expect(horarios[0].fim).toBe("2026-01-15T12:00:00.000Z");
    });

    it("usa a duração do serviço quando duracaoMinutos é omitida", async () => {
      const horarios = await disponibilidade.executar({
        data: "2026-01-15",
        funcionarioId: 3,
        servicoId: 3,
      });

      expect(horarios[0].fim).toBe("2026-01-15T11:30:00.000Z");
      expect(horarios).toHaveLength(4);
    });

    it("exclui horários ocupados por agendamento e por bloqueio", async () => {
      await criar.executar({
        clienteId: 42,
        animalId: 7,
        funcionarioId: 3,
        inicio: "2026-01-15T11:00:00.000Z",
        servicoIds: [2],
      });
      await bloqueios.criar({
        funcionarioId: 3,
        inicio: new Date("2026-01-15T13:00:00.000Z"),
        fim: new Date("2026-01-15T14:00:00.000Z"),
        motivo: "Almoço",
      });

      const horarios = await disponibilidade.executar({
        data: "2026-01-15",
        funcionarioId: 3,
      });

      expect(horarios.map((horario) => horario.inicio)).toEqual([
        "2026-01-15T12:00:00.000Z",
        "2026-01-15T14:00:00.000Z",
      ]);
    });

    it("sem funcionário informado considera disponível se algum ativo estiver livre", async () => {
      await criar.executar({
        clienteId: 42,
        animalId: 7,
        funcionarioId: 3,
        inicio: "2026-01-15T11:00:00.000Z",
        servicoIds: [2],
      });

      const comLivre = await disponibilidade.executar({
        data: "2026-01-15",
      });
      expect(comLivre.map((horario) => horario.inicio)).toContain(
        "2026-01-15T11:00:00.000Z",
      );

      await criar.executar({
        clienteId: 42,
        animalId: 7,
        funcionarioId: 4,
        inicio: "2026-01-15T11:00:00.000Z",
        servicoIds: [2],
      });
      const todosOcupados = await disponibilidade.executar({
        data: "2026-01-15",
      });
      expect(todosOcupados.map((horario) => horario.inicio)).not.toContain(
        "2026-01-15T11:00:00.000Z",
      );
    });

    it("devolve lista vazia em dia fechado/sem horário e valida referências", async () => {
      expect(
        await disponibilidade.executar({ data: "2026-01-18" }),
      ).toEqual([]);
      await expect(
        disponibilidade.executar({ data: "2026-13-99" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        disponibilidade.executar({
          data: "2026-01-15",
          servicoId: 999,
        }),
      ).rejects.toBeInstanceOf(ServicoNaoEncontradoError);
      await expect(
        disponibilidade.executar({
          data: "2026-01-15",
          servicoId: 4,
        }),
      ).rejects.toBeInstanceOf(ServicoInativoError);
      await expect(
        disponibilidade.executar({
          data: "2026-01-15",
          funcionarioId: 999,
        }),
      ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
      await expect(
        disponibilidade.executar({
          data: "2026-01-15",
          funcionarioId: 5,
        }),
      ).rejects.toBeInstanceOf(FuncionarioDesligadoError);
    });

    it("aplica antecedência mínima e duração inválida", async () => {
      configuracao = new ConfiguracaoDaAgendaEmMemoria({
        configuracao: {
          ...CONFIGURACAO_AGENDAMENTO_PADRAO,
          duracaoPadraoMinutos: 60,
          antecedenciaMinimaMinutos: 120,
        },
        horarios: [QUINTA],
        fusoHorario: "America/Maceio",
      });
      disponibilidade = new ConsultarDisponibilidade(
        agendamentos,
        referencias,
        configuracao,
        bloqueios,
        clock,
      );

      const horarios = await disponibilidade.executar({
        data: "2026-01-15",
        funcionarioId: 3,
      });
      expect(horarios[0].inicio).toBe("2026-01-15T12:00:00.000Z");

      await expect(
        disponibilidade.executar({
          data: "2026-01-15",
          funcionarioId: 3,
          duracaoMinutos: 0,
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });
});
