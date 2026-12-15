import { Cnpj } from "../../../domain/shared/cnpj";
import { Email } from "../../../domain/shared/email";
import { Telefone } from "../../../domain/shared/telefone";
import {
  CnpjInvalidoError,
  EmailInvalidoError,
  TelefoneInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import {
  DIAS_SEMANA,
  TEMAS_SISTEMA,
  type ConfiguracaoAgendamentoAtualizacao,
  type ConfiguracaoReciboAtualizacao,
  type ConfiguracaoSistemaAtualizacao,
  type DiaSemana,
  type EmpresaAtualizacao,
  type HorarioFuncionamentoBruto,
  type HorarioFuncionamentoEntrada,
  type TemaSistema,
} from "./types";

const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const FORMATO_MOEDA = /^[A-Z]{3}$/;
const FORMATO_UF = /^[A-Z]{2}$/;
const FORMATO_CEP = /^\d{8}$/;
const FORMATO_CNPJ = /^\d{14}$/;
const FORMATO_TELEFONE = /^\d{10,11}$/;

function textoObrigatorio(valor: unknown, campo: string): string {
  if (typeof valor !== "string") throw new ValorInvalidoError(campo);
  return valor.trim();
}

function textoLimitado(
  valor: unknown,
  campo: string,
  minimo: number,
  maximo: number,
): string {
  const texto = textoObrigatorio(valor, campo);
  if (texto.length < minimo || texto.length > maximo) {
    throw new ValorInvalidoError(campo);
  }
  return texto;
}

function textoOpcional(
  valor: unknown,
  campo: string,
  maximo: number,
): string | null {
  if (valor === null) return null;
  if (typeof valor !== "string") throw new ValorInvalidoError(campo);

  const texto = valor.trim();
  if (texto.length === 0) return null;
  if (texto.length > maximo) throw new ValorInvalidoError(campo);
  return texto;
}

function inteiro(
  valor: unknown,
  campo: string,
  minimo: number,
  maximo: number,
): number {
  if (
    typeof valor !== "number" ||
    !Number.isInteger(valor) ||
    valor < minimo ||
    valor > maximo
  ) {
    throw new ValorInvalidoError(campo);
  }
  return valor;
}

function booleano(valor: unknown, campo: string): boolean {
  if (typeof valor !== "boolean") throw new ValorInvalidoError(campo);
  return valor;
}

function fusoHorarioValido(valor: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: valor });
    return true;
  } catch {
    return false;
  }
}

/**
 * Normaliza e valida os campos presentes em `PATCH /empresa`.
 *
 * A ausência de um campo significa "não alterar"; `null` limpa os opcionais.
 * `razaoSocial` e `cnpj` são obrigatórios no registro e não aceitam `null`.
 * As regras espelham a seção 3.2 do contrato; o CNPJ entra só com dígitos na
 * borda (Zod, 400), mas o domain rejeita máscara como defesa.
 */
export function normalizarEmpresaAtualizacao(
  input: EmpresaAtualizacao,
): EmpresaAtualizacao {
  const saida: EmpresaAtualizacao = {};

  if (input.razaoSocial !== undefined) {
    saida.razaoSocial = textoLimitado(input.razaoSocial, "razaoSocial", 2, 150);
  }

  if (input.nomeFantasia !== undefined) {
    saida.nomeFantasia = textoOpcional(
      input.nomeFantasia,
      "nomeFantasia",
      150,
    );
  }

  if (input.cnpj !== undefined) {
    if (typeof input.cnpj !== "string" || !FORMATO_CNPJ.test(input.cnpj)) {
      throw new CnpjInvalidoError();
    }
    saida.cnpj = Cnpj.criar(input.cnpj).valor;
  }

  if (input.inscricaoEstadual !== undefined) {
    saida.inscricaoEstadual = textoOpcional(
      input.inscricaoEstadual,
      "inscricaoEstadual",
      30,
    );
  }

  if (input.email !== undefined) {
    if (input.email === null) {
      saida.email = null;
    } else if (typeof input.email !== "string") {
      throw new EmailInvalidoError();
    } else {
      const email = input.email.trim();
      saida.email = email.length === 0 ? null : Email.criar(email).valor;
    }
  }

  if (input.telefone !== undefined) {
    if (input.telefone === null) {
      saida.telefone = null;
    } else if (typeof input.telefone !== "string") {
      throw new TelefoneInvalidoError();
    } else {
      const telefone = input.telefone.trim();
      if (telefone.length === 0) {
        saida.telefone = null;
      } else {
        if (!FORMATO_TELEFONE.test(telefone)) {
          throw new TelefoneInvalidoError();
        }
        saida.telefone = Telefone.criar(telefone).valor;
      }
    }
  }

  if (input.logradouro !== undefined) {
    saida.logradouro = textoOpcional(input.logradouro, "logradouro", 150);
  }

  if (input.numero !== undefined) {
    saida.numero = textoOpcional(input.numero, "numero", 20);
  }

  if (input.complemento !== undefined) {
    saida.complemento = textoOpcional(input.complemento, "complemento", 100);
  }

  if (input.bairro !== undefined) {
    saida.bairro = textoOpcional(input.bairro, "bairro", 100);
  }

  if (input.cidade !== undefined) {
    saida.cidade = textoOpcional(input.cidade, "cidade", 100);
  }

  if (input.uf !== undefined) {
    if (input.uf === null) {
      saida.uf = null;
    } else if (typeof input.uf !== "string") {
      throw new ValorInvalidoError("uf");
    } else {
      const uf = input.uf.trim().toUpperCase();
      if (!FORMATO_UF.test(uf)) throw new ValorInvalidoError("uf");
      saida.uf = uf;
    }
  }

  if (input.cep !== undefined) {
    if (input.cep === null) {
      saida.cep = null;
    } else if (typeof input.cep !== "string") {
      throw new ValorInvalidoError("cep");
    } else {
      const cep = input.cep.trim();
      if (!FORMATO_CEP.test(cep)) throw new ValorInvalidoError("cep");
      saida.cep = cep;
    }
  }

  return saida;
}

