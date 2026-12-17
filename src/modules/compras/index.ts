import { relogioDoSistema } from "../../config/clock";
import type { Clock } from "../../domain/shared/clock";
import type { CompraRepository } from "./application/ports/compra-repository";
import type { ReferenciasDaCompraRepository } from "./application/ports/referencias-da-compra-repository";
import { AtualizarCompra } from "./application/use-cases/atualizar-compra";
import { BuscarCompra } from "./application/use-cases/buscar-compra";
import { CancelarCompra } from "./application/use-cases/cancelar-compra";
import { CriarCompra } from "./application/use-cases/criar-compra";
import { ListarCompras } from "./application/use-cases/listar-compras";
import { ListarRecebimentosCompra } from "./application/use-cases/listar-recebimentos-compra";
import { ReceberCompra } from "./application/use-cases/receber-compra";
import { CompraController } from "./http/compra.controller";
import { criarCompraRouter } from "./http/compra.routes";
import { PrismaCompraRepository } from "./infra/prisma-compra-repository";
import { PrismaReferenciasDaCompraRepository } from "./infra/prisma-referencias-da-compra-repository";

export { tratarErrosDeCompra } from "./http/compra-error-handler";

export interface DependenciasDoModuloCompras {
  compras?: CompraRepository;
  referencias?: ReferenciasDaCompraRepository;
  clock?: Clock;
}

/**
 * Composition root do módulo Compras.
 *
 * Monta repositório Prisma, casos de uso, controller e router. O `src/index.ts`
 * registra o router em `/api/v1/compras` e o middleware de erro depois dele.
 */
export function criarModuloCompras(
  dependencias: DependenciasDoModuloCompras = {},
) {
  const compras = dependencias.compras ?? new PrismaCompraRepository();
  const referencias =
    dependencias.referencias ?? new PrismaReferenciasDaCompraRepository();
  const clock = dependencias.clock ?? relogioDoSistema;

  const controller = new CompraController(
    new ListarCompras(compras),
    new BuscarCompra(compras),
    new CriarCompra(compras, referencias, clock),
    new AtualizarCompra(compras, referencias),
    new ReceberCompra(compras, clock),
    new CancelarCompra(compras, clock),
    new ListarRecebimentosCompra(compras),
  );

  return { router: criarCompraRouter(controller), controller };
}
