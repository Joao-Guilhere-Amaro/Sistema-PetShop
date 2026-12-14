import { beforeEach, describe, expect, it } from "vitest";

import { AGORA } from "../../../../domain/__tests__/tempo";
import type { Clock } from "../../../../domain/shared/clock";
import {
  DescricaoServicoInvalidaError,
  DuracaoServicoInvalidaError,
  ServicoNaoEncontradoError,
} from "../../../../domain/servico/errors";
import {
  NomeInvalidoError,
  PrecoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { ServicoNomeDuplicadoError } from "../../domain/errors";
import {
  AlterarStatusServico,
  AtualizarServico,
  BuscarServico,
  CriarServico,
  ListarServicos,
} from "../use-cases";
import { ServicoRepositorioEmMemoria } from "./servico-repositorio-em-memoria";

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

describe("Serviços — use cases", () => {
  let servicos: ServicoRepositorioEmMemoria;
  let criar: CriarServico;
  let buscar: BuscarServico;
  let listar: ListarServicos;
  let atualizar: AtualizarServico;
  let alterarStatus: AlterarStatusServico;

  const minimo = {
    nome: "Banho",
    descricao: "Banho completo",
    preco: "90.00",
    duracaoMinutos: 120,
  };

  beforeEach(() => {
    const clock = new RelogioSequencial(AGORA);
    servicos = new ServicoRepositorioEmMemoria(clock);
    criar = new CriarServico(servicos);
    buscar = new BuscarServico(servicos);
    listar = new ListarServicos(servicos);
    atualizar = new AtualizarServico(servicos, clock);
    alterarStatus = new AlterarStatusServico(servicos, clock);
  });

  describe("CriarServico", () => {
    it("cria ativo com o preço normalizado em 2 casas", async () => {
      const saida = await criar.executar(minimo);

      expect(saida).toMatchObject({
        id: 1,
        nome: "Banho",
        descricao: "Banho completo",
        preco: "90.00",
        duracaoMinutos: 120,
        ativo: true,
      });
      expect(saida.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(saida.updatedAt).toBe(saida.createdAt);
    });

    it("normaliza espaços e completa as casas decimais", async () => {
      const saida = await criar.executar({
        nome: "  Banho e tosa  ",
        descricao: "  Banho, secagem e tosa  ",
        preco: "90.5",
        duracaoMinutos: 120,
      });

      expect(saida.nome).toBe("Banho e tosa");
      expect(saida.descricao).toBe("Banho, secagem e tosa");
      expect(saida.preco).toBe("90.50");
    });

    it("aceita preço zero", async () => {
      const saida = await criar.executar({ ...minimo, preco: "0" });

      expect(saida.preco).toBe("0.00");
    });

    it("rejeita nome fora de 2..120", async () => {
      await expect(
        criar.executar({ ...minimo, nome: "A" }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
      await expect(
        criar.executar({ ...minimo, nome: "a".repeat(121) }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
    });

    it("rejeita descrição fora de 3..500", async () => {
      await expect(
        criar.executar({ ...minimo, descricao: "ab" }),
      ).rejects.toBeInstanceOf(DescricaoServicoInvalidaError);
      await expect(
        criar.executar({ ...minimo, descricao: "a".repeat(501) }),
      ).rejects.toBeInstanceOf(DescricaoServicoInvalidaError);
    });

    it("rejeita preço negativo, com 3 casas ou acima da precisão", async () => {
      for (const preco of ["-10.00", "10.123", "abc", "100000000.00"]) {
        await expect(
          criar.executar({ ...minimo, preco }),
        ).rejects.toBeInstanceOf(PrecoInvalidoError);
      }
    });

    it("rejeita duração não positiva, fracionária ou acima de 1440", async () => {
      for (const duracaoMinutos of [0, -5, 1.5, 1441]) {
        await expect(
          criar.executar({ ...minimo, duracaoMinutos }),
        ).rejects.toBeInstanceOf(DuracaoServicoInvalidaError);
      }
    });

    it("rejeita nome duplicado sem diferenciar caixa e com espaços", async () => {
      await criar.executar(minimo);

      await expect(
        criar.executar({ ...minimo, nome: "banho" }),
      ).rejects.toBeInstanceOf(ServicoNomeDuplicadoError);
      await expect(
        criar.executar({ ...minimo, nome: "  BANHO  " }),
      ).rejects.toBeInstanceOf(ServicoNomeDuplicadoError);
    });

    it("rejeita nome de serviço inativo", async () => {
      const criado = await criar.executar({ ...minimo, nome: "Consulta" });
      await alterarStatus.executar(criado.id, { ativo: false });

      await expect(
        criar.executar({ ...minimo, nome: "consulta" }),
      ).rejects.toBeInstanceOf(ServicoNomeDuplicadoError);
    });

    it("o repositório também barra duplicado direto (contrato da porta)", async () => {
      await criar.executar(minimo);

      await expect(
        servicos.criar({
          nome: "  banho  ",
          descricao: "Outro",
          preco: "10.00",
          duracaoMinutos: 10,
          ativo: true,
        }),
      ).rejects.toBeInstanceOf(ServicoNomeDuplicadoError);
    });
  });

  describe("BuscarServico", () => {
    it("encontra pelo id", async () => {
      const criado = await criar.executar(minimo);

      const saida = await buscar.executar(criado.id);

      expect(saida.id).toBe(criado.id);
      expect(saida.nome).toBe("Banho");
    });

    it("falha quando não existe", async () => {
      await expect(buscar.executar(99)).rejects.toBeInstanceOf(
        ServicoNaoEncontradoError,
      );
    });

    it("rejeita id inválido", async () => {
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("ListarServicos", () => {
    beforeEach(async () => {
      await criar.executar({
        nome: "Banho",
        descricao: "Banho com hidratação",
        preco: "90.00",
        duracaoMinutos: 120,
      });
      await criar.executar({
        nome: "Tosa",
        descricao: "Tosa higiênica",
        preco: "40.00",
        duracaoMinutos: 30,
      });
      await criar.executar({
        nome: "Consulta",
        descricao: "Consulta veterinária",
        preco: "120.00",
        duracaoMinutos: 30,
      });
    });

    it("aplica os padrões e ordena por nome", async () => {
      const saida = await listar.executar();

      expect(saida.itens.map((servico) => servico.nome)).toEqual([
        "Banho",
        "Consulta",
        "Tosa",
      ]);
      expect(saida.meta).toEqual({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });
    });

    it("filtra por situação", async () => {
      const tosa = await servicos.buscarPorNome("Tosa");
      await alterarStatus.executar(tosa!.id, { ativo: false });

      expect((await listar.executar({ ativo: true })).meta.total).toBe(2);
      expect((await listar.executar({ ativo: false })).meta.total).toBe(1);
    });

    it("busca por nome e por descrição, sem diferenciar caixa", async () => {
      expect((await listar.executar({ busca: "BANHO" })).meta.total).toBe(1);
      expect((await listar.executar({ busca: "hidrat" })).meta.total).toBe(1);
      expect((await listar.executar({ busca: "tos" })).meta.total).toBe(1);
    });

    it("ordena por preço com desempate por id", async () => {
      const asc = await listar.executar({ ordenarPor: "preco" });
      expect(asc.itens.map((servico) => servico.nome)).toEqual([
        "Tosa",
        "Banho",
        "Consulta",
      ]);

      const desc = await listar.executar({
        ordenarPor: "preco",
        ordem: "desc",
      });
      expect(desc.itens.map((servico) => servico.nome)).toEqual([
        "Consulta",
        "Banho",
        "Tosa",
      ]);
    });

    it("desempata a duração igual pelo id", async () => {
      const saida = await listar.executar({ ordenarPor: "duracaoMinutos" });

      expect(saida.itens.map((servico) => servico.nome)).toEqual([
        "Tosa",
        "Consulta",
        "Banho",
      ]);
    });

    it("pagina", async () => {
      const primeira = await listar.executar({ limit: 2 });
      expect(primeira.itens).toHaveLength(2);
      expect(primeira.meta.totalPages).toBe(2);

      const segunda = await listar.executar({ limit: 2, page: 2 });
      expect(segunda.itens.map((servico) => servico.nome)).toEqual(["Tosa"]);
    });

    it("rejeita paginação fora da faixa", async () => {
      await expect(listar.executar({ page: 0 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(listar.executar({ limit: 101 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("AtualizarServico", () => {
    it("atualiza parcialmente e altera updatedAt", async () => {
      const criado = await criar.executar(minimo);

      const atualizado = await atualizar.executar(criado.id, {
        nome: "Banho Premium",
        descricao: "Banho com hidratação",
        preco: "105.00",
        duracaoMinutos: 150,
      });

      expect(atualizado.nome).toBe("Banho Premium");
      expect(atualizado.descricao).toBe("Banho com hidratação");
      expect(atualizado.preco).toBe("105.00");
      expect(atualizado.duracaoMinutos).toBe(150);
      expect(atualizado.updatedAt).not.toBe(atualizado.createdAt);
    });

    it("aceita o próprio nome com espaços e outra caixa", async () => {
      const criado = await criar.executar(minimo);

      const atualizado = await atualizar.executar(criado.id, {
        nome: "  banho  ",
      });

      expect(atualizado.nome).toBe("banho");
    });

    it("rejeita nome usado por outro serviço", async () => {
      const banho = await criar.executar(minimo);
      await criar.executar({ ...minimo, nome: "Tosa" });

      await expect(
        atualizar.executar(banho.id, { nome: "TOSA" }),
      ).rejects.toBeInstanceOf(ServicoNomeDuplicadoError);
    });

    it("falha quando não existe", async () => {
      await expect(
        atualizar.executar(99, { nome: "Banho 2" }),
      ).rejects.toBeInstanceOf(ServicoNaoEncontradoError);
    });

    it("rejeita corpo vazio", async () => {
      const criado = await criar.executar(minimo);

      await expect(atualizar.executar(criado.id, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });

    it("rejeita descrição nula", async () => {
      const criado = await criar.executar(minimo);

      await expect(
        atualizar.executar(criado.id, {
          descricao: null as unknown as string,
        }),
      ).rejects.toBeInstanceOf(DescricaoServicoInvalidaError);
    });

    it("alterar o preço não modifica os dados históricos", async () => {
      const criado = await criar.executar(minimo);
      servicos.registrarHistorico(criado.id, "90.00", 120);

      const atualizado = await atualizar.executar(criado.id, {
        preco: "105.00",
      });

      expect(atualizado.preco).toBe("105.00");
      expect(servicos.historico).toEqual([
        { servicoId: criado.id, precoAplicado: "90.00", duracaoMinutos: 120 },
      ]);
    });
  });

  describe("AlterarStatusServico", () => {
    it("inativa e reativa, alterando updatedAt", async () => {
      const criado = await criar.executar(minimo);

      const inativado = await alterarStatus.executar(criado.id, {
        ativo: false,
      });
      expect(inativado.ativo).toBe(false);
      expect(inativado.updatedAt).not.toBe(criado.updatedAt);

      const reativado = await alterarStatus.executar(criado.id, {
        ativo: true,
      });
      expect(reativado.ativo).toBe(true);
    });

    it("é idempotente ao repetir o valor atual", async () => {
      const criado = await criar.executar(minimo);

      const primeiro = await alterarStatus.executar(criado.id, { ativo: true });
      const segundo = await alterarStatus.executar(criado.id, { ativo: true });

      expect(segundo.ativo).toBe(true);
      expect(segundo.updatedAt).toBe(primeiro.updatedAt);
      expect(segundo.updatedAt).toBe(criado.updatedAt);
    });

    it("mantém o serviço inativo acessível na busca e na listagem", async () => {
      const criado = await criar.executar(minimo);
      await alterarStatus.executar(criado.id, { ativo: false });

      expect((await buscar.executar(criado.id)).ativo).toBe(false);
      expect((await listar.executar({ ativo: false })).meta.total).toBe(1);
    });

    it("falha quando não existe", async () => {
      await expect(
        alterarStatus.executar(99, { ativo: false }),
      ).rejects.toBeInstanceOf(ServicoNaoEncontradoError);
    });

    it("rejeita ativo não booleano", async () => {
      const criado = await criar.executar(minimo);

      await expect(
        alterarStatus.executar(criado.id, {
          ativo: null as unknown as boolean,
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });
});
