import { relogioDoSistema } from "../../../config/clock";
import type { Clock } from "../../../domain/shared/clock";
import type {
  ConfiguracaoDoLimite,
  ConfiguracaoDoLimitadorDeLogin,
  ConsultaDeLimite,
  LimitadorDeLogin,
} from "../application/ports/limitador-de-login";

export interface OpcoesDoLimitadorEmMemoria
  extends ConfiguracaoDoLimitadorDeLogin {
  readonly relogio?: Clock;
}

function validarLimite(
  limite: ConfiguracaoDoLimite,
  nome: string,
): void {
  if (!Number.isInteger(limite.maximo) || limite.maximo < 1) {
    throw new Error(`${nome}.maximo deve ser um inteiro positivo.`);
  }
  if (!Number.isInteger(limite.janelaMs) || limite.janelaMs < 1) {
    throw new Error(`${nome}.janelaMs deve ser um inteiro positivo.`);
  }
}

/**
 * Limitador de tentativas de login em memória, com janela deslizante.
 *
 * Limitações conhecidas (registradas em `docs/contratos/autenticacao.md`):
 * - vale por processo: reiniciar zera os contadores e cada réplica tem o seu;
 * - não há bloqueio permanente de conta — o contador expira sozinho;
 * - chaves são `ip:<endereço>` e `email:<normalizado>`, sem colisão entre si.
 *
 * A janela é deslizante: só contam as tentativas dos últimos `janelaMs`. Um
 * varredor periódico (com `unref`) descarta chaves inativas para o mapa não
 * crescer indefinidamente com e-mails que nunca voltam.
 */
export class LimitadorEmMemoria implements LimitadorDeLogin {
  private readonly janelas = new Map<string, number[]>();
  private readonly porIp: ConfiguracaoDoLimite;
  private readonly porEmail: ConfiguracaoDoLimite;
  private readonly relogio: Clock;
  private readonly varredor: NodeJS.Timeout;

  constructor({
    porIp,
    porEmail,
    relogio = relogioDoSistema,
  }: OpcoesDoLimitadorEmMemoria) {
    validarLimite(porIp, "porIp");
    validarLimite(porEmail, "porEmail");

    this.porIp = porIp;
    this.porEmail = porEmail;
    this.relogio = relogio;

    this.varredor = setInterval(
      () => this.limparExpirados(),
      Math.max(porIp.janelaMs, porEmail.janelaMs),
    );
    this.varredor.unref();
  }

  verificar(ip: string, email: string | null): ConsultaDeLimite {
    const agora = this.relogio.agora().getTime();
    const doIp = this.prunar(`ip:${ip}`, this.porIp.janelaMs, agora);
    const doEmail = email
      ? this.prunar(`email:${email}`, this.porEmail.janelaMs, agora)
      : [];

    let retryAfterSegundos = 0;

    if (doIp.length >= this.porIp.maximo) {
      retryAfterSegundos = Math.max(
        retryAfterSegundos,
        this.segundosAteLiberar(doIp, this.porIp.janelaMs, agora),
      );
    }
    if (doEmail.length >= this.porEmail.maximo) {
      retryAfterSegundos = Math.max(
        retryAfterSegundos,
        this.segundosAteLiberar(doEmail, this.porEmail.janelaMs, agora),
      );
    }

    return retryAfterSegundos > 0
      ? { bloqueado: true, retryAfterSegundos }
      : { bloqueado: false, retryAfterSegundos: 0 };
  }

  registrarTentativa(ip: string): void {
    this.registrar(`ip:${ip}`, this.porIp.janelaMs);
  }

  registrarFalha(email: string): void {
    this.registrar(`email:${email}`, this.porEmail.janelaMs);
  }

  /** Para o varredor periódico (testes e desligamento limpo). */
  parar(): void {
    clearInterval(this.varredor);
  }

  private registrar(chave: string, janelaMs: number): void {
    const agora = this.relogio.agora().getTime();
    const recentes = this.prunar(chave, janelaMs, agora);
    recentes.push(agora);
    this.janelas.set(chave, recentes);
  }

  private prunar(
    chave: string,
    janelaMs: number,
    agora: number,
  ): number[] {
    const limite = agora - janelaMs;
    const recentes = (this.janelas.get(chave) ?? []).filter(
      (instante) => instante > limite,
    );

    if (recentes.length === 0) {
      this.janelas.delete(chave);
    } else {
      this.janelas.set(chave, recentes);
    }

    return recentes;
  }

  private segundosAteLiberar(
    instantes: readonly number[],
    janelaMs: number,
    agora: number,
  ): number {
    const maisAntigo = Math.min(...instantes);
    return Math.max(1, Math.ceil((maisAntigo + janelaMs - agora) / 1000));
  }

  private limparExpirados(): void {
    const agora = this.relogio.agora().getTime();

    for (const chave of [...this.janelas.keys()]) {
      const janelaMs = chave.startsWith("ip:")
        ? this.porIp.janelaMs
        : this.porEmail.janelaMs;
      this.prunar(chave, janelaMs, agora);
    }
  }
}

export function criarLimitadorEmMemoria(
  opcoes: OpcoesDoLimitadorEmMemoria,
): LimitadorEmMemoria {
  return new LimitadorEmMemoria(opcoes);
}
