import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { contract } from "../../../prisma/db";
import { CnpjInvalidoError, EmailInvalidoError } from "../../domain/shared/errors";
import type { EmpresaConfiguracoesDatabase } from "../../modules/empresa-configuracoes/infra/database";
import { semearInstalacao, type InstalacaoDatabase } from "../instalacao";

loadEnv({ override: true, quiet: true });

function validarBancoDeTeste(): string {
  const url = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("TEST_DATABASE_URL ausente; abortando a integração.");
  }
  if (url === dev) {
    throw new Error(
      "TEST_DATABASE_URL não pode ser igual a DATABASE_URL; abortando a integração.",
    );
  }

  const nome = new URL(url).pathname.replace(/^\//, "");
  if (!nome.endsWith("_test")) {
    throw new Error(
      `Banco de teste inválido (${nome}); o nome precisa terminar em _test.`,
    );
  }

  return url;
}

const testDb = postgres({
  contract,
  url: validarBancoDeTeste(),
}) as EmpresaConfiguracoesDatabase;

async function limparTudo(): Promise<void> {
  await testDb.orm.public.User.where((usuario) => usuario.id.gt(0)).deleteAll();
  await testDb.orm.public.HorarioFuncionamento.where((horario) =>
    horario.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.ConfiguracaoRecibo.where((configuracao) =>
    configuracao.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.ConfiguracaoAgendamento.where((configuracao) =>
    configuracao.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.ConfiguracaoSistema.where((configuracao) =>
    configuracao.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.Empresa.where((empresa) =>
    empresa.id.gt(0),
  ).deleteAll();
}

beforeEach(async () => {
  await limparTudo();
});

afterAll(async () => {
  await limparTudo();
  await testDb.close();
});

describe("semearInstalacao", () => {
  it("cria empresa e os três singletons e é idempotente", async () => {
    const dados = {
      razaoSocial: "  PetManager Serviços Ltda  ",
      cnpj: "11222333000181",
      nomeFantasia: "  PetManager  ",
      email: "  CONTATO@EXEMPLO.COM  ",
      telefone: "82999990000",
    };

    const primeira = await semearInstalacao(testDb as unknown as InstalacaoDatabase, dados);
    expect(primeira).toEqual({
      empresaCriada: true,
      configuracoesCriadas: ["sistema", "agendamento", "recibo"],
      adminCriado: false,
    });

    const empresa = await testDb.orm.public.Empresa.where((alvo) =>
      alvo.id.eq(1),
    ).first();
    expect(empresa?.razaoSocial).toBe("PetManager Serviços Ltda");
    expect(empresa?.cnpj).toBe("11222333000181");
    expect(empresa?.email).toBe("contato@exemplo.com");
    expect(empresa?.nomeFantasia).toBe("PetManager");

    expect(
      await testDb.orm.public.ConfiguracaoSistema.where((alvo) =>
        alvo.id.eq(1),
      ).first(),
    ).not.toBeNull();
    expect(
      await testDb.orm.public.ConfiguracaoAgendamento.where((alvo) =>
        alvo.id.eq(1),
      ).first(),
    ).not.toBeNull();
    expect(
      await testDb.orm.public.ConfiguracaoRecibo.where((alvo) =>
        alvo.id.eq(1),
      ).first(),
    ).not.toBeNull();

    const segunda = await semearInstalacao(testDb as unknown as InstalacaoDatabase, dados);
    expect(segunda).toEqual({
      empresaCriada: false,
      configuracoesCriadas: [],
      adminCriado: false,
    });

    const totalEmpresas = await testDb.orm.public.Empresa.where((alvo) =>
      alvo.id.gt(0),
    ).aggregate((agregado) => ({ total: agregado.count() }));
    expect(totalEmpresas.total).toBe(1);
  });

  it("aceita contatos opcionais ausentes e grava null", async () => {
    await semearInstalacao(testDb as unknown as InstalacaoDatabase, {
      razaoSocial: "PetManager",
      cnpj: "11222333000181",
    });

    const empresa = await testDb.orm.public.Empresa.where((alvo) =>
      alvo.id.eq(1),
    ).first();
    expect(empresa?.nomeFantasia).toBeNull();
    expect(empresa?.email).toBeNull();
    expect(empresa?.telefone).toBeNull();
  });

  it("falha antes de gravar quando o CNPJ é inválido", async () => {
    await expect(
      semearInstalacao(testDb, {
        razaoSocial: "PetManager",
        cnpj: "11222333000199",
      }),
    ).rejects.toBeInstanceOf(CnpjInvalidoError);

    expect(
      await testDb.orm.public.Empresa.where((alvo) => alvo.id.gt(0)).first(),
    ).toBeNull();
  });

  it("cria o admin inicial uma única vez, com hash e papel ADMIN", async () => {
    const senhaHash =
      "scrypt$16384$8$1$c2FsdGUtZGUtdGVzdGU$ZGVyaXZhZGEtZGUtc2VuaGEtZGUtdGVzdGU";
    const dados = {
      razaoSocial: "PetManager",
      cnpj: "11222333000181",
      admin: {
        nome: "  Ana Admin  ",
        email: "  ADMIN@EXEMPLO.COM  ",
        senhaHash,
      },
    };

    const primeira = await semearInstalacao(
      testDb as unknown as InstalacaoDatabase,
      dados,
    );
    expect(primeira.adminCriado).toBe(true);

    const admin = await testDb.orm.public.User.where((usuario) =>
      usuario.email.eq("admin@exemplo.com"),
    ).first();
    expect(admin?.name).toBe("Ana Admin");
    expect(admin?.papel).toBe("ADMIN");
    expect(admin?.ativo).toBe(true);
    expect(admin?.senhaHash).toBe(senhaHash);

    const segunda = await semearInstalacao(
      testDb as unknown as InstalacaoDatabase,
      dados,
    );
    expect(segunda.adminCriado).toBe(false);

    const total = await testDb.orm.public.User.where((usuario) =>
      usuario.email.eq("admin@exemplo.com"),
    ).aggregate((agregado) => ({ total: agregado.count() }));
    expect(total.total).toBe(1);
  });

  it("falha antes de gravar quando o e-mail do admin é inválido", async () => {
    await expect(
      semearInstalacao(testDb as unknown as InstalacaoDatabase, {
        razaoSocial: "PetManager",
        cnpj: "11222333000181",
        admin: { email: "invalido", senhaHash: "scrypt$x" },
      }),
    ).rejects.toBeInstanceOf(EmailInvalidoError);

    expect(
      await testDb.orm.public.Empresa.where((alvo) => alvo.id.gt(0)).first(),
    ).toBeNull();
    expect(
      await testDb.orm.public.User.where((alvo) => alvo.id.gt(0)).first(),
    ).toBeNull();
  });
});
