import type { Response } from "express";
import { z } from "zod";

/** Envelope de erro do contrato para falhas de forma/formato (400). */
export function responderErroValidacao(res: Response, erro: z.ZodError): void {
  res.status(400).json({
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details: erro.issues.map((issue) => ({
        field: issue.path.join(".") || "(corpo)",
        message: issue.message,
      })),
    },
  });
}

export function validar<T>(
  schema: z.ZodType<T>,
  valor: unknown,
  res: Response,
): T | null {
  const resultado = schema.safeParse(valor);
  if (resultado.success) return resultado.data;

  responderErroValidacao(res, resultado.error);
  return null;
}
