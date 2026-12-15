import { beforeEach, describe, expect, it } from "vitest";

import { AGORA } from "../../../../domain/__tests__/tempo";
import type { Clock } from "../../../../domain/shared/clock";
import {
  EmailInvalidoError,
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { PapelInvalidoError } from "../../../../domain/usuario/errors";
import {
  AutoAlteracaoNaoPermitidaError,
  FuncionarioJaVinculadoError,
  SemPermissaoError,
  UltimoAdminError,
  type HasherDeSenha,
  type Principal,
} from "../../../auth";
import {
  EmailDuplicadoError,
  FuncionarioDoVinculoNaoEncontradoError,
  SenhaFracaError,
  UsuarioNaoEncontradoError,
} from "../../domain/errors";
import type { CriarUsuarioInput } from "../dto/usuario.dto";
import { UsuarioRepositorioEmMemoria } from "./usuario-repositorio-em-memoria";
import {
  AlterarPapelUsuario,
  AlterarStatusUsuario,
  AtualizarUsuario,
  BuscarUsuario,
  CriarUsuario,
  ListarUsuarios,
} from "../use-cases";

const SENHA = "senha-segura-1";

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

class HasherFake implements HasherDeSenha {
  readonly senhas: string[] = [];

  async gerarHash(senha: string): Promise<string> {
    this.senhas.push(senha);
    return `scrypt$fake$${senha}`;
  }

  async verificarSenha(): Promise<boolean> {
    return false;
  }
}

const ADMIN: Principal = { usuarioId: 99, papel: "ADMIN" };
const GERENTE: Principal = { usuarioId: 98, papel: "GERENTE" };

describe("Usuários — use cases", () => {
  let repositorio: UsuarioRepositorioEmMemoria;
  let hasher: HasherFake;
  let criar: CriarUsuario;
  let buscar: BuscarUsuario;
  let listar: ListarUsuarios;
  let atualizar: AtualizarUsuario;
  let alterarStatus: AlterarStatusUsuario;
  let alterarPapel: AlterarPapelUsuario;

  const minimo: CriarUsuarioInput = {
    nome: "Ana Paula Ribeiro",
    email: "ana@petmanager.local",
    senha: SENHA,
    papel: "ATENDENTE",
  };

  async function criarUsuario(
    overrides: Partial<CriarUsuarioInput> = {},
    ator: Principal = ADMIN,
  ) {
    return criar.executar({ ...minimo, ...overrides }, ator);
  }

  beforeEach(() => {
    repositorio = new UsuarioRepositorioEmMemoria(
      new RelogioSequencial(AGORA),
    );
    hasher = new HasherFake();
    criar = new CriarUsuario(repositorio, hasher);
    buscar = new BuscarUsuario(repositorio);
    listar = new ListarUsuarios(repositorio);
    atualizar = new AtualizarUsuario(repositorio);
    alterarStatus = new AlterarStatusUsuario(repositorio);
    alterarPapel = new AlterarPapelUsuario(repositorio);
  });

  describe("CriarUsuario", () => {
    it("cria ativo, sem funcionário e com e-mail normalizado", async () => {
      const saida = await criarUsuario({
        email: "  ANA@PetManager.Local ",
      });

      expect(saida).toMatchObject({
        id: 1,
        nome: "Ana Paula Ribeiro",
        email: "ana@petmanager.local",
        papel: "ATENDENTE",
        ativo: true,
        possuiFuncionario: false,
      });
      expect(saida.createdAt).toBe(AGORA.toISOString());
      expect(saida.updatedAt).toBe(AGORA.toISOString());
    });

    it("grava apenas o hash e nunca devolve senha/hash", async () => {
      const saida = await criarUsuario();

      expect(hasher.senhas).toEqual([SENHA]);
      expect((await repositorio.buscarPorId(saida.id))?.usuario.senhaHash).toBe(
        `scrypt$fake$${SENHA}`,
      );
      expect(saida).not.toHaveProperty("senha");
      expect(saida).not.toHaveProperty("senhaHash");
      expect(JSON.stringify(saida)).not.toContain("scrypt$fake$");
    });

    it("aplica a matriz: GERENTE não cria ADMIN, mas cria operacional", async () => {
      await expect(
        criarUsuario({ papel: "ADMIN" }, GERENTE),
      ).rejects.toBeInstanceOf(SemPermissaoError);

      const tosador = await criarUsuario({ papel: "TOSADOR" }, GERENTE);
      expect(tosador.papel).toBe("TOSADOR");
    });

    it("aplica a matriz: ATENDENTE não cria ninguém", async () => {
      await expect(
        criarUsuario({}, { usuarioId: 97, papel: "ATENDENTE" }),
      ).rejects.toBeInstanceOf(SemPermissaoError);
    });

    it("recusa senha fora de 10..128", async () => {
      await expect(
        criarUsuario({ senha: "a".repeat(9) }),
      ).rejects.toBeInstanceOf(SenhaFracaError);

      await expect(
        criarUsuario({ senha: "a".repeat(129) }),
      ).rejects.toBeInstanceOf(SenhaFracaError);
    });

    it("recusa e-mail inválido e duplicado sem diferenciar caixa", async () => {
      await expect(
        criarUsuario({ email: "sem-arroba" }),
      ).rejects.toBeInstanceOf(EmailInvalidoError);

      await criarUsuario();
      await expect(
        criarUsuario({ email: "ANA@PETMANAGER.LOCAL" }),
      ).rejects.toBeInstanceOf(EmailDuplicadoError);
    });

    it("recusa nome curto e papel fora do enum", async () => {
      await expect(criarUsuario({ nome: "A" })).rejects.toBeInstanceOf(
        NomeInvalidoError,
      );

      await expect(
        criarUsuario({ papel: "SUPER" as unknown as "ADMIN" }),
      ).rejects.toBeInstanceOf(PapelInvalidoError);
    });

    it("vincula um funcionário livre e recusa vínculo repetido", async () => {
      repositorio.registrarFuncionario(10);

      const primeiro = await criarUsuario({ funcionarioId: 10 });
      expect(primeiro.possuiFuncionario).toBe(true);

      await expect(
        criarUsuario({
          email: "outra@petmanager.local",
          funcionarioId: 10,
        }),
      ).rejects.toBeInstanceOf(FuncionarioJaVinculadoError);
    });

    it("recusa funcionário inexistente", async () => {
      await expect(
        criarUsuario({ funcionarioId: 404 }),
      ).rejects.toBeInstanceOf(FuncionarioDoVinculoNaoEncontradoError);
    });
  });

  describe("BuscarUsuario", () => {
    it("encontra pelo id e falha quando não existe", async () => {
      const criado = await criarUsuario();

      expect((await buscar.executar(criado.id)).email).toBe(
        "ana@petmanager.local",
      );
      await expect(buscar.executar(404)).rejects.toBeInstanceOf(
        UsuarioNaoEncontradoError,
      );
    });

    it("rejeita id inválido", async () => {
      await expect(buscar.executar(0)).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("ListarUsuarios", () => {
    beforeEach(async () => {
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
      await alterarStatus.executar(carla.id, { ativo: false }, ADMIN);
    });

    it("aplica os padrões e ordena por nome", async () => {
      const saida = await listar.executar();

      expect(saida.itens.map((usuario) => usuario.nome)).toEqual([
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

    it("filtra por papel, situação e busca", async () => {
      expect((await listar.executar({ papel: "TOSADOR" })).meta.total).toBe(1);
      expect((await listar.executar({ ativo: false })).meta.total).toBe(1);
      expect((await listar.executar({ busca: "bru" })).meta.total).toBe(1);
      expect(
        (await listar.executar({ busca: "petmanager.local" })).meta.total,
      ).toBe(3);
    });

    it("pagina e ordena por e-mail", async () => {
      const primeira = await listar.executar({ limit: 2 });
      expect(primeira.itens).toHaveLength(2);
      expect(primeira.meta.totalPages).toBe(2);

      const segunda = await listar.executar({ limit: 2, page: 2 });
      expect(segunda.itens.map((usuario) => usuario.nome)).toEqual(["Carla"]);

      const decrescente = await listar.executar({
        ordenarPor: "email",
        ordem: "desc",
      });
      expect(decrescente.itens.map((usuario) => usuario.email)).toEqual([
        "carla@petmanager.local",
        "bruno@petmanager.local",
        "ana@petmanager.local",
      ]);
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
  });

  describe("AtualizarUsuario", () => {
    it("atualiza nome/e-mail e altera updatedAt", async () => {
      const criado = await criarUsuario();

      const saida = await atualizar.executar(
        criado.id,
        { nome: "Ana Lima", email: "ANA.LIMA@PetManager.Local" },
        ADMIN,
      );

      expect(saida.nome).toBe("Ana Lima");
      expect(saida.email).toBe("ana.lima@petmanager.local");
      expect(saida.updatedAt).not.toBe(criado.updatedAt);
    });

    it("recusa corpo vazio, e-mail inválido e e-mail duplicado", async () => {
      const criado = await criarUsuario();
      await criarUsuario({ email: "bruno@petmanager.local", nome: "Bruno" });

      await expect(
        atualizar.executar(criado.id, {}, ADMIN),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        atualizar.executar(criado.id, { email: "x" }, ADMIN),
      ).rejects.toBeInstanceOf(EmailInvalidoError);
      await expect(
        atualizar.executar(
          criado.id,
          { email: "BRUNO@petmanager.local" },
          ADMIN,
        ),
      ).rejects.toBeInstanceOf(EmailDuplicadoError);
    });

    it("permite autoedição de ADMIN, mas GERENTE não edita ADMIN", async () => {
      const admin = await criarUsuario({ papel: "ADMIN" });

      await expect(
        atualizar.executar(
          admin.id,
          { nome: "Admin Renomeado" },
          { usuarioId: admin.id, papel: "ADMIN" },
        ),
      ).resolves.toMatchObject({ nome: "Admin Renomeado" });

      await expect(
        atualizar.executar(admin.id, { nome: "Outro" }, GERENTE),
      ).rejects.toBeInstanceOf(SemPermissaoError);
    });

    it("falha quando não existe", async () => {
      await expect(
        atualizar.executar(404, { nome: "Ninguém" }, ADMIN),
      ).rejects.toBeInstanceOf(UsuarioNaoEncontradoError);
    });
  });

  describe("AlterarPapelUsuario", () => {
    it("ADMIN promove; GERENTE só atribui papéis operacionais", async () => {
      const usuario = await criarUsuario();

      const promovido = await alterarPapel.executar(
        usuario.id,
        { papel: "GERENTE" },
        ADMIN,
      );
      expect(promovido.papel).toBe("GERENTE");

      const tosador = await criarUsuario({
        nome: "Bruno",
        email: "bruno@petmanager.local",
      });
      await expect(
        alterarPapel.executar(tosador.id, { papel: "TOSADOR" }, GERENTE),
      ).resolves.toMatchObject({ papel: "TOSADOR" });

      await expect(
        alterarPapel.executar(tosador.id, { papel: "GERENTE" }, GERENTE),
      ).rejects.toBeInstanceOf(SemPermissaoError);
    });

    it("impede alterar o próprio papel", async () => {
      const usuario = await criarUsuario({ papel: "ADMIN" });

      await expect(
        alterarPapel.executar(
          usuario.id,
          { papel: "GERENTE" },
          { usuarioId: usuario.id, papel: "ADMIN" },
        ),
      ).rejects.toBeInstanceOf(AutoAlteracaoNaoPermitidaError);
    });

    it("impede rebaixar o último ADMIN ativo", async () => {
      const admin = await criarUsuario({ papel: "ADMIN" });

      await expect(
        alterarPapel.executar(admin.id, { papel: "GERENTE" }, ADMIN),
      ).rejects.toBeInstanceOf(UltimoAdminError);
    });

    it("repetir o papel atual é no-op", async () => {
      const usuario = await criarUsuario();
      const antes = await buscar.executar(usuario.id);

      const depois = await alterarPapel.executar(
        usuario.id,
        { papel: "ATENDENTE" },
        ADMIN,
      );

      expect(depois.updatedAt).toBe(antes.updatedAt);
    });

    it("falha quando não existe", async () => {
      await expect(
        alterarPapel.executar(404, { papel: "GERENTE" }, ADMIN),
      ).rejects.toBeInstanceOf(UsuarioNaoEncontradoError);
    });
  });

  describe("AlterarStatusUsuario", () => {
    it("desativa e reativa", async () => {
      const usuario = await criarUsuario();

      const desativado = await alterarStatus.executar(
        usuario.id,
        { ativo: false },
        ADMIN,
      );
      expect(desativado.ativo).toBe(false);
      expect(desativado.updatedAt).not.toBe(usuario.updatedAt);

      const reativado = await alterarStatus.executar(
        usuario.id,
        { ativo: true },
        ADMIN,
      );
      expect(reativado.ativo).toBe(true);
    });

    it("é idempotente ao repetir o estado atual", async () => {
      const usuario = await criarUsuario();

      const primeiro = await alterarStatus.executar(
        usuario.id,
        { ativo: true },
        ADMIN,
      );
      const segundo = await alterarStatus.executar(
        usuario.id,
        { ativo: true },
        ADMIN,
      );

      expect(segundo.updatedAt).toBe(primeiro.updatedAt);
      expect(segundo.updatedAt).toBe(usuario.updatedAt);
    });

    it("impede desativar a si mesmo, mas permite reativar a si mesmo", async () => {
      const admin = await criarUsuario({ papel: "ADMIN" });
      await criarUsuario({
        nome: "Outro Admin",
        email: "outro.admin@petmanager.local",
        papel: "ADMIN",
      });
      const comoEleMesmo: Principal = {
        usuarioId: admin.id,
        papel: "ADMIN",
      };

      await expect(
        alterarStatus.executar(admin.id, { ativo: false }, comoEleMesmo),
      ).rejects.toBeInstanceOf(AutoAlteracaoNaoPermitidaError);

      await alterarStatus.executar(admin.id, { ativo: false }, ADMIN);
      await expect(
        alterarStatus.executar(admin.id, { ativo: true }, comoEleMesmo),
      ).resolves.toMatchObject({ ativo: true });
    });

    it("GERENTE não desativa ADMIN; último ADMIN ativo responde 409", async () => {
      const admin = await criarUsuario({ papel: "ADMIN" });

      await expect(
        alterarStatus.executar(admin.id, { ativo: false }, GERENTE),
      ).rejects.toBeInstanceOf(SemPermissaoError);

      await expect(
        alterarStatus.executar(admin.id, { ativo: false }, ADMIN),
      ).rejects.toBeInstanceOf(UltimoAdminError);
    });

    it("falha quando não existe e rejeita ativo não booleano", async () => {
      const usuario = await criarUsuario();

      await expect(
        alterarStatus.executar(404, { ativo: false }, ADMIN),
      ).rejects.toBeInstanceOf(UsuarioNaoEncontradoError);

      await expect(
        alterarStatus.executar(
          usuario.id,
          { ativo: null as unknown as boolean },
          ADMIN,
        ),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });
});
