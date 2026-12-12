import { DomainError } from "../../../domain/shared/domain-error";

/**
 * Cliente referenciado no corpo do POST não existe.
 *
 * No módulo Animais ele vira 422 `CLIENTE_NAO_ENCONTRADO` com
 * `details[{ field: "clienteId" }]`; o 404 do mesmo código é reservado à rota
 * `GET /clientes/:id/animais`, onde o cliente é o recurso da rota.
 */
export class ClienteDoAnimalNaoEncontradoError extends DomainError {
  constructor() {
    super("O cliente informado não existe.");
  }
}
