import type { NextFunction, Request, Response } from "express";

import {
  AnimalInativoError,
  AnimalNaoEncontradoError,
  IdentificacaoAnimalInvalidaError,
  PesoAnimalInvalidoError,
} from "../../../domain/animal/errors";
import {
  ClienteInativoError,
  ClienteNaoEncontradoError,
} from "../../../domain/cliente/errors";
import { DomainError } from "../../../domain/shared/domain-error";
import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  MotivoInvalidoError,
  NomeInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import { ClienteDoAnimalNaoEncontradoError } from "../domain/errors";

export interface ErroHttpAnimal {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (
    erro instanceof NomeInvalidoError ||
    erro instanceof DadosObrigatoriosAusentesError ||
    erro instanceof ValorInvalidoError ||
    erro instanceof TextoInvalidoError ||
    erro instanceof MotivoInvalidoError ||
    erro instanceof DataInvalidaError
  ) {
    return erro.campo;
  }
  if (erro instanceof PesoAnimalInvalidoError) return "pesoKg";
  return null;
}

/**
 * Traduz os erros do módulo Animais para os códigos do contrato.
 *
 * O mesmo `CLIENTE_NAO_ENCONTRADO` responde 404 em `/clientes/:id/animais`
 * (cliente é o recurso da rota) e 422 no POST (cliente é referência do body).
 */
export function mapearErroAnimal(erro: unknown): ErroHttpAnimal {
  if (erro instanceof AnimalNaoEncontradoError) {
    return {
      status: 404,
      code: "ANIMAL_NAO_ENCONTRADO",
      message: "Animal não encontrado.",
    };
  }

  if (erro instanceof ClienteNaoEncontradoError) {
    return {
      status: 404,
      code: "CLIENTE_NAO_ENCONTRADO",
      message: "Cliente não encontrado.",
    };
  }

  if (erro instanceof ClienteDoAnimalNaoEncontradoError) {
    return {
      status: 422,
      code: "CLIENTE_NAO_ENCONTRADO",
      message: "O cliente informado não existe.",
      details: [{ field: "clienteId", message: erro.message }],
    };
  }

  if (erro instanceof ClienteInativoError) {
    return {
      status: 422,
      code: "CLIENTE_INATIVO",
      message: erro.message,
    };
  }

  if (erro instanceof AnimalInativoError) {
    return {
      status: 422,
      code: "ANIMAL_INATIVO",
      message: erro.message,
    };
  }

  if (erro instanceof IdentificacaoAnimalInvalidaError) {
    return {
      status: 422,
      code: "VALIDATION_ERROR",
      message: erro.message,
    };
  }

  if (erro instanceof PesoAnimalInvalidoError) {
    return {
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details: [{ field: "pesoKg", message: erro.message }],
    };
  }

  if (erro instanceof DomainError) {
    const campo = campoDoErro(erro);
    return {
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
    };
  }

  return {
    status: 500,
    code: "ERRO_INTERNO",
    message: "Erro interno.",
  };
}

/** Middleware de erro das rotas de Animais (registrar após o router). */
export function tratarErrosDeAnimais(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroAnimal(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
