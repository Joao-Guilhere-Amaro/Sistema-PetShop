import { describe, expect, it, vi } from "vitest";

import { CredenciaisInvalidasError } from "../../domain/errors";
import { Login } from "../login";
import type { HasherDeSenha } from "../ports/hasher-de-senha";
import type { ServicoDeToken } from "../ports/servico-de-token";
import type {
  UsuarioDeAutenticacao,
  UsuarioDeAutenticacaoRepository,
} from "../ports/usuario-de-autenticacao-repository";

const EXPIRA_EM = new Date("2026-01-01T01:00:00.000Z");

class RepositorioFake implements UsuarioDeAutenticacaoRepository {
  readonly emailsConsultados: string[] = [];

  constructor(private readonly usuarios: UsuarioDeAutenticacao[]) {}

  async buscarPorEmail(email: string): Promise<UsuarioDeAutenticacao | null> {
    this.emailsConsultados.push(email);
    return this.usuarios.find((usuario) => usuario.email === email) ?? null;
  }

  async buscarPorId(id: number): Promise<UsuarioDeAutenticacao | null> {
    return this.usuarios.find((usuario) => usuario.id === id) ?? null;
  }
}

function criarHasherFake(): HasherDeSenha & {
  verificarSenha: ReturnType<typeof vi.fn>;
} {
  return {
    gerarHash: vi.fn(async (senha: string) => `hash:${senha}`),
    verificarSenha: vi.fn(
      async (senha: string, hash: string) => hash === `hash:${senha}`,
    ),
  };
}

function criarTokenFake(): ServicoDeToken & { emitir: ReturnType<typeof vi.fn> } {
  return {
    emitir: vi.fn((usuarioId: number) => ({
      token: `token:${usuarioId}`,
      expiraEm: EXPIRA_EM,
    })),
    verificar: vi.fn(() => null),
  };
}

const ana: UsuarioDeAutenticacao = {
  id: 7,
  nome: "Ana Gerente",
  email: "ana@exemplo.com",
  papel: "GERENTE",
  ativo: true,
  senhaHash: "hash:s3nha-forte",
};

describe("Login", () => {
  it("autentica e devolve token + dados públicos, sem senha/hash", async () => {
    const repositorio = new RepositorioFake([ana]);
    const hasher = criarHasherFake();
    const token = criarTokenFake();
    const login = new Login(repositorio, hasher, token);

    const saida = await login.executar({
      email: "  ANA@EXEMPLO.COM  ",
      senha: "s3nha-forte",
    });

    // Normaliza o e-mail antes de consultar.
    expect(repositorio.emailsConsultados).toEqual(["ana@exemplo.com"]);
    expect(saida).toEqual({
      token: "token:7",
      expiraEm: EXPIRA_EM,
      usuario: {
        id: 7,
        nome: "Ana Gerente",
        email: "ana@exemplo.com",
        papel: "GERENTE",
      },
    });
    expect(saida.usuario).not.toHaveProperty("senhaHash");
    expect(JSON.stringify(saida)).not.toContain("hash:s3nha-forte");
    expect(token.emitir).toHaveBeenCalledWith(7);
  });

  it("recusa senha errada sem emitir token", async () => {
    const repositorio = new RepositorioFake([ana]);
    const hasher = criarHasherFake();
    const token = criarTokenFake();
    const login = new Login(repositorio, hasher, token);

    await expect(
      login.executar({ email: ana.email, senha: "errada" }),
    ).rejects.toBeInstanceOf(CredenciaisInvalidasError);
    expect(token.emitir).not.toHaveBeenCalled();
  });

  it("recusa e-mail inexistente com o mesmo erro e verifica hash fictício", async () => {
    const repositorio = new RepositorioFake([ana]);
    const hasher = criarHasherFake();
    const login = new Login(repositorio, hasher, criarTokenFake());

    await expect(
      login.executar({ email: "ninguem@exemplo.com", senha: "qualquer" }),
    ).rejects.toBeInstanceOf(CredenciaisInvalidasError);

    // Equaliza o tempo de resposta: o hash fictício também é verificado.
    expect(hasher.verificarSenha).toHaveBeenCalledWith(
      "qualquer",
      expect.stringMatching(/^scrypt\$131072\$8\$1\$/),
    );
  });

  it("recusa conta inativa e conta sem senha", async () => {
    const inativa = { ...ana, ativo: false };
    const semSenha = { ...ana, senhaHash: null };

    for (const usuario of [inativa, semSenha]) {
      const login = new Login(
        new RepositorioFake([usuario]),
        criarHasherFake(),
        criarTokenFake(),
      );

      await expect(
        login.executar({ email: usuario.email, senha: "s3nha-forte" }),
      ).rejects.toBeInstanceOf(CredenciaisInvalidasError);
    }
  });

  it("não distingue e-mail inexistente de senha errada na mensagem", async () => {
    const login = new Login(
      new RepositorioFake([ana]),
      criarHasherFake(),
      criarTokenFake(),
    );

    const erroSenha = (await login
      .executar({ email: ana.email, senha: "errada" })
      .catch((erro: unknown) => erro)) as Error;
    const erroEmail = (await login
      .executar({ email: "ninguem@exemplo.com", senha: "errada" })
      .catch((erro: unknown) => erro)) as Error;

    expect(erroSenha.message).toBe(erroEmail.message);
  });
});
