import type { NextFunction, Request, Response } from "express";

import { DomainError } from "../../../domain/shared/domain-error";
import {
  CnpjInvalidoError,
  DadosObrigatoriosAusentesError,
  EmailInvalidoError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import {
  AtualizacaoVaziaError,
  ConfiguracaoNaoEncontradaError,
  EmpresaNaoConfiguradaError,
} from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttpEmpresaConfiguracoes {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (erro instanceof CnpjInvalidoError) return "cnpj";
  if (erro instanceof EmailInvalidoError) return "email";
  if (erro instanceof TelefoneInvalidoError) return "telefone";

  if (
    erro instanceof ValorInvalidoError ||
    erro instanceof NomeInvalidoError ||
    erro instanceof TextoInvalidoError ||
    erro instanceof DadosObrigatoriosAusentesError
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

function erroDeValidacao(erro: DomainError): ErroHttpEmpresaConfiguracoes {
  const campo = campoDoErro(erro);

  return {
    status: 422,
    code: "VALIDATION_ERROR",
    message: "Um ou mais campos são inválidos.",
    ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
  };
}

/**
 * Traduz erros de domínio/persistência nos códigos do contrato
 * (`docs/contratos/empresa-configuracoes.md`).
 *
 * - singleton ausente → 404 `EMPRESA_NAO_CONFIGURADA`/`CONFIGURACAO_NAO_ENCONTRADA`
 * - `PATCH` vazio → 400
 * - JSON malformado → 400
 * - validação semântica → 422 `VALIDATION_ERROR` com `details`
 * - qualquer outro erro → 500 `ERRO_INTERNO`, sem detalhe técnico
 */
export function mapearErroEmpresaConfiguracoes(
  erro: unknown,
): ErroHttpEmpresaConfiguracoes {
  if (erro instanceof EmpresaNaoConfiguradaError) {
    return {
      status: 404,
      code: "EMPRESA_NAO_CONFIGURADA",
      message: "Empresa não configurada nesta instalação.",
    };
  }

  if (erro instanceof ConfiguracaoNaoEncontradaError) {
    return {
      status: 404,
      code: "CONFIGURACAO_NAO_ENCONTRADA",
      message: "Configuração não encontrada nesta instalação.",
    };
  }

  if (erro instanceof AtualizacaoVaziaError) {
    return {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details: [{ field: "(corpo)", message: erro.message }],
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

  if (erro instanceof DomainError) {
    return erroDeValidacao(erro);
  }

  return {
    status: 500,
    code: "ERRO_INTERNO",
    message: "Erro interno.",
  };
}

/** Middleware de erro das rotas de Empresa/configurações. */
export function tratarErrosDeEmpresaConfiguracoes(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroEmpresaConfiguracoes(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
