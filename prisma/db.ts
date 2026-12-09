import { config as loadEnv } from 'dotenv';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

// Mesmo motivo do `prisma.config.ts`: este shell exporta um `DATABASE_URL`
// global de outro projeto e o dotenv, por padrão, não sobrescreve variável já
// definida. O `.env` é local (está no `.gitignore`); em produção não há
// arquivo para sobrepor o que a plataforma injeta.
loadEnv({ override: true, quiet: true });

export const contract = contractFromJson<Contract>(contractJson);

export const db = postgres({
  contract,
  url: process.env['DATABASE_URL']!,
});
