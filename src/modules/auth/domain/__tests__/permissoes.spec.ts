import { describe, expect, it } from "vitest";

import {
  ACOES,
  MATRIZ_DE_PERMISSOES,
  PAPEIS,
  RECURSOS,
  ehPapel,
  escopoDeAcesso,
  papelMinimo,
  papeisPermitidos,
  pode,
  regraDe,
} from "../permissoes";
import type { Acao, Papel, Recurso, RegraDeAcesso } from "../permissoes";

const TODOS: Papel[] = ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"];

/** Matriz aprovada, transcrita de forma independente para o teste. */
const ESPERADO: Array<[Recurso, Acao, Papel[]]> = [
  ["empresa", "ler", ["ADMIN", "GERENTE"]],
  ["empresa", "editar", ["ADMIN"]],

  ["configuracoes", "ler", ["ADMIN", "GERENTE"]],
  ["configuracoes", "editar", ["ADMIN"]],

  ["usuarios", "ler", ["ADMIN", "GERENTE"]],
  ["usuarios", "criar", ["ADMIN", "GERENTE"]],
  ["usuarios", "editar", ["ADMIN", "GERENTE"]],
  ["usuarios", "desativar", ["ADMIN", "GERENTE"]],

  ["funcionarios", "ler", ["ADMIN", "GERENTE", "ATENDENTE"]],
  ["funcionarios", "ler-proprio", ["TOSADOR", "VETERINARIO"]],
  ["funcionarios", "criar", ["ADMIN", "GERENTE"]],
  ["funcionarios", "editar", ["ADMIN", "GERENTE"]],
  ["funcionarios", "desativar", ["ADMIN", "GERENTE"]],

  ["clientes", "ler", TODOS],
  ["clientes", "criar", ["ADMIN", "GERENTE", "ATENDENTE"]],
  ["clientes", "editar", ["ADMIN", "GERENTE", "ATENDENTE"]],

  ["animais", "ler", TODOS],
  ["animais", "criar", ["ADMIN", "GERENTE", "ATENDENTE"]],
  ["animais", "editar", ["ADMIN", "GERENTE", "ATENDENTE"]],

  ["servicos", "ler", TODOS],
  ["servicos", "criar", ["ADMIN", "GERENTE"]],
  ["servicos", "editar", ["ADMIN", "GERENTE"]],

  ["fornecedores", "ler", ["ADMIN", "GERENTE"]],
  ["fornecedores", "criar", ["ADMIN", "GERENTE"]],
  ["fornecedores", "editar", ["ADMIN", "GERENTE"]],

  ["produtos", "ler", TODOS],
  ["produtos", "criar", ["ADMIN", "GERENTE"]],
  ["produtos", "editar", ["ADMIN", "GERENTE"]],

  ["categorias-produtos", "ler", TODOS],
  ["categorias-produtos", "criar", ["ADMIN", "GERENTE"]],
  ["categorias-produtos", "editar", ["ADMIN", "GERENTE"]],

  ["agendamentos", "ler", TODOS],
  ["agendamentos", "criar", ["ADMIN", "GERENTE", "ATENDENTE"]],
  ["agendamentos", "editar", ["ADMIN", "GERENTE", "ATENDENTE"]],

  ["compras", "ler", ["ADMIN", "GERENTE"]],
  ["compras", "criar", ["ADMIN", "GERENTE"]],
  ["compras", "editar", ["ADMIN", "GERENTE"]],
  ["compras", "cancelar", ["ADMIN", "GERENTE"]],
  ["compras", "receber", ["ADMIN", "GERENTE"]],
  ["compras", "ler-historico", ["ADMIN", "GERENTE"]],
];

