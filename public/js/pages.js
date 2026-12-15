/* Painel, financeiro (caixa) e relatórios. */
const topo = (t, s) =>
  `<header class="top"><div><h1>${t}</h1><p class="sub">${s}</p></div></header>`;
const strip = (a) =>
  `<section class="strip">${a.map(([v, l, w]) => `<div><b class="${w ? "warn" : ""}">${v}</b><span>${l}</span></div>`).join("")}</section>`;
const ranking = (o, u, f = (v) => v) =>
  Object.entries(o)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(
      ([k, v]) =>
        `<li><div><strong>${esc(k)}</strong></div><em class="tag">${f(v)} ${u}</em></li>`,
    )
    .join("") || '<li class="empty">Sem dados no período.</li>';
const vendaOk = (v) => v.status !== "CANCELADA";

PAGES.dashboard = async (el) => {
  const [ag, an, sv, pr, vd, ds, sal] = await lists(
    "agendamentos",
    "animais",
    "servicos",
    "produtos",
    "vendas",
    "despesas",
    "estoque/saldos",
  );
  const [cfg, cx] = await Promise.all([
    api.get("/configuracoes/sistema"),
    api.get("/caixa/atual"),
  ]);
  const hoje = isoHoje(),
    mes = hoje.slice(0, 7);
  const agH = ag
    .filter((a) => ldia(a.inicio) === hoje && a.status !== "CANCELADO")
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const vH = vd.filter((v) => vendaOk(v) && ldia(v.dataVenda) === hoje),
    vM = vd.filter((v) => vendaOk(v) && ldia(v.dataVenda).startsWith(mes));
  const baixo =
    cfg.alertaEstoqueBaixo === false
      ? []
      : pr.filter(
          (p) =>
            p.ativo !== false &&
            num(sal.find((s) => s.produtoId === p.id)?.saldo) <=
              num(p.estoqueMinimo),
        );
  const lim = addDias(hoje, cfg.diasAlertaVencimento ?? 30),
    pend = ds
      .filter((d) => d.status === "PENDENTE" && d.vencimento <= lim)
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const venc = pend.filter((d) => d.vencimento < hoje).length;
  el.innerHTML =
    topo(
      "Painel",
      new Date().toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    ) +
    strip([
      [brl(sum(vH.map((v) => v.valorTotal))), "vendido hoje"],
      [brl(sum(vM.map((v) => v.valorTotal))), "vendido no mês"],
      [agH.length, "agendamentos hoje"],
      [agH.filter((a) => a.status === "EM_ANDAMENTO").length, "em andamento"],
      [baixo.length, "produtos para repor", baixo.length],
      [cx ? "Aberto" : "Fechado", "caixa", !cx],
    ]) +
    `
  <div class="cols"><section class="panel"><h2>Agenda de hoje</h2>${agH.length ? `<ul class="list">${agH.map((a) => `<li><time>${hhmm(a.inicio)}</time><div><strong>${esc(nm(an, a.animalId))}</strong><span>${esc((a.itens || []).map((i) => nm(sv, i.servicoId)).join(", "))}</span></div>${tag(a.status, "statusAg")}</li>`).join("")}</ul>` : '<p class="empty">Nenhum atendimento hoje.</p>'}</section>
  <div class="stack2"><section class="panel"><h2>Repor estoque</h2>${baixo.length ? `<ul class="list">${baixo.map((p) => `<li><div><strong>${esc(p.nome)}</strong><span>mínimo ${fq(p.estoqueMinimo)}</span></div><em class="tag warn">${fq(sal.find((s) => s.produtoId === p.id)?.saldo)} em estoque</em></li>`).join("")}</ul>` : '<p class="empty">Nenhum produto abaixo do mínimo.</p>'}</section>
  <section class="panel"><h2>Contas a pagar${venc ? ` <em class="tag warn">${venc} vencida(s)</em>` : ""}</h2>${
    pend.length
      ? `<ul class="list">${pend
          .slice(0, 5)
          .map(
            (d) =>
              `<li><time>${fmtDate(d.vencimento)}</time><div><strong>${esc(d.descricao)}</strong></div><b>${brl(d.valor)}</b></li>`,
          )
          .join("")}</ul>`
      : '<p class="empty">Nada a vencer no período.</p>'
  }</section></div></div>`;
};

