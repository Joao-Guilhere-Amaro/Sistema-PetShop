import express, { type Express, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';

import openapiDocument from '../docs/openapi.json' with { type: 'json' };
import { lerConfiguracaoDeAutenticacao } from './config/autenticacao';
import { API_PREFIX } from './config/api';
import { lerConfiguracaoDoLimitadorDeLogin } from './config/limitador-de-login';
import { lerTrustProxy, type TrustProxy } from './config/proxy';
import {
  autenticar,
  criarLimitadorEmMemoria,
  criarModuloDeAutenticacao,
  tratarErrosDeAutenticacao,
  type ModuloDeAutenticacao,
} from './modules/auth';
import { criarModuloAnimais, tratarErrosDeAnimais } from './modules/animais';
import {
  criarModuloAgendamentos,
  tratarErrosDeAgendamento,
} from './modules/agendamentos';
import { criarModuloClientes, tratarErrosDeCliente } from './modules/clientes';
import { criarModuloCompras, tratarErrosDeCompra } from './modules/compras';
import {
  criarModuloFuncionarios,
  tratarErrosDeFuncionario,
} from './modules/funcionarios';
import {
  criarModuloEmpresaConfiguracoes,
  tratarErrosDeEmpresaConfiguracoes,
} from './modules/empresa-configuracoes';
import { criarModuloServicos, tratarErrosDeServicos } from './modules/servicos';
import { criarModuloUsuarios, tratarErrosDeUsuario } from './modules/usuarios';
import {
  criarModuloFornecedores,
  tratarErrosDeFornecedor,
} from './modules/produtos/fornecedores';
import {
  criarModuloCategoriasProdutos,
  criarModuloProdutos,
  tratarErrosDeCategoriaProduto,
  tratarErrosDeProduto,
} from './modules/produtos';

/** Dependências externas da aplicação; os testes injetam um módulo falso. */
export interface OpcoesDaAplicacao {
  readonly autenticacao: ModuloDeAutenticacao;
  /**
   * `trust proxy` do Express (header `X-Forwarded-For`). Padrão `false`, que
   * é o valor seguro sem proxy: o IP vem do socket.
   */
  readonly trustProxy?: TrustProxy;
}

/**
 * Monta a aplicação Express.
 *
 * `/auth/login` é montado antes de `autenticar` (única rota pública da API);
 * as demais rotas de `${API_PREFIX}` exigem Bearer token. `/` e `/docs`
 * continuam públicos.
 */
export function criarApp({
  autenticacao,
  trustProxy = false,
}: OpcoesDaAplicacao): Express {
  const app: Express = express();

  // Precisa vir antes de qualquer leitura de `req.ip` (limitador de login).
  app.set('trust proxy', trustProxy);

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
  const funcionarios = criarModuloFuncionarios();
  const usuarios = criarModuloUsuarios();
  const animais = criarModuloAnimais();
  const servicos = criarModuloServicos();
  const empresaConfiguracoes = criarModuloEmpresaConfiguracoes();
  const fornecedores = criarModuloFornecedores();
  const categoriasProdutos = criarModuloCategoriasProdutos();
  const produtos = criarModuloProdutos();
  const agendamentos = criarModuloAgendamentos();
  const compras = criarModuloCompras();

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

  app.use(
    `${API_PREFIX}/funcionarios`,
    funcionarios.router,
    tratarErrosDeFuncionario,
  );

  app.use(`${API_PREFIX}/usuarios`, usuarios.router, tratarErrosDeUsuario);

  app.use(
    `${API_PREFIX}/fornecedores`,
    fornecedores.router,
    tratarErrosDeFornecedor,
  );

  app.use(
    `${API_PREFIX}/categorias-produtos`,
    categoriasProdutos.router,
    tratarErrosDeCategoriaProduto,
  );

  app.use(
    `${API_PREFIX}/produtos`,
    produtos.router,
    tratarErrosDeProduto,
  );

  app.use(
    `${API_PREFIX}/agendamentos`,
    agendamentos.router,
    tratarErrosDeAgendamento,
  );
  app.use(
    `${API_PREFIX}/bloqueios-agenda`,
    agendamentos.routerBloqueios,
    tratarErrosDeAgendamento,
  );

  app.use(
    `${API_PREFIX}/compras`,
    compras.router,
    tratarErrosDeCompra,
  );

  return app;
}

/**
 * Autenticação do processo.
 *
 * `lerConfiguracaoDeAutenticacao` falha na importação (antes do `listen`)
 * quando `AUTH_TOKEN_SEGREDO` está ausente ou tem menos de 32 caracteres, de
 * modo que um deploy sem segredo válido não sobe.
 */
function criarAutenticacaoPadrao(): ModuloDeAutenticacao {
  const { segredo, ttlSegundos } = lerConfiguracaoDeAutenticacao();
  const limitador = criarLimitadorEmMemoria(
    lerConfiguracaoDoLimitadorDeLogin(),
  );

  return criarModuloDeAutenticacao({ segredo, ttlSegundos, limitador });
}

/**
 * Aplicação do processo.
 *
 * O composition root monta o módulo real (scrypt + HMAC + Prisma). Os testes
 * usam `criarApp` com um módulo injetado e não passam por esta configuração.
 */
const app = criarApp({
  autenticacao: criarAutenticacaoPadrao(),
  trustProxy: lerTrustProxy(),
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
