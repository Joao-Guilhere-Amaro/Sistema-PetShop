import express, { type Express, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';

import openapiDocument from '../docs/openapi.json' with { type: 'json' };
import { API_PREFIX } from './config/api';
import { criarModuloAnimais, tratarErrosDeAnimais } from './modules/animais';
import { criarModuloClientes, tratarErrosDeCliente } from './modules/clientes';
import { criarModuloServicos, tratarErrosDeServicos } from './modules/servicos';

const app: Express = express();
const port = 3000;

app.use(express.json());

app.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

// Swagger UI só em desenvolvimento/homologação; produção não expõe /docs.
if (process.env.NODE_ENV !== 'production') {
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));
}

const clientes = criarModuloClientes();
const animais = criarModuloAnimais();
const servicos = criarModuloServicos();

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
app.use(`${API_PREFIX}/clientes`, clientes.router, tratarErrosDeCliente);

// Em teste a aplicação é importada para exercitar as rotas completas; o
// `listen` só acontece quando o processo roda a aplicação.
if (process.env.NODE_ENV !== 'test' && process.env.VITEST === undefined) {
  app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
  });
}

export { app };