/* ---------- Financeiro ---------- */
PAGES.financeiro = (el, sub) =>
  tabs(
    el,
    "financeiro",
    "Financeiro",
    [
      ["caixa", "Caixa", viewCaixa],
      [
        "despesas",
        "Despesas",
        (c) =>
          crud(c, "despesas", {
            embedded: true,
            title: "Despesas e contas a pagar",
          }),
      ],
    ],
    sub,
  );

async function viewCaixa(el) {
  const [cx, hist] = await Promise.all([
    api.get("/caixa/atual"),
    api.get("/caixa"),
  ]);
  const movs = cx?.movimentacoes || [],
    ENTR = ["SUPRIMENTO", "VENDA", "AJUSTE_ENTRADA"];
  const ent = sum(
      movs.filter((m) => ENTR.includes(m.tipo)).map((m) => m.valor),
    ),
    sai = sum(movs.filter((m) => !ENTR.includes(m.tipo)).map((m) => m.valor)),
    esperado = cx ? num(cx.valorAbertura) + ent - sai : 0;
  el.innerHTML =
    (cx
      ? strip([
          [brl(cx.valorAbertura), "abertura"],
          [brl(ent), "entradas"],
          [brl(sai), "saídas"],
          [brl(esperado), "saldo esperado"],
        ]) +
        `<section class="panel caixa"><div><h2>Caixa aberto</h2><p class="sub">Desde ${fmtDT(cx.dataAbertura)}</p></div><div class="row"><button class="btn ghost" id="cmov">Suprimento / sangria</button><button class="btn" id="cfec">Fechar caixa</button></div></section>
    <div class="panel tablewrap"><table><thead><tr><th>Hora</th><th>Tipo</th><th>Descrição</th><th>Valor</th></tr></thead><tbody>${
      movs.length
        ? [...movs]
            .reverse()
            .map(
              (m) =>
                `<tr><td data-l="Hora">${fmtDT(m.dataHora)}</td><td data-l="Tipo">${esc(lbl("movCaixa", m.tipo))}</td><td data-l="Descrição">${esc(m.descricao)}</td><td data-l="Valor" class="${ENTR.includes(m.tipo) ? "" : "warn"}">${ENTR.includes(m.tipo) ? "+" : "−"}${brl(m.valor)}</td></tr>`,
            )
            .join("")
        : '<tr><td colspan="4" class="empty">Sem movimentações.</td></tr>'
    }</tbody></table></div>`
      : `<section class="panel caixa"><div><h2>Caixa fechado</h2><p class="sub">Abra o caixa para registrar vendas e pagamentos.</p></div><button class="btn" id="cabr">Abrir caixa</button></section>`) +
    `<h2 class="sec">Histórico de caixas</h2><div class="panel tablewrap"><table><thead><tr><th>Abertura</th><th>Fechamento</th><th>Valor inicial</th><th>Contado no fechamento</th><th>Status</th></tr></thead><tbody>${hist.length ? hist.map((c) => `<tr><td data-l="Abertura">${fmtDT(c.dataAbertura)}</td><td data-l="Fechamento">${fmtDT(c.dataFechamento)}</td><td data-l="Inicial">${brl(c.valorAbertura)}</td><td data-l="Contado">${c.valorFechamento != null ? brl(c.valorFechamento) : "—"}</td><td data-l="Status">${tag(c.status, "statusCaixa")}</td></tr>`).join("") : '<tr><td colspan="5" class="empty">Nenhum caixa registrado.</td></tr>'}</tbody></table></div>`;
  const re = () => viewCaixa(el);
  $("#cabr")?.addEventListener("click", () =>
    formDialog(
      "Abrir caixa",
      [
        {
          k: "valorAbertura",
          l: "Valor inicial contado (R$)",
          t: "money",
          req: 1,
          d: 0,
          w: 3,
        },
        { k: "observacoes", l: "Observações", w: 3 },
      ],
      null,
      {},
      async (d) => {
        await api.post("/caixa/abrir", d);
        toast("Caixa aberto");
        re();
      },
      { ok: "Abrir caixa" },
    ),
  );
  $("#cmov")?.addEventListener("click", () =>
    formDialog(
      "Movimentação de caixa",
      [
        {
          k: "tipo",
          l: "Tipo",
          t: "sel",
          e: "movCaixaManual",
          req: 1,
          d: "SUPRIMENTO",
          w: 3,
        },
        { k: "valor", l: "Valor (R$)", t: "money", req: 1, w: 3 },
        { k: "descricao", l: "Descrição", req: 1, w: 6 },
      ],
      null,
      {},
      async (d) => {
        await api.post("/caixa/movimentacoes", d);
        toast("Movimentação registrada");
        re();
      },
    ),
  );
  $("#cfec")?.addEventListener("click", () =>
    formDialog(
      "Fechar caixa",
      [
        {
          k: "valorFechamento",
          l: "Valor contado no fechamento (R$)",
          t: "money",
          req: 1,
          w: 6,
        },
        { k: "observacoes", l: "Observações", w: 6 },
      ],
      null,
      {},
      async (d) => {
        await api.post("/caixa/fechar", d);
        toast(`Caixa fechado. Diferença: ${brl(d.valorFechamento - esperado)}`);
        re();
      },
      {
        ok: "Fechar caixa",
        extra: `<p class="hint" id="dif">Saldo esperado: <b>${brl(esperado)}</b></p>`,
        onOpen: (f) => {
          f.valorFechamento.oninput = () =>
            ($("#dif").innerHTML =
              `Saldo esperado: <b>${brl(esperado)}</b> · Diferença: <b class="${Math.abs(f.valorFechamento.value - esperado) > 0.009 ? "warn" : ""}">${brl(f.valorFechamento.value - esperado)}</b>`);
        },
      },
    ),
  );
}

