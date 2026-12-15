import { z } from "zod";

/**
 * Validação de forma do login (HTTP 400).
 *
 * O e-mail é normalizado (trim + minúsculas) antes de chegar ao caso de uso.
 * A senha não tem regra de complexidade no login: senha errada é 401, não 422.
 */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "E-mail muito longo.")
  .pipe(z.email({ message: "E-mail inválido." }));

export const loginSchema = z
  .object({
    email,
    senha: z
      .string()
      .min(1, "Informe a senha.")
      .max(200, "Senha acima do limite aceito."),
  })
  .strict();