/** Normaliza e valida os campos presentes em `PATCH /configuracoes`. */
export function normalizarSistemaAtualizacao(
  input: ConfiguracaoSistemaAtualizacao,
): ConfiguracaoSistemaAtualizacao {
  const saida: ConfiguracaoSistemaAtualizacao = {};

  if (input.nomeSistema !== undefined) {
    saida.nomeSistema = textoLimitado(input.nomeSistema, "nomeSistema", 1, 80);
  }

  if (input.fusoHorario !== undefined) {
    const fuso = textoObrigatorio(input.fusoHorario, "fusoHorario");
    if (fuso.length > 50 || !fusoHorarioValido(fuso)) {
      throw new ValorInvalidoError("fusoHorario");
    }
    saida.fusoHorario = fuso;
  }

  if (input.moeda !== undefined) {
    const moeda = textoObrigatorio(input.moeda, "moeda").toUpperCase();
    if (!FORMATO_MOEDA.test(moeda)) throw new ValorInvalidoError("moeda");
    saida.moeda = moeda;
  }

  if (input.tema !== undefined) {
    if (!(TEMAS_SISTEMA as readonly string[]).includes(input.tema)) {
      throw new ValorInvalidoError("tema");
    }
    saida.tema = input.tema as TemaSistema;
  }

  if (input.permiteVendaSemEstoque !== undefined) {
    saida.permiteVendaSemEstoque = booleano(
      input.permiteVendaSemEstoque,
      "permiteVendaSemEstoque",
    );
  }

  if (input.alertaEstoqueBaixo !== undefined) {
    saida.alertaEstoqueBaixo = booleano(
      input.alertaEstoqueBaixo,
      "alertaEstoqueBaixo",
    );
  }

  if (input.diasAlertaVencimento !== undefined) {
    saida.diasAlertaVencimento = inteiro(
      input.diasAlertaVencimento,
      "diasAlertaVencimento",
      0,
      365,
    );
  }

  return saida;
}

/** Normaliza e valida os campos presentes em `PATCH /configuracoes/agendamento`. */
export function normalizarAgendamentoAtualizacao(
  input: ConfiguracaoAgendamentoAtualizacao,
): ConfiguracaoAgendamentoAtualizacao {
  const saida: ConfiguracaoAgendamentoAtualizacao = {};

  if (input.duracaoPadraoMinutos !== undefined) {
    saida.duracaoPadraoMinutos = inteiro(
      input.duracaoPadraoMinutos,
      "duracaoPadraoMinutos",
      1,
      1440,
    );
  }

  if (input.intervaloEntreAgendamentosMinutos !== undefined) {
    saida.intervaloEntreAgendamentosMinutos = inteiro(
      input.intervaloEntreAgendamentosMinutos,
      "intervaloEntreAgendamentosMinutos",
      0,
      1440,
    );
  }

  if (input.antecedenciaMinimaMinutos !== undefined) {
    saida.antecedenciaMinimaMinutos = inteiro(
      input.antecedenciaMinimaMinutos,
      "antecedenciaMinimaMinutos",
      0,
      10080,
    );
  }

  if (input.diasAntecedenciaMaxima !== undefined) {
    saida.diasAntecedenciaMaxima = inteiro(
      input.diasAntecedenciaMaxima,
      "diasAntecedenciaMaxima",
      0,
      365,
    );
  }

  if (input.limiteCancelamentoHoras !== undefined) {
    saida.limiteCancelamentoHoras = inteiro(
      input.limiteCancelamentoHoras,
      "limiteCancelamentoHoras",
      0,
      720,
    );
  }

  if (input.permiteEncaixe !== undefined) {
    saida.permiteEncaixe = booleano(input.permiteEncaixe, "permiteEncaixe");
  }

  if (input.confirmacaoAutomatica !== undefined) {
    saida.confirmacaoAutomatica = booleano(
      input.confirmacaoAutomatica,
      "confirmacaoAutomatica",
    );
  }

  return saida;
}

