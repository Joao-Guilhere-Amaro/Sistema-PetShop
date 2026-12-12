import { beforeEach, describe, expect, it } from "vitest";
import { AGORA } from "../../../../domain/__tests__/tempo";
import { ClienteNaoEncontradoError } from "../../../../domain/cliente/errors";
import type { Clock } from "../../../../domain/shared/clock";
import {
  CpfInvalidoError,
  EmailInvalidoError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { CpfCnpjDuplicadoError } from "../../domain/errors";
import { ClienteRepositorioEmMemoria } from "./cliente-repositorio-em-memoria";
import {
  AlterarStatusCliente,
  AtualizarCliente,
  BuscarCliente,
  CriarCliente,
  ListarClientes,
} from "../use-cases";

const CPF_VALIDO = "52998224725";
const CNPJ_VALIDO = "11222333000181";

/** Relógio que avança 1 minuto a cada leitura, para observar `updatedAt`. */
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

describe("Clientes — use cases", () => {
  let repositorio: ClienteRepositorioEmMemoria;
  let criar: CriarCliente;
  let buscar: BuscarCliente;
  let listar: ListarClientes;
  let atualizar: AtualizarCliente;
  let alterarStatus: AlterarStatusCliente;

  const minimo = { nome: "Marina Souza", telefone: "82999123401" };

  beforeEach(() => {
    repositorio = new ClienteRepositorioEmMemoria(new RelogioSequencial(AGORA));
    criar = new CriarCliente(repositorio);
    buscar = new BuscarCliente(repositorio);
    listar = new ListarClientes(repositorio);
    atualizar = new AtualizarCliente(repositorio);
    alterarStatus = new AlterarStatusCliente(repositorio);
  });

  describe("CriarCliente", () => {
    it("cria ativo com os defaults do contrato", async () => {
      const saida = await criar.executar(minimo);

      expect(saida).toMatchObject({
        id: 1,
        nome: "Marina Souza",
        telefone: "82999123401",
        cpfCnpj: null,
        email: null,
        whatsapp: false,
        ativo: true,
        cep: null,
      });
      expect(saida.createdAt).toBe(AGORA.toISOString());
      expect(saida.updatedAt).toBe(AGORA.toISOString());
    });

    it("normaliza CPF, e-mail, UF e CEP", async () => {
      const saida = await criar.executar({
        ...minimo,
        cpfCnpj: CPF_VALIDO,
        email: "  MARINA@EMAIL.COM ",
        uf: "al",
        cep: "57020000",
      });

      expect(saida.cpfCnpj).toBe(CPF_VALIDO);
      expect(saida.email).toBe("marina@email.com");
      expect(saida.uf).toBe("AL");
      expect(saida.cep).toBe("57020-000");
    });

    it("aceita CNPJ", async () => {
      const saida = await criar.executar({ ...minimo, cpfCnpj: CNPJ_VALIDO });

      expect(saida.cpfCnpj).toBe(CNPJ_VALIDO);
    });

    it("trata string vazia em campo opcional como null", async () => {
      const saida = await criar.executar({
        ...minimo,
        cpfCnpj: "",
        email: "   ",
        uf: "",
        cep: "",
        observacoes: "",
      });

      expect(saida.cpfCnpj).toBeNull();
      expect(saida.email).toBeNull();
      expect(saida.uf).toBeNull();
      expect(saida.cep).toBeNull();
      expect(saida.observacoes).toBeNull();
    });

    it("rejeita CPF inválido", async () => {
      await expect(
        criar.executar({ ...minimo, cpfCnpj: "11111111111" }),
      ).rejects.toBeInstanceOf(CpfInvalidoError);
    });

    it("rejeita e-mail inválido", async () => {
      await expect(
        criar.executar({ ...minimo, email: "marina.pet.com" }),
      ).rejects.toBeInstanceOf(EmailInvalidoError);
    });

    it("rejeita telefone inválido", async () => {
      await expect(
        criar.executar({ ...minimo, telefone: "123" }),
      ).rejects.toBeInstanceOf(TelefoneInvalidoError);
    });

    it("rejeita nome curto", async () => {
      await expect(
        criar.executar({ ...minimo, nome: "A" }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
    });

    it("rejeita UF inválida", async () => {
      await expect(
        criar.executar({ ...minimo, uf: "PEA" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita CEP inválido", async () => {
      await expect(
        criar.executar({ ...minimo, cep: "5702000" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita CPF/CNPJ já cadastrado", async () => {
      await criar.executar({ ...minimo, cpfCnpj: CPF_VALIDO });

      await expect(
        criar.executar({ ...minimo, nome: "Outra Pessoa", cpfCnpj: CPF_VALIDO }),
      ).rejects.toBeInstanceOf(CpfCnpjDuplicadoError);
    });
  });

  describe("BuscarCliente", () => {
    it("encontra pelo id", async () => {
      const criado = await criar.executar(minimo);

      const saida = await buscar.executar(criado.id);

      expect(saida.id).toBe(criado.id);
      expect(saida.nome).toBe("Marina Souza");
    });

    it("falha quando não existe", async () => {
      await expect(buscar.executar(99)).rejects.toBeInstanceOf(
        ClienteNaoEncontradoError,
      );
    });

    it("rejeita id inválido", async () => {
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("ListarClientes", () => {
    beforeEach(async () => {
      await criar.executar({
        nome: "Ana",
        telefone: "82999123401",
        uf: "AL",
        cidade: "Maceió",
      });
      await criar.executar({
        nome: "Bruno",
        telefone: "82999123402",
        uf: "PE",
        cidade: "Recife",
      });
      await criar.executar({
        nome: "Carla",
        telefone: "82999123403",
        uf: "AL",
        cidade: "Maceió",
      });
    });

    it("aplica os padrões e ordena por nome", async () => {
      const saida = await listar.executar();

      expect(saida.itens.map((cliente) => cliente.nome)).toEqual([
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

    it("pagina", async () => {
      const primeira = await listar.executar({ limit: 2 });
      expect(primeira.itens).toHaveLength(2);
      expect(primeira.meta.totalPages).toBe(2);

      const segunda = await listar.executar({ limit: 2, page: 2 });
      expect(segunda.itens.map((cliente) => cliente.nome)).toEqual(["Carla"]);
    });

    it("filtra por uf, cidade, ativo e busca", async () => {
      expect((await listar.executar({ uf: "AL" })).meta.total).toBe(2);
      expect((await listar.executar({ cidade: "Recife" })).meta.total).toBe(1);
      expect((await listar.executar({ busca: "bru" })).meta.total).toBe(1);
      expect((await listar.executar({ busca: "82999123402" })).meta.total).toBe(
        1,
      );
      expect((await listar.executar({ ativo: false })).meta.total).toBe(0);
    });

    it("filtra por período de criação", async () => {
      const todos = await listar.executar({
        criadoDe: AGORA.toISOString(),
        criadoAte: new Date(AGORA.getTime() + 10 * 60_000).toISOString(),
      });
      expect(todos.meta.total).toBe(3);

      const apenasPrimeiro = await listar.executar({
        criadoDe: AGORA.toISOString(),
        criadoAte: AGORA.toISOString(),
      });
      expect(apenasPrimeiro.meta.total).toBe(1);
    });

    it("rejeita período invertido", async () => {
      await expect(
        listar.executar({
          criadoDe: "2026-02-01T00:00:00.000Z",
          criadoAte: "2026-01-01T00:00:00.000Z",
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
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

  describe("AtualizarCliente", () => {
    it("atualiza parcialmente e altera updatedAt", async () => {
      const criado = await criar.executar(minimo);

      const saida = await atualizar.executar(criado.id, { nome: "Marina Lima" });

      expect(saida.nome).toBe("Marina Lima");
      expect(saida.telefone).toBe(criado.telefone);
      expect(saida.updatedAt).not.toBe(criado.updatedAt);
    });

    it("limpa campo opcional com null", async () => {
      const criado = await criar.executar({
        ...minimo,
        email: "marina@email.com",
      });

      const saida = await atualizar.executar(criado.id, { email: null });

      expect(saida.email).toBeNull();
    });

    it("falha quando não existe", async () => {
      await expect(
        atualizar.executar(99, { nome: "Outra Pessoa" }),
      ).rejects.toBeInstanceOf(ClienteNaoEncontradoError);
    });

    it("rejeita corpo vazio", async () => {
      const criado = await criar.executar(minimo);

      await expect(atualizar.executar(criado.id, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });

    it("rejeita CPF/CNPJ de outro cliente", async () => {
      const primeiro = await criar.executar({
        ...minimo,
        cpfCnpj: CPF_VALIDO,
      });
      await atualizar.executar(primeiro.id, { cpfCnpj: null });
      await criar.executar({
        ...minimo,
        nome: "Outra Pessoa",
        cpfCnpj: CPF_VALIDO,
      });

      await expect(
        atualizar.executar(primeiro.id, { cpfCnpj: CPF_VALIDO }),
      ).rejects.toBeInstanceOf(CpfCnpjDuplicadoError);
    });
  });

  describe("AlterarStatusCliente", () => {
    it("inativa e reativa", async () => {
      const criado = await criar.executar(minimo);

      const inativado = await alterarStatus.executar(criado.id, {
        ativo: false,
      });
      expect(inativado.ativo).toBe(false);
      expect(inativado.updatedAt).not.toBe(criado.updatedAt);

      const reativado = await alterarStatus.executar(criado.id, { ativo: true });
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
      ).rejects.toBeInstanceOf(ClienteNaoEncontradoError);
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
