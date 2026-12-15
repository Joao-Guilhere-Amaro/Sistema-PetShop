import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

import type { HasherDeSenha } from "../application/ports/hasher-de-senha";

const ALGORITMO = "scrypt";
const TAMANHO_DO_SAL = 16;
const TAMANHO_DA_CHAVE = 64;
/** 256 MiB: acomoda N=131072, r=8 (~128 MiB) com folga para o overhead. */
const MAXMEM = 256 * 1024 * 1024;

/**
 * Parâmetros padrão do hash de senha: N=131072, r=8, p=1 (~128 MiB, ~0,5 s).
 *
 * Hashes antigos com N=16384 continuam válidos: a verificação usa os
 * parâmetros gravados no próprio hash.
 */
const CUSTO_PADRAO = { N: 131072, r: 8, p: 1 } as const;

/** Parâmetros expostos para documentação/observabilidade. */
export const PARAMETROS_DO_SCRYPT = {
  N: CUSTO_PADRAO.N,
  r: CUSTO_PADRAO.r,
  p: CUSTO_PADRAO.p,
  maxmem: MAXMEM,
} as const;

/** Limites aceitos na verificação, para um hash corrompido não virar DoS. */
const LIMITES = {
  N: { minimo: 1024, maximo: 1 << 20 },
  r: { minimo: 1, maximo: 32 },
  p: { minimo: 1, maximo: 16 },
  chave: { minimo: 16, maximo: 128 },
  sal: { minimo: 8, maximo: 64 },
} as const;

/** Tamanho máximo de senha aceito pelo hasher (a validação de forma é da borda). */
const SENHA_MAXIMA = 1024;

function derivar(
  senha: string,
  sal: Buffer,
  tamanho: number,
  parametros: { N: number; r: number; p: number },
): Promise<Buffer> {
  return new Promise((resolver, rejeitar) => {
    scrypt(
      senha,
      sal,
      tamanho,
      { ...parametros, maxmem: MAXMEM },
      (erro, derivada) => (erro ? rejeitar(erro) : resolver(derivada)),
    );
  });
}

function entre(valor: number, limite: { minimo: number; maximo: number }) {
  return (
    Number.isInteger(valor) &&
    valor >= limite.minimo &&
    valor <= limite.maximo
  );
}

function ehPotenciaDeDois(valor: number): boolean {
  return valor > 0 && (valor & (valor - 1)) === 0;
}

/**
 * Hash de senha com `scrypt` nativo do Node (sem dependência externa).
 *
 * Formato armazenado, autodescritivo:
 *
 * `scrypt$N$r$p$<sal base64url>$<digest base64url>`
 *
 * A senha nunca é registrada em log e o hash nunca sai da camada de
 * persistência: o login devolve apenas o token e os dados públicos do usuário.
 */
export class ScryptHasher implements HasherDeSenha {
  async gerarHash(senha: string): Promise<string> {
    if (typeof senha !== "string" || senha.length === 0) {
      throw new Error("Senha vazia não pode ser transformada em hash.");
    }
    if (senha.length > SENHA_MAXIMA) {
      throw new Error("Senha acima do limite aceito.");
    }

    const sal = randomBytes(TAMANHO_DO_SAL);
    const derivada = await derivar(senha, sal, TAMANHO_DA_CHAVE, CUSTO_PADRAO);

    return [
      ALGORITMO,
      CUSTO_PADRAO.N,
      CUSTO_PADRAO.r,
      CUSTO_PADRAO.p,
      sal.toString("base64url"),
      derivada.toString("base64url"),
    ].join("$");
  }

  async verificarSenha(
    senha: string,
    hashArmazenado: string,
  ): Promise<boolean> {
    if (
      typeof senha !== "string" ||
      senha.length === 0 ||
      senha.length > SENHA_MAXIMA ||
      typeof hashArmazenado !== "string"
    ) {
      return false;
    }

    const partes = hashArmazenado.split("$");
    if (partes.length !== 6 || partes[0] !== ALGORITMO) return false;

    const custo = Number(partes[1]);
    const r = Number(partes[2]);
    const p = Number(partes[3]);

    if (
      !entre(custo, LIMITES.N) ||
      !ehPotenciaDeDois(custo) ||
      !entre(r, LIMITES.r) ||
      !entre(p, LIMITES.p)
    ) {
      return false;
    }

    // Hash corrompido com parâmetros gigantes não pode virar DoS de memória.
    if (128 * custo * r > MAXMEM) return false;

    let sal: Buffer;
    let esperado: Buffer;
    try {
      sal = Buffer.from(partes[4] ?? "", "base64url");
      esperado = Buffer.from(partes[5] ?? "", "base64url");
    } catch {
      return false;
    }

    if (
      !entre(sal.length, LIMITES.sal) ||
      !entre(esperado.length, LIMITES.chave)
    ) {
      return false;
    }

    const derivada = await derivar(senha, sal, esperado.length, {
      N: custo,
      r,
      p,
    });

    return timingSafeEqual(derivada, esperado);
  }
}
