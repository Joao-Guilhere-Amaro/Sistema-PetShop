import { describe, it, expect } from "vitest";
import {
  HorarioFuncionamento,
  HorarioFuncionamentoData,
} from "../horario-funcionamento.entity";

describe("Entidade HorarioFuncionamento", () => {
  const dadosValidos: HorarioFuncionamentoData = {
    id: 1,
    diaSemana: "SEGUNDA" as any,
    aberto: true,
    abertura: "08:00" as any,
    fechamento: "18:00" as any,
    createdAt: new Date() as any,
    updatedAt: new Date() as any,
  };

  describe("Criação, status e formato", () => {
    it("deve criar um horário de funcionamento válido quando aberto = true", () => {
      const horario = new HorarioFuncionamento(dadosValidos);

      expect(horario.aberto).toBe(true);
      expect(horario.abertura).toBe("08:00");
      expect(horario.fechamento).toBe("18:00");
    });

    it("deve permitir criar um dia fechado (aberto = false) sem horários", () => {
      const horario = new HorarioFuncionamento({
        ...dadosValidos,
        aberto: false,
        abertura: null,
        fechamento: null,
      });

      expect(horario.aberto).toBe(false);
      expect(horario.abertura).toBeNull();
      expect(horario.fechamento).toBeNull();
    });

    it("deve lançar erro se aberto = true e abertura ou fechamento forem nulos", () => {
      expect(() => {
        new HorarioFuncionamento({
          ...dadosValidos,
          aberto: true,
          abertura: null,
          fechamento: "18:00" as any,
        });
      }).toThrow();
    });

    it("deve aceitar horários com segundos (HH:mm:ss) vindos do banco", () => {
      const horario = new HorarioFuncionamento({
        ...dadosValidos,
        abertura: "08:00:00" as any,
        fechamento: "18:00:00" as any,
      });

      expect(horario.abertura).toBe("08:00:00");
      expect(horario.fechamento).toBe("18:00:00");
    });

    it("deve lançar erro se o horário de fechamento for igual ou anterior ao de abertura", () => {
      expect(() => {
        new HorarioFuncionamento({
          ...dadosValidos,
          abertura: "08:00" as any,
          fechamento: "08:00" as any,
        });
      }).toThrow();

      expect(() => {
        new HorarioFuncionamento({
          ...dadosValidos,
          abertura: "18:00" as any,
          fechamento: "08:00" as any,
        });
      }).toThrow();
    });

    it("deve lançar erro se o formato da hora for inválido", () => {
      expect(() => {
        new HorarioFuncionamento({
          ...dadosValidos,
          abertura: "25:00" as any,
          fechamento: "18:00" as any,
        });
      }).toThrow();
    });
  });

  describe("Regra de sobreposição (sobrepoe)", () => {
    it("deve retornar false quando os turnos não se cruzam (manhã e tarde)", () => {
      const manha = new HorarioFuncionamento({
        ...dadosValidos,
        abertura: "08:00" as any,
        fechamento: "12:00" as any,
      });

      const tarde = new HorarioFuncionamento({
        ...dadosValidos,
        abertura: "14:00" as any,
        fechamento: "18:00" as any,
      });

      expect(manha.sobrepoe(tarde)).toBe(false);
    });

    it("deve retornar false quando um turno começa exatamente quando o outro termina", () => {
      const turno1 = new HorarioFuncionamento({
        ...dadosValidos,
        abertura: "08:00" as any,
        fechamento: "12:00" as any,
      });

      const turno2 = new HorarioFuncionamento({
        ...dadosValidos,
        abertura: "12:00" as any,
        fechamento: "18:00" as any,
      });

      expect(turno1.sobrepoe(turno2)).toBe(false);
    });

    it("deve retornar true quando há sobreposição entre horários do mesmo dia", () => {
      const turno1 = new HorarioFuncionamento({
        ...dadosValidos,
        abertura: "08:00" as any,
        fechamento: "13:00" as any,
      });

      const turno2 = new HorarioFuncionamento({
        ...dadosValidos,
        abertura: "12:00" as any,
        fechamento: "18:00" as any,
      });

      expect(turno1.sobrepoe(turno2)).toBe(true);
    });

    it("deve retornar false se um dos dias estiver fechado (aberto = false)", () => {
      const aberto = new HorarioFuncionamento(dadosValidos);
      const fechado = new HorarioFuncionamento({
        ...dadosValidos,
        aberto: false,
        abertura: null,
        fechamento: null,
      });

      expect(aberto.sobrepoe(fechado)).toBe(false);
    });
  });
});
