import { readFileSync } from "node:fs";
import { join } from "node:path";

import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import { semearInstalacao, type DadosInstalacao } from "../src/seed/instalacao";
import { ScryptHasher } from "../src/modules/auth/infra/hasher-scrypt";
import type { Contract } from "./contract.d";

// `prisma/db.ts` também carrega o `.env`; o seed evita importá-lo no build do
// script (ver `src/seed/instalacao.ts`) e carrega as variáveis aqui.
loadEnv({ override: true, quiet: true });

const url = process.env["DATABASE_URL"];
if (!url) {
  throw new Error("Defina a variável DATABASE_URL para rodar o seed.");
}

const contract = contractFromJson<Contract>(
  JSON.parse(readFileSync(join(__dirname, "contract.json"), "utf8")),
);
const db = postgres({ contract, url });

/** Variável obrigatória do seed; a mensagem não repete o valor (privacidade). */
function exigir(nome: string): string {
  const valor = process.env[nome]?.trim();
  if (!valor) throw new Error(`Defina a variável ${nome} para rodar o seed.`);
  return valor;
}

function dadosDaEmpresa(): DadosInstalacao {
  return {
    razaoSocial: exigir("EMPRESA_RAZAO_SOCIAL"),
    cnpj: exigir("EMPRESA_CNPJ"),
    nomeFantasia: process.env["EMPRESA_NOME_FANTASIA"],
    email: process.env["EMPRESA_EMAIL"],
    telefone: process.env["EMPRESA_TELEFONE"],
  };
}

/**
 * Admin inicial opcional.
 *
 * Só existe quando `ADMIN_EMAIL` e `ADMIN_SENHA` são definidas juntas; a senha
 * é transformada em hash aqui e nunca é impressa nem persistida em texto puro.
 */
async function dadosDoAdmin(): Promise<DadosInstalacao["admin"]> {
  const email = process.env["ADMIN_EMAIL"]?.trim();
  const senha = process.env["ADMIN_SENHA"];

  if (!email && !senha) return undefined;
  if (!email || !senha) {
    throw new Error("Defina ADMIN_EMAIL e ADMIN_SENHA juntos (ou nenhum).");
  }
  if (senha.length < 8) {
    throw new Error("ADMIN_SENHA deve ter ao menos 8 caracteres.");
  }

  return {
    nome: process.env["ADMIN_NOME"]?.trim() || "Administrador",
    email,
    senhaHash: await new ScryptHasher().gerarHash(senha),
  };
}

async function main(): Promise<void> {
  const admin = await dadosDoAdmin();
  const resultado = await semearInstalacao(db, {
    ...dadosDaEmpresa(),
    ...(admin ? { admin } : {}),
  });

  console.log(
    [
      "Seed concluído.",
      `Empresa: ${resultado.empresaCriada ? "criada" : "já existia"}.`,
      `Configurações criadas: ${
        resultado.configuracoesCriadas.join(", ") || "nenhuma"
      }.`,
      `Admin: ${
        !admin ? "não configurado" : resultado.adminCriado ? "criado" : "já existia"
      }.`,
    ].join(" "),
  );
}

main()
  .catch((erro: unknown) => {
    const mensagem =
      erro instanceof Error ? erro.message : "erro desconhecido no seed";
    console.error(`Seed falhou: ${mensagem}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