/* ---------- Relatórios ---------- */
PAGES.relatorios = async (el) => {
  const [vd, ag, an, sv, pr, cl, sal, mv, ds, fu] = await lists(
    "vendas",
    "agendamentos",
    "animais",
    "servicos",
    "produtos",
    "clientes",
    "estoque/saldos",
    "estoque",
    "despesas",
    "funcionarios",
  );
  const hoje = isoHoje(),
    P = JSON.parse(sessionStorage.getItem("rel") || "null") || {
      de: hoje.slice(0, 8) + "01",
      ate: hoje,
    };
  const no = (d) => {
    const s = ldia(d);
    return s >= P.de && s <= P.ate;
  };
  const V = vd.filter((v) => vendaOk(v) && no(v.dataVenda)),
    A = ag.filter((a) => a.status !== "CANCELADO" && no(a.inicio));
  const porForma = {};
  V.forEach((v) =>
    v.pagamentos
      .filter((p) => p.status !== "CANCELADO")
      .forEach(
        (p) =>
          (porForma[lbl("forma", p.forma)] =
            (porForma[lbl("forma", p.forma)] || 0) + p.valor),
      ),
  );
  const porServ = {},
    porCli = {};
  A.forEach((a) => {
    (a.itens || []).forEach((i) => {
      const n = nm(sv, i.servicoId);
      porServ[n] = (porServ[n] || 0) + 1;
    });
    const c = nm(cl, a.clienteId);
    porCli[c] = (porCli[c] || 0) + 1;
  });
  const tot = sum(V.map((v) => v.valorTotal)),
    desp = sum(
      ds
        .filter((d) => d.status === "PAGA" && d.pagoEm && no(d.pagoEm))
        .map((d) => d.valor),
    );
  const baixo = pr.filter(
    (p) =>
      p.ativo !== false &&
      num(sal.find((s) => s.produtoId === p.id)?.saldo) <= num(p.estoqueMinimo),
  );
  const comis = fu
    .map((f) => {
      const l = A.filter(
          (a) => a.status === "CONCLUIDO" && a.funcionarioId === f.id,
        ),
        fat = sum(
          l.flatMap((a) => (a.itens || []).map((i) => i.precoAplicado)),
        );
      return { f, n: l.length, fat, com: (fat * num(f.comissao)) / 100 };
    })
    .filter((x) => x.n);
  const valorEstoque = sum(
    pr.map(
      (p) =>
        num(sal.find((s) => s.produtoId === p.id)?.saldo) * num(p.precoCusto),
    ),
  );
  el.innerHTML =
    `<header class="top"><div><h1>Relatórios</h1><p class="sub">${fmtDate(P.de)} a ${fmtDate(P.ate)}</p></div><div class="row"><button class="btn ghost" id="rcsv">Exportar vendas (CSV)</button><button class="btn ghost" onclick="window.print()">Imprimir</button></div></header>
  <form class="bar2" id="rf"><label class="inl">De<input type="date" name="de" value="${P.de}"></label><label class="inl">Até<input type="date" name="ate" value="${P.ate}"></label><button class="btn">Aplicar</button></form>` +
    strip([
      [brl(tot), "total vendido"],
      [V.length, "vendas"],
      [brl(V.length ? tot / V.length : 0), "ticket médio"],
      [brl(desp), "despesas pagas"],
      [brl(tot - desp), "resultado"],
    ]) +
    `
  <div class="cols"><section class="panel"><h2>Vendas por forma de pagamento</h2><ul class="list">${ranking(porForma, "", brl)}</ul></section>
  <section class="panel"><h2>Serviços mais realizados</h2><ul class="list">${ranking(porServ, "vezes")}</ul></section></div>
  <div class="cols" style="margin-top:1.25rem"><section class="panel"><h2>Clientes mais frequentes</h2><ul class="list">${ranking(porCli, "visitas")}</ul></section>
  <section class="panel"><h2>Estoque · valor ${brl(valorEstoque)} (custo)</h2>${baixo.length ? `<ul class="list">${baixo.map((p) => `<li><div><strong>${esc(p.nome)}</strong><span>mínimo ${fq(p.estoqueMinimo)}</span></div><em class="tag warn">${fq(sal.find((s) => s.produtoId === p.id)?.saldo)} un.</em></li>`).join("")}</ul>` : '<p class="empty">Estoque em dia.</p>'}</section></div>
  <section class="panel" style="margin-top:1.25rem"><h2>Produtividade e comissões <small>(atendimentos concluídos no período)</small></h2>${comis.length ? `<div class="tablewrap"><table><thead><tr><th>Funcionário</th><th>Atendimentos</th><th>Faturamento em serviços</th><th>Comissão</th><th>A pagar</th></tr></thead><tbody>${comis.map((x) => `<tr><td data-l="Funcionário">${esc(x.f.nome)}</td><td data-l="Atendimentos">${x.n}</td><td data-l="Faturamento">${brl(x.fat)}</td><td data-l="Comissão">${fq(x.f.comissao)}%</td><td data-l="A pagar"><b>${brl(x.com)}</b></td></tr>`).join("")}</tbody></table></div>` : '<p class="empty">Nenhum atendimento concluído no período.</p>'}</section>
  <section class="panel" style="margin-top:1.25rem"><h2>Últimas movimentações de estoque</h2><ul class="list">${
    mv
      .filter((m) => no(m.dataHora))
      .slice(0, 8)
      .map(
        (m) =>
          `<li><time>${fmtDate(m.dataHora)}</time><div><strong>${esc(nm(pr, m.produtoId))}</strong><span>${esc(lbl("movEstoque", m.tipo))}</span></div><b>${fq(m.quantidade)}</b></li>`,
      )
      .join("") || '<li class="empty">Sem movimentações no período.</li>'
  }</ul></section>`;
  $("#rf").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    sessionStorage.setItem(
      "rel",
      JSON.stringify({ de: f.get("de"), ate: f.get("ate") }),
    );
    PAGES.relatorios(el);
  };
  $("#rcsv").onclick = () => {
    const rows = [
      ["Número", "Data", "Cliente", "Subtotal", "Desconto", "Total", "Status"],
      ...V.map((v) => [
        v.numero,
        ldia(v.dataVenda),
        v.clienteId ? nm(cl, v.clienteId) : "Consumidor final",
        v.subtotal,
        v.desconto,
        v.valorTotal,
        lbl("statusVenda", v.status),
      ]),
    ];
    const csv =
      "\ufeff" +
      rows
        .map((r) =>
          r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"),
        )
        .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = `vendas_${P.de}_${P.ate}.csv`;
    a.click();
    toast("CSV gerado");
  };
};
