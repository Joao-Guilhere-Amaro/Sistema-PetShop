import { beforeEach, describe, expect, it } from "vitest";
import { AGORA } from "../../../../domain/__tests__/tempo";
import {
  ComissaoInvalidaError,
  DataDesligamentoInvalidaError,
  FuncionarioNaoEncontradoError,
} from "../../../../domain/funcionario/errors";
import type { Clock } from "../../../../domain/shared/clock";
import {
  CpfInvalidoError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  FuncionarioAtivoComDesligamentoError,
  FuncionarioCpfDuplicadoError,
} from "../../domain/errors";
import { FuncionarioRepositorioEmMemoria } from "./funcionario-repositorio-em-memoria";
import {
  AlterarStatusFuncionario,
  AtualizarFuncionario,
  BuscarFuncionario,
  CriarFuncionario,
  ListarFuncionarios,
} from "../use-cases";

const CPF_VALIDO = "52998224725";
const CPF_OUTRO = "11144477735";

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

describe("Funcionários — use cases", () => {
  let repositorio: FuncionarioRepositorioEmMemoria;
  let criar: CriarFuncionario;
  let buscar: BuscarFuncionario;
  let listar: ListarFuncionarios;
  let atualizar: AtualizarFuncionario;
  let alterarStatus: AlterarStatusFuncionario;

  const minimo = { nome: "Ana Paula Ribeiro", telefone: "82999123401" };

  beforeEach(() => {
    repositorio = new FuncionarioRepositorioEmMemoria(
      new RelogioSequencial(AGORA),
    );
    criar = new CriarFuncionario(repositorio);
    buscar = new BuscarFuncionario(repositorio);
    listar = new ListarFuncionarios(repositorio);
    atualizar = new AtualizarFuncionario(repositorio);
    alterarStatus = new AlterarStatusFuncionario(repositorio);
  });

  describe("CriarFuncionario", () => {
    it("cria ativo, sem desligamento e com comissão zero por padrão", async () => {
      const saida = await criar.executar(minimo);

      expect(saida).toMatchObject({
        id: 1,
        nome: "Ana Paula Ribeiro",
        telefone: "82999123401",
        cpf: null,
        cargo: null,
        comissao: "0.00",
        admissao: null,
        desligamento: null,
        ativo: true,
        possuiUsuario: false,
      });
      expect(saida.createdAt).toBe(AGORA.toISOString());
      expect(saida.updatedAt).toBe(AGORA.toISOString());
    });

    it("normaliza CPF, cargo, telefone e comissão", async () => {
      const saida = await criar.executar({
        ...minimo,
        cpf: "529.982.247-25",
        cargo: "  Banhista  ",
        telefone: "(82) 99912-3401",
        comissao: "12.5",
        admissao: "2025-03-10",
      });

      expect(saida.cpf).toBe(CPF_VALIDO);
      expect(saida.cargo).toBe("Banhista");
      expect(saida.telefone).toBe("82999123401");
      expect(saida.comissao).toBe("12.50");
      expect(saida.admissao).toBe("2025-03-10");
    });

    it("aceita comissão nos limites 0 e 100", async () => {
      const zero = await criar.executar({ ...minimo, comissao: "0" });
      expect(zero.comissao).toBe("0.00");

      const cem = await criar.executar({
        ...minimo,
        nome: "Bruno Lima",
        comissao: "100",
      });
      expect(cem.comissao).toBe("100.00");
    });

    it("trata string vazia em campo opcional como null", async () => {
      const saida = await criar.executar({
        ...minimo,
        cpf: "   ",
        cargo: "",
        telefone: "   ",
        admissao: "",
      });

      expect(saida.cpf).toBeNull();
      expect(saida.cargo).toBeNull();
      expect(saida.telefone).toBeNull();
      expect(saida.admissao).toBeNull();
    });

    it("rejeita CPF inválido", async () => {
      await expect(
        criar.executar({ ...minimo, cpf: "11111111111" }),
      ).rejects.toBeInstanceOf(CpfInvalidoError);
    });

    it("rejeita comissão acima de 100", async () => {
      await expect(
        criar.executar({ ...minimo, comissao: "100.01" }),
      ).rejects.toBeInstanceOf(ComissaoInvalidaError);

      await expect(
        criar.executar({ ...minimo, comissao: "150" }),
      ).rejects.toBeInstanceOf(ComissaoInvalidaError);
    });

    it("rejeita comissão com mais de 2 casas", async () => {
      await expect(
        criar.executar({ ...minimo, comissao: "12.345" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita comissão que não é string", async () => {
      await expect(
        criar.executar({ ...minimo, comissao: 12.5 as unknown as string }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita comissão nula", async () => {
      await expect(
        criar.executar({ ...minimo, comissao: null }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita nome curto", async () => {
      await expect(
        criar.executar({ ...minimo, nome: "A" }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
    });

    it("rejeita telefone inválido", async () => {
      await expect(
        criar.executar({ ...minimo, telefone: "123" }),
      ).rejects.toBeInstanceOf(TelefoneInvalidoError);
    });

    it("rejeita cargo com mais de 60 caracteres", async () => {
      await expect(
        criar.executar({ ...minimo, cargo: "a".repeat(61) }),
      ).rejects.toBeInstanceOf(TextoInvalidoError);
    });

    it("rejeita data de admissão inexistente no calendário", async () => {
      await expect(
        criar.executar({ ...minimo, admissao: "2026-02-31" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita CPF já cadastrado", async () => {
      await criar.executar({ ...minimo, cpf: CPF_VALIDO });

      await expect(
        criar.executar({
          ...minimo,
          nome: "Outra Pessoa",
          cpf: CPF_VALIDO,
        }),
      ).rejects.toBeInstanceOf(FuncionarioCpfDuplicadoError);
    });

    it("rejeita CPF já cadastrado por funcionário desligado", async () => {
      const desligado = await criar.executar({
        ...minimo,
        cpf: CPF_VALIDO,
      });
      await alterarStatus.executar(desligado.id, { ativo: false });

      await expect(
        criar.executar({
          ...minimo,
          nome: "Outra Pessoa",
          cpf: CPF_VALIDO,
        }),
      ).rejects.toBeInstanceOf(FuncionarioCpfDuplicadoError);
    });
  });

  describe("BuscarFuncionario", () => {
    it("encontra pelo id", async () => {
      const criado = await criar.executar(minimo);

      const saida = await buscar.executar(criado.id);

      expect(saida.id).toBe(criado.id);
      expect(saida.nome).toBe("Ana Paula Ribeiro");
    });

    it("falha quando não existe", async () => {
      await expect(buscar.executar(99)).rejects.toBeInstanceOf(
        FuncionarioNaoEncontradoError,
      );
    });

    it("rejeita id inválido", async () => {
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });

    it("omite cpf e comissão para quem não vê dados sensíveis", async () => {
      const criado = await criar.executar({
        ...minimo,
        cpf: CPF_VALIDO,
        comissao: "12.50",
      });

      const saida = await buscar.executar(criado.id, {
        incluirDadosSensiveis: false,
      });

      expect(saida).not.toHaveProperty("cpf");
      expect(saida).not.toHaveProperty("comissao");
      expect(saida.nome).toBe("Ana Paula Ribeiro");
      expect(saida.ativo).toBe(true);
    });
  });

  describe("ListarFuncionarios", () => {
    beforeEach(async () => {
      await criar.executar({
        nome: "Ana",
        cpf: CPF_VALIDO,
        cargo: "Banhista",
        admissao: "2025-03-10",
      });
      await criar.executar({
        nome: "Bruno",
        cargo: "Tosador",
        admissao: "2024-01-05",
      });
      await criar.executar({
        nome: "Carla",
        cargo: "Banhista",
      });
    });

    it("aplica os padrões e ordena por nome", async () => {
      const saida = await listar.executar();

      expect(saida.itens.map((funcionario) => funcionario.nome)).toEqual([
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
      expect(segunda.itens.map((funcionario) => funcionario.nome)).toEqual([
        "Carla",
      ]);
    });

    it("ordena por admissão com nulos no fim", async () => {
      const saida = await listar.executar({ ordenarPor: "admissao" });

      expect(saida.itens.map((funcionario) => funcionario.nome)).toEqual([
        "Bruno",
        "Ana",
        "Carla",
      ]);

      const decrescente = await listar.executar({
        ordenarPor: "admissao",
        ordem: "desc",
      });
      expect(decrescente.itens.map((funcionario) => funcionario.nome)).toEqual([
        "Ana",
        "Bruno",
        "Carla",
      ]);
    });

    it("filtra por cargo, busca e ativo", async () => {
      expect((await listar.executar({ cargo: "banhista" })).meta.total).toBe(2);
      expect((await listar.executar({ busca: "bru" })).meta.total).toBe(1);
      expect((await listar.executar({ busca: CPF_VALIDO })).meta.total).toBe(1);
      expect((await listar.executar({ busca: "Tosador" })).meta.total).toBe(1);
      expect((await listar.executar({ ativo: false })).meta.total).toBe(0);
    });

    it("filtra por período de admissão", async () => {
      expect(
        (await listar.executar({ admissaoDe: "2024-06-01" })).meta.total,
      ).toBe(1);
      expect(
        (await listar.executar({ admissaoAte: "2024-12-31" })).meta.total,
      ).toBe(1);
      expect(
        (
          await listar.executar({
            admissaoDe: "2024-01-01",
            admissaoAte: "2025-12-31",
          })
        ).meta.total,
      ).toBe(2);
    });

    it("rejeita período invertido", async () => {
      await expect(
        listar.executar({ admissaoDe: "2026-02-01", admissaoAte: "2026-01-01" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita paginação e busca fora da faixa", async () => {
      await expect(listar.executar({ page: 0 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(listar.executar({ limit: 101 })).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
      await expect(
        listar.executar({ busca: "a".repeat(121) }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("omite cpf e comissão na listagem restrita", async () => {
      const saida = await listar.executar({}, { incluirDadosSensiveis: false });

      for (const item of saida.itens) {
        expect(item).not.toHaveProperty("cpf");
        expect(item).not.toHaveProperty("comissao");
      }
    });
  });

  describe("AtualizarFuncionario", () => {
    it("atualiza parcialmente e altera updatedAt", async () => {
      const criado = await criar.executar(minimo);

      const saida = await atualizar.executar(criado.id, {
        nome: "Ana Paula Lima",
        comissao: "15",
      });

      expect(saida.nome).toBe("Ana Paula Lima");
      expect(saida.comissao).toBe("15.00");
      expect(saida.telefone).toBe(criado.telefone);
      expect(saida.updatedAt).not.toBe(criado.updatedAt);
    });

    it("limpa campo opcional com null", async () => {
      const criado = await criar.executar({
        ...minimo,
        cpf: CPF_VALIDO,
        cargo: "Banhista",
      });

      const saida = await atualizar.executar(criado.id, {
        cpf: null,
        cargo: null,
      });

      expect(saida.cpf).toBeNull();
      expect(saida.cargo).toBeNull();
    });

    it("falha quando não existe", async () => {
      await expect(
        atualizar.executar(99, { nome: "Outra Pessoa" }),
      ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
    });

    it("rejeita corpo vazio", async () => {
      const criado = await criar.executar(minimo);

      await expect(atualizar.executar(criado.id, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });

    it("rejeita comissão nula", async () => {
      const criado = await criar.executar(minimo);

      await expect(
        atualizar.executar(criado.id, { comissao: null }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita CPF de outro funcionário", async () => {
      const primeiro = await criar.executar({
        ...minimo,
        cpf: CPF_VALIDO,
      });
      await atualizar.executar(primeiro.id, { cpf: null });
      await criar.executar({
        ...minimo,
        nome: "Outra Pessoa",
        cpf: CPF_VALIDO,
      });

      await expect(
        atualizar.executar(primeiro.id, { cpf: CPF_VALIDO }),
      ).rejects.toBeInstanceOf(FuncionarioCpfDuplicadoError);
    });

    it("rejeita desligamento anterior à admissão", async () => {
      const criado = await criar.executar({
        ...minimo,
        admissao: "2025-03-10",
      });
      await alterarStatus.executar(criado.id, { ativo: false });

      await expect(
        atualizar.executar(criado.id, { desligamento: "2025-01-01" }),
      ).rejects.toBeInstanceOf(DataDesligamentoInvalidaError);
    });

    it("rejeita admissão posterior ao desligamento já gravado", async () => {
      const criado = await criar.executar({
        ...minimo,
        admissao: "2025-03-10",
      });
      await alterarStatus.executar(criado.id, { ativo: false });
      await atualizar.executar(criado.id, { desligamento: "2025-06-01" });

      await expect(
        atualizar.executar(criado.id, { admissao: "2025-07-01" }),
      ).rejects.toBeInstanceOf(DataDesligamentoInvalidaError);
    });

    it("rejeita gravar desligamento em funcionário ativo", async () => {
      const criado = await criar.executar(minimo);

      await expect(
        atualizar.executar(criado.id, { desligamento: "2026-01-10" }),
      ).rejects.toBeInstanceOf(FuncionarioAtivoComDesligamentoError);
    });
  });

  describe("AlterarStatusFuncionario", () => {
    it("desliga sem preencher desligamento e reativa", async () => {
      const criado = await criar.executar(minimo);

      const desligado = await alterarStatus.executar(criado.id, {
        ativo: false,
      });
      expect(desligado.ativo).toBe(false);
      expect(desligado.updatedAt).not.toBe(criado.updatedAt);

      const persistido = await repositorio.buscarPorId(criado.id);
      expect(persistido?.desligamento).toBeNull();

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

    it("recusa ativar com desligamento preenchido", async () => {
      const criado = await criar.executar({
        ...minimo,
        admissao: "2025-03-10",
      });
      await alterarStatus.executar(criado.id, { ativo: false });
      await atualizar.executar(criado.id, { desligamento: "2026-01-10" });

      await expect(
        alterarStatus.executar(criado.id, { ativo: true }),
      ).rejects.toBeInstanceOf(FuncionarioAtivoComDesligamentoError);
    });

    it("reativa depois de limpar o desligamento", async () => {
      const criado = await criar.executar({
        ...minimo,
        admissao: "2025-03-10",
      });
      await alterarStatus.executar(criado.id, { ativo: false });
      await atualizar.executar(criado.id, { desligamento: "2026-01-10" });
      await atualizar.executar(criado.id, { desligamento: null });

      const reativado = await alterarStatus.executar(criado.id, {
        ativo: true,
      });

      expect(reativado.ativo).toBe(true);
    });

    it("falha quando não existe", async () => {
      await expect(
        alterarStatus.executar(99, { ativo: false }),
      ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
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
