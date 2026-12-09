import { config as loadEnv } from 'dotenv';
import { defineConfig as ormConfig, postgres18, postgresDriver } from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

// `override: true` porque este ambiente exporta um `DATABASE_URL` global
// (de outro projeto) no shell; sem o override o `.env` local é ignorado e o
// CLI tentaria migrar o banco errado. O `.env` está no `.gitignore`, então em
// produção não existe arquivo para sobrepor as variáveis da plataforma.
loadEnv({ override: true, quiet: true });

export default definePrismaConfig({
  orm: ormConfig({
    // Contrato modular: um arquivo `.prisma` por domínio em `prisma/contract/`.
    // O provider PSL aceita um glob (verificado nesta versão, rc.42/rc.28);
    // todos os arquivos casados são interpretados como um único contrato e cada
    // um precisa começar com `// use prisma-8`.
    contract: {
      path: './prisma/contract/*.prisma',
      requiredCapabilities: [...postgres18, ...postgresDriver],
    },
    // Sem `output`, o emit derivaria `prisma/contract/contract.json` (diretório
    // do glob). Fixamos o destino para manter os artefatos ao lado de `db.ts`,
    // que os importa por caminho relativo.
    output: './prisma',
    db: {
      connection: process.env['DATABASE_URL']!,
    },
  }),
});
