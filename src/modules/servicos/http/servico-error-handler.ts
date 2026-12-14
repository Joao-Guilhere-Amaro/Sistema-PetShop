import type { NextFunction, Request, Response } from "express";

import {
  DescricaoServicoInvalidaError,
  DuracaoServicoInvalidaError,
  ServicoInativoError,
  ServicoNaoEncontradoError,
} from "../../../domain/servico/errors";
import { DomainError } from "../../../domain/shared/domain-error";
import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  MotivoInvalidoError,
  NomeInvalidoError,
  PrecoInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import { ServicoNomeDuplicadoError } from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttpServico {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (erro instanceof DescricaoServicoInvalidaError) return "descricao";
  if (erro instanceof DuracaoServicoInvalidaError) return "duracaoMinutos";
  if (erro instanceof PrecoInvalidoError) return "preco";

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

  return null;
}

/**
 * JSON malformado chega do `express.json()` como `SyntaxError` com
 * `type: "entity.parse.failed"` e status 400.
 */
function ehJsonMalformado(erro: unknown): boolean {
  if (typeof erro !== "object" || erro === null) return false;

  const candidato = erro as {
    type?: string;
    status?: number;
    statusCode?: number;
  };
  const status = candidato.status ?? candidato.statusCode;

  return candidato.type === "entity.parse.failed" && status === 400;
}

function erroDeValidacao(erro: DomainError): ErroHttpServico {
  const campo = campoDoErro(erro);

  return {
    status: 422,
    code: "VALIDATION_ERROR",
    message: "Um ou mais campos são inválidos.",
    ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
  };
}

/**
 * Traduz erros de domínio/persistência nos códigos estáveis do contrato de
 * Serviços (`docs/contratos/servicos.md`).
 *
 * - serviço inexistente → 404 `SERVICO_NAO_ENCONTRADO`
 * - nome já cadastrado → 409 `SERVICO_NOME_DUPLICADO`
 * - JSON malformado → 400 `VALIDATION_ERROR`
 * - validação semântica do domain → 422 `VALIDATION_ERROR` com `details`
 * - qualquer outro erro → 500 `ERRO_INTERNO`, sem detalhe técnico
 */
export function mapearErroServico(erro: unknown): ErroHttpServico {
  if (erro instanceof ServicoNaoEncontradoError) {
    return {
      status: 404,
      code: "SERVICO_NAO_ENCONTRADO",
      message: "Serviço não encontrado.",
    };
  }

  if (erro instanceof ServicoNomeDuplicadoError) {
    return {
      status: 409,
      code: "SERVICO_NOME_DUPLICADO",
      message: "Já existe um serviço com este nome.",
    };
  }

  if (ehJsonMalformado(erro)) {
    return {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details: [{ field: "(corpo)", message: "Corpo JSON malformado." }],
    };
  }

  if (erro instanceof ServicoInativoError) {
    return {
      status: 422,
      code: "SERVICO_INATIVO",
      message: erro.message,
    };
  }

  if (erro instanceof DomainError) {
    return erroDeValidacao(erro);
  }

  return {
    status: 500,
    code: "ERRO_INTERNO",
    message: "Erro interno.",
  };
}

/** Middleware de erro das rotas de Serviços (registrar após o router). */
export function tratarErrosDeServicos(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroServico(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
