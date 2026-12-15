import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import { AGORA } from "../../../../domain/__tests__/tempo";
import {
  autenticar,
  type HasherDeSenha,
  type Principal,
  type ResolvedorDePrincipal,
} from "../../../auth";
import { UsuarioRepositorioEmMemoria } from "../../application/__tests__/usuario-repositorio-em-memoria";
import { criarModuloUsuarios } from "../../index";
import { tratarErrosDeUsuario } from "../usuario-error-handler";

const SENHA = "senha-segura-1";

/** O ator tem id alto para não colidir com os ids gerados pelo repositório. */
const PRINCIPAIS: Record<string, Principal> = {
  ADMIN: { usuarioId: 100, papel: "ADMIN" },
  GERENTE: { usuarioId: 101, papel: "GERENTE" },
  ATENDENTE: { usuarioId: 102, papel: "ATENDENTE" },
  TOSADOR: { usuarioId: 103, papel: "TOSADOR" },
  VETERINARIO: { usuarioId: 104, papel: "VETERINARIO" },
  // O primeiro usuário criado recebe id 1; este principal é o "eu mesmo".
  EU: { usuarioId: 1, papel: "ADMIN" },
};

const resolvedor: ResolvedorDePrincipal = {
  resolver: async (credencial) => PRINCIPAIS[credencial] ?? null,
};

class HasherFake implements HasherDeSenha {
  readonly senhasHasheadas: string[] = [];

  async gerarHash(senha: string): Promise<string> {
    this.senhasHasheadas.push(senha);
    return `scrypt$fake$${senha}`;
  }

  async verificarSenha(): Promise<boolean> {
    return false;
  }
}

let servidor: Server;
let base: string;
let repositorio: UsuarioRepositorioEmMemoria;
let hasher: HasherFake;

interface Resposta {
  status: number;
  body: any;
  location: string | null;
}

async function pedir(
  metodo: string,
  caminho: string,
  opcoes: { token?: string; corpo?: unknown } = {},
): Promise<Resposta> {
  const headers: Record<string, string> = {};
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) headers["Content-Type"] = "application/json";

  const resposta = await fetch(`${base}${API_PREFIX}${caminho}`, {
    method: metodo,
    headers,
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  });

  return {
    status: resposta.status,
    body: await resposta.json(),
    location: resposta.headers.get("location"),
  };
}

async function criarUsuario(
  overrides: Record<string, unknown> = {},
  token = "ADMIN",
): Promise<number> {
  const resposta = await pedir("POST", "/usuarios", {
    token,
    corpo: {
      nome: "Ana Paula Ribeiro",
      email: "ana@petmanager.local",
      senha: SENHA,
      papel: "ATENDENTE",
      ...overrides,
    },
  });
  expect(resposta.status, JSON.stringify(resposta.body)).toBe(201);
  return resposta.body.data.id as number;
}

