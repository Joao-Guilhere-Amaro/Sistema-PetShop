import { createHmac, timingSafeEqual } from "node:crypto";

import { relogioDoSistema } from "../../../config/clock";
import type { Clock } from "../../../domain/shared/clock";
import type {
  ClaimsDoToken,
  ServicoDeToken,
  TokenEmitido,
} from "../application/ports/servico-de-token";

const ALGORITMO = "HS256";
const SEGREDO_MINIMO = 32;
const TTL_PADRAO_SEGUNDOS = 8 * 60 * 60;
const TTL_MAXIMO_SEGUNDOS = 30 * 24 * 60 * 60;

export interface OpcoesDoServicoDeToken {
  /** Segredo HMAC (`AUTH_TOKEN_SEGREDO`); mínimo de 32 caracteres. */
  readonly segredo: string;
  /** Validade em segundos; padrão de 8 horas. */
  readonly ttlSegundos?: number;
  readonly relogio?: Clock;
}

interface PayloadDoToken {
  readonly sub: string;
  readonly iat: number;
  readonly exp: number;
}

function codificar(valor: unknown): string {
  return Buffer.from(JSON.stringify(valor), "utf8").toString("base64url");
}

function decodificar(parte: string): Record<string, unknown> | null {
  try {
    const valor: unknown = JSON.parse(
      Buffer.from(parte, "base64url").toString("utf8"),
    );
    return valor !== null && typeof valor === "object" && !Array.isArray(valor)
      ? (valor as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Token de acesso no formato JWT compacto, assinado com HMAC-SHA256.
 *
 * O token carrega apenas `sub` (id do usuário), `iat` e `exp`. O papel **não**
 * entra no token: ele é lido do banco a cada requisição pelo resolvedor, então
 * rebaixamento/desativação valem imediatamente, sem esperar o token expirar.
 *
 * Sem dependência externa — usa somente `node:crypto`.
 */
export class ServicoDeTokenHmac implements ServicoDeToken {
  private readonly segredo: string;
  private readonly ttlSegundos: number;
  private readonly relogio: Clock;

  constructor({
    segredo,
    ttlSegundos = TTL_PADRAO_SEGUNDOS,
    relogio = relogioDoSistema,
  }: OpcoesDoServicoDeToken) {
    if (typeof segredo !== "string" || segredo.trim().length < SEGREDO_MINIMO) {
      throw new Error(
        `AUTH_TOKEN_SEGREDO deve ter ao menos ${SEGREDO_MINIMO} caracteres.`,
      );
    }
    if (
      !Number.isInteger(ttlSegundos) ||
      ttlSegundos <= 0 ||
      ttlSegundos > TTL_MAXIMO_SEGUNDOS
    ) {
      throw new Error(
        "A validade do token deve ser um inteiro entre 1 e 2592000 segundos.",
      );
    }

    this.segredo = segredo;
    this.ttlSegundos = ttlSegundos;
    this.relogio = relogio;
  }

  emitir(usuarioId: number): TokenEmitido {
    if (!Number.isSafeInteger(usuarioId) || usuarioId < 1) {
      throw new Error("usuarioId deve ser um inteiro positivo.");
    }

    const agora = Math.floor(this.relogio.agora().getTime() / 1000);
    const payload: PayloadDoToken = {
      sub: String(usuarioId),
      iat: agora,
      exp: agora + this.ttlSegundos,
    };

    const cabecalho = codificar({ alg: ALGORITMO, typ: "JWT" });
    const corpo = codificar(payload);
    const assinatura = this.assinar(`${cabecalho}.${corpo}`);

    return {
      token: `${cabecalho}.${corpo}.${assinatura}`,
      expiraEm: new Date(payload.exp * 1000),
    };
  }

  verificar(token: string): ClaimsDoToken | null {
    if (typeof token !== "string") return null;

    const partes = token.split(".");
    if (partes.length !== 3) return null;

    const [cabecalho, corpo, assinatura] = partes;
    const esperada = Buffer.from(
      this.assinar(`${cabecalho}.${corpo}`),
      "base64url",
    );
    let recebida: Buffer;
    try {
      recebida = Buffer.from(assinatura, "base64url");
    } catch {
      return null;
    }

    if (
      recebida.length !== esperada.length ||
      !timingSafeEqual(recebida, esperada)
    ) {
      return null;
    }

    const dadosDoCabecalho = decodificar(cabecalho);
    if (!dadosDoCabecalho || dadosDoCabecalho["alg"] !== ALGORITMO) return null;

    const payload = decodificar(corpo);
    if (!payload) return null;

    const sub = payload["sub"];
    const exp = payload["exp"];
    const agora = Math.floor(this.relogio.agora().getTime() / 1000);

    if (typeof sub !== "string" || !/^\d+$/.test(sub)) return null;
    if (
      typeof exp !== "number" ||
      !Number.isInteger(exp) ||
      exp <= agora
    ) {
      return null;
    }

    const usuarioId = Number(sub);
    if (!Number.isSafeInteger(usuarioId) || usuarioId < 1) return null;

    return { usuarioId };
  }

  private assinar(dado: string): string {
    return createHmac("sha256", this.segredo)
      .update(dado, "utf8")
      .digest("base64url");
  }
}
