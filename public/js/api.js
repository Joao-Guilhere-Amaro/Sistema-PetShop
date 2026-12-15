/* Única camada que conhece o backend. As telas só usam api.*
   Nomes de campos e enums seguem o contrato Prisma (prisma/contract/*.prisma). */
const api = (() => {
  const C = window.PETMANAGER,
    P = "petmanager:";
  const tk = () => sessionStorage.getItem(P + "token");

  /* ---------- backend real ---------- */
  async function http(method, path, body) {
    let r;
    try {
      r = await fetch(C.API_URL + path, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(tk() ? { Authorization: "Bearer " + tk() } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw new Error(
        "Não foi possível conectar ao servidor. Verifique se o backend está rodando.",
      );
    }
    if (r.status === 401 && path !== "/auth/login") {
      logout();
      location.hash = "";
      location.reload();
      throw new Error("Sessão expirada.");
    }
    const data = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok)
      throw new Error(
        data?.message ||
          data?.error ||
          (Array.isArray(data?.errors)
            ? data.errors.map((e) => e.message || e).join("; ")
            : "") ||
          "Erro " + r.status,
      );
    return data;
  }
  async function httpUpload(path, file, descricao) {
    const fd = new FormData();
    fd.append("arquivo", file);
    if (descricao) fd.append("descricao", descricao);
    let r;
    try {
      r = await fetch(C.API_URL + path, {
        method: "POST",
        headers: tk() ? { Authorization: "Bearer " + tk() } : {},
        body: fd,
      });
    } catch (e) {
      throw new Error("Não foi possível conectar ao servidor.");
    }
    const data = await r.json().catch(() => null);
    if (!r.ok)
      throw new Error(data?.message || data?.error || "Erro " + r.status);
    return data;
  }

  /* ---------- simulação local (USE_MOCK) ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const dd = (o) => {
    const d = new Date(Date.now() + o * 864e5);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const at = (o, h, m = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + o);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const now0 = () => new Date().toISOString();
  const seed = () => ({
    empresa: {
      razaoSocial: "Pet Amigo Comércio de Produtos Animais Ltda",
      nomeFantasia: "Pet Amigo",
      cnpj: "11.222.333/0001-81",
      inscricaoEstadual: "",
      email: "contato@petamigo.com",
      telefone: "(82) 3000-0000",
      cep: "57990-000",
      logradouro: "Rua Principal",
      numero: "100",
      complemento: "",
      bairro: "Centro",
      cidade: "Palmares",
      uf: "PE",
    },
    cfg_sistema: {
      nomeSistema: "PetManager",
      fusoHorario: "America/Maceio",
      moeda: "BRL",
      tema: "SISTEMA",
      permiteVendaSemEstoque: false,
      alertaEstoqueBaixo: true,
      diasAlertaVencimento: 30,
    },
    cfg_agendamento: {
      duracaoPadraoMinutos: 30,
      intervaloEntreAgendamentosMinutos: 0,
      antecedenciaMinimaMinutos: 0,
      diasAntecedenciaMaxima: 90,
      limiteCancelamentoHoras: 24,
      permiteEncaixe: true,
      confirmacaoAutomatica: false,
    },
    cfg_recibo: {
      cabecalho: "Pet Amigo",
      rodape: "Obrigado pela preferência!",
      exibirLogo: true,
      exibirCnpj: true,
      exibirEndereco: true,
      exibirTelefone: true,
      observacoesPadrao: "",
    },
    cfg_horarios: [
      "SEGUNDA",
      "TERCA",
      "QUARTA",
      "QUINTA",
      "SEXTA",
      "SABADO",
      "DOMINGO",
    ].map((d, i) => ({
      id: i + 1,
      diaSemana: d,
      aberto: i < 6,
      abertura: i < 6 ? "08:00" : null,
      fechamento: i < 5 ? "18:00" : i === 5 ? "13:00" : null,
    })),
    usuarios: [
      {
        id: 1,
        email: "admin@petmanager.com",
        username: "admin",
        name: "Administrador",
        papel: "ADMIN",
        ativo: true,
        ultimoLogin: null,
      },
      {
        id: 2,
        email: "atendente@petmanager.com",
        username: "atendente",
        name: "Atendente Demo",
        papel: "ATENDENTE",
        ativo: true,
        ultimoLogin: null,
      },
    ],
    funcionarios: [
      {
        id: 1,
        nome: "Paula Reis",
        cpf: "",
        cargo: "Tosadora",
        telefone: "(82) 99999-1111",
        comissao: 35,
        admissao: "2024-03-01",
        desligamento: null,
        ativo: true,
        userId: null,
      },
      {
        id: 2,
        nome: "Rafael Nunes",
        cpf: "",
        cargo: "Gerente",
        telefone: "(82) 99999-2222",
        comissao: 0,
        admissao: "2023-08-15",
        desligamento: null,
        ativo: true,
        userId: 1,
      },
    ],
    clientes: [
      {
        id: 1,
        nome: "Marina Souza",
        cpfCnpj: "529.982.247-25",
        email: "marina@email.com",
        telefone: "(82) 99912-3401",
        whatsapp: true,
        cep: "57990-000",
        logradouro: "Rua das Flores",
        numero: "25",
        complemento: "",
        bairro: "Centro",
        cidade: "Palmares",
        uf: "PE",
        observacoes: "",
        ativo: true,
      },
      {
        id: 2,
        nome: "Carlos Lima",
        cpfCnpj: "",
        email: "carlos@email.com",
        telefone: "(82) 98877-1020",
        whatsapp: false,
        cep: "",
        logradouro: "",
        numero: "",
        complemento: "",
        bairro: "",
        cidade: "Maragogi",
        uf: "AL",
        observacoes: "Prefere atendimento à tarde",
        ativo: true,
      },
    ],
    animais: [
      {
        id: 1,
        clienteId: 1,
        nome: "Thor",
        especie: "CACHORRO",
        raca: "Golden Retriever",
        sexo: "MACHO",
        nascimento: "2022-05-10",
        pesoKg: 31,
        castrado: true,
        pelagem: "Dourada",
        observacoes: "Sensível a secador",
        alerta: "Alergia a shampoo com perfume",
        ativo: true,
      },
      {
        id: 2,
        clienteId: 1,
        nome: "Mel",
        especie: "GATO",
        raca: "SRD",
        sexo: "FEMEA",
        nascimento: "2024-01-20",
        pesoKg: 4,
        castrado: false,
        pelagem: "Rajada",
        observacoes: "",
        alerta: "",
        ativo: true,
      },
      {
        id: 3,
        clienteId: 2,
        nome: "Bidu",
        especie: "CACHORRO",
        raca: "Poodle",
        sexo: "MACHO",
        nascimento: "2020-09-02",
        pesoKg: 7,
        castrado: true,
        pelagem: "Branca",
        observacoes: "",
        alerta: "",
        ativo: true,
      },
    ],
    servicos: [
      {
        id: 1,
        nome: "Banho",
        descricao: "",
        preco: 55,
        duracaoMinutos: 60,
        ativo: true,
      },
      {
        id: 2,
        nome: "Banho e tosa",
        descricao: "",
        preco: 90,
        duracaoMinutos: 120,
        ativo: true,
      },
      {
        id: 3,
        nome: "Tosa higiênica",
        descricao: "",
        preco: 40,
        duracaoMinutos: 40,
        ativo: true,
      },
    ],
    categorias: [
      { id: 1, nome: "Alimentação", descricao: "", ativo: true },
      { id: 2, nome: "Higiene", descricao: "", ativo: true },
      { id: 3, nome: "Acessórios", descricao: "", ativo: true },
    ],
    fornecedores: [
      {
        id: 1,
        razaoSocial: "Distribuidora Pet Norte Ltda",
        nomeFantasia: "Pet Norte",
        cnpj: "11.444.777/0001-61",
        email: "vendas@petnorte.com",
        telefone: "(81) 3333-4444",
        ativo: true,
      },
    ],
    produtos: [
      {
        id: 1,
        nome: "Ração premium 15 kg",
        descricao: "",
        sku: "RAC-15",
        codigoBarras: "",
        unidade: "PACOTE",
        precoCusto: 140,
        precoVenda: 189.9,
        estoqueMinimo: 5,
        ativo: true,
        categoriaId: 1,
        fornecedorId: 1,
      },
      {
        id: 2,
        nome: "Shampoo neutro 500 ml",
        descricao: "",
        sku: "SHA-500",
        codigoBarras: "",
        unidade: "FRASCO",
        precoCusto: 18,
        precoVenda: 32,
        estoqueMinimo: 4,
        ativo: true,
        categoriaId: 2,
        fornecedorId: 1,
      },
      {
        id: 3,
        nome: "Coleira ajustável M",
        descricao: "",
        sku: "COL-M",
        codigoBarras: "",
        unidade: "UNIDADE",
        precoCusto: 20,
        precoVenda: 45,
        estoqueMinimo: 3,
        ativo: true,
        categoriaId: 3,
        fornecedorId: null,
      },
    ],
    estoque_mov: [
      {
        id: 1,
        produtoId: 1,
        tipo: "ENTRADA",
        quantidade: 4,
        custoUnitario: 140,
        motivo: "Estoque inicial",
        observacoes: "",
        dataHora: at(-10, 9),
        usuarioId: 1,
        compraId: null,
        vendaId: null,
      },
      {
        id: 2,
        produtoId: 2,
        tipo: "ENTRADA",
        quantidade: 12,
        custoUnitario: 18,
        motivo: "Estoque inicial",
        observacoes: "",
        dataHora: at(-10, 9),
        usuarioId: 1,
        compraId: null,
        vendaId: null,
      },
      {
        id: 3,
        produtoId: 3,
        tipo: "ENTRADA",
        quantidade: 2,
        custoUnitario: 20,
        motivo: "Estoque inicial",
        observacoes: "",
        dataHora: at(-10, 9),
        usuarioId: 1,
        compraId: null,
        vendaId: null,
      },
      {
        id: 4,
        produtoId: 1,
        tipo: "SAIDA",
        quantidade: 1,
        custoUnitario: null,
        motivo: null,
        observacoes: "",
        dataHora: at(0, 8),
        usuarioId: 1,
        compraId: null,
        vendaId: 1,
      },
    ],
    compras: [
      {
        id: 1,
        numero: "NF-1001",
        fornecedorId: 1,
        dataCompra: at(-1, 10),
        dataRecebimento: null,
        status: "PENDENTE",
        valorTotal: 700,
        observacoes: "",
        usuarioId: 1,
        itens: [{ id: 1, produtoId: 1, quantidade: 5, custoUnitario: 140 }],
      },
    ],
    agendamentos: [
      {
        id: 1,
        clienteId: 1,
        animalId: 1,
        funcionarioId: 1,
        inicio: at(0, 9),
        fim: at(0, 11),
        status: "CONFIRMADO",
        observacoes: "",
        canceladoEm: null,
        motivoCancelamento: null,
        itens: [
          { id: 1, servicoId: 2, precoAplicado: 90, duracaoMinutos: 120 },
        ],
      },
      {
        id: 2,
        clienteId: 2,
        animalId: 3,
        funcionarioId: 1,
        inicio: at(0, 11, 30),
        fim: at(0, 12, 30),
        status: "EM_ANDAMENTO",
        observacoes: "",
        canceladoEm: null,
        motivoCancelamento: null,
        itens: [{ id: 2, servicoId: 1, precoAplicado: 55, duracaoMinutos: 60 }],
      },
      {
        id: 3,
        clienteId: 1,
        animalId: 2,
        funcionarioId: 1,
        inicio: at(0, 14),
        fim: at(0, 14, 40),
        status: "AGENDADO",
        observacoes: "",
        canceladoEm: null,
        motivoCancelamento: null,
        itens: [{ id: 3, servicoId: 3, precoAplicado: 40, duracaoMinutos: 40 }],
      },
      {
        id: 4,
        clienteId: 2,
        animalId: 3,
        funcionarioId: 1,
        inicio: at(1, 9),
        fim: at(1, 10),
        status: "AGENDADO",
        observacoes: "",
        canceladoEm: null,
        motivoCancelamento: null,
        itens: [{ id: 4, servicoId: 1, precoAplicado: 55, duracaoMinutos: 60 }],
      },
    ],
    vendas: [
      {
        id: 1,
        numero: "000001",
        dataVenda: at(0, 8),
        status: "CONCLUIDA",
        clienteId: 1,
        funcionarioId: 2,
        subtotal: 189.9,
        desconto: 0,
        valorTotal: 189.9,
        observacoes: "",
        canceladaEm: null,
        motivoCancelamento: null,
        itens: [
          {
            id: 1,
            produtoId: 1,
            servicoId: null,
            descricao: "Ração premium 15 kg",
            quantidade: 1,
            precoUnitario: 189.9,
            desconto: 0,
          },
        ],
        pagamentos: [
          {
            id: 1,
            forma: "PIX",
            status: "APROVADO",
            valor: 189.9,
            dataPagamento: at(0, 8),
            parcelas: 1,
            bandeira: null,
            codigoAutorizacao: null,
            estornos: [],
          },
        ],
      },
    ],
    caixas: [
      {
        id: 1,
        usuarioId: 1,
        dataAbertura: at(0, 7, 55),
        dataFechamento: null,
        status: "ABERTO",
        valorAbertura: 200,
        valorFechamento: null,
        observacoes: "",
      },
    ],
    caixa_mov: [
      {
        id: 1,
        caixaId: 1,
        tipo: "VENDA",
        valor: 189.9,
        descricao: "Venda 000001 (Pix)",
        dataHora: at(0, 8),
        pagamentoId: 1,
        despesaId: null,
      },
    ],
    despesas: [
      {
        id: 1,
        descricao: "Aluguel da loja",
        categoria: "ALUGUEL",
        fornecedorId: null,
        valor: 1800,
        vencimento: dd(5),
        pagoEm: null,
        status: "PENDENTE",
        observacoes: "",
        canceladaEm: null,
        motivoCancelamento: null,
      },
      {
        id: 2,
        descricao: "Conta de energia",
        categoria: "ENERGIA",
        fornecedorId: null,
        valor: 420,
        vencimento: dd(-3),
        pagoEm: at(-3, 10),
        status: "PAGA",
        observacoes: "",
        canceladaEm: null,
        motivoCancelamento: null,
      },
      {
        id: 3,
        descricao: "Internet",
        categoria: "INTERNET",
        fornecedorId: null,
        valor: 120,
        vencimento: dd(-1),
        pagoEm: null,
        status: "PENDENTE",
        observacoes: "",
        canceladaEm: null,
        motivoCancelamento: null,
      },
    ],
    auditoria: [],
  });
  const load = (n) => {
    try {
      const v = localStorage.getItem(P + n);
      if (v) return JSON.parse(v);
    } catch (e) {}
    return seed()[n] ?? [];
  };
  const save = (n, d) => {
    try {
      localStorage.setItem(P + n, JSON.stringify(d));
    } catch (e) {}
  };
  const UNIQ = {
    clientes: ["cpfCnpj"],
    servicos: ["nome"],
    categorias: ["nome"],
    produtos: ["sku", "codigoBarras"],
    usuarios: ["email"],
    fornecedores: ["cnpj"],
    funcionarios: ["cpf"],
  };
  const ENT = ["ENTRADA", "AJUSTE_ENTRADA"];

  async function mock(method, path, body) {
    const [res, a, b] = path.split("?")[0].split("/").filter(Boolean);
    const now = now0(),
      S = load,
      W = save,
      nid = (d) => Math.max(0, ...d.map((x) => x.id)) + 1,
      fail = (m) => {
        throw new Error(m);
      };
    const aud = (acao, ent, id, desc, novo) => {
      if (["auditoria", "auth"].includes(res)) return;
      const l = S("auditoria");
      l.push({
        id: nid(l),
        acao,
        entidade: ent,
        entidadeId: String(id ?? ""),
        descricao: desc,
        dadosAnteriores: null,
        dadosNovos: novo || null,
        usuarioId: 1,
        ip: "127.0.0.1",
        criadoEm: now,
      });
      W("auditoria", l);
    };
    const saldo = (pid) =>
      S("estoque_mov")
        .filter((m) => m.produtoId == pid)
        .reduce(
          (s, m) => s + (ENT.includes(m.tipo) ? 1 : -1) * m.quantidade,
          0,
        );
    const caixaAberto = () => S("caixas").find((c) => c.status === "ABERTO");
    const movCaixa = (tipo, valor, descricao, extra = {}) => {
      const c = caixaAberto();
      if (!c) return null;
      const mv = S("caixa_mov");
      mv.push({
        id: nid(mv),
        caixaId: c.id,
        tipo,
        valor,
        descricao,
        dataHora: now,
        pagamentoId: null,
        despesaId: null,
        ...extra,
      });
      W("caixa_mov", mv);
      return c;
    };
    const movEstoque = (m) => {
      const mv = S("estoque_mov");
      const it = {
        id: nid(mv),
        custoUnitario: null,
        motivo: null,
        observacoes: "",
        dataHora: now,
        usuarioId: 1,
        compraId: null,
        vendaId: null,
        ...m,
      };
      mv.push(it);
      W("estoque_mov", mv);
      return it;
    };

    if (path === "/auth/login") {
      const u = S("usuarios").find((x) => x.email === body.email) || {
        id: 1,
        name: "Administrador",
        papel: "ADMIN",
      };
      if (u.ativo === false) fail("Usuário inativo.");
      return {
        token: "demo",
        usuario: {
          id: u.id,
          nome: u.name || body.email,
          email: body.email,
          papel: u.papel,
        },
      };
    }
    if (res === "empresa" || res === "configuracoes") {
      const key = res === "empresa" ? "empresa" : "cfg_" + a;
      if (method === "PUT") {
        W(key, body);
        aud("ATUALIZACAO", key, 1, "Configuração atualizada", body);
        return body;
      }
      return S(key);
    }
    if (res === "caixa") {
      const cx = S("caixas"),
        ab = cx.find((c) => c.status === "ABERTO");
      if (a === "atual")
        return ab
          ? {
              ...ab,
              movimentacoes: S("caixa_mov").filter((m) => m.caixaId === ab.id),
            }
          : null;
      if (a === "abrir") {
        if (ab) fail("Já existe um caixa aberto.");
        const c = {
          id: nid(cx),
          usuarioId: 1,
          dataAbertura: now,
          dataFechamento: null,
          status: "ABERTO",
          valorAbertura: +body.valorAbertura || 0,
          valorFechamento: null,
          observacoes: body.observacoes || "",
        };
        cx.push(c);
        W("caixas", cx);
        aud("CRIACAO", "caixa", c.id, "Abertura de caixa", body);
        return c;
      }
      if (a === "fechar") {
        if (!ab) fail("Não há caixa aberto.");
        Object.assign(ab, {
          status: "FECHADO",
          dataFechamento: now,
          valorFechamento: +body.valorFechamento,
          observacoes: body.observacoes || ab.observacoes,
        });
        W("caixas", cx);
        aud("ATUALIZACAO", "caixa", ab.id, "Fechamento de caixa", body);
        return ab;
      }
      if (a === "movimentacoes") {
        if (!ab) fail("Abra o caixa primeiro.");
        if (!(+body.valor > 0)) fail("Informe um valor maior que zero.");
        const c = movCaixa(body.tipo, +body.valor, body.descricao);
        aud("CRIACAO", "caixa_mov", c.id, body.tipo, body);
        return c;
      }
      return cx
        .map((c) => ({
          ...c,
          movimentacoes: S("caixa_mov").filter((m) => m.caixaId === c.id),
        }))
        .reverse();
    }
    if (res === "estoque") {
      if (a === "saldos")
        return S("produtos").map((p) => ({
          produtoId: p.id,
          saldo: saldo(p.id),
        }));
      if (method === "POST") {
        if (!(+body.quantidade > 0))
          fail("Quantidade deve ser maior que zero.");
        if (body.tipo.startsWith("AJUSTE") && !body.motivo)
          fail("Informe o motivo do ajuste.");
        if (
          !ENT.includes(body.tipo) &&
          +body.quantidade > saldo(body.produtoId)
        )
          fail("Saldo insuficiente em estoque.");
        const it = movEstoque({ ...body, quantidade: +body.quantidade });
        aud("CRIACAO", "estoque", it.id, body.tipo, body);
        return it;
      }
      return S("estoque_mov").slice().reverse();
    }
    if (res === "vendas" && method === "POST" && !a) {
      const itens = body.itens || [],
        pg = body.pagamentos || [];
      if (!itens.length) fail("Adicione ao menos um item.");
      if (!caixaAberto()) fail("Abra o caixa antes de registrar a venda.");
      const permite = S("cfg_sistema").permiteVendaSemEstoque;
      itens.forEach((i) => {
        if (i.produtoId && !permite && i.quantidade > saldo(i.produtoId))
          fail(`Estoque insuficiente: ${i.descricao}.`);
      });
      const subtotal = itens.reduce(
          (s, i) => s + i.quantidade * i.precoUnitario - (i.desconto || 0),
          0,
        ),
        desc = +body.desconto || 0,
        total = +(subtotal - desc).toFixed(2);
      if (desc > subtotal) fail("Desconto maior que o subtotal.");
      if (Math.abs(pg.reduce((s, p) => s + p.valor, 0) - total) > 0.009)
        fail("A soma dos pagamentos deve ser igual ao total da venda.");
      const vd = S("vendas"),
        id = nid(vd);
      const v = {
        id,
        numero: String(id).padStart(6, "0"),
        dataVenda: now,
        status: "CONCLUIDA",
        clienteId: body.clienteId ?? null,
        funcionarioId: body.funcionarioId ?? null,
        subtotal,
        desconto: desc,
        valorTotal: total,
        observacoes: body.observacoes || "",
        canceladaEm: null,
        motivoCancelamento: null,
        itens: itens.map((i, n) => ({
          ...i,
          id: n + 1,
          produtoId: i.produtoId ?? null,
          servicoId: i.servicoId ?? null,
        })),
        pagamentos: [],
      };
      const allp = vd.flatMap((x) => x.pagamentos);
      let pid = Math.max(0, ...allp.map((p) => p.id));
      pg.forEach((p) => {
        const np = {
          ...p,
          id: ++pid,
          status: "APROVADO",
          dataPagamento: now,
          estornos: [],
        };
        v.pagamentos.push(np);
        movCaixa("VENDA", p.valor, `Venda ${v.numero} (${p.forma})`, {
          pagamentoId: np.id,
        });
      });
      itens
        .filter((i) => i.produtoId)
        .forEach((i) =>
          movEstoque({
            produtoId: i.produtoId,
            tipo: "SAIDA",
            quantidade: i.quantidade,
            vendaId: id,
          }),
        );
      vd.push(v);
      W("vendas", vd);
      aud("CRIACAO", "vendas", id, "Venda " + v.numero, body);
      return v;
    }
    if (res === "vendas" && b === "cancelar") {
      const vd = S("vendas"),
        v = vd.find((x) => x.id == a);
      if (!v) fail("Venda não encontrada.");
      if (v.status === "CANCELADA") fail("Venda já cancelada.");
      if (!body.motivo) fail("Informe o motivo.");
      Object.assign(v, {
        status: "CANCELADA",
        canceladaEm: now,
        motivoCancelamento: body.motivo,
      });
      v.itens
        .filter((i) => i.produtoId)
        .forEach((i) =>
          movEstoque({
            produtoId: i.produtoId,
            tipo: "AJUSTE_ENTRADA",
            quantidade: i.quantidade,
            motivo: "Cancelamento da venda " + v.numero,
            vendaId: v.id,
          }),
        );
      W("vendas", vd);
      aud("ATUALIZACAO", "vendas", v.id, "Cancelamento", body);
      return v;
    }
    if (res === "pagamentos" && b === "estornar") {
      const vd = S("vendas"),
        v = vd.find((x) => x.pagamentos.some((p) => p.id == a)),
        p = v?.pagamentos.find((x) => x.id == a);
      if (!p) fail("Pagamento não encontrado.");
      const jaEst = sumE(p),
        valor = +body.valor;
      if (!body.motivo) fail("Informe o motivo.");
      if (!(valor > 0) || valor > p.valor - jaEst + 0.001)
        fail("Valor do estorno maior que o disponível.");
      p.estornos.push({
        id: Date.now() % 1e6,
        valor,
        motivo: body.motivo,
        estornadoEm: now,
        usuarioId: 1,
      });
      if (jaEst + valor >= p.valor - 0.001) p.status = "ESTORNADO";
      movCaixa("ESTORNO", valor, `Estorno da venda ${v.numero}`, {
        pagamentoId: p.id,
      });
      W("vendas", vd);
      aud("CRIACAO", "estornos", p.id, "Estorno", body);
      return p;
      function sumE(x) {
        return x.estornos.reduce((s, e) => s + e.valor, 0);
      }
    }
    if (res === "compras" && (b === "receber" || b === "cancelar")) {
      const cp = S("compras"),
        c = cp.find((x) => x.id == a);
      if (!c) fail("Compra não encontrada.");
      if (c.status !== "PENDENTE")
        fail("Só compras pendentes podem ser alteradas.");
      if (b === "receber") {
        c.status = "RECEBIDA";
        c.dataRecebimento = now;
        c.itens.forEach((i) =>
          movEstoque({
            produtoId: i.produtoId,
            tipo: "ENTRADA",
            quantidade: i.quantidade,
            custoUnitario: i.custoUnitario,
            compraId: c.id,
            motivo: "Compra " + (c.numero || "#" + c.id),
          }),
        );
      } else c.status = "CANCELADA";
      W("compras", cp);
      aud("ATUALIZACAO", "compras", c.id, b, body);
      return c;
    }
    if (res === "compras" && method === "POST") {
      if (!body.itens?.length) fail("Adicione ao menos um item.");
      const cp = S("compras");
      const c = {
        ...body,
        id: nid(cp),
        dataCompra: now,
        dataRecebimento: null,
        status: "PENDENTE",
        valorTotal: body.itens.reduce(
          (s, i) => s + i.quantidade * i.custoUnitario,
          0,
        ),
        usuarioId: 1,
        itens: body.itens.map((i, n) => ({ ...i, id: n + 1 })),
      };
      cp.push(c);
      W("compras", cp);
      aud("CRIACAO", "compras", c.id, "Compra", body);
      return c;
    }
    if (res === "despesas" && (b === "pagar" || b === "cancelar")) {
      const ds = S("despesas"),
        d = ds.find((x) => x.id == a);
      if (!d) fail("Despesa não encontrada.");
      if (d.status !== "PENDENTE")
        fail("Só despesas pendentes podem ser alteradas.");
      if (b === "pagar") {
        if (!caixaAberto()) fail("Abra o caixa para registrar o pagamento.");
        Object.assign(d, { status: "PAGA", pagoEm: now });
        movCaixa("DESPESA", d.valor, d.descricao, { despesaId: d.id });
      } else {
        if (!body.motivo) fail("Informe o motivo.");
        Object.assign(d, {
          status: "CANCELADA",
          canceladaEm: now,
          motivoCancelamento: body.motivo,
        });
      }
      W("despesas", ds);
      aud("ATUALIZACAO", "despesas", d.id, b, body);
      return d;
    }
    if (res === "auditoria") return S("auditoria").slice().reverse();
    if (res === "animais" && b === "anexos")
      return S("anexos").filter((x) => x.animalId == a);
    if (res === "anexos" && method === "DELETE") {
      W(
        "anexos",
        S("anexos").filter((x) => x.id != a),
      );
      aud("EXCLUSAO", "anexos", a, "Anexo removido");
      return null;
    }

    /* CRUD genérico */
    const d = S(res),
      dup = (it, ignore) =>
        (UNIQ[res] || []).forEach((k) => {
          if (
            it[k] &&
            d.some((x) => x.id != ignore && x[k] === it[k] && x.ativo !== false)
          )
            fail(`Já existe um registro com este valor em "${k}".`);
        });
    if (method === "GET") return a ? d.find((x) => x.id == a) : d;
    if (method === "POST") {
      const it = { ...body, id: nid(d), createdAt: now, updatedAt: now };
      dup(it);
      if (res === "agendamentos") {
        if (!body.itens?.length) fail("Escolha ao menos um serviço.");
        if (new Date(body.fim) <= new Date(body.inicio))
          fail("O fim deve ser depois do início.");
        it.itens = body.itens.map((x, n) => ({ ...x, id: n + 1 }));
      }
      if (res === "usuarios") {
        delete it.senha;
        it.senhaHash = "hash";
        it.ultimoLogin = null;
      }
      d.push(it);
      W(res, d);
      aud("CRIACAO", res, it.id, res, body);
      return it;
    }
    if (method === "PUT") {
      const it = d.find((x) => x.id == a);
      if (!it) fail("Registro não encontrado.");
      dup({ ...it, ...body }, it.id);
      Object.assign(it, body, { updatedAt: now });
      if (res === "usuarios") delete it.senha;
      if (res === "agendamentos") {
        if (body.itens)
          it.itens = body.itens.map((x, n) => ({ ...x, id: n + 1 }));
        if (
          ["CANCELADO", "NAO_COMPARECEU"].includes(it.status) &&
          !it.canceladoEm
        )
          it.canceladoEm = now;
      }
      W(res, d);
      aud("ATUALIZACAO", res, it.id, res, body);
      return it;
    }
    if (method === "DELETE") {
      W(
        res,
        d.filter((x) => x.id != a),
      );
      aud("EXCLUSAO", res, a, res);
      return null;
    }
  }

  const mockUpload = (path, file, descricao) =>
    new Promise((ok, no) => {
      const rd = new FileReader();
      rd.onerror = () => no(new Error("Não foi possível ler o arquivo."));
      rd.onload = () => {
        const ax = load("anexos"),
          id = Math.max(0, ...ax.map((x) => x.id)) + 1;
        const it = {
          id,
          animalId: +path.split("/")[2],
          nome: file.name,
          chave: "mock/" + id,
          mimeType: file.type,
          tamanhoBytes: file.size,
          descricao: descricao || null,
          url: rd.result,
          createdAt: now0(),
        };
        ax.push(it);
        save("anexos", ax);
        ok(it);
      };
      rd.readAsDataURL(file);
    });
  const request = (m, p, b) => (C.USE_MOCK ? mock : http)(m, p, b);
  const logout = () => {
    sessionStorage.removeItem(P + "token");
    sessionStorage.removeItem(P + "user");
  };
  return {
    request,
    logout,
    isAuth: () => !!tk(),
    me: () => {
      try {
        return JSON.parse(sessionStorage.getItem(P + "user")) || {};
      } catch (e) {
        return {};
      }
    },
    login: async (email, senha) => {
      if (!email || !senha) throw new Error("Informe e-mail e senha.");
      const r = await request("POST", "/auth/login", { email, senha });
      sessionStorage.setItem(P + "token", r.token);
      sessionStorage.setItem(P + "user", JSON.stringify(r.usuario));
    },
    list: async (n) => {
      const r = await request("GET", "/" + n);
      return Array.isArray(r) ? r : (r?.data ?? []);
    },
    upload: (p, f, d) => (C.USE_MOCK ? mockUpload : httpUpload)(p, f, d),
    get: (p) => request("GET", p),
    post: (p, b) => request("POST", p, b),
    put: (p, b) => request("PUT", p, b),
    create: (n, b) => request("POST", "/" + n, b),
    update: (n, id, b) => request("PUT", `/${n}/${id}`, b),
    remove: (n, id) => request("DELETE", `/${n}/${id}`),
  };
})();
