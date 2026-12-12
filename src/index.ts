import express, { type Express, type Request, type Response } from 'express';

import { criarModuloClientes, tratarErrosDeCliente } from './modules/clientes';

const app: Express = express();
const port = 3000;

app.use(express.json());

app.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

app.use('/api/v1/clientes', criarModuloClientes().router);
app.use(tratarErrosDeCliente);

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
