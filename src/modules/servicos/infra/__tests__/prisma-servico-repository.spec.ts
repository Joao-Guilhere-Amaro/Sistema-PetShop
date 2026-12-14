import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { contract } from "../../../../../prisma/db";
import type {
  ServicoCriacao,
  ServicoFiltros,
} from "../../application/ports/servico-repository";
import { CriarServico } from "../../application/use-cases/criar-servico";
import { ServicoNomeDuplicadoError } from "../../domain/errors";
import { Servico } from "../../domain/servico.entity";
import type { ServicoDatabase } from "../database";
import { PrismaServicoRepository } from "../prisma-servico-repository";

loadEnv({ override: true, quiet: true });

/**
 * Trava de segurança da integração: só roda em banco separado, com nome
 * terminando em `_test` e diferente do banco de desenvolvimento.
 */
function validarBancoDeTeste(): string {
  const url = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("TEST_DATABASE_URL ausente; abortando a integração.");
  }
  if (url === dev) {
    throw new Error(
      "TEST_DATABASE_URL não pode ser igual a DATABASE_URL; abortando a integração.",
    );
  }

  const nome = new URL(url).pathname.replace(/^\//, "");
  if (!nome.endsWith("_test")) {
    throw new Error(
      `Banco de teste inválido (${nome}); o nome precisa terminar em _test.`,
    );
  }

  return url;
}

const testUrl = validarBancoDeTeste();
const testDb = postgres({ contract, url: testUrl }) as ServicoDatabase;
const servicos = new PrismaServicoRepository(testDb);
const criar = new CriarServico(servicos);