describe("matriz de permissões", () => {
  it("usa exatamente os cinco papéis do enum Prisma", () => {
    expect(PAPEIS).toEqual(TODOS);
    for (const papel of TODOS) expect(ehPapel(papel), papel).toBe(true);
    expect(ehPapel("SUPER_ADMIN")).toBe(false);
    expect(ehPapel(undefined)).toBe(false);
  });

  it("declara apenas papéis válidos em todas as células", () => {
    for (const recurso of Object.keys(MATRIZ_DE_PERMISSOES) as Recurso[]) {
      const regras = MATRIZ_DE_PERMISSOES[recurso] as Partial<
        Record<Acao, RegraDeAcesso>
      >;

      for (const [acao, regra] of Object.entries(regras)) {
        for (const papel of regra.papeis) {
          expect(TODOS, `${recurso}.${acao}`).toContain(papel);
        }
        for (const papel of regra.somenteOProprio ?? []) {
          expect(regra.papeis, `${recurso}.${acao}`).toContain(papel);
        }
      }
    }
  });

  it.each(ESPERADO)(
    "aplica a matriz em %s.%s",
    (recurso, acao, permitidos) => {
      expect(papeisPermitidos(recurso, acao).slice().sort()).toEqual(
        permitidos.slice().sort(),
      );

      for (const papel of TODOS) {
        expect(pode(papel, recurso, acao), `${recurso}.${acao}:${papel}`).toBe(
          permitidos.includes(papel),
        );
      }
    },
  );

  it("nega ação não declarada para todos, inclusive ADMIN", () => {
    expect(regraDe("servicos", "desativar")).toBeNull();
    expect(papeisPermitidos("servicos", "desativar")).toEqual([]);
    expect(pode("ADMIN", "servicos", "desativar")).toBe(false);
    expect(pode("ADMIN", "clientes", "desativar")).toBe(false);
  });

  it("separa leitura do próprio registro de funcionário por papel", () => {
    const esperado: Array<[Papel, boolean, boolean]> = [
      ["ADMIN", true, false],
      ["GERENTE", true, false],
      ["ATENDENTE", true, false],
      ["TOSADOR", false, true],
      ["VETERINARIO", false, true],
    ];

    for (const [papel, leitura, leituraPropria] of esperado) {
      expect(pode(papel, "funcionarios", "ler"), `${papel}:ler`).toBe(leitura);
      expect(
        pode(papel, "funcionarios", "ler-proprio"),
        `${papel}:ler-proprio`,
      ).toBe(leituraPropria);
    }
  });

  it("restringe TOSADOR e VETERINARIO ao próprio registro de funcionário", () => {
    expect(escopoDeAcesso("TOSADOR", "funcionarios", "ler")).toBeNull();
    expect(escopoDeAcesso("VETERINARIO", "funcionarios", "ler")).toBeNull();
    expect(escopoDeAcesso("TOSADOR", "funcionarios", "ler-proprio")).toBe(
      "proprio",
    );
    expect(escopoDeAcesso("VETERINARIO", "funcionarios", "ler-proprio")).toBe(
      "proprio",
    );
    expect(escopoDeAcesso("ATENDENTE", "funcionarios", "ler")).toBe("todos");
    expect(escopoDeAcesso("ATENDENTE", "funcionarios", "ler-proprio")).toBeNull();
    expect(escopoDeAcesso("ADMIN", "funcionarios", "editar")).toBe("todos");
  });

  it("devolve escopo nulo para quem não tem a ação", () => {
    expect(escopoDeAcesso("ATENDENTE", "empresa", "ler")).toBeNull();
    expect(escopoDeAcesso("TOSADOR", "clientes", "criar")).toBeNull();
    expect(escopoDeAcesso("VETERINARIO", "servicos", "editar")).toBeNull();
  });

  it("deriva o papel mínimo do endpoint", () => {
    expect(papelMinimo("empresa", "ler")).toBe("GERENTE");
    expect(papelMinimo("empresa", "editar")).toBe("ADMIN");
    expect(papelMinimo("servicos", "criar")).toBe("GERENTE");
    expect(papelMinimo("clientes", "criar")).toBe("ATENDENTE");
    expect(papelMinimo("funcionarios", "ler")).toBe("ATENDENTE");
    expect(papelMinimo("funcionarios", "ler-proprio")).toBe("VETERINARIO");
    expect(papelMinimo("servicos", "desativar")).toBeNull();
  });

  it("cobre todos os recursos e ações declarados", () => {
    expect(Object.keys(MATRIZ_DE_PERMISSOES).sort()).toEqual(
      Object.values(RECURSOS).sort(),
    );
    expect(Object.values(ACOES).sort()).toEqual([
      "cancelar",
      "criar",
      "desativar",
      "editar",
      "ler",
      "ler-historico",
      "ler-proprio",
      "receber",
    ]);
  });
});
