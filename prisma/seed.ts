import { readFileSync } from "node:fs";
import { join } from "node:path";

import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import { semearInstalacao, type DadosInstalacao } from "../src/seed/instalacao";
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

async function main(): Promise<void> {
  const resultado = await semearInstalacao(db, dadosDaEmpresa());

  console.log(
    [
      "Seed concluído.",
      `Empresa: ${resultado.empresaCriada ? "criada" : "já existia"}.`,
      `Configurações criadas: ${
        resultado.configuracoesCriadas.join(", ") || "nenhuma"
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
