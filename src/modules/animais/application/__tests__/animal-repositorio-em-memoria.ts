import type { Clock } from "../../../../domain/shared/clock";
import { Animal } from "../../domain/animal.entity";
import type { AnimalData } from "../../domain/animal.entity";
import type {
  AnimalCriacao,
  AnimalFiltros,
  AnimalPaginado,
  AnimalRepository,
} from "../ports/animal-repository";

/**
 * Repositório em memória dos testes de caso de uso.
 *
 * Reproduz autoincremento, timestamps via `Clock`, exclusão lógica,
 * ordenação com desempate por `id` e a persistência da entidade já alterada.
 */
export class AnimalRepositorioEmMemoria implements AnimalRepository {
  private readonly animais: Animal[] = [];
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  async listar(filtros: AnimalFiltros): Promise<AnimalPaginado> {
    const filtrados = this.animais
      .filter((animal) => animal.deletedAt === null)
      .filter((animal) => this.casaFiltros(animal, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;

    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<Animal | null> {
    return (
      this.animais.find(
        (animal) => animal.id === id && animal.deletedAt === null,
      ) ?? null
    );
  }

  async criar(dados: AnimalCriacao): Promise<Animal> {
    const agora = this.clock.agora();
    const animal = new Animal({
      id: this.proximoId++,
      nome: dados.nome,
      especie: dados.especie,
      raca: dados.raca,
      sexo: dados.sexo,
      nascimento: dados.nascimento as AnimalData["nascimento"],
      pesoKg: dados.pesoKg as AnimalData["pesoKg"],
      castrado: dados.castrado,
      pelagem: dados.pelagem,
      observacoes: dados.observacoes,
      alerta: dados.alerta,
      clienteId: dados.clienteId,
      ativo: dados.ativo,
      deletedAt: null,
      createdAt: agora,
      updatedAt: agora,
    });

    this.animais.push(animal);

    return animal;
  }

  async salvar(animal: Animal): Promise<Animal | null> {
    const indice = this.animais.findIndex(
      (atual) => atual.id === animal.id && atual.deletedAt === null,
    );
    if (indice === -1) return null;

    this.animais[indice] = animal;
    return animal;
  }

  private casaFiltros(animal: Animal, filtros: AnimalFiltros): boolean {
    if (
      filtros.clienteId !== undefined &&
      animal.clienteId !== filtros.clienteId
    ) {
      return false;
    }
    if (
      filtros.especie !== undefined &&
      animal.especie !== filtros.especie
    ) {
      return false;
    }
    if (filtros.sexo !== undefined && animal.sexo !== filtros.sexo) {
      return false;
    }
    if (filtros.ativo !== undefined && animal.ativo !== filtros.ativo) {
      return false;
    }
    if (
      filtros.castrado !== undefined &&
      animal.castrado !== filtros.castrado
    ) {
      return false;
    }
    if (filtros.busca !== undefined && !this.casaBusca(animal, filtros.busca)) {
      return false;
    }

    return true;
  }

  private casaBusca(animal: Animal, busca: string): boolean {
    const termo = busca.toLowerCase();

    return [animal.nome, animal.raca ?? "", animal.pelagem ?? ""].some(
      (valor) => valor.toLowerCase().includes(termo),
    );
  }

  private comparar(a: Animal, b: Animal, filtros: AnimalFiltros): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;
    const resultado =
      filtros.ordenarPor === "createdAt"
        ? a.createdAt.getTime() - b.createdAt.getTime()
        : a.nome.localeCompare(b.nome, "pt-BR");

    if (resultado !== 0) return resultado * fator;
    return (a.id - b.id) * fator;
  }
}
