import { beforeEach, describe, expect, it } from "vitest";
import { AGORA } from "../../../../../domain/__tests__/tempo";
import type { Clock } from "../../../../../domain/shared/clock";
import {
  CnpjInvalidoError,
  CpfInvalidoError,
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../../../../domain/shared/errors";
import { DocumentoDuplicadoError } from "../../domain/errors";
import { FornecedorRepositorioEmMemoria } from "./fornecedor-repositorio-em-memoria";
import {
  AlterarStatusFornecedor,
  AtualizarFornecedor,
  BuscarFornecedor,
  CriarFornecedor,
  ListarFornecedores,
} from "../use-cases";

const CPF_VALIDO = "52998224725";
const CNPJ_VALIDO = "11222333000181";
const CNPJ_VALIDO_2 = "11444777000161";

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

describe("Fornecedores — use cases", () => {
  let repositorio: FornecedorRepositorioEmMemoria;
  let criar: CriarFornecedor;
  let buscar: BuscarFornecedor;
  let listar: ListarFornecedores;
  let atualizar: AtualizarFornecedor;
  let alterarStatus: AlterarStatusFornecedor;

  const minimo = { razaoSocial: "Distribuidora Pet Alimentos Ltda" };

  beforeEach(() => {
    repositorio = new FornecedorRepositorioEmMemoria(
      new RelogioSequencial(AGORA),
    );
    criar = new CriarFornecedor(repositorio);
    buscar = new BuscarFornecedor(repositorio);
    listar = new ListarFornecedores(repositorio);
    atualizar = new AtualizarFornecedor(repositorio);
    alterarStatus = new AlterarStatusFornecedor(repositorio);
  });

  describe("CriarFornecedor", () => {
    it("cria ativo com os defaults do contrato", async () => {
      const saida = await criar.executar(minimo);

      expect(saida).toMatchObject({
        id: 1,
        razaoSocial: "Distribuidora Pet Alimentos Ltda",
        nomeFantasia: null,
        documento: null,
        inscricaoEstadual: null,
        email: null,
        telefone: null,
        uf: null,
        cep: null,
        ativo: true,
      });
      expect(saida.createdAt).toBe(AGORA.toISOString());
      expect(saida.updatedAt).toBe(AGORA.toISOString());
    });

    it("aceita CNPJ (14) e CPF (11)", async () => {
      const comCnpj = await criar.executar({
        ...minimo,
        documento: CNPJ_VALIDO,
      });
      const comCpf = await criar.executar({
        razaoSocial: "Fornecedor Autônomo",
        documento: CPF_VALIDO,
      });

      expect(comCnpj.documento).toBe(CNPJ_VALIDO);
      expect(comCpf.documento).toBe(CPF_VALIDO);
    });

    it("normaliza e-mail, telefone, UF e CEP", async () => {
      const saida = await criar.executar({
        ...minimo,
        email: "  COMERCIAL@PETALIMENTOS.COM.BR ",
        telefone: "(82) 99912-3401",
        uf: "al",
        cep: "57081000",
      });

      expect(saida.email).toBe("comercial@petalimentos.com.br");
      expect(saida.telefone).toBe("82999123401");
      expect(saida.uf).toBe("AL");
      expect(saida.cep).toBe("57081-000");
    });

    it("rejeita dígito verificador inválido de CPF e de CNPJ", async () => {
      await expect(
        criar.executar({ ...minimo, documento: "11111111111" }),
      ).rejects.toBeInstanceOf(CpfInvalidoError);

      await expect(
        criar.executar({ ...minimo, documento: "11222333000182" }),
      ).rejects.toBeInstanceOf(CnpjInvalidoError);
    });

    it("rejeita documento com tamanho diferente de 11 ou 14", async () => {
      await expect(
        criar.executar({ ...minimo, documento: "112223330001" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("rejeita razão social fora de 2..120", async () => {
      await expect(
        criar.executar({ razaoSocial: "A" }),
      ).rejects.toBeInstanceOf(NomeInvalidoError);
    });

    it("rejeita documento já cadastrado (409)", async () => {
      await criar.executar({ ...minimo, documento: CNPJ_VALIDO });

      await expect(
        criar.executar({ razaoSocial: "Outro", documento: CNPJ_VALIDO }),
      ).rejects.toBeInstanceOf(DocumentoDuplicadoError);
    });

    it("rejeita documento de fornecedor inativo: a unicidade vale entre inativos", async () => {
      const primeiro = await criar.executar({
        ...minimo,
        documento: CNPJ_VALIDO,
      });
      await alterarStatus.executar(primeiro.id, { ativo: false });

      await expect(
        criar.executar({ razaoSocial: "Outro", documento: CNPJ_VALIDO }),
      ).rejects.toBeInstanceOf(DocumentoDuplicadoError);
    });

    it("permite vários fornecedores sem documento", async () => {
      const primeiro = await criar.executar({ razaoSocial: "Alfa" });
      const segundo = await criar.executar({ razaoSocial: "Beta" });

      expect(primeiro.documento).toBeNull();
      expect(segundo.documento).toBeNull();
    });

    it("trata texto vazio em campo opcional como null", async () => {
      const saida = await criar.executar({
        ...minimo,
        nomeFantasia: "   ",
        inscricaoEstadual: "",
        observacoes: " ",
      });

      expect(saida.nomeFantasia).toBeNull();
      expect(saida.inscricaoEstadual).toBeNull();
      expect(saida.observacoes).toBeNull();
    });
  });

  describe("BuscarFornecedor", () => {
    it("devolve o fornecedor pelo id", async () => {
      const criado = await criar.executar({
        ...minimo,
        documento: CNPJ_VALIDO,
      });

      const saida = await buscar.executar(criado.id);

      expect(saida.id).toBe(criado.id);
      expect(saida.documento).toBe(CNPJ_VALIDO);
    });

    it("lança 404 quando o fornecedor não existe", async () => {
      await expect(buscar.executar(99)).rejects.toThrow(
        /não encontrado/i,
      );
    });

    it("rejeita id inválido", async () => {
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("ListarFornecedores", () => {
    beforeEach(async () => {
      await criar.executar({
        razaoSocial: "Beta Distribuidora",
        documento: CNPJ_VALIDO,
        cidade: "Maceió",
        uf: "al",
      });
      await criar.executar({
        razaoSocial: "Alfa Rações",
        documento: CPF_VALIDO,
        cidade: "Arapiraca",
        uf: "al",
      });
      await criar.executar({ razaoSocial: "Gama Pet", uf: "sp" });
    });

    it("ordena por razão social crescente por padrão", async () => {
      const saida = await listar.executar();

      expect(saida.itens.map((item) => item.razaoSocial)).toEqual([
        "Alfa Rações",
        "Beta Distribuidora",
        "Gama Pet",
      ]);
      expect(saida.meta).toEqual({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });
    });

    it("pagina com deve contar o total antes do recorte", async () => {
      const saida = await listar.executar({ page: 2, limit: 2 });

      expect(saida.itens).toHaveLength(1);
      expect(saida.itens[0].razaoSocial).toBe("Gama Pet");
      expect(saida.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it("filtra por ativo, UF e cidade", async () => {
      const inativos = await listar.executar({ ativo: false });
      const alagoas = await listar.executar({ uf: "al" });
      const arapiraca = await listar.executar({ cidade: "arapiraca" });

      expect(inativos.itens).toHaveLength(0);
      expect(alagoas.itens).toHaveLength(2);
      expect(arapiraca.itens.map((item) => item.razaoSocial)).toEqual([
        "Alfa Rações",
      ]);
    });

    it("busca por razão social, documento e cidade", async () => {
      const porNome = await listar.executar({ busca: "alfa" });
      const porDocumento = await listar.executar({ busca: CNPJ_VALIDO });
      const porCidade = await listar.executar({ busca: "arapiraca" });

      expect(porNome.itens).toHaveLength(1);
      expect(porDocumento.itens.map((item) => item.razaoSocial)).toEqual([
        "Beta Distribuidora",
      ]);
      expect(porCidade.itens).toHaveLength(1);
    });

    it("filtra por período de criação", async () => {
      const depoisDoPrimeiro = new Date(AGORA.getTime() + 30_000);

      const saida = await listar.executar({
        criadoDe: depoisDoPrimeiro.toISOString(),
      });

      expect(saida.itens).toHaveLength(2);
    });

    it("ordena por createdAt decrescente", async () => {
      const saida = await listar.executar({
        ordenarPor: "createdAt",
        ordem: "desc",
      });

      expect(saida.itens.map((item) => item.razaoSocial)).toEqual([
        "Gama Pet",
        "Alfa Rações",
        "Beta Distribuidora",
      ]);
    });

    it("rejeita período invertido e paginação inválida", async () => {
      await expect(
        listar.executar({
          criadoDe: new Date(AGORA.getTime() + 60_000).toISOString(),
          criadoAte: AGORA.toISOString(),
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

  describe("AtualizarFornecedor", () => {
    it("altera só os campos enviados", async () => {
      const criado = await criar.executar({
        ...minimo,
        documento: CNPJ_VALIDO,
        email: "comercial@petalimentos.com.br",
      });

      const saida = await atualizar.executar(criado.id, {
        nomeFantasia: "Pet Alimentos",
      });

      expect(saida.nomeFantasia).toBe("Pet Alimentos");
      expect(saida.email).toBe("comercial@petalimentos.com.br");
      expect(saida.documento).toBe(CNPJ_VALIDO);
    });

    it("limpa campo opcional com null", async () => {
      const criado = await criar.executar({
        ...minimo,
        documento: CNPJ_VALIDO,
        observacoes: "Entrega às terças.",
      });

      const saida = await atualizar.executar(criado.id, {
        documento: null,
        observacoes: null,
      });

      expect(saida.documento).toBeNull();
      expect(saida.observacoes).toBeNull();
    });

    it("rejeita corpo vazio", async () => {
      const criado = await criar.executar(minimo);

      await expect(
        atualizar.executar(criado.id, {}),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("lança 404 quando o fornecedor não existe", async () => {
      await expect(
        atualizar.executar(99, { nomeFantasia: "X" }),
      ).rejects.toThrow(/não encontrado/i);
    });

    it("rejeita documento de outro fornecedor (409)", async () => {
      const primeiro = await criar.executar({
        ...minimo,
        documento: CNPJ_VALIDO,
      });
      await criar.executar({
        razaoSocial: "Outro Fornecedor",
        documento: CNPJ_VALIDO_2,
      });

      await expect(
        atualizar.executar(primeiro.id, { documento: CNPJ_VALIDO_2 }),
      ).rejects.toBeInstanceOf(DocumentoDuplicadoError);
    });

    it("aceita o próprio documento sem conflito", async () => {
      const criado = await criar.executar({
        ...minimo,
        documento: CNPJ_VALIDO,
      });

      const saida = await atualizar.executar(criado.id, {
        documento: CNPJ_VALIDO,
        nomeFantasia: "Pet Alimentos",
      });

      expect(saida.documento).toBe(CNPJ_VALIDO);
    });

    it("rejeita id inválido", async () => {
      await expect(
        atualizar.executar(0, { nomeFantasia: "X" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("AlterarStatusFornecedor", () => {
    it("inativa e reativa atualizando updatedAt", async () => {
      const criado = await criar.executar(minimo);

      const inativado = await alterarStatus.executar(criado.id, {
        ativo: false,
      });
      expect(inativado).toMatchObject({ id: criado.id, ativo: false });
      expect(inativado.updatedAt).not.toBe(criado.updatedAt);

      const reativado = await alterarStatus.executar(criado.id, {
        ativo: true,
      });
      expect(reativado.ativo).toBe(true);
      expect(reativado.updatedAt).not.toBe(inativado.updatedAt);
    });

    it("é idempotente: repetir o valor atual não regrava updatedAt", async () => {
      const criado = await criar.executar(minimo);
      const inativado = await alterarStatus.executar(criado.id, {
        ativo: false,
      });

      const repetido = await alterarStatus.executar(criado.id, {
        ativo: false,
      });

      expect(repetido.ativo).toBe(false);
      expect(repetido.updatedAt).toBe(inativado.updatedAt);
    });

    it("lança 404 quando o fornecedor não existe", async () => {
      await expect(
        alterarStatus.executar(99, { ativo: false }),
      ).rejects.toThrow(/não encontrado/i);
    });

    it("rejeita ativo não booleano", async () => {
      const criado = await criar.executar(minimo);

      await expect(
        alterarStatus.executar(criado.id, {
          ativo: "false",
        } as unknown as { ativo: boolean }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });
});
