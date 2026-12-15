import type { Models } from "../../prisma/contract";

import { Cnpj } from "../domain/shared/cnpj";
import { Email } from "../domain/shared/email";
import { Telefone } from "../domain/shared/telefone";
import { Empresa } from "../modules/empresa/domain/empresa.entity";

/**
 * Tipo estrutural mínimo do cliente usado pelo seed.
 *
 * Evita importar `prisma/db.ts` no build do script (o `db.ts` importa o JSON do
 * contrato com atributo de importação, que não compila para CommonJS).
 */
interface TabelaSeed<T> {
  where(filtro: (alvo: any) => any): {
    first(): Promise<T | null>;
  };
  create(dados: any): Promise<unknown>;
}

export interface InstalacaoDatabase {
  orm: {
    public: {
      Empresa: TabelaSeed<Models.public_Empresa>;
      ConfiguracaoSistema: TabelaSeed<Models.public_ConfiguracaoSistema>;
      ConfiguracaoAgendamento: TabelaSeed<Models.public_ConfiguracaoAgendamento>;
      ConfiguracaoRecibo: TabelaSeed<Models.public_ConfiguracaoRecibo>;
      User: TabelaSeed<Models.public_User>;
    };
  };
}

/** Dados mínimos para criar a instalação (vêm de variáveis de ambiente). */
export interface DadosInstalacao {
  razaoSocial: string;
  cnpj: string;
  nomeFantasia?: string;
  email?: string;
  telefone?: string;
  /**
   * Admin inicial. Opcional: a senha chega já transformada em hash (o seed
   * nunca manipula senha em texto puro). Se o e-mail já existir, nada muda.
   */
  admin?: {
    nome?: string;
    email: string;
    senhaHash: string;
  };
}

export interface ResultadoSeed {
  empresaCriada: boolean;
  configuracoesCriadas: string[];
  adminCriado: boolean;
}

/**
 * Cria as linhas singleton que o seed da instalação precisa.
 *
 * É idempotente: se a linha já existir, **não sobrescreve**. A empresa é
 * validada pela entidade do módulo (razão social, CNPJ, UF/CEP) e os contatos
 * opcionais pelos value objects compartilhados. Não cria horários: a lista
 * começa vazia e é configurada pelo `PUT /horarios-funcionamento`.
 */
export async function semearInstalacao(
  db: InstalacaoDatabase,
  dados: DadosInstalacao,
): Promise<ResultadoSeed> {
  const agora = new Date();
  const email = dados.email?.trim()
    ? Email.criar(dados.email).valor
    : null;
  const telefone = dados.telefone?.trim()
    ? Telefone.criar(dados.telefone).valor
    : null;

  const cnpj = Cnpj.criar(dados.cnpj).valor;

  // Valida o admin antes de qualquer escrita: e-mail inválido não pode deixar
  // a instalação meio semeada.
  const admin = dados.admin
    ? {
        nome: dados.admin.nome?.trim() || "Administrador",
        email: Email.criar(dados.admin.email).valor,
        senhaHash: dados.admin.senhaHash?.trim() ?? "",
      }
    : null;

  if (admin && admin.senhaHash.length === 0) {
    throw new Error("O hash da senha do admin é obrigatório.");
  }

  const empresa = new Empresa({
    id: 1,
    razaoSocial: dados.razaoSocial,
    nomeFantasia: dados.nomeFantasia?.trim() || null,
    cnpj,
    inscricaoEstadual: null,
    email,
    telefone,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    cidade: null,
    uf: null,
    cep: null,
    createdAt: agora,
    updatedAt: agora,
  });

  const empresaExistente = await db.orm.public.Empresa.where((alvo) =>
    alvo.id.eq(1),
  ).first();

  let empresaCriada = false;
  if (!empresaExistente) {
    await db.orm.public.Empresa.create({
      id: 1,
      razaoSocial: empresa.razaoSocial,
      nomeFantasia: empresa.nomeFantasia,
      cnpj: empresa.cnpj,
      inscricaoEstadual: null,
      email: empresa.email,
      telefone: empresa.telefone,
      logradouro: null,
      numero: null,
      complemento: null,
      bairro: null,
      cidade: null,
      uf: null,
      cep: null,
    });
    empresaCriada = true;
  }

  const configuracoesCriadas: string[] = [];

  if (
    !(await db.orm.public.ConfiguracaoSistema.where((alvo) =>
      alvo.id.eq(1),
    ).first())
  ) {
    await db.orm.public.ConfiguracaoSistema.create({ id: 1 });
    configuracoesCriadas.push("sistema");
  }

  if (
    !(await db.orm.public.ConfiguracaoAgendamento.where((alvo) =>
      alvo.id.eq(1),
    ).first())
  ) {
    await db.orm.public.ConfiguracaoAgendamento.create({ id: 1 });
    configuracoesCriadas.push("agendamento");
  }

  if (
    !(await db.orm.public.ConfiguracaoRecibo.where((alvo) =>
      alvo.id.eq(1),
    ).first())
  ) {
    await db.orm.public.ConfiguracaoRecibo.create({ id: 1 });
    configuracoesCriadas.push("recibo");
  }

  let adminCriado = false;
  if (admin) {
    const adminExistente = await db.orm.public.User.where((alvo) =>
      alvo.email.eq(admin.email),
    ).first();

    if (!adminExistente) {
      await db.orm.public.User.create({
        email: admin.email,
        name: admin.nome,
        senhaHash: admin.senhaHash,
        papel: "ADMIN",
        ativo: true,
      });
      adminCriado = true;
    }
  }

  return { empresaCriada, configuracoesCriadas, adminCriado };
}
