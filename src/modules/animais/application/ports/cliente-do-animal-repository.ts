/**
 * Leitura mínima do cliente para as regras do módulo Animais.
 *
 * Porta local: não altera a porta clássica de Clientes. A implementação Prisma
 * lê `Cliente.id`/`Cliente.ativo`; o fake de teste usa um mapa.
 */
export interface ClienteDoAnimal {
  id: number;
  ativo: boolean;
}

export interface ClienteDoAnimalRepository {
  buscarPorId(id: number): Promise<ClienteDoAnimal | null>;
}