/** Normaliza e valida os campos presentes em `PATCH /configuracoes/recibo`. */
export function normalizarReciboAtualizacao(
  input: ConfiguracaoReciboAtualizacao,
): ConfiguracaoReciboAtualizacao {
  const saida: ConfiguracaoReciboAtualizacao = {};

  if (input.cabecalho !== undefined) {
    saida.cabecalho = textoOpcional(input.cabecalho, "cabecalho", 500);
  }

  if (input.rodape !== undefined) {
    saida.rodape = textoOpcional(input.rodape, "rodape", 500);
  }

  if (input.exibirLogo !== undefined) {
    saida.exibirLogo = booleano(input.exibirLogo, "exibirLogo");
  }

  if (input.exibirCnpj !== undefined) {
    saida.exibirCnpj = booleano(input.exibirCnpj, "exibirCnpj");
  }

  if (input.exibirEndereco !== undefined) {
    saida.exibirEndereco = booleano(input.exibirEndereco, "exibirEndereco");
  }

  if (input.exibirTelefone !== undefined) {
    saida.exibirTelefone = booleano(input.exibirTelefone, "exibirTelefone");
  }

  if (input.observacoesPadrao !== undefined) {
    saida.observacoesPadrao = textoOpcional(
      input.observacoesPadrao,
      "observacoesPadrao",
      1000,
    );
  }

  return saida;
}

function emMinutos(hora: string): number {
  const [horas, minutos] = hora.split(":").map(Number);
  return horas * 60 + minutos;
}

/**
 * Valida a lista inteira de `PUT /horarios-funcionamento`.
 *
 * Nesta versão cada dia tem no máximo um período (o Prisma guarda um par
 * `abertura`/`fechamento` com `diaSemana @unique`). Repetir o dia é a forma
 * que a sobreposição assume hoje; múltiplos períodos exigem migration e
 * continuam como lacuna (seção 6.1 do contrato).
 */
export function normalizarHorarios(
  entrada: HorarioFuncionamentoBruto[],
): HorarioFuncionamentoEntrada[] {
  if (!Array.isArray(entrada)) throw new ValorInvalidoError("horarios");
  if (entrada.length > DIAS_SEMANA.length) {
    throw new ValorInvalidoError("horarios");
  }

  const vistos = new Set<DiaSemana>();

  return entrada.map((item, indice) => {
    const base = `horarios[${indice}]`;

    if (item === null || typeof item !== "object") {
      throw new ValorInvalidoError(base);
    }

    const diaSemana = item.diaSemana;
    if (
      typeof diaSemana !== "string" ||
      !(DIAS_SEMANA as readonly string[]).includes(diaSemana)
    ) {
      throw new ValorInvalidoError(`${base}.diaSemana`);
    }
    if (vistos.has(diaSemana as DiaSemana)) {
      throw new ValorInvalidoError(`${base}.diaSemana`);
    }
    vistos.add(diaSemana as DiaSemana);

    if (typeof item.aberto !== "boolean") {
      throw new ValorInvalidoError(`${base}.aberto`);
    }

    if (!item.aberto) {
      if (item.abertura != null || item.fechamento != null) {
        throw new ValorInvalidoError(`${base}.abertura`);
      }
      return {
        diaSemana: diaSemana as DiaSemana,
        aberto: false,
        abertura: null,
        fechamento: null,
      };
    }

    if (typeof item.abertura !== "string" || !FORMATO_HORA.test(item.abertura)) {
      throw new ValorInvalidoError(`${base}.abertura`);
    }
    if (
      typeof item.fechamento !== "string" ||
      !FORMATO_HORA.test(item.fechamento)
    ) {
      throw new ValorInvalidoError(`${base}.fechamento`);
    }
    if (emMinutos(item.fechamento) <= emMinutos(item.abertura)) {
      throw new ValorInvalidoError(`${base}.fechamento`);
    }

    return {
      diaSemana: diaSemana as DiaSemana,
      aberto: true,
      abertura: item.abertura,
      fechamento: item.fechamento,
    };
  });
}

/** Ordena os horários na ordem canônica da semana. */
export function ordenarHorarios<T extends { diaSemana: string }>(
  horarios: readonly T[],
): T[] {
  return [...horarios].sort(
    (a, b) =>
      DIAS_SEMANA.indexOf(a.diaSemana as DiaSemana) -
      DIAS_SEMANA.indexOf(b.diaSemana as DiaSemana),
  );
}
