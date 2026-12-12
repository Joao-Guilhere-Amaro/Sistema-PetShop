import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import {
  DataInvalidaError,
  DadosObrigatoriosAusentesError,
  MotivoInvalidoError,
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../shared";
import {
  Animal,
  AnimalInativoError,
  AnimalJaAtivoError,
  AnimalJaInativoError,
  AnimalSemResponsavelError,
  IdentificacaoAnimal,
  IdentificacaoAnimalInvalidaError,
  PesoAnimalInvalidoError,
  TransferenciaParaMesmoResponsavelError,
} from "../index";
import type { IdentificacaoAnimalProps } from "../identificacao-animal";
import type { AnimalCriacaoProps } from "../animal";

function umaIdentificacao(
  props: Partial<IdentificacaoAnimalProps> = {},
): IdentificacaoAnimal {
  return IdentificacaoAnimal.criar(
    {
      nome: "Rex",
      especie: "CACHORRO",
      raca: "Vira-lata",
      sexo: "MACHO",
      nascimento: new Date("2020-05-10T00:00:00.000Z"),
      ...props,
    },
    AGORA,
  );
}

function umAnimal(props: Partial<AnimalCriacaoProps> = {}): Animal {
  return Animal.criar({
    id: "a1",
    identificacao: {
      nome: "Rex",
      especie: "CACHORRO",
      raca: "Vira-lata",
      sexo: "MACHO",
      nascimento: new Date("2020-05-10T00:00:00.000Z"),
    },
    responsavelId: "c1",
    criadoEm: AGORA,
    ...props,
  });
}

describe("IdentificacaoAnimal", () => {
  it("deve criar identificação válida quando os dados são válidos", () => {
    const identificacao = umaIdentificacao({
      nome: "  Rex  ",
      raca: "  Vira-lata  ",
    });

    expect(identificacao.nome).toBe("Rex");
    expect(identificacao.especie).toBe("CACHORRO");
    expect(identificacao.raca).toBe("Vira-lata");
    expect(identificacao.sexo).toBe("MACHO");
  });

  it("deve lançar DadosObrigatoriosAusentesError quando o nome está vazio", () => {
    expect(() => umaIdentificacao({ nome: " " })).toThrow(
      DadosObrigatoriosAusentesError,
    );
  });

  it("deve lançar NomeInvalidoError quando o nome tem um caractere", () => {
    expect(() => umaIdentificacao({ nome: "R" })).toThrow(NomeInvalidoError);
  });

  it("deve lançar IdentificacaoAnimalInvalidaError quando a espécie é inválida", () => {
    expect(() =>
      umaIdentificacao({ especie: "DRAGAO" as never }),
    ).toThrow(IdentificacaoAnimalInvalidaError);
  });

  it("deve lançar IdentificacaoAnimalInvalidaError quando o sexo é inválido", () => {
    expect(() =>
      umaIdentificacao({ sexo: "INDEFINIDO" as never }),
    ).toThrow(IdentificacaoAnimalInvalidaError);
  });

  it("deve lançar IdentificacaoAnimalInvalidaError quando o nascimento está no futuro", () => {
    expect(() =>
      umaIdentificacao({ nascimento: new Date("2027-01-01T00:00:00.000Z") }),
    ).toThrow(IdentificacaoAnimalInvalidaError);
  });

  it("deve lançar DataInvalidaError quando o nascimento é uma data inválida", () => {
    expect(() =>
      umaIdentificacao({ nascimento: new Date("invalida") }),
    ).toThrow(DataInvalidaError);
  });

  it("deve comparar identificações quando usa equals", () => {
    expect(umaIdentificacao().equals(umaIdentificacao())).toBe(true);
    expect(umaIdentificacao().equals(umaIdentificacao({ nome: "Bidu" }))).toBe(
      false,
    );
  });

  it("deve ser imutável quando criada", () => {
    expect(Object.isFrozen(umaIdentificacao())).toBe(true);
  });

  it("deve aceitar data futura quando reconstitui do banco", () => {
    const identificacao = IdentificacaoAnimal.reconstituir({
      nome: "",
      especie: "DRAGAO" as never,
      nascimento: new Date("2030-01-01T00:00:00.000Z"),
    });

    expect(identificacao.nome).toBe("");
    expect(identificacao.nascimento).toEqual(
      new Date("2030-01-01T00:00:00.000Z"),
    );
  });
});

describe("Animal", () => {
  it("deve criar animal ativo com responsável quando os dados são válidos", () => {
    const animal = umAnimal({ pesoKg: 12.5, castrado: true });

    expect(animal.ativo).toBe(true);
    expect(animal.responsavelId).toBe("c1");
    expect(animal.identificacao.nome).toBe("Rex");
    expect(animal.pesoKg).toBe(12.5);
    expect(animal.castrado).toBe(true);
    expect(animal.historicoResponsaveis).toHaveLength(0);
  });

  it("deve lançar AnimalSemResponsavelError quando o responsável está ausente", () => {
    expect(() =>
      umAnimal({ responsavelId: " " }),
    ).toThrow(AnimalSemResponsavelError);
    expect(() =>
      umAnimal({ responsavelId: undefined as unknown as string }),
    ).toThrow(AnimalSemResponsavelError);
  });

  it("deve lançar IdentificacaoAnimalInvalidaError quando a identificação está ausente", () => {
    expect(() =>
      umAnimal({
        identificacao: undefined as unknown as IdentificacaoAnimalProps,
      }),
    ).toThrow(IdentificacaoAnimalInvalidaError);
  });

  it("deve revalidar identificação quando recebe um VO reconstituído inválido", () => {
    const invalida = IdentificacaoAnimal.reconstituir({
      nome: "Rex",
      especie: "DRAGAO" as never,
    });

    expect(() =>
      umAnimal({
        identificacao: invalida as unknown as IdentificacaoAnimalProps,
      }),
    ).toThrow(IdentificacaoAnimalInvalidaError);
  });

  it("deve lançar PesoAnimalInvalidoError quando o peso não é positivo", () => {
    expect(() => umAnimal({ pesoKg: 0 })).toThrow(PesoAnimalInvalidoError);
    expect(() => umAnimal({ pesoKg: -2 })).toThrow(PesoAnimalInvalidoError);
  });

  it("deve lançar ValorInvalidoError quando castrado não é booleano", () => {
    expect(() =>
      umAnimal({ castrado: "false" as unknown as boolean }),
    ).toThrow(ValorInvalidoError);
  });

  it("deve transferir responsável e registrar histórico quando recebe motivo", () => {
    const animal = umAnimal();

    animal.transferirResponsavel("c2", AGORA, "Mudança de tutor");

    const [registro] = animal.historicoResponsaveis;
    expect(animal.responsavelId).toBe("c2");
    expect(animal.historicoResponsaveis).toHaveLength(1);
    expect(registro.responsavelAnteriorId).toBe("c1");
    expect(registro.novoResponsavelId).toBe("c2");
    expect(registro.data).toEqual(AGORA);
    expect(registro.motivo).toBe("Mudança de tutor");
  });

  it("deve lançar TransferenciaParaMesmoResponsavelError quando o destino é o atual", () => {
    const animal = umAnimal();

    expect(() =>
      animal.transferirResponsavel("c1", AGORA, "Sem mudança"),
    ).toThrow(TransferenciaParaMesmoResponsavelError);
    expect(animal.historicoResponsaveis).toHaveLength(0);
  });

  it("deve lançar MotivoInvalidoError e manter o responsável quando o motivo é curto", () => {
    const animal = umAnimal();

    expect(() => animal.transferirResponsavel("c2", AGORA, "ok")).toThrow(
      MotivoInvalidoError,
    );
    expect(animal.responsavelId).toBe("c1");
    expect(animal.historicoResponsaveis).toHaveLength(0);
  });

  it("deve lançar AnimalInativoError e não alterar responsável quando tenta transferir animal inativo", () => {
    const animal = umAnimal();
    animal.desativar(AGORA, "Falecimento");

    expect(() =>
      animal.transferirResponsavel("c2", AGORA, "Mudança de tutor"),
    ).toThrow(AnimalInativoError);
    expect(animal.responsavelId).toBe("c1");
    expect(animal.historicoResponsaveis).toHaveLength(0);
  });

  it("deve preservar registros anteriores quando ocorre uma segunda transferência", () => {
    const animal = umAnimal();
    animal.transferirResponsavel("c2", AGORA, "Primeira transferência");

    animal.transferirResponsavel("c3", AGORA, "Segunda transferência");

    const [primeiro, segundo] = animal.historicoResponsaveis;
    expect(animal.historicoResponsaveis).toHaveLength(2);
    expect(primeiro.responsavelAnteriorId).toBe("c1");
    expect(primeiro.novoResponsavelId).toBe("c2");
    expect(primeiro.motivo).toBe("Primeira transferência");
    expect(segundo.responsavelAnteriorId).toBe("c2");
    expect(segundo.novoResponsavelId).toBe("c3");
  });

  it("deve expor histórico congelado e impedir sobrescrita silenciosa", () => {
    const animal = umAnimal();
    animal.transferirResponsavel("c2", AGORA, "Mudança de tutor");

    const historico = animal.historicoResponsaveis;
    expect(Object.isFrozen(historico)).toBe(true);
    expect(Object.isFrozen(historico[0])).toBe(true);
    expect(() => {
      (historico as unknown as unknown[]).push("invasor");
    }).toThrow(TypeError);
    expect(() => {
      (historico[0] as unknown as { motivo: string }).motivo = "outro";
    }).toThrow(TypeError);
  });

  it("deve desativar animal ativo sem apagar o histórico", () => {
    const animal = umAnimal();
    animal.transferirResponsavel("c2", AGORA, "Mudança de tutor");

    animal.desativar(AGORA, "Falecimento");

    expect(animal.ativo).toBe(false);
    expect(animal.status).toBe("INATIVO");
    expect(animal.desativadoEm).toEqual(AGORA);
    expect(animal.motivoDesativacao).toBe("Falecimento");
    expect(animal.historicoResponsaveis).toHaveLength(1);
  });

  it("deve lançar AnimalInativoError quando animal inativo tenta ser atendido", () => {
    const animal = umAnimal();
    animal.desativar(AGORA);

    expect(animal.podeSerAtendido()).toBe(false);
    expect(() => animal.garantirAtivo()).toThrow(AnimalInativoError);
  });

  it("deve lançar AnimalJaInativoError quando desativa duas vezes", () => {
    const animal = umAnimal();
    animal.desativar(AGORA);

    expect(() => animal.desativar(AGORA)).toThrow(AnimalJaInativoError);
  });

  it("deve manter animal ativo quando a desativação é rejeitada por motivo inválido", () => {
    const animal = umAnimal();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => animal.desativar(depois, "ab")).toThrow(MotivoInvalidoError);
    expect(animal.ativo).toBe(true);
    expect(animal.desativadoEm).toBeNull();
    expect(animal.motivoDesativacao).toBeNull();
    expect(animal.atualizadoEm).toEqual(AGORA);

    animal.desativar(depois, "Falecimento");
    expect(animal.ativo).toBe(false);
  });

  it("deve reativar animal inativo quando recebe data", () => {
    const animal = umAnimal();
    animal.desativar(AGORA, "Tratamento");

    animal.ativar(AGORA);

    expect(animal.ativo).toBe(true);
    expect(animal.desativadoEm).toBeNull();
    expect(animal.motivoDesativacao).toBeNull();
  });

  it("deve lançar AnimalJaAtivoError quando ativa animal já ativo", () => {
    expect(() => umAnimal().ativar(AGORA)).toThrow(AnimalJaAtivoError);
  });

  it("deve reconstituir animal com histórico quando hidrata do banco", () => {
    const original = umAnimal();
    original.transferirResponsavel("c2", AGORA, "Mudança de tutor");
    const registro = original.historicoResponsaveis[0];

    const reconstituido = Animal.reconstituir({
      id: "a9",
      identificacao: IdentificacaoAnimal.reconstituir({
        nome: "",
        especie: "DRAGAO" as never,
      }),
      responsavelId: "c9",
      pesoKg: -1,
      castrado: false,
      observacoes: null,
      alerta: null,
      status: "INATIVO",
      historicoResponsaveis: [registro],
      criadoEm: AGORA,
      atualizadoEm: AGORA,
      desativadoEm: AGORA,
      motivoDesativacao: "Bloqueio",
    });

    expect(reconstituido.ativo).toBe(false);
    expect(reconstituido.responsavelId).toBe("c9");
    expect(reconstituido.pesoKg).toBe(-1);
    expect(reconstituido.historicoResponsaveis).toHaveLength(1);
    expect(reconstituido.historicoResponsaveis[0].motivo).toBe(
      "Mudança de tutor",
    );
  });
});
