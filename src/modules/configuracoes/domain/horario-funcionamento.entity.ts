import type { Models } from "../../../../prisma/contract";

export type HorarioFuncionamentoData = Pick<
  Models.public_HorarioFuncionamento,
  | "id"
  | "diaSemana"
  | "aberto"
  | "abertura"
  | "fechamento"
  | "createdAt"
  | "updatedAt"
>;

export type HorarioFuncionamentoProps = HorarioFuncionamentoData;

export class HorarioFuncionamento implements HorarioFuncionamentoProps {
  id: HorarioFuncionamentoData["id"];
  diaSemana: HorarioFuncionamentoData["diaSemana"];
  aberto: HorarioFuncionamentoData["aberto"];
  abertura: HorarioFuncionamentoData["abertura"];
  fechamento: HorarioFuncionamentoData["fechamento"];
  createdAt: HorarioFuncionamentoData["createdAt"];
  updatedAt: HorarioFuncionamentoData["updatedAt"];

  constructor(props: HorarioFuncionamentoProps) {
    this.validarDiaSemana(props.diaSemana);

    if (props.aberto) {
      if (!props.abertura || !props.fechamento) {
        throw new Error(
          "Horários de abertura e fechamento são obrigatórios quando o dia está aberto.",
        );
      }
      this.validarFormatoHorario(props.abertura);
      this.validarFormatoHorario(props.fechamento);
      this.validarIntervalo(props.abertura, props.fechamento);
    }

    this.id = props.id;
    this.diaSemana = props.diaSemana;
    this.aberto = props.aberto;
    this.abertura = props.abertura;
    this.fechamento = props.fechamento;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /**
   * Configura o dia como aberto e define os horários no formato "HH:mm".
   */
  public definirHorario(abertura: string, fechamento: string): void {
    this.validarFormatoHorario(abertura);
    this.validarFormatoHorario(fechamento);
    this.validarIntervalo(abertura, fechamento);

    this.aberto = true;
    this.abertura = abertura;
    this.fechamento = fechamento;
    this.updatedAt = new Date();
  }

  /**
   * Marca o dia como fechado (ex: domingos ou feriados).
   */
  public fecharDia(): void {
    this.aberto = false;
    this.abertura = null; // Troque para "" se no seu schema.prisma não aceitar null
    this.fechamento = null;
    this.updatedAt = new Date();
  }

  public sobrepoe(outra: HorarioFuncionamento): boolean {
    if (!this.aberto || !outra.aberto) return false;
    if (this.diaSemana !== outra.diaSemana) return false;
    if (
      !this.abertura ||
      !this.fechamento ||
      !outra.abertura ||
      !outra.fechamento
    )
      return false;

    const inicioA = this.paraMinutos(this.abertura);
    const fimA = this.paraMinutos(this.fechamento);
    const inicioB = this.paraMinutos(outra.abertura);
    const fimB = this.paraMinutos(outra.fechamento);

    return inicioA < fimB && inicioB < fimA;
  }

  private validarDiaSemana(dia: HorarioFuncionamentoData["diaSemana"]): void {
    // Se no Prisma `diaSemana` for um Enum (ex: 'SEGUNDA' | 'TERCA'), remova este bloco
    // ou valide contra os valores do Enum. Se for Int (0 a 6), mantenha:
    if (
      typeof dia === "number" &&
      (!Number.isInteger(dia) || dia < 0 || dia > 6)
    ) {
      throw new Error(
        "Dia da semana inválido. Deve ser um inteiro entre 0 (Domingo) e 6 (Sábado).",
      );
    }
  }

  private validarFormatoHorario(horario: string): void {
    const regexHora = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;
    if (!regexHora.test(horario)) {
      throw new Error(
        `Horário inválido: "${horario}". O formato esperado é HH:mm (ex: 08:30).`,
      );
    }
  }

  private validarIntervalo(abertura: string, fechamento: string): void {
    if (this.paraMinutos(fechamento) <= this.paraMinutos(abertura)) {
      throw new Error(
        "O horário de fechamento deve ser após o horário de abertura.",
      );
    }
  }

  private paraMinutos(horario: string): number {
    const [horas, minutos] = horario.split(":").map(Number);
    return horas * 60 + minutos;
  }
}
