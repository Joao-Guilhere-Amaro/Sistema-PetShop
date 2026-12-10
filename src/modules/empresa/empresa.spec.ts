import { describe, it, expect } from "vitest";
import { Empresa, EmpresaData } from "./domain/empresa.entity";

describe("Entidade Empresa", () => {
  const dadosValidos: EmpresaData = {
    id: 1,
    razaoSocial: "PetManager Serviços Ltda",
    nomeFantasia: "PetManager",
    cnpj: "11.222.333/0001-81",
    inscricaoEstadual: null,
    email: "contato@petmanager.com",
    telefone: null,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    cidade: null,
    uf: "PE" as any,
    cep: "55540-000" as any,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it("deve criar uma empresa válida e normalizar CNPJ, CEP, UF e espaços", () => {
    const empresa = new Empresa({
      ...dadosValidos,
      razaoSocial: "  PetManager Serviços Ltda  ",
      nomeFantasia: "  PetManager  ",
      uf: "pe" as any,
    });

    expect(empresa.id).toBe(1);
    expect(empresa.razaoSocial).toBe("PetManager Serviços Ltda");
    expect(empresa.nomeFantasia).toBe("PetManager");
    expect(empresa.cnpj).toBe("11222333000181");
    expect(empresa.cep).toBe("55540000");
    expect(empresa.uf).toBe("PE");
  });

  it("deve aceitar campos opcionais nulos", () => {
    const empresa = new Empresa({
      ...dadosValidos,
      nomeFantasia: null,
      uf: null,
      cep: null,
    });

    expect(empresa.nomeFantasia).toBeNull();
    expect(empresa.uf).toBeNull();
    expect(empresa.cep).toBeNull();
  });

  it("deve lançar erro se o id for diferente de 1", () => {
    expect(() => {
      new Empresa({ ...dadosValidos, id: 2 });
    }).toThrow("A configuração da empresa deve possuir id = 1");
  });

  it("deve lançar erro se a razão social for vazia ou muito curta", () => {
    expect(() => {
      new Empresa({ ...dadosValidos, razaoSocial: "   " });
    }).toThrow("A razão social da empresa é obrigatória.");

    expect(() => {
      new Empresa({ ...dadosValidos, razaoSocial: "A" });
    }).toThrow("A razão social da empresa é obrigatória.");
  });

  it("deve lançar erro se o CNPJ for inválido", () => {
    expect(() => {
      new Empresa({ ...dadosValidos, cnpj: "11.111.111/1111-11" });
    }).toThrow("O CNPJ informado é inválido.");

    expect(() => {
      new Empresa({ ...dadosValidos, cnpj: "11.222.333/0001-99" });
    }).toThrow("O CNPJ informado é inválido.");
  });

  it("deve lançar erro se a UF não tiver exatamente 2 caracteres", () => {
    expect(() => {
      new Empresa({ ...dadosValidos, uf: "PER" as any });
    }).toThrow("A UF deve conter exatamente 2 caracteres.");

    expect(() => {
      new Empresa({ ...dadosValidos, uf: "P" as any });
    }).toThrow("A UF deve conter exatamente 2 caracteres.");
  });

  it("deve lançar erro se o CEP não tiver 8 dígitos", () => {
    expect(() => {
      new Empresa({ ...dadosValidos, cep: "55540-00" as any });
    }).toThrow("O CEP deve conter 8 dígitos.");
  });
});
