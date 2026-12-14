import { defineConfig } from "vitest/config";

/**
 * Os testes de integração de módulos diferentes compartilham o mesmo banco
 * (`TEST_DATABASE_URL`) e alguns limpam tabelas inteiras. Em paralelo, um
 * teste apaga linhas que outro ainda referencia e o PostgreSQL recusa pela FK
 * `Restrict` (ex.: `Animal` referenciado por `Agendamento`). Rodar um arquivo
 * por vez mantém a suíte determinística sem tocar nos testes dos módulos.
 */
export default defineConfig({
  test: {
    fileParallelism: false,
  },
});
