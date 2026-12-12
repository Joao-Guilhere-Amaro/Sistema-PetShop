import { beforeEach, describe, expect, it } from "vitest";

import { AGORA } from "../../../../domain/__tests__/tempo";
import {
  AnimalNaoEncontradoError,
  IdentificacaoAnimalInvalidaError,
  PesoAnimalInvalidoError,
} from "../../../../domain/animal/errors";
import {
  ClienteInativoError,
  ClienteNaoEncontradoError,
} from "../../../../domain/cliente/errors";
import type { Clock } from "../../../../domain/shared/clock";
import {
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { ClienteDoAnimalNaoEncontradoError } from "../../domain/errors";
import { AnimalRepositorioEmMemoria } from "./animal-repositorio-em-memoria";
import { ClienteDoAnimalRepositorioEmMemoria } from "./cliente-do-animal-repositorio-em-memoria";
import {
  AlterarStatusAnimal,
  AtualizarAnimal,
  BuscarAnimal,
  CriarAnimal,
  ListarAnimais,
  ListarAnimaisDoCliente,
} from "../use-cases";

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

describe("Animais — use cases", () => {
  let animais: AnimalRepositorioEmMemoria;
  let clientes: ClienteDoAnimalRepositorioEmMemoria;
  let criar: CriarAnimal;
  let buscar: BuscarAnimal;
  let listar: ListarAnimais;
  let atualizar: AtualizarAnimal;
  let alterarStatus: AlterarStatusAnimal;
  let listarDoCliente: ListarAnimaisDoCliente;

  const minimo = {
    nome: "Thor",
    especie: "CACHORRO" as const,
    clienteId: 42,
  };

  beforeEach(() => {
    const clock = new RelogioSequencial(AGORA);
    animais = new AnimalRepositorioEmMemoria(clock);
    clientes = new ClienteDoAnimalRepositorioEmMemoria([
      { id: 42, ativo: true },
      { id: 43, ativo: false },
      { id: 44, ativo: true },
    ]);
    criar = new CriarAnimal(animais, clientes, clock);
    buscar = new BuscarAnimal(animais);
    listar = new ListarAnimais(animais);
    atualizar = new AtualizarAnimal(animais, clock);
    alterarStatus = new AlterarStatusAnimal(animais, clock);
    listarDoCliente = new ListarAnimaisDoCliente(clientes, listar);
  });

  describe("CriarAnimal", () => {
    it("cria ativo com os defaults do contrato", async () => {
      const saida = await criar.executar(minimo);

      expect(saida).toMatchObject({
        id: 1,
        nome: "Thor",
        especie: "CACHORRO",
        raca: null,
        sexo: null,
        nascimento: null,
        pesoKg: null,
        castrado: false,
        pelagem: null,
        observacoes: null,
        alerta: null,
        clienteId: 42,
        ativo: true,
      });
      expect(saida.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it("normaliza nome, raça, sexo, nascimento e peso", async () => {
      const saida = await criar.executar({
        ...minimo,
        nome: "  Thor  ",
        raca: "  ",
        sexo: "MACHO",
        nascimento: "2022-03-15",
        pesoKg: "31.5",
        castrado: true,
        pelagem: "  Dourada  ",
        observacoes: "   ",
      });

      expect(saida.nome).toBe("Thor");
      expect(saida.raca).toBeNull();
      expect(saida.sexo).toBe("MACHO");
      expect(saida.nascimento).toBe("2022-03-15");
      expect(saida.pesoKg).toBe("31.500");
      expect(saida.castrado).toBe(true);
      expect(saida.pelagem).toBe("Dourada");
      expect(saida.observacoes).toBeNull();
    });

    it("exige cliente existente", async () => {
      await expect(
        criar.executar({ ...minimo, clienteId: 99 }),
      ).rejects.toBeInstanceOf(ClienteDoAnimalNaoEncontradoError);
    });

    it("exige cliente ativo", async () => {
      await expect(
        criar.executar({ ...minimo, clienteId: 43 }),
      ).rejects.toBeInstanceOf(ClienteInativoError);
    });

    it("rejeita nome curto", async () => {
      await expect(
        criar.executar({ ...minimo, nome: "A" }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
    });

    it("rejeita espécie e sexo fora do enum", async () => {
      await expect(
        criar.executar({ ...minimo, especie: "PEIXE" as never }),
      ).rejects.toBeInstanceOf(IdentificacaoAnimalInvalidaError);
      await expect(
        criar.executar({ ...minimo, sexo: "OUTRO" as never }),
      ).rejects.toBeInstanceOf(IdentificacaoAnimalInvalidaError);
    });

    it("rejeita nascimento inválido, futuro ou anterior a 1900", async () => {
      for (const nascimento of [
        "2999-01-01",
        "1899-12-31",
        "15/03/2022",
        "2022-02-30",
      ]) {
        await expect(
          criar.executar({ ...minimo, nascimento }),
        ).rejects.toBeInstanceOf(IdentificacaoAnimalInvalidaError);
      }
    });

    it("rejeita peso não positivo ou fora da precisão", async () => {
      for (const pesoKg of ["0", "1.2345", "1000"]) {
        await expect(
          criar.executar({ ...minimo, pesoKg }),
        ).rejects.toBeInstanceOf(PesoAnimalInvalidoError);
      }
    });

    it("rejeita clienteId inválido", async () => {
      await expect(
        criar.executar({ ...minimo, clienteId: 0 }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("BuscarAnimal", () => {
    it("encontra pelo id", async () => {
      const criado = await criar.executar(minimo);

      const saida = await buscar.executar(criado.id);

      expect(saida.id).toBe(criado.id);
      expect(saida.nome).toBe("Thor");
    });

    it("falha quando não existe", async () => {
      await expect(buscar.executar(99)).rejects.toBeInstanceOf(
        AnimalNaoEncontradoError,
      );
    });

    it("rejeita id inválido", async () => {
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("ListarAnimais", () => {
    beforeEach(async () => {
      await criar.executar({
        nome: "Ana",
        especie: "GATO",
        clienteId: 42,
        sexo: "FEMEA",
        castrado: true,
      });
      await criar.executar({
        nome: "Bruno",
        especie: "CACHORRO",
        clienteId: 44,
        sexo: "MACHO",
      });
      await criar.executar({
        nome: "Carla",
        especie: "CACHORRO",
        clienteId: 42,
        raca: "Poodle",
      });
    });

    it("aplica os padrões e ordena por nome", async () => {
      const saida = await listar.executar();

      expect(saida.itens.map((animal) => animal.nome)).toEqual([
        "Ana",
        "Bruno",
        "Carla",
      ]);
      expect(saida.meta).toEqual({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });
    });

    it("filtra por cliente, espécie, sexo, ativo, castrado e busca", async () => {
      expect((await listar.executar({ clienteId: 42 })).meta.total).toBe(2);
      expect((await listar.executar({ especie: "CACHORRO" })).meta.total).toBe(
        2,
      );
      expect((await listar.executar({ sexo: "FEMEA" })).meta.total).toBe(1);
      expect((await listar.executar({ castrado: true })).meta.total).toBe(1);
      expect((await listar.executar({ ativo: false })).meta.total).toBe(0);
      expect((await listar.executar({ busca: "poodle" })).meta.total).toBe(1);
      expect((await listar.executar({ busca: "ana" })).meta.total).toBe(1);
    });

    it("pagina", async () => {
      const primeira = await listar.executar({ limit: 2 });
      expect(primeira.itens).toHaveLength(2);
      expect(primeira.meta.totalPages).toBe(2);

      const segunda = await listar.executar({ limit: 2, page: 2 });
      expect(segunda.itens.map((animal) => animal.nome)).toEqual(["Carla"]);
    });

    it("exclui animais com deletedAt", async () => {
      const criado = await criar.executar({ ...minimo, nome: "Oculto" });
      const entidade = await animais.buscarPorId(criado.id);
      entidade!.deletedAt = new Date();

      const saida = await listar.executar();

      expect(saida.itens.map((animal) => animal.nome)).not.toContain("Oculto");
      expect(saida.meta.total).toBe(3);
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

  describe("AtualizarAnimal", () => {
    it("atualiza parcialmente e altera updatedAt", async () => {
      const criado = await criar.executar(minimo);

      const atualizado = await atualizar.executar(criado.id, {
        nome: "Thor 2",
        pesoKg: "32.1",
        raca: null,
        castrado: true,
      });

      expect(atualizado.nome).toBe("Thor 2");
      expect(atualizado.pesoKg).toBe("32.100");
      expect(atualizado.raca).toBeNull();
      expect(atualizado.castrado).toBe(true);
      expect(atualizado.updatedAt).not.toBe(atualizado.createdAt);
    });

    it("limpa campos opcionais com null", async () => {
      const criado = await criar.executar({
        ...minimo,
        raca: "Poodle",
        pelagem: "Branca",
        observacoes: "Dócil",
      });

      const atualizado = await atualizar.executar(criado.id, {
        raca: null,
        pelagem: null,
        observacoes: null,
      });

      expect(atualizado.raca).toBeNull();
      expect(atualizado.pelagem).toBeNull();
      expect(atualizado.observacoes).toBeNull();
    });

    it("falha quando não existe", async () => {
      await expect(
        atualizar.executar(99, { nome: "Thor 2" }),
      ).rejects.toBeInstanceOf(AnimalNaoEncontradoError);
    });

    it("rejeita corpo vazio", async () => {
      const criado = await criar.executar(minimo);

      await expect(atualizar.executar(criado.id, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });

    it("rejeita peso inválido no PATCH", async () => {
      const criado = await criar.executar(minimo);

      await expect(
        atualizar.executar(criado.id, { pesoKg: "0" }),
      ).rejects.toBeInstanceOf(PesoAnimalInvalidoError);
    });
  });

  describe("AlterarStatusAnimal", () => {
    it("inativa e reativa", async () => {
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

    it("falha quando não existe", async () => {
      await expect(
        alterarStatus.executar(99, { ativo: false }),
      ).rejects.toBeInstanceOf(AnimalNaoEncontradoError);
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

  describe("ListarAnimaisDoCliente", () => {
    it("reutiliza a listagem filtrando pelo cliente", async () => {
      await criar.executar({ nome: "Ana", especie: "GATO", clienteId: 42 });
      await criar.executar({ nome: "Bruno", especie: "CACHORRO", clienteId: 42 });
      await criar.executar({ nome: "Carla", especie: "CACHORRO", clienteId: 44 });

      const saida = await listarDoCliente.executar(42);

      expect(saida.meta.total).toBe(2);
      expect(saida.itens.map((animal) => animal.nome)).toEqual([
        "Ana",
        "Bruno",
      ]);
    });

    it("aceita os filtros da listagem", async () => {
      await criar.executar({ nome: "Ana", especie: "GATO", clienteId: 42 });
      await criar.executar({ nome: "Bruno", especie: "CACHORRO", clienteId: 42 });

      const saida = await listarDoCliente.executar(42, { busca: "ana" });

      expect(saida.meta.total).toBe(1);
      expect(saida.itens[0]?.nome).toBe("Ana");
    });

    it("404 quando o cliente não existe", async () => {
      await expect(listarDoCliente.executar(99)).rejects.toBeInstanceOf(
        ClienteNaoEncontradoError,
      );
    });

    it("lista cliente inativo sem exigir status ativo", async () => {
      const saida = await listarDoCliente.executar(43);

      expect(saida.meta.total).toBe(0);
    });

    it("rejeita id de cliente inválido", async () => {
      await expect(listarDoCliente.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });
});
