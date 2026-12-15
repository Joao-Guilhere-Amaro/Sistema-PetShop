import express, { type Express, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';

import openapiDocument from '../docs/openapi.json' with { type: 'json' };
import { API_PREFIX } from './config/api';
import {
  autenticar,
  resolvedorIndisponivel,
  type ResolvedorDePrincipal,
} from './modules/auth';
import { criarModuloAnimais, tratarErrosDeAnimais } from './modules/animais';
import { criarModuloClientes, tratarErrosDeCliente } from './modules/clientes';
import {
  criarModuloEmpresaConfiguracoes,
  tratarErrosDeEmpresaConfiguracoes,
} from './modules/empresa-configuracoes';
import { criarModuloServicos, tratarErrosDeServicos } from './modules/servicos';

/** Dependências externas da aplicação; os testes injetam um resolvedor falso. */
export interface OpcoesDaAplicacao {
  readonly resolvedorDePrincipal: ResolvedorDePrincipal;
}

/**
 * Monta a aplicação Express.
 *
 * A autenticação é montada uma única vez em `${API_PREFIX}`: daí para dentro
 * cada rota decide autorização com `autorizar(recurso, ação)`. `/` e `/docs`
 * continuam públicos.
 */
export function criarApp({
  resolvedorDePrincipal,
}: OpcoesDaAplicacao): Express {
  const app: Express = express();

  app.use(express.json());

  app.get('/', (req: Request, res: Response) => {
    res.send('Hello World!');
  });

  // Swagger UI só em desenvolvimento/homologação; produção não expõe /docs.
  if (process.env.NODE_ENV !== 'production') {
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));
  }

  // Toda a API versionada exige credencial; sem token → 401 `NAO_AUTENTICADO`.
  app.use(`${API_PREFIX}`, autenticar(resolvedorDePrincipal));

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
 * Aplicação do processo.
 *
 * Até o módulo de login existir, o resolvedor padrão nega toda credencial —
 * qualquer chamada à API responde 401. O composition root do login deve
 * trocar `resolvedorIndisponivel` pelo validador de token real.
 */
const app = criarApp({ resolvedorDePrincipal: resolvedorIndisponivel });

// Em teste a aplicação é importada para exercitar as rotas completas; o
// `listen` só acontece quando o processo roda a aplicação.
if (process.env.NODE_ENV !== 'test' && process.env.VITEST === undefined) {
  const port = 3000;
  app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
  });
}

export { app };
