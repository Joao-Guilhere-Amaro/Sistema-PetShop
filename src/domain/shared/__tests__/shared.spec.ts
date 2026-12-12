import { describe, expect, it } from "vitest";
import {
  Cpf,
  CpfInvalidoError,
  DataInvalidaError,
  DadosObrigatoriosAusentesError,
  DomainError,
  Email,
  EmailInvalidoError,
  MotivoInvalidoError,
  NomeInvalidoError,
  Preco,
  PrecoInvalidoError,
  Telefone,
  TelefoneInvalidoError,
  motivoObrigatorio,
  validarData,
  validarNome,
} from "../index";
describe("Cpf", () => {
  it("deve normalizar e formatar CPF válido quando recebe máscara", () => {
    const cpf = Cpf.criar("529.982.247-25");

    expect(cpf.valor).toBe("52998224725");
    expect(cpf.formatado).toBe("529.982.247-25");
  });

  it("deve lançar CpfInvalidoError quando os dígitos verificadores não conferem", () => {
    expect(() => Cpf.criar("52998224724")).toThrow(CpfInvalidoError);
  });

  it("deve lançar CpfInvalidoError quando todos os dígitos são iguais", () => {
    expect(() => Cpf.criar("111.111.111-11")).toThrow(CpfInvalidoError);
  });

  it("deve lançar CpfInvalidoError quando o CPF não tem 11 dígitos", () => {
    expect(() => Cpf.criar("1234567890")).toThrow(CpfInvalidoError);
  });

  it("deve comparar CPFs normalizados quando usa equals", () => {
    const cpf = Cpf.criar("529.982.247-25");

    expect(cpf.equals(Cpf.criar("52998224725"))).toBe(true);
    expect(cpf.equals(Cpf.criar("11144477735"))).toBe(false);
  });

  it("deve ser imutável quando criado", () => {
    expect(Object.isFrozen(Cpf.criar("52998224725"))).toBe(true);
  });

  it("deve ignorar a validação de dígitos quando reconstitui", () => {
    expect(Cpf.reconstituir("00000000000").valor).toBe("00000000000");
  });
});

describe("Email", () => {
  it("deve normalizar e-mail quando há espaços e maiúsculas", () => {
    const email = Email.criar("  Ana.Pet@Example.COM ");

    expect(email.valor).toBe("ana.pet@example.com");
    expect(email.dominio).toBe("example.com");
  });

  it("deve lançar EmailInvalidoError quando não há arroba", () => {
    expect(() => Email.criar("ana.pet.example.com")).toThrow(
      EmailInvalidoError,
    );
  });

  it("deve lançar EmailInvalidoError quando não há domínio válido", () => {
    expect(() => Email.criar("ana@pet")).toThrow(EmailInvalidoError);
    expect(() => Email.criar("ana@pet..com")).toThrow(EmailInvalidoError);
  });

  it("deve comparar e-mails ignorando caixa quando usa equals", () => {
    expect(Email.criar("ANA@PET.COM").equals(Email.criar("ana@pet.com"))).toBe(
      true,
    );
  });

  it("deve ser imutável quando criado", () => {
    expect(Object.isFrozen(Email.criar("ana@pet.com"))).toBe(true);
  });
});

describe("Telefone", () => {
  it("deve normalizar e formatar celular quando recebe máscara", () => {
    const telefone = Telefone.criar("(81) 99999-9999");

    expect(telefone.valor).toBe("81999999999");
    expect(telefone.ddd).toBe("81");
    expect(telefone.formatado).toBe("(81) 99999-9999");
  });

  it("deve formatar telefone fixo quando recebe 10 dígitos", () => {
    expect(Telefone.criar("8133334444").formatado).toBe("(81) 3333-4444");
  });

  it("deve lançar TelefoneInvalidoError quando não tem 10 ou 11 dígitos", () => {
    expect(() => Telefone.criar("819999999")).toThrow(TelefoneInvalidoError);
  });

  it("deve lançar TelefoneInvalidoError quando o DDD é inválido", () => {
    expect(() => Telefone.criar("00999999999")).toThrow(
      TelefoneInvalidoError,
    );
  });

  it("deve lançar TelefoneInvalidoError quando o celular não começa com 9", () => {
    expect(() => Telefone.criar("81899999999")).toThrow(
      TelefoneInvalidoError,
    );
  });

  it("deve lançar TelefoneInvalidoError quando o fixo não começa entre 2 e 5", () => {
    expect(() => Telefone.criar("8189999999")).toThrow(TelefoneInvalidoError);
  });

  it("deve comparar telefones normalizados quando usa equals", () => {
    expect(
      Telefone.criar("(81) 99999-9999").equals(Telefone.criar("81999999999")),
    ).toBe(true);
  });

  it("deve ser imutável quando criado", () => {
    expect(Object.isFrozen(Telefone.criar("81999999999"))).toBe(true);
  });
});

