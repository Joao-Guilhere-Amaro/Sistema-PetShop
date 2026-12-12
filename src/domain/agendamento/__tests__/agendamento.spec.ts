import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import { MotivoInvalidoError } from "../../shared";
import { Servico } from "../../servico";
import {
  Agendamento,
  AgendamentoCanceladoNaoPodeSerConcluidoError,
  AgendamentoConcluidoNaoPodeSerCanceladoError,
  AgendamentoJaCanceladoError,
  AgendamentoJaConcluidoError,
  AgendamentoSemAnimalError,
  AgendamentoSemClienteError,
  AgendamentoSemServicosError,
  DuracaoAgendamentoIncompativelError,
  IntervaloAgendamentoInvalidoError,
  ItemAgendamento,
  ItemAgendamentoInvalidoError,
  ServicoDuplicadoNoAgendamentoError,
  STATUS_AGENDAMENTO_VALIDOS,
  TransicaoStatusAgendamentoInvalidaError,
  ehStatusAgendamento,
  transicaoAgendamentoPermitida,
} from "../index";
import type { AgendamentoCriacaoProps } from "../agendamento";

const INICIO = new Date("2026-02-10T13:00:00.000Z");

function umItem(
  servicoId = "s1",
  precoAplicado = 80,
  duracaoMinutos = 60,
): ItemAgendamento {
  return ItemAgendamento.criar({
    servicoId,
    precoAplicado,
    duracaoMinutos,
  });
}

function umAgendamento(
  props: Partial<AgendamentoCriacaoProps> = {},
): Agendamento {
  const itens = props.itens ?? [umItem()];
  const inicio = props.inicio ?? INICIO;
  const duracao = itens.reduce(
    (total, item) => total + item.duracaoMinutos,
    0,
  );
  const fim = props.fim ?? new Date(inicio.getTime() + duracao * 60000);

  return Agendamento.criar({
    id: "a1",
    clienteId: "c1",
    animalId: "an1",
    funcionarioId: "f1",
    inicio,
    fim,
    itens,
    criadoEm: AGORA,
    ...props,
  });
}

describe("ItemAgendamento", () => {
  it("deve criar snapshot válido quando serviço, preço e duração são válidos", () => {
    const item = umItem("s1", 80.5, 60);

    expect(item.servicoId).toBe("s1");
    expect(item.precoAplicado.valor).toBe(80.5);
    expect(item.duracaoMinutos).toBe(60);
  });

  it("deve lançar ItemAgendamentoInvalidoError quando o serviço não tem identificação", () => {
    expect(() => umItem(" ")).toThrow(ItemAgendamentoInvalidoError);
  });

  it("deve lançar ItemAgendamentoInvalidoError quando a duração não é positiva e inteira", () => {
    expect(() => umItem("s1", 80, 0)).toThrow(ItemAgendamentoInvalidoError);
    expect(() => umItem("s1", 80, 30.5)).toThrow(
      ItemAgendamentoInvalidoError,
    );
  });

  it("deve lançar ItemAgendamentoInvalidoError quando o preço aplicado é negativo", () => {
    expect(() => umItem("s1", -1, 60)).toThrow(ItemAgendamentoInvalidoError);
  });

  it("deve ser imutável e comparável quando criado", () => {
    const item = umItem();

    expect(Object.isFrozen(item)).toBe(true);
    expect(item.equals(umItem())).toBe(true);
    expect(item.equals(umItem("s2"))).toBe(false);
  });

  it("deve reconstituir item inválido sem reexecutar regras de criação", () => {
    const item = ItemAgendamento.reconstituir({
      servicoId: "",
      precoAplicado: -1,
      duracaoMinutos: 0,
    });

    expect(item.servicoId).toBe("");
    expect(item.precoAplicado.valor).toBe(-1);
    expect(item.duracaoMinutos).toBe(0);
  });

  it("deve rejeitar item reconstituído inválido quando cria um agendamento", () => {
    const invalido = ItemAgendamento.reconstituir({
      servicoId: "s1",
      precoAplicado: 80,
      duracaoMinutos: 0,
    });

    expect(() => umAgendamento({ itens: [invalido] })).toThrow(
      ItemAgendamentoInvalidoError,
    );
  });

  it("deve preservar o preço quando o serviço sofre reajuste", () => {
    const servico = Servico.criar({
      id: "s1",
      nome: "Banho",
      descricao: "Banho completo",
      preco: 80,
      duracaoMinutos: 60,
      criadoEm: AGORA,
    });
    const item = ItemAgendamento.criar({
      servicoId: servico.id,
      precoAplicado: servico.preco.valor,
      duracaoMinutos: servico.duracaoMinutos,
    });

    servico.alterarPreco(150, AGORA);

    expect(item.precoAplicado.valor).toBe(80);
  });
});

