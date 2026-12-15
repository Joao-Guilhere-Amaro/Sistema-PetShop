import { describe, expect, it, vi } from "vitest";

import type { ServicoDeToken } from "../../application/ports/servico-de-token";
import type {
  UsuarioDeAutenticacao,
  UsuarioDeAutenticacaoRepository,
} from "../../application/ports/usuario-de-autenticacao-repository";
import { criarResolvedorDeToken } from "../resolvedor-de-token";

const ativa: UsuarioDeAutenticacao = {
  id: 7,
  nome: "Ana",
  email: "ana@exemplo.com",
  papel: "VETERINARIO",
  ativo: true,
  senhaHash: "hash-qualquer",
};

function repositorioFake(
  usuarios: UsuarioDeAutenticacao[],
): UsuarioDeAutenticacaoRepository {
  return {
    buscarPorEmail: vi.fn(async () => null),
    buscarPorId: vi.fn(
      async (id: number) =>
        usuarios.find((usuario) => usuario.id === id) ?? null,
    ),
  };
}

function tokenFake(): ServicoDeToken {
  return {
    emitir: vi.fn(),
    verificar: vi.fn((token: string) =>
      token === "valido" ? { usuarioId: 7 } : null,
    ),
  };
}

describe("criarResolvedorDeToken", () => {
  it("devolve o principal com o papel atual do banco", async () => {
    const resolver = criarResolvedorDeToken({
      servicoDeToken: tokenFake(),
      repositorio: repositorioFake([ativa]),
    });

    await expect(resolver.resolver("valido")).resolves.toEqual({
      usuarioId: 7,
      papel: "VETERINARIO",
    });
  });

  it("recusa token inválido sem consultar o banco", async () => {
    const repositorio = repositorioFake([ativa]);
    const resolver = criarResolvedorDeToken({
      servicoDeToken: tokenFake(),
      repositorio,
    });

    await expect(resolver.resolver("invalido")).resolves.toBeNull();
    expect(repositorio.buscarPorId).not.toHaveBeenCalled();
  });

  it("recusa usuário inativo ou removido", async () => {
    const inativa = { ...ativa, ativo: false };

    const comInativa = criarResolvedorDeToken({
      servicoDeToken: tokenFake(),
      repositorio: repositorioFake([inativa]),
    });
    await expect(comInativa.resolver("valido")).resolves.toBeNull();

    const semUsuario = criarResolvedorDeToken({
      servicoDeToken: tokenFake(),
      repositorio: repositorioFake([]),
    });
    await expect(semUsuario.resolver("valido")).resolves.toBeNull();
  });
});