describe("Preco", () => {
  it("deve representar preço válido em centavos quando recebe valor com duas casas", () => {
    const preco = Preco.criar(10.5);

    expect(preco.valor).toBe(10.5);
    expect(preco.centavos).toBe(1050);
    expect(preco.toString()).toBe("10.50");
  });

  it("deve aceitar zero quando o preço é gratuito", () => {
    expect(Preco.criar(0).valor).toBe(0);
  });

  it("deve lançar PrecoInvalidoError quando o valor é negativo", () => {
    expect(() => Preco.criar(-0.01)).toThrow(PrecoInvalidoError);
  });

  it("deve lançar PrecoInvalidoError quando o valor tem mais de duas casas", () => {
    expect(() => Preco.criar(10.999)).toThrow(PrecoInvalidoError);
  });

  it("deve lançar PrecoInvalidoError quando o valor não é numérico", () => {
    expect(() => Preco.criar(Number.NaN)).toThrow(PrecoInvalidoError);
    expect(() => Preco.criar(Number.POSITIVE_INFINITY)).toThrow(
      PrecoInvalidoError,
    );
  });

  it("deve comparar preços pelo valor em centavos quando usa equals", () => {
    expect(Preco.criar(10.5).equals(Preco.criar(10.5))).toBe(true);
    expect(Preco.criar(10.5).equals(Preco.criar(10.51))).toBe(false);
  });

  it("deve ser imutável quando criado", () => {
    expect(Object.isFrozen(Preco.criar(10))).toBe(true);
  });

  it("deve aceitar valor no limite do contrato quando está na escala máxima", () => {
    const preco = Preco.criar(99_999_999.99);

    expect(preco.centavos).toBe(9_999_999_999);
  });

  it("deve lançar PrecoInvalidoError quando o valor excede a escala do contrato", () => {
    expect(() => Preco.criar(100_000_000)).toThrow(PrecoInvalidoError);
  });

  it("deve tolerar ruído de ponto flutuante quando o valor tem duas casas", () => {
    expect(Preco.criar(0.1 + 0.2).valor).toBe(0.3);
  });

  it("deve ignorar a validação quando reconstitui do banco", () => {
    expect(Preco.reconstituir(-1).valor).toBe(-1);
  });
});

describe("Erros e validação", () => {
  it("deve preservar nome e herança quando cria um erro de domínio", () => {
    const erro = new CpfInvalidoError();

    expect(erro).toBeInstanceOf(DomainError);
    expect(erro).toBeInstanceOf(Error);
    expect(erro.name).toBe("CpfInvalidoError");
    expect(erro.message).toBe("O CPF informado é inválido.");
  });

  it("deve lançar DadosObrigatoriosAusentesError quando o nome está vazio", () => {
    expect(() => validarNome("   ")).toThrow(DadosObrigatoriosAusentesError);
  });

  it("deve lançar NomeInvalidoError quando o nome tem um caractere", () => {
    expect(() => validarNome("A")).toThrow(NomeInvalidoError);
  });

  it("deve lançar DataInvalidaError quando a data é inválida", () => {
    expect(() => validarData(new Date("invalida"))).toThrow(
      DataInvalidaError,
    );
  });

  it("deve lançar MotivoInvalidoError quando o motivo é curto", () => {
    expect(() => motivoObrigatorio("ok")).toThrow(MotivoInvalidoError);
  });
});