beforeEach(async () => {
  repositorio = new UsuarioRepositorioEmMemoria({ agora: () => AGORA });
  repositorio.registrarFuncionario(10);
  hasher = new HasherFake();
  const modulo = criarModuloUsuarios(repositorio, hasher);

  const app = express();
  app.use(express.json());
  app.use(API_PREFIX, autenticar(resolvedor));
  app.use(`${API_PREFIX}/usuarios`, modulo.router, tratarErrosDeUsuario);

  servidor = app.listen(0);
  await new Promise<void>((resolverServidor) =>
    servidor.once("listening", resolverServidor),
  );
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterAll(() => {
  servidor?.close();
});

describe("rotas de Usuários", () => {
  it("responde 401 sem credencial em toda a superfície", async () => {
    for (const [metodo, caminho] of [
      ["GET", "/usuarios"],
      ["GET", "/usuarios/1"],
      ["POST", "/usuarios"],
      ["PATCH", "/usuarios/1"],
      ["PATCH", "/usuarios/1/status"],
      ["PATCH", "/usuarios/1/papel"],
    ] as const) {
      const resposta = await pedir(metodo, caminho);
      expect(resposta.status, `${metodo} ${caminho}`).toBe(401);
      expect(resposta.body.error.code).toBe("NAO_AUTENTICADO");
    }
  });

  it("responde 403 para papéis sem acesso em toda a superfície", async () => {
    const superficie = [
      ["GET", "/usuarios"],
      ["GET", "/usuarios/1"],
      ["POST", "/usuarios"],
      ["PATCH", "/usuarios/1"],
      ["PATCH", "/usuarios/1/status"],
      ["PATCH", "/usuarios/1/papel"],
    ] as const;

    for (const papel of ["ATENDENTE", "TOSADOR", "VETERINARIO"]) {
      for (const [metodo, caminho] of superficie) {
        const resposta = await pedir(metodo, caminho, {
          token: papel,
          corpo: metodo === "GET" ? undefined : {},
        });

        expect(resposta.status, `${papel} ${metodo} ${caminho}`).toBe(403);
        expect(resposta.body.error.code, `${papel} ${metodo} ${caminho}`).toBe(
          "SEM_PERMISSAO",
        );
      }
    }
  });

  it("GERENTE não cria ADMIN nem GERENTE e não toca conta ADMIN", async () => {
    for (const papel of ["ADMIN", "GERENTE"]) {
      const criacao = await pedir("POST", "/usuarios", {
        token: "GERENTE",
        corpo: {
          nome: "Novo Usuário",
          email: `novo.${papel.toLowerCase()}@petmanager.local`,
          senha: SENHA,
          papel,
        },
      });
      expect(criacao.status, `criar ${papel}`).toBe(403);
      expect(criacao.body.error.code).toBe("SEM_PERMISSAO");
    }

    const admin = await criarUsuario({
      email: "admin@petmanager.local",
      papel: "ADMIN",
    });

    const edicao = await pedir("PATCH", `/usuarios/${admin}`, {
      token: "GERENTE",
      corpo: { nome: "Tentativa" },
    });
    expect(edicao.status).toBe(403);

    const papel = await pedir("PATCH", `/usuarios/${admin}/papel`, {
      token: "GERENTE",
      corpo: { papel: "ATENDENTE" },
    });
    expect(papel.status).toBe(403);

    const status = await pedir("PATCH", `/usuarios/${admin}/status`, {
      token: "GERENTE",
      corpo: { ativo: false },
    });
    expect(status.status).toBe(403);
  });

  it("cria com 201, Location, e-mail normalizado e sem credenciais", async () => {
    const resposta = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "Ana Paula Ribeiro",
        email: "  ANA@PetManager.Local ",
        senha: SENHA,
        papel: "ATENDENTE",
        funcionarioId: 10,
      },
    });

    expect(resposta.status).toBe(201);
    expect(resposta.location).toBe(
      `${API_PREFIX}/usuarios/${resposta.body.data.id}`,
    );
    expect(resposta.body.data).toMatchObject({
      nome: "Ana Paula Ribeiro",
      email: "ana@petmanager.local",
      papel: "ATENDENTE",
      ativo: true,
      possuiFuncionario: true,
    });
    expect(resposta.body.data).not.toHaveProperty("senha");
    expect(resposta.body.data).not.toHaveProperty("senhaHash");
    expect(JSON.stringify(resposta.body)).not.toContain("scrypt$fake$");
  });

  it("não expõe senha nem hash em resposta ou console", async () => {
    const senha = "Senha-super-secreta-123";
    const espioes = [
      vi.spyOn(console, "log").mockImplementation(() => {}),
      vi.spyOn(console, "info").mockImplementation(() => {}),
      vi.spyOn(console, "warn").mockImplementation(() => {}),
      vi.spyOn(console, "error").mockImplementation(() => {}),
      vi.spyOn(console, "debug").mockImplementation(() => {}),
    ];

    try {
      const resposta = await pedir("POST", "/usuarios", {
        token: "ADMIN",
        corpo: {
          nome: "Ana Paula Ribeiro",
          email: "segredo@petmanager.local",
          senha,
          papel: "ATENDENTE",
        },
      });

      expect(resposta.status).toBe(201);

      const serializado = JSON.stringify(resposta.body);
      expect(serializado).not.toContain(senha);
      expect(serializado).not.toContain("scrypt$fake$");

      for (const espiao of espioes) {
        for (const chamada of espiao.mock.calls) {
          const texto = JSON.stringify(chamada);
          expect(texto).not.toContain(senha);
          expect(texto).not.toContain("scrypt$fake$");
        }
      }
    } finally {
      for (const espiao of espioes) espiao.mockRestore();
    }
  });

  it("responde 400 para senha fora de 10..128 e 422 para e-mail/nome inválidos", async () => {
    for (const senha of ["curta", "a".repeat(129)]) {
      const resposta = await pedir("POST", "/usuarios", {
        token: "ADMIN",
        corpo: {
          nome: "Ana Paula Ribeiro",
          email: "ana@petmanager.local",
          senha,
          papel: "ATENDENTE",
        },
      });

      expect(resposta.status, senha).toBe(400);
      expect(resposta.body.error.code).toBe("VALIDATION_ERROR");
      expect(resposta.body.error.details[0].field).toBe("senha");
    }

    const email = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "Ana Paula Ribeiro",
        email: "sem-arroba",
        senha: SENHA,
        papel: "ATENDENTE",
      },
    });
    expect(email.status).toBe(422);
    expect(email.body.error.details[0].field).toBe("email");

    const nome = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "A",
        email: "ana@petmanager.local",
        senha: SENHA,
        papel: "ATENDENTE",
      },
    });
    expect(nome.status).toBe(422);
    expect(nome.body.error.details[0].field).toBe("nome");

    // Zod rejeitou a senha antes do hash; nome/e-mail inválidos também são
    // barrados antes de chamar o hasher.
    expect(hasher.senhasHasheadas).toHaveLength(0);
  });

  it("responde 400 para forma inválida e campos desconhecidos", async () => {
    const desconhecido = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "Ana Paula Ribeiro",
        email: "ana@petmanager.local",
        senha: SENHA,
        papel: "ATENDENTE",
        ativo: false,
      },
    });
    expect(desconhecido.status).toBe(400);
    expect(desconhecido.body.error.details[0].field).toBe("ativo");

    const camposInternos = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "Ana Paula Ribeiro",
        email: "internos@petmanager.local",
        senha: SENHA,
        papel: "ATENDENTE",
        id: 99,
        senhaHash: "hash-injetado",
        ultimoLogin: "2026-12-12T14:00:00.000Z",
      },
    });
    expect(camposInternos.status).toBe(400);
    expect(
      camposInternos.body.error.details.map(
        (detalhe: { field: string }) => detalhe.field,
      ),
    ).toEqual(expect.arrayContaining(["id", "senhaHash", "ultimoLogin"]));

    const id = await criarUsuario();

    const internosNoPatch = await pedir("PATCH", `/usuarios/${id}`, {
      token: "ADMIN",
      corpo: {
        id: 99,
        senhaHash: "hash-injetado",
        ultimoLogin: "2026-12-12T14:00:00.000Z",
      },
    });
    expect(internosNoPatch.status).toBe(400);
    expect(
      internosNoPatch.body.error.details.map(
        (detalhe: { field: string }) => detalhe.field,
      ),
    ).toEqual(expect.arrayContaining(["id", "senhaHash", "ultimoLogin"]));

    for (const corpo of [{ senha: "outra-senha-123" }, { papel: "GERENTE" }, { ativo: false }]) {
      const resposta = await pedir("PATCH", `/usuarios/${id}`, {
        token: "ADMIN",
        corpo,
      });
      expect(resposta.status, JSON.stringify(corpo)).toBe(400);
    }

    const vazio = await pedir("PATCH", `/usuarios/${id}`, {
      token: "ADMIN",
      corpo: {},
    });
    expect(vazio.status).toBe(400);

    const papelInvalido = await pedir("PATCH", `/usuarios/${id}/papel`, {
      token: "ADMIN",
      corpo: { papel: "SUPER" },
    });
    expect(papelInvalido.status).toBe(400);

    const pagina = await pedir("GET", "/usuarios?page=0", { token: "ADMIN" });
    expect(pagina.status).toBe(400);

    const desconhecida = await pedir("GET", "/usuarios?foo=bar", {
      token: "ADMIN",
    });
    expect(desconhecida.status).toBe(400);
  });

  it("responde 409 para e-mail duplicado sem diferenciar caixa", async () => {
    await criarUsuario({ email: "ana@petmanager.local" });

    const resposta = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "Outra Pessoa",
        email: "ANA@PETMANAGER.LOCAL",
        senha: SENHA,
        papel: "ATENDENTE",
      },
    });

    expect(resposta.status).toBe(409);
    expect(resposta.body.error).toEqual({
      code: "EMAIL_JA_CADASTRADO",
      message: "Já existe um usuário com este e-mail.",
    });
  });

  it("responde 409 para funcionário já vinculado e 422 para inexistente", async () => {
    await criarUsuario({
      email: "primeiro@petmanager.local",
      funcionarioId: 10,
    });

    const repetido = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "Segunda Pessoa",
        email: "segunda@petmanager.local",
        senha: SENHA,
        papel: "ATENDENTE",
        funcionarioId: 10,
      },
    });
    expect(repetido.status).toBe(409);
    expect(repetido.body.error.code).toBe("FUNCIONARIO_JA_VINCULADO");

    const inexistente = await pedir("POST", "/usuarios", {
      token: "ADMIN",
      corpo: {
        nome: "Terceira Pessoa",
        email: "terceira@petmanager.local",
        senha: SENHA,
        papel: "ATENDENTE",
        funcionarioId: 404,
      },
    });
    expect(inexistente.status).toBe(422);
    expect(inexistente.body.error.details[0].field).toBe("funcionarioId");
  });

  it("busca por id com 200, 404 e 400", async () => {
    const id = await criarUsuario();

    const encontrado = await pedir("GET", `/usuarios/${id}`, {
      token: "ADMIN",
    });
    expect(encontrado.status).toBe(200);
    expect(encontrado.body.data.email).toBe("ana@petmanager.local");

    const inexistente = await pedir("GET", "/usuarios/999", {
      token: "ADMIN",
    });
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.error.code).toBe("USUARIO_NAO_ENCONTRADO");

    const invalido = await pedir("GET", "/usuarios/0", { token: "ADMIN" });
    expect(invalido.status).toBe(400);
  });

  it("atualiza nome/e-mail e recusa e-mail duplicado", async () => {
    const id = await criarUsuario();
    await criarUsuario({
      nome: "Bruno",
      email: "bruno@petmanager.local",
    });

    const resposta = await pedir("PATCH", `/usuarios/${id}`, {
      token: "ADMIN",
      corpo: { nome: "Ana Lima", email: "ANA.LIMA@PetManager.Local" },
    });
    expect(resposta.status).toBe(200);
    expect(resposta.body.data.nome).toBe("Ana Lima");
    expect(resposta.body.data.email).toBe("ana.lima@petmanager.local");

    const duplicado = await pedir("PATCH", `/usuarios/${id}`, {
      token: "ADMIN",
      corpo: { email: "BRUNO@petmanager.local" },
    });
    expect(duplicado.status).toBe(409);
    expect(duplicado.body.error.code).toBe("EMAIL_JA_CADASTRADO");
  });

  it("impede alterar o próprio papel e desativar a si mesmo", async () => {
    const id = await criarUsuario({ papel: "ADMIN" });

    const papel = await pedir("PATCH", `/usuarios/${id}/papel`, {
      token: "EU",
      corpo: { papel: "GERENTE" },
    });
    expect(papel.status).toBe(403);
    expect(papel.body.error.code).toBe("SEM_PERMISSAO");

    const status = await pedir("PATCH", `/usuarios/${id}/status`, {
      token: "EU",
      corpo: { ativo: false },
    });
    expect(status.status).toBe(403);
  });

  it("altera papel e é idempotente na situação", async () => {
    const id = await criarUsuario();

    const papel = await pedir("PATCH", `/usuarios/${id}/papel`, {
      token: "ADMIN",
      corpo: { papel: "TOSADOR" },
    });
    expect(papel.status).toBe(200);
    expect(papel.body.data.papel).toBe("TOSADOR");

    const desativado = await pedir("PATCH", `/usuarios/${id}/status`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });
    expect(desativado.status).toBe(200);

    const repetido = await pedir("PATCH", `/usuarios/${id}/status`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });
    expect(repetido.status).toBe(200);
    expect(repetido.body.data.updatedAt).toBe(desativado.body.data.updatedAt);
  });

  it("responde 409 ULTIMO_ADMIN ao desativar o último ADMIN ativo", async () => {
    const admin = await criarUsuario({ papel: "ADMIN" });

    const resposta = await pedir("PATCH", `/usuarios/${admin}/status`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });

    expect(resposta.status).toBe(409);
    expect(resposta.body.error.code).toBe("ULTIMO_ADMIN");
  });

  it("lista com filtros, busca, paginação e metadados", async () => {
    await criarUsuario({ nome: "Ana", email: "ana@petmanager.local" });
    await criarUsuario({
      nome: "Bruno",
      email: "bruno@petmanager.local",
      papel: "TOSADOR",
    });
    const carla = await criarUsuario({
      nome: "Carla",
      email: "carla@petmanager.local",
    });
    await pedir("PATCH", `/usuarios/${carla}/status`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });

    const lista = await pedir("GET", "/usuarios", { token: "ADMIN" });
    expect(lista.status).toBe(200);
    expect(lista.body.data).toHaveLength(3);
    expect(lista.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 3,
      totalPages: 1,
    });

    const tosador = await pedir("GET", "/usuarios?papel=TOSADOR", {
      token: "ADMIN",
    });
    expect(tosador.body.meta.total).toBe(1);

    const inativos = await pedir("GET", "/usuarios?ativo=false", {
      token: "ADMIN",
    });
    expect(inativos.body.meta.total).toBe(1);

    const busca = await pedir("GET", "/usuarios?busca=bru", { token: "ADMIN" });
    expect(busca.body.meta.total).toBe(1);

    const pagina = await pedir("GET", "/usuarios?page=2&limit=2", {
      token: "ADMIN",
    });
    expect(pagina.body.data).toHaveLength(1);
    expect(pagina.body.meta.totalPages).toBe(2);
  });
});
