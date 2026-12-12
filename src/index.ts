import express, { type Express, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';

import openapiDocument from '../docs/openapi.json' with { type: 'json' };
import { API_PREFIX } from './config/api';
import { criarModuloClientes, tratarErrosDeCliente } from './modules/clientes';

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

app.use(`${API_PREFIX}/clientes`, criarModuloClientes().router);
app.use(tratarErrosDeCliente);

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
