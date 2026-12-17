import type { CategoriaProdutoData } from "../../domain/categoria-produto.entity";

/**
 * Categoria do catálogo como o submódulo a enxerga.
 *
 * Reaproveita os tipos derivados do contrato Prisma
 * (`src/modules/produtos/domain/categoria-produto.entity.ts`) sem alterá-los.
 */
export type CategoriaProduto = CategoriaProdutoData;
