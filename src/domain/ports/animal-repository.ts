import type { Animal } from "../animal/animal";

export interface AnimalRepository {
  buscarPorId(id: string): Promise<Animal | null>;
  salvar(animal: Animal): Promise<void>;
}
