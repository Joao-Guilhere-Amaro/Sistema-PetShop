import type { Request, Response } from "express";
import { z } from "zod";

import type { Login } from "../application/login";
import { loginSchema } from "./auth.schemas";

/** Envelope de erro do contrato para falhas de forma/formato (400). */
function responderErroValidacao(res: Response, erro: z.ZodError): void {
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

/**
 * Handlers de autenticação.
 *
 * A borda valida forma (400) e delega a regra ao caso de uso; falha de
 * credencial vira `CredenciaisInvalidasError` (401) no middleware de erro.
 */
export class AuthController {
  constructor(private readonly login: Login) {}

  loginHandler = async (req: Request, res: Response): Promise<void> => {
    const resultado = loginSchema.safeParse(req.body);
    if (!resultado.success) {
      responderErroValidacao(res, resultado.error);
      return;
    }

    const saida = await this.login.executar(resultado.data);

    // Token não deve ser cacheado por intermediários nem pelo navegador.
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      success: true,
      data: {
        token: saida.token,
        expiraEm: saida.expiraEm.toISOString(),
        usuario: saida.usuario,
      },
    });
  };
}
