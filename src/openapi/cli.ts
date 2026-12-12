import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { gerarDocumentoOpenApi } from "./document";

const destino = resolve(process.cwd(), "docs", "openapi.json");

mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, `${JSON.stringify(gerarDocumentoOpenApi(), null, 2)}\n`);

console.log(`OpenAPI gerado em ${destino}`);