/** Prefixo único por execução: isola os registros e permite limpar depois. */
const marcador = `it${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const idsDeVenda: number[] = [];
const idsDeItemVenda: number[] = [];
const idsDeAgendamento: number[] = [];
const idsDeItemAgendamento: number[] = [];
const idsDeAnimal: number[] = [];
const idsDeCliente: number[] = [];

/** Remove na ordem das FKs: filhos antes, pais depois. */
async function limparTudo(): Promise<void> {
  if (idsDeItemVenda.length > 0) {
    await testDb.orm.public.ItemVenda.where((item) =>
      item.id.in(idsDeItemVenda),
    ).deleteAll();
    idsDeItemVenda.length = 0;
  }
  if (idsDeVenda.length > 0) {
    await testDb.orm.public.Venda.where((venda) =>
      venda.id.in(idsDeVenda),
    ).deleteAll();
    idsDeVenda.length = 0;
  }
  if (idsDeItemAgendamento.length > 0) {
    await testDb.orm.public.AgendamentoServico.where((item) =>
      item.id.in(idsDeItemAgendamento),
    ).deleteAll();
    idsDeItemAgendamento.length = 0;
  }
  if (idsDeAgendamento.length > 0) {
    await testDb.orm.public.Agendamento.where((agendamento) =>
      agendamento.id.in(idsDeAgendamento),
    ).deleteAll();
    idsDeAgendamento.length = 0;
  }
  await testDb.orm.public.Servico.where((servico) =>
    servico.nome.ilike(`${marcador}%`),
  ).deleteAll();
  if (idsDeAnimal.length > 0) {
    await testDb.orm.public.Animal.where((animal) =>
      animal.id.in(idsDeAnimal),
    ).deleteAll();
    idsDeAnimal.length = 0;
  }
  if (idsDeCliente.length > 0) {
    await testDb.orm.public.Cliente.where((cliente) =>
      cliente.id.in(idsDeCliente),
    ).deleteAll();
    idsDeCliente.length = 0;
  }
}

function dados(overrides: Partial<ServicoCriacao> = {}): ServicoCriacao {
  return {
    nome: `${marcador} Servico ${Math.random().toString(36).slice(2, 6)}`,
    descricao: "Descrição do serviço de teste.",
    preco: "90.00",
    duracaoMinutos: 120,
    ativo: true,
    ...overrides,
  };
}

function filtros(overrides: Partial<ServicoFiltros> = {}): ServicoFiltros {
  return {
    page: 1,
    limit: 20,
    ordenarPor: "nome",
    ordem: "asc",
    ...overrides,
  };
}

beforeEach(async () => {
  await limparTudo();
});

afterAll(async () => {
  await limparTudo();
  await testDb.close();
});

describe("PrismaServicoRepository (integração)", () => {
  it("cria e busca por id, tratando id inexistente", async () => {
    const criado = await servicos.criar(
      dados({ nome: `${marcador} Banho`, descricao: "Banho completo" }),
    );

    expect(criado.id).toBeGreaterThan(0);
    expect(criado.ativo).toBe(true);
    expect(criado.preco).toBe("90.00");
    expect(criado.duracaoMinutos).toBe(120);

    const encontrado = await servicos.buscarPorId(criado.id);
    expect(encontrado?.nome).toBe(`${marcador} Banho`);

    expect(await servicos.buscarPorId(9_999_999)).toBeNull();
  });

  it("busca por nome sem diferenciar caixa e sem espaços nas bordas", async () => {
    const criado = await servicos.criar(dados({ nome: `${marcador} Banho` }));

    const achado = await servicos.buscarPorNome(`  ${marcador} BANHO  `);

    expect(achado?.id).toBe(criado.id);
  });

  it("persiste a alteração e devolve null ao salvar id inexistente", async () => {
    const criado = await servicos.criar(dados({ nome: `${marcador} Tosa` }));
    const quando = new Date(Date.now() + 60_000);

    criado.atualizar({ preco: "105.00", duracaoMinutos: 150 }, quando);
    const salvo = await servicos.salvar(criado);

    expect(salvo?.preco).toBe("105.00");
    expect(salvo?.duracaoMinutos).toBe(150);
    expect(salvo?.updatedAt.toISOString()).toBe(quando.toISOString());

    const fantasma = new Servico({ ...criado, id: 9_999_999 });
    expect(await servicos.salvar(fantasma)).toBeNull();
  });

  it("duas criações simultâneas do repositório: uma vence, a outra vira 409", async () => {
    const mesmo = dados({ nome: `${marcador} Concorrente` });

    const resultados = await Promise.allSettled([
      servicos.criar(mesmo),
      servicos.criar(mesmo),
    ]);

    const aceitos = resultados.filter((r) => r.status === "fulfilled");
    const rejeitados = resultados.filter(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );

    expect(aceitos).toHaveLength(1);
    expect(rejeitados).toHaveLength(1);
    expect(rejeitados[0]?.reason).toBeInstanceOf(ServicoNomeDuplicadoError);
    expect(
      (
        await servicos.listar(
          filtros({ busca: `${marcador} Concorrente` }),
        )
      ).total,
    ).toBe(1);
  });

  it("duas requisições simultâneas pelo caso de uso: uma vence, a outra vira 409, nunca 500", async () => {
    const entrada = {
      nome: `${marcador} Corrida`,
      descricao: "Descrição do serviço de teste.",
      preco: "90.00",
      duracaoMinutos: 120,
    };

    const resultados = await Promise.allSettled([
      criar.executar(entrada),
      criar.executar(entrada),
    ]);

    const aceitos = resultados.filter((r) => r.status === "fulfilled");
    const rejeitados = resultados.filter(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );

    expect(aceitos).toHaveLength(1);
    expect(rejeitados).toHaveLength(1);
    expect(rejeitados[0]?.reason).toBeInstanceOf(ServicoNomeDuplicadoError);
    expect(
      (
        await servicos.listar(filtros({ busca: `${marcador} Corrida` }))
      ).total,
    ).toBe(1);
  });

  it("aplica filtros, ordenação por preço com desempate por id e paginação", async () => {
    const banho = await servicos.criar(
      dados({
        nome: `${marcador} Banho`,
        descricao: `${marcador} hidratacao`,
        preco: "90.00",
        duracaoMinutos: 120,
      }),
    );
    const tosa = await servicos.criar(
      dados({
        nome: `${marcador} Tosa`,
        descricao: "Tosa higiênica",
        preco: "40.00",
        duracaoMinutos: 30,
      }),
    );
    const consulta = await servicos.criar(
      dados({
        nome: `${marcador} Consulta`,
        descricao: "Consulta veterinária",
        preco: "40.00",
        duracaoMinutos: 30,
      }),
    );

    expect(banho.id).toBeLessThan(tosa.id);
    expect(tosa.id).toBeLessThan(consulta.id);

    const todos = await servicos.listar(filtros({ busca: marcador }));
    expect(todos.total).toBe(3);
    expect(todos.itens.map((servico) => servico.nome)).toEqual([
      `${marcador} Banho`,
      `${marcador} Consulta`,
      `${marcador} Tosa`,
    ]);

    // Busca pela descrição.
    expect(
      (await servicos.listar(filtros({ busca: "hidratacao" }))).total,
    ).toBe(1);

    // Filtro por situação.
    tosa.alterarStatus(false, new Date());
    await servicos.salvar(tosa);
    expect(
      (await servicos.listar(filtros({ busca: marcador, ativo: true }))).total,
    ).toBe(2);
    expect(
      (await servicos.listar(filtros({ busca: marcador, ativo: false }))).total,
    ).toBe(1);

    // Preço ascendente: empate Tosa/Consulta (40.00) resolvido pelo id.
    const porPrecoAsc = await servicos.listar(
      filtros({ busca: marcador, ordenarPor: "preco" }),
    );
    expect(porPrecoAsc.itens.map((servico) => servico.nome)).toEqual([
      `${marcador} Tosa`,
      `${marcador} Consulta`,
      `${marcador} Banho`,
    ]);

    // Preço descendente: empate resolvido pelo id em ordem inversa.
    const porPrecoDesc = await servicos.listar(
      filtros({ busca: marcador, ordenarPor: "preco", ordem: "desc" }),
    );
    expect(porPrecoDesc.itens.map((servico) => servico.nome)).toEqual([
      `${marcador} Banho`,
      `${marcador} Consulta`,
      `${marcador} Tosa`,
    ]);

    // Paginação com a ordenação padrão (nome).
    const primeiraPagina = await servicos.listar(
      filtros({ busca: marcador, limit: 2 }),
    );
    expect(primeiraPagina.itens).toHaveLength(2);
    expect(primeiraPagina.total).toBe(3);

    const segundaPagina = await servicos.listar(
      filtros({ busca: marcador, limit: 2, page: 2 }),
    );
    expect(segundaPagina.itens.map((servico) => servico.nome)).toEqual([
      `${marcador} Tosa`,
    ]);
  });

  it("alterar o preço não reescreve AgendamentoServico nem ItemVenda", async () => {
    const criado = await servicos.criar(
      dados({ nome: `${marcador} Historico`, preco: "90.00" }),
    );

    const cliente = await testDb.orm.public.Cliente.create({
      nome: `${marcador} Tutor`,
      telefone: "82999123401",
      whatsapp: false,
      ativo: true,
    });
    idsDeCliente.push(cliente.id);

    const animal = await testDb.orm.public.Animal.create({
      nome: `${marcador} Rex`,
      especie: "CACHORRO",
      clienteId: cliente.id,
      ativo: true,
    });
    idsDeAnimal.push(animal.id);

    const agendamento = await testDb.orm.public.Agendamento.create({
      clienteId: cliente.id,
      animalId: animal.id,
      inicio: new Date("2026-12-15T13:00:00.000Z"),
      fim: new Date("2026-12-15T15:00:00.000Z"),
      status: "AGENDADO",
    });
    idsDeAgendamento.push(agendamento.id);

    const itemAgendamento =
      await testDb.orm.public.AgendamentoServico.create({
        agendamentoId: agendamento.id,
        servicoId: criado.id,
        precoAplicado: "90.00",
        duracaoMinutos: 120,
      });
    idsDeItemAgendamento.push(itemAgendamento.id);

    const venda = await testDb.orm.public.Venda.create({
      status: "CONCLUIDA",
      subtotal: "90.00",
      desconto: "0.00",
      valorTotal: "90.00",
    });
    idsDeVenda.push(venda.id);

    const itemVenda = await testDb.orm.public.ItemVenda.create({
      vendaId: venda.id,
      servicoId: criado.id,
      descricao: `${marcador} Historico`,
      quantidade: "1.000",
      precoUnitario: "90.00",
      desconto: "0.00",
    });
    idsDeItemVenda.push(itemVenda.id);

    criado.atualizar({ preco: "105.00" }, new Date());
    const salvo = await servicos.salvar(criado);
    expect(salvo?.preco).toBe("105.00");

    const itemAgendamentoSalvo =
      await testDb.orm.public.AgendamentoServico.where((item) =>
        item.id.eq(itemAgendamento.id),
      ).first();
    const itemVendaSalvo = await testDb.orm.public.ItemVenda.where((item) =>
      item.id.eq(itemVenda.id),
    ).first();

    expect(Number(itemAgendamentoSalvo?.precoAplicado)).toBe(90);
    expect(itemAgendamentoSalvo?.duracaoMinutos).toBe(120);
    expect(Number(itemVendaSalvo?.precoUnitario)).toBe(90);
    expect(String(itemVendaSalvo?.descricao)).toBe(`${marcador} Historico`);
  });
});