describe("Agendamento", () => {
  it("deve criar agendamento válido quando cliente, animal e serviços existem", () => {
    const agendamento = umAgendamento({
      itens: [umItem("s1", 80, 30), umItem("s2", 50, 45)],
      observacoes: "  Cão idoso  ",
    });

    expect(agendamento.status).toBe("AGENDADO");
    expect(agendamento.clienteId).toBe("c1");
    expect(agendamento.animalId).toBe("an1");
    expect(agendamento.duracaoTotalMinutos).toBe(75);
    expect(agendamento.itens).toHaveLength(2);
    expect(agendamento.observacoes).toBe("Cão idoso");
    expect(agendamento.fim).toEqual(
      new Date(INICIO.getTime() + 75 * 60000),
    );
  });

  it("deve lançar AgendamentoSemClienteError quando o cliente está ausente", () => {
    expect(() => umAgendamento({ clienteId: " " })).toThrow(
      AgendamentoSemClienteError,
    );
  });

  it("deve lançar AgendamentoSemAnimalError quando o animal está ausente", () => {
    expect(() => umAgendamento({ animalId: " " })).toThrow(
      AgendamentoSemAnimalError,
    );
  });

  it("deve lançar AgendamentoSemServicosError quando não há itens", () => {
    expect(() => umAgendamento({ itens: [] })).toThrow(
      AgendamentoSemServicosError,
    );
  });

  it("deve lançar ServicoDuplicadoNoAgendamentoError quando repete o mesmo serviço", () => {
    expect(() =>
      umAgendamento({ itens: [umItem("s1"), umItem("s1")] }),
    ).toThrow(ServicoDuplicadoNoAgendamentoError);
  });

  it("deve lançar ItemAgendamentoInvalidoError quando um item não é snapshot válido", () => {
    expect(() =>
      umAgendamento({ itens: [{} as ItemAgendamento] }),
    ).toThrow(ItemAgendamentoInvalidoError);
  });

  it("deve lançar IntervaloAgendamentoInvalidoError quando o fim não é posterior ao início", () => {
    expect(() =>
      umAgendamento({ fim: new Date(INICIO.getTime() - 60000) }),
    ).toThrow(IntervaloAgendamentoInvalidoError);
    expect(() => umAgendamento({ fim: INICIO })).toThrow(
      IntervaloAgendamentoInvalidoError,
    );
  });

  it("deve lançar DuracaoAgendamentoIncompativelError quando o intervalo difere da soma dos serviços", () => {
    expect(() =>
      umAgendamento({ fim: new Date(INICIO.getTime() + 30 * 60000) }),
    ).toThrow(DuracaoAgendamentoIncompativelError);
  });

  it("deve congelar itens e intervalo quando criado", () => {
    const agendamento = umAgendamento();
    const itens = agendamento.itens;

    expect(Object.isFrozen(itens)).toBe(true);
    expect(Object.isFrozen(itens[0])).toBe(true);
    expect(() => {
      (itens as unknown as unknown[]).push("invasor");
    }).toThrow(TypeError);
    expect(() => {
      (itens[0] as unknown as { duracaoMinutos: number }).duracaoMinutos = 1;
    }).toThrow(TypeError);
  });

  it("deve confirmar agendamento quando está agendado", () => {
    const agendamento = umAgendamento();

    agendamento.confirmar(AGORA);

    expect(agendamento.status).toBe("CONFIRMADO");
    expect(agendamento.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar transição inválida quando tenta iniciar sem confirmar", () => {
    expect(() => umAgendamento().iniciar(AGORA)).toThrow(
      TransicaoStatusAgendamentoInvalidaError,
    );
  });

  it("deve percorrer o fluxo agendado, confirmado, em andamento e concluído", () => {
    const agendamento = umAgendamento();

    agendamento.confirmar(AGORA);
    agendamento.iniciar(AGORA);
    agendamento.concluir(AGORA);

    expect(agendamento.status).toBe("CONCLUIDO");
  });

  it("deve lançar transição inválida quando conclui sem iniciar", () => {
    expect(() => umAgendamento().concluir(AGORA)).toThrow(
      TransicaoStatusAgendamentoInvalidaError,
    );
  });

  it("deve cancelar agendamento e preservar os itens quando recebe motivo", () => {
    const agendamento = umAgendamento();
    const itensAntes = agendamento.itens;

    agendamento.cancelar(AGORA, "Cliente desistiu");

    expect(agendamento.status).toBe("CANCELADO");
    expect(agendamento.canceladoEm).toEqual(AGORA);
    expect(agendamento.motivoCancelamento).toBe("Cliente desistiu");
    expect(agendamento.itens).toHaveLength(1);
    expect(agendamento.itens[0].precoAplicado.valor).toBe(
      itensAntes[0].precoAplicado.valor,
    );
  });

  it("deve manter agendamento agendado quando o cancelamento é rejeitado por motivo curto", () => {
    const agendamento = umAgendamento();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => agendamento.cancelar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(agendamento.status).toBe("AGENDADO");
    expect(agendamento.canceladoEm).toBeNull();
    expect(agendamento.motivoCancelamento).toBeNull();
    expect(agendamento.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar AgendamentoCanceladoNaoPodeSerConcluidoError quando tenta concluir cancelado", () => {
    const agendamento = umAgendamento();
    agendamento.cancelar(AGORA, "Cliente desistiu");

    expect(() => agendamento.concluir(AGORA)).toThrow(
      AgendamentoCanceladoNaoPodeSerConcluidoError,
    );
    expect(agendamento.status).toBe("CANCELADO");
  });

  it("deve lançar AgendamentoConcluidoNaoPodeSerCanceladoError quando tenta cancelar concluído", () => {
    const agendamento = umAgendamento();
    agendamento.confirmar(AGORA);
    agendamento.iniciar(AGORA);
    agendamento.concluir(AGORA);

    expect(() => agendamento.cancelar(AGORA, "Tarde demais")).toThrow(
      AgendamentoConcluidoNaoPodeSerCanceladoError,
    );
    expect(agendamento.status).toBe("CONCLUIDO");
  });

  it("deve lançar AgendamentoJaCanceladoError quando cancela duas vezes", () => {
    const agendamento = umAgendamento();
    agendamento.cancelar(AGORA, "Cliente desistiu");

    expect(() => agendamento.cancelar(AGORA, "Outro motivo")).toThrow(
      AgendamentoJaCanceladoError,
    );
  });

  it("deve lançar AgendamentoJaConcluidoError quando conclui duas vezes", () => {
    const agendamento = umAgendamento();
    agendamento.confirmar(AGORA);
    agendamento.iniciar(AGORA);
    agendamento.concluir(AGORA);

    expect(() => agendamento.concluir(AGORA)).toThrow(
      AgendamentoJaConcluidoError,
    );
  });

  it("deve marcar não compareceu quando está agendado", () => {
    const agendamento = umAgendamento();

    agendamento.marcarNaoCompareceu(AGORA);

    expect(agendamento.status).toBe("NAO_COMPARECEU");
    expect(agendamento.canceladoEm).toBeNull();
  });

  it("deve lançar transição inválida quando marca não compareceu em andamento", () => {
    const agendamento = umAgendamento();
    agendamento.confirmar(AGORA);
    agendamento.iniciar(AGORA);

    expect(() => agendamento.marcarNaoCompareceu(AGORA)).toThrow(
      TransicaoStatusAgendamentoInvalidaError,
    );
  });

  it("deve reconhecer e permitir apenas as transições do fluxo", () => {
    expect(transicaoAgendamentoPermitida("AGENDADO", "CONFIRMADO")).toBe(
      true,
    );
    expect(transicaoAgendamentoPermitida("CONCLUIDO", "CANCELADO")).toBe(
      false,
    );
    expect(transicaoAgendamentoPermitida("CANCELADO", "CONCLUIDO")).toBe(
      false,
    );
    expect(transicaoAgendamentoPermitida("NAO_COMPARECEU", "AGENDADO")).toBe(
      false,
    );
    expect(ehStatusAgendamento("EM_ANDAMENTO")).toBe(true);
    expect(ehStatusAgendamento("PERDIDO")).toBe(false);
  });

  it("deve respeitar toda a matriz de transições permitidas", () => {
    const permitidas = new Set([
      "AGENDADO->CONFIRMADO",
      "AGENDADO->CANCELADO",
      "AGENDADO->NAO_COMPARECEU",
      "CONFIRMADO->EM_ANDAMENTO",
      "CONFIRMADO->CANCELADO",
      "CONFIRMADO->NAO_COMPARECEU",
      "EM_ANDAMENTO->CONCLUIDO",
      "EM_ANDAMENTO->CANCELADO",
    ]);

    for (const de of STATUS_AGENDAMENTO_VALIDOS) {
      for (const para of STATUS_AGENDAMENTO_VALIDOS) {
        expect(transicaoAgendamentoPermitida(de, para)).toBe(
          permitidas.has(`${de}->${para}`),
        );
      }
    }
  });

  it("deve cancelar agendamento confirmado ou em andamento", () => {
    const confirmado = umAgendamento();
    confirmado.confirmar(AGORA);
    confirmado.cancelar(AGORA, "Cliente desistiu");
    expect(confirmado.status).toBe("CANCELADO");

    const emAndamento = umAgendamento();
    emAndamento.confirmar(AGORA);
    emAndamento.iniciar(AGORA);
    emAndamento.cancelar(AGORA, "Atendimento interrompido");
    expect(emAndamento.status).toBe("CANCELADO");
  });

  it("deve marcar não compareceu quando o agendamento está confirmado", () => {
    const agendamento = umAgendamento();
    agendamento.confirmar(AGORA);

    agendamento.marcarNaoCompareceu(AGORA);

    expect(agendamento.status).toBe("NAO_COMPARECEU");
  });

  it("deve reconstituir agendamento sem reexecutar regras de criação", () => {
    const original = umAgendamento();
    const reconstituido = Agendamento.reconstituir({
      id: "a9",
      clienteId: "c9",
      animalId: "an9",
      funcionarioId: null,
      inicio: INICIO,
      fim: INICIO,
      status: "CANCELADO",
      itens: original.itens,
      observacoes: null,
      canceladoEm: AGORA,
      motivoCancelamento: "Bloqueio",
      criadoEm: AGORA,
      atualizadoEm: AGORA,
    });

    expect(reconstituido.status).toBe("CANCELADO");
    expect(reconstituido.funcionarioId).toBeNull();
    expect(reconstituido.itens).toHaveLength(1);
    expect(reconstituido.canceladoEm).toEqual(AGORA);
  });
});
