import { randomBytes } from 'node:crypto';

import express, { type Express, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';

import openapiDocument from '../docs/openapi.json' with { type: 'json' };
import { API_PREFIX } from './config/api';
import {
  autenticar,
  criarModuloDeAutenticacao,
  tratarErrosDeAutenticacao,
  type ModuloDeAutenticacao,
} from './modules/auth';
import { criarModuloAnimais, tratarErrosDeAnimais } from './modules/animais';
import { criarModuloClientes, tratarErrosDeCliente } from './modules/clientes';
import {
  criarModuloEmpresaConfiguracoes,
  tratarErrosDeEmpresaConfiguracoes,
} from './modules/empresa-configuracoes';
import { criarModuloServicos, tratarErrosDeServicos } from './modules/servicos';

/** Dependências externas da aplicação; os testes injetam um módulo falso. */
export interface OpcoesDaAplicacao {
  readonly autenticacao: ModuloDeAutenticacao;
}

/**
 * Monta a aplicação Express.
 *
 * `/auth/login` é montado antes de `autenticar` (única rota pública da API);
 * as demais rotas de `${API_PREFIX}` exigem Bearer token. `/` e `/docs`
 * continuam públicos.
 */
export function criarApp({ autenticacao }: OpcoesDaAplicacao): Express {
  const app: Express = express();

  app.use(express.json());

  app.get('/', (req: Request, res: Response) => {
    res.send('Hello World!');
  });

  // Swagger UI só em desenvolvimento/homologação; produção não expõe /docs.
  if (process.env.NODE_ENV !== 'production') {
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));
  }

  // Login público: precisa vir antes do middleware de autenticação.
  app.use(
    `${API_PREFIX}/auth`,
    autenticacao.router,
    tratarErrosDeAutenticacao,
  );

  // Toda a API versionada exige credencial; sem token → 401 `NAO_AUTENTICADO`.
  app.use(`${API_PREFIX}`, autenticar(autenticacao.resolvedorDePrincipal));

  const clientes = criarModuloClientes();
  const animais = criarModuloAnimais();
  const servicos = criarModuloServicos();
  const empresaConfiguracoes = criarModuloEmpresaConfiguracoes();

  // A rota aninhada de animais do cliente vem antes do router de Clientes.
  app.use(`${API_PREFIX}/animais`, animais.router, tratarErrosDeAnimais);
  app.use(
    `${API_PREFIX}/clientes/:id/animais`,
    animais.routerClientes,
    tratarErrosDeAnimais,
  );
  // O middleware de Serviços fica escopado neste prefixo: erros de Clientes e
  // Animais continuam sendo tratados pelos handlers deles.
  app.use(`${API_PREFIX}/servicos`, servicos.router, tratarErrosDeServicos);

  // Empresa e configurações: um router por prefixo, com o mesmo mapeador de erro.
  app.use(
    `${API_PREFIX}/empresa`,
    empresaConfiguracoes.routerEmpresa,
    tratarErrosDeEmpresaConfiguracoes,
  );
  app.use(
    `${API_PREFIX}/configuracoes`,
    empresaConfiguracoes.routerConfiguracoes,
    tratarErrosDeEmpresaConfiguracoes,
  );
  app.use(
    `${API_PREFIX}/horarios-funcionamento`,
    empresaConfiguracoes.routerHorarios,
    tratarErrosDeEmpresaConfiguracoes,
  );

  app.use(`${API_PREFIX}/clientes`, clientes.router, tratarErrosDeCliente);

  return app;
}

/**
 * Segredo HMAC do token.
 *
 * Em produção a ausência é erro de configuração; fora dela, gera um segredo
 * efêmero com aviso (tokens deixam de valer ao reiniciar o processo).
 */
function segredoDoToken(): string {
  const segredo = process.env.AUTH_TOKEN_SEGREDO?.trim();
  if (segredo) return segredo;

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Defina AUTH_TOKEN_SEGREDO (mínimo de 32 caracteres) para emitir tokens.',
    );
  }

  console.warn(
    '[auth] AUTH_TOKEN_SEGREDO ausente; usando segredo efêmero (tokens invalidam ao reiniciar).',
  );
  return randomBytes(32).toString('hex');
}

function ttlDoToken(): number | undefined {
  const bruto = process.env.AUTH_TOKEN_TTL_SEGUNDOS?.trim();
  if (!bruto) return undefined;

  const valor = Number(bruto);
  if (!Number.isInteger(valor) || valor <= 0) {
    throw new Error('AUTH_TOKEN_TTL_SEGUNDOS deve ser um inteiro positivo.');
  }
  return valor;
}

/**
 * Aplicação do processo.
 *
 * O composition root monta o módulo real (scrypt + HMAC + Prisma). Os testes
 * usam `criarApp` com um módulo injetado e não passam por esta configuração.
 */
const app = criarApp({
  autenticacao: criarModuloDeAutenticacao({
    segredo: segredoDoToken(),
    ttlSegundos: ttlDoToken(),
  }),
});

// Em teste a aplicação é importada para exercitar as rotas completas; o
// `listen` só acontece quando o processo roda a aplicação.
if (process.env.NODE_ENV !== 'test' && process.env.VITEST === undefined) {
  const port = 3000;
  app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
  });
}

export { app };
