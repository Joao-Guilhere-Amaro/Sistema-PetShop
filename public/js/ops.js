/* Operação do dia a dia: agenda, vendas, estoque e compras. */
const DIAS_JS = [
  "DOMINGO",
  "SEGUNDA",
  "TERCA",
  "QUARTA",
  "QUINTA",
  "SEXTA",
  "SABADO",
];
const addDias = (s, n) => {
  const d = new Date(s + "T12:00");
  d.setDate(d.getDate() + n);
  return isoDia(d);
};
const segunda = (s) => addDias(s, -((new Date(s + "T12:00").getDay() + 6) % 7));
const mins = (t) => {
  const [h, m] = String(t).split(":");
  return +h * 60 + +m;
};
let agRef = isoHoje();

/* ================= AGENDA ================= */
PAGES.agendamentos = async (el, sub) => {
  const vw = ["dia", "semana", "mes"].includes(sub) ? sub : "dia";
  const [ag, an, cl, sv, fn] = await lists(
    "agendamentos",
    "animais",
    "clientes",
    "servicos",
    "funcionarios",
  );
  const cfgAg = await api.get("/configuracoes/agendamento"),
    gerente = ["ADMIN", "GERENTE"].includes(api.me().papel);
  const foraPrazo = (a) =>
    !gerente &&
    (new Date(a.inicio) - Date.now()) / 36e5 <
      num(cfgAg.limiteCancelamentoHoras);
  const msgPrazo = `Cancelamento só até ${cfgAg.limiteCancelamentoHoras} h antes do horário. Peça a um gerente.`;
  const nomes = (a) =>
    (a.itens || []).map((i) => nm(sv, i.servicoId)).join(", ");
  const ev = (a) =>
    `<button class="ev st-${a.status}" data-ed="${a.id}"><b>${hhmm(a.inicio)}</b> ${esc(nm(an, a.animalId))}<small>${esc(nomes(a))}</small></button>`;
  const doDia = (d) =>
    ag
      .filter((a) => ldia(a.inicio) === d)
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const ref = new Date(agRef + "T12:00");
  const titulo =
    vw === "dia"
      ? ref.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : vw === "semana"
        ? `${fmtDate(segunda(agRef))} a ${fmtDate(addDias(segunda(agRef), 6))}`
        : ref.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  let corpo = "";
  if (vw === "dia") {
    const l = doDia(agRef);
    corpo = l.length
      ? `<div class="panel tablewrap"><table><thead><tr><th>Horário</th><th>Animal</th><th>Serviços</th><th>Profissional</th><th>Status</th><th><span class="sr">Ações</span></th></tr></thead><tbody>${l
          .map(
            (a) => `<tr>
      <td data-l="Horário"><b>${hhmm(a.inicio)}</b> – ${hhmm(a.fim)}</td><td data-l="Animal"><strong>${esc(nm(an, a.animalId))}</strong><br><small>${esc(nm(cl, a.clienteId))}</small></td>
      <td data-l="Serviços">${esc(nomes(a))}</td><td data-l="Profissional">${esc(nm(fn, a.funcionarioId))}</td>
      <td data-l="Status"><select class="mini" data-st="${a.id}" aria-label="Status">${opts("statusAg", a.status)}</select></td>
      <td class="acts"><button class="link" data-ed="${a.id}">Editar</button></td></tr>`,
          )
          .join("")}</tbody></table></div>`
      : '<div class="panel"><p class="empty">Nenhum agendamento neste dia.</p></div>';
  } else if (vw === "semana") {
    corpo = `<div class="week">${[0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const d = addDias(segunda(agRef), i);
        return `<div class="wk ${d === isoHoje() ? "hoje" : ""}"><h3><a href="#agendamentos/dia" data-go="${d}">${new Date(d + "T12:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}</a></h3>${doDia(d).map(ev).join("") || '<p class="vazio">—</p>'}</div>`;
      })
      .join("")}</div>`;
  } else {
    const p1 = new Date(ref.getFullYear(), ref.getMonth(), 1),
      ini = addDias(isoDia(p1), -((p1.getDay() + 6) % 7));
    corpo = `<div class="month">${["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((x) => `<b class="mh">${x}</b>`).join("")}${Array.from(
      { length: 42 },
      (_, i) => {
        const d = addDias(ini, i),
          n = doDia(d).length,
          fora = new Date(d + "T12:00").getMonth() !== ref.getMonth();
        return `<a href="#agendamentos/dia" data-go="${d}" class="mc ${fora ? "fora" : ""} ${d === isoHoje() ? "hoje" : ""}">${+d.slice(8)}${n ? `<em class="tag">${n}</em>` : ""}</a>`;
      },
    ).join("")}</div>`;
  }
  el.innerHTML = `<header class="top"><div><h1>Agenda</h1><p class="sub">${esc(titulo)}</p></div><button class="btn" id="novo-ag">Novo agendamento</button></header>
  <div class="bar2"><div class="seg">${["dia", "semana", "mes"].map((v) => `<a href="#agendamentos/${v}" class="${v === vw ? "on" : ""}">${{ dia: "Dia", semana: "Semana", mes: "Mês" }[v]}</a>`).join("")}</div>
    <button class="btn ghost" data-nav="-1" aria-label="Anterior">‹</button><button class="btn ghost" data-nav="0">Hoje</button><button class="btn ghost" data-nav="1" aria-label="Próximo">›</button></div>${corpo}`;
  el.onclick = (e) => {
    const t = e.target.closest("[data-nav],[data-go],[data-ed]");
    if (!t) return;
    if (t.dataset.nav != null) {
      const n = +t.dataset.nav;
      agRef =
        n === 0
          ? isoHoje()
          : vw === "mes"
            ? isoDia(new Date(ref.getFullYear(), ref.getMonth() + n, 1, 12))
            : addDias(agRef, n * (vw === "semana" ? 7 : 1));
      PAGES.agendamentos(el, vw);
    }
    if (t.dataset.go) agRef = t.dataset.go;
    if (t.dataset.ed) agForm(ag.find((a) => a.id == t.dataset.ed));
  };
  el.onchange = async (e) => {
    const id = e.target.dataset.st;
    if (!id) return;
    if (
      e.target.value === "CANCELADO" &&
      foraPrazo(ag.find((x) => x.id == id))
    ) {
      toast(msgPrazo);
      return PAGES.agendamentos(el, vw);
    }
    if (e.target.value === "CANCELADO")
      return formDialog(
        "Cancelar agendamento",
        [
          {
            k: "motivoCancelamento",
            l: "Motivo do cancelamento",
            req: 1,
            w: 6,
          },
        ],
        null,
        {},
        async (d) => {
          await api.update("agendamentos", id, { status: "CANCELADO", ...d });
          toast("Agendamento cancelado");
          PAGES.agendamentos(el, vw);
        },
        { ok: "Cancelar agendamento" },
      );
    try {
      await api.update("agendamentos", id, { status: e.target.value });
      toast("Status atualizado");
      PAGES.agendamentos(el, vw);
    } catch (er) {
      toast(er.message);
    }
  };
  $("#novo-ag").onclick = () => agForm(null);

  async function agForm(a) {
    const [cfgA, hor] = await Promise.all([
      api.get("/configuracoes/agendamento"),
      api.get("/configuracoes/horarios"),
    ]);
    const sel = new Map((a?.itens || []).map((i) => [i.servicoId, i]));
    const ini0 = a ? toInput(a.inicio) : `${agRef}T09:00`;
    openDialog(
      a ? "Editar agendamento" : "Novo agendamento",
      `<div class="fgrid">
      <label style="--w:3">Tutor<select name="clienteId" required><option value="">Selecione…</option>${cl
        .filter((c) => c.ativo !== false || c.id === a?.clienteId)
        .map(
          (c) =>
            `<option value="${c.id}" ${c.id === a?.clienteId ? "selected" : ""}>${esc(c.nome)}</option>`,
        )
        .join("")}</select></label>
      <label style="--w:3">Animal<select name="animalId" required></select></label>
      <label style="--w:2">Início<input type="datetime-local" name="inicio" required value="${ini0}"></label>
      <label style="--w:2">Fim<input type="datetime-local" name="fim" required value="${a ? toInput(a.fim) : ""}"></label>
      <label style="--w:2">Profissional<select name="funcionarioId"><option value=""></option>${fn
        .filter((f) => f.ativo !== false || f.id === a?.funcionarioId)
        .map(
          (f) =>
            `<option value="${f.id}" ${f.id === a?.funcionarioId ? "selected" : ""}>${esc(f.nome)}</option>`,
        )
        .join("")}</select></label>
      <label style="--w:3">Status<select name="status">${opts("statusAg", a?.status || (cfgA.confirmacaoAutomatica ? "CONFIRMADO" : "AGENDADO"))}</select></label>
      <label style="--w:3">Observações<input name="observacoes" value="${esc(a?.observacoes)}"></label></div>
      <fieldset class="svcs"><legend>Serviços (preço e duração ficam congelados neste agendamento)</legend>${sv
        .filter((s) => s.ativo !== false || sel.has(s.id))
        .map((s) => {
          const i = sel.get(s.id);
          return `<div class="svrow"><label class="chk"><input type="checkbox" data-sv="${s.id}" ${i ? "checked" : ""}> ${esc(s.nome)}</label><input type="number" step="0.01" min="0" data-p="${s.id}" value="${i ? i.precoAplicado : s.preco}" aria-label="Preço"><input type="number" min="1" data-d="${s.id}" value="${i ? i.duracaoMinutos : s.duracaoMinutos}" aria-label="Minutos"><small>min</small></div>`;
        })
        .join("")}</fieldset>
      <p class="hint" id="tot"></p>`,
      {
        wide: true,
        onOpen: (f) => {
          const animais = () => {
            const c = +f.clienteId.value;
            f.animalId.innerHTML =
              '<option value="">Selecione…</option>' +
              an
                .filter(
                  (x) =>
                    x.clienteId === c &&
                    (x.ativo !== false || x.id === a?.animalId),
                )
                .map(
                  (x) =>
                    `<option value="${x.id}" ${x.id === a?.animalId ? "selected" : ""}>${esc(x.nome)}</option>`,
                )
                .join("");
          };
          let manual = !!a;
          const checados = () =>
            [...f.querySelectorAll("[data-sv]:checked")].map((c) => ({
              servicoId: +c.dataset.sv,
              precoAplicado: +f.querySelector(`[data-p="${c.dataset.sv}"]`)
                .value,
              duracaoMinutos: +f.querySelector(`[data-d="${c.dataset.sv}"]`)
                .value,
            }));
          const recalc = () => {
            const it = checados();
            $("#tot").textContent = it.length
              ? `${it.length} serviço(s) · ${brl(sum(it.map((i) => i.precoAplicado)))} · ${sum(it.map((i) => i.duracaoMinutos))} min`
              : "Escolha ao menos um serviço.";
            if (!manual && f.inicio.value) {
              const d = new Date(f.inicio.value);
              d.setMinutes(
                d.getMinutes() +
                  (it.length
                    ? sum(it.map((i) => i.duracaoMinutos))
                    : num(cfgA.duracaoPadraoMinutos) || 30),
              );
              f.fim.value = toInput(d);
            }
          };
          f.clienteId.onchange = animais;
          animais();
          f.fim.oninput = () => (manual = true);
          f.inicio.oninput = recalc;
          f.querySelector(".svcs").oninput = recalc;
          recalc();
        },
        onSubmit: async (f) => {
          const d = {
            clienteId: +f.clienteId.value,
            animalId: +f.animalId.value,
            funcionarioId: f.funcionarioId.value
              ? +f.funcionarioId.value
              : null,
            inicio: f.inicio.value && new Date(f.inicio.value).toISOString(),
            fim: f.fim.value && new Date(f.fim.value).toISOString(),
            status: f.status.value,
            observacoes: f.observacoes.value || null,
            itens: [...f.querySelectorAll("[data-sv]:checked")].map((c) => ({
              servicoId: +c.dataset.sv,
              precoAplicado: +f.querySelector(`[data-p="${c.dataset.sv}"]`)
                .value,
              duracaoMinutos: +f.querySelector(`[data-d="${c.dataset.sv}"]`)
                .value,
            })),
          };
          if (!d.clienteId || !d.animalId)
            throw new Error("Escolha o tutor e o animal.");
          if (
            !an.find((x) => x.id === d.animalId && x.clienteId === d.clienteId)
          )
            throw new Error("O animal não pertence a este tutor.");
          if (!d.itens.length) throw new Error("Escolha ao menos um serviço.");
          if (!(new Date(d.fim) > new Date(d.inicio)))
            throw new Error("O fim deve ser depois do início.");
          const i0 = new Date(d.inicio),
            h = hor.find((x) => x.diaSemana === DIAS_JS[i0.getDay()]);
          if (h && !h.aberto)
            throw new Error("O petshop está fechado neste dia.");
          if (
            h?.abertura &&
            (i0.getHours() * 60 + i0.getMinutes() < mins(h.abertura) ||
              new Date(d.fim).getHours() * 60 + new Date(d.fim).getMinutes() >
                mins(h.fechamento))
          )
            throw new Error(
              `Fora do horário de funcionamento (${h.abertura} às ${h.fechamento}).`,
            );
          if (!a) {
            const dif = (i0 - Date.now()) / 6e4;
            if (dif < 0)
              throw new Error("Escolha um horário que ainda não passou.");
            if (dif < cfgA.antecedenciaMinimaMinutos)
              throw new Error(
                `É preciso agendar com ${cfgA.antecedenciaMinimaMinutos} min de antecedência.`,
              );
          }
          if ((i0 - Date.now()) / 864e5 > cfgA.diasAntecedenciaMaxima)
            throw new Error(
              `Só é possível agendar até ${cfgA.diasAntecedenciaMaxima} dias à frente.`,
            );
          const conf =
            d.funcionarioId &&
            ag.find(
              (x) =>
                x.id !== a?.id &&
                x.funcionarioId === d.funcionarioId &&
                !["CANCELADO", "NAO_COMPARECEU"].includes(x.status) &&
                new Date(x.inicio) < new Date(d.fim) &&
                new Date(
                  +new Date(x.fim) +
                    num(cfgA.intervaloEntreAgendamentosMinutos) * 6e4,
                ) > i0,
            );
          if (conf && !cfgA.permiteEncaixe)
            throw new Error(
              `Conflito de horário: ${nm(fn, d.funcionarioId)} já atende ${nm(an, conf.animalId)} às ${hhmm(conf.inicio)}.`,
            );
          if (a && d.status === "CANCELADO" && a.status !== "CANCELADO") {
            if (foraPrazo(a)) throw new Error(msgPrazo);
            d.motivoCancelamento =
              a.motivoCancelamento || "Cancelado na edição";
          }
          a
            ? await api.update("agendamentos", a.id, d)
            : await api.create("agendamentos", d);
          toast("Agendamento salvo");
          PAGES.agendamentos(el, vw);
        },
      },
    );
  }
};

/* ================= VENDAS ================= */
PAGES.vendas = async (el) => {
  const [pr, sv, cl, fn, vd, sal] = await lists(
    "produtos",
    "servicos",
    "clientes",
    "funcionarios",
    "vendas",
    "estoque/saldos",
  );
  const [cfg, cx] = await Promise.all([
    api.get("/configuracoes/sistema"),
    api.get("/caixa/atual"),
  ]);
  const saldo = (id) => num(sal.find((s) => s.produtoId === id)?.saldo);
  let cart = [],
    pays = [];
  const subtotal = () =>
      sum(cart.map((i) => i.quantidade * i.precoUnitario - i.desconto)),
    desc = () => num($("#vdesc")?.value),
    total = () => Math.max(0, +(subtotal() - desc()).toFixed(2)),
    resta = () => +(total() - sum(pays.map((p) => p.valor))).toFixed(2);
  el.innerHTML = `<header class="top"><div><h1>Vendas</h1><p class="sub">Produtos e serviços na mesma venda, com um ou mais pagamentos.</p></div></header>
  ${cx ? "" : '<p class="alert">O caixa está fechado. Abra o caixa em Financeiro para registrar vendas.</p>'}
  <div class="cols"><section class="panel"><h2>Nova venda</h2><div class="fgrid">
    <label style="--w:3">Cliente <small>(opcional)</small><select id="vcl"><option value="">Consumidor final</option>${cl
      .filter((c) => c.ativo !== false)
      .map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`)
      .join("")}</select></label>
    <label style="--w:3">Vendedor <small>(opcional)</small><select id="vfn"><option value=""></option>${fn
      .filter((f) => f.ativo !== false)
      .map((f) => `<option value="${f.id}">${esc(f.nome)}</option>`)
      .join("")}</select></label></div>
    <div class="addrow"><label>Item<select id="vit"><optgroup label="Produtos">${pr
      .filter((p) => p.ativo !== false)
      .map(
        (p) =>
          `<option value="p:${p.id}">${esc(p.nome)} · ${brl(p.precoVenda)} · saldo ${fq(saldo(p.id))}</option>`,
      )
      .join("")}</optgroup><optgroup label="Serviços">${sv
      .filter((s) => s.ativo !== false)
      .map(
        (s) =>
          `<option value="s:${s.id}">${esc(s.nome)} · ${brl(s.preco)}</option>`,
      )
      .join("")}</optgroup></select></label>
      <label>Qtd<input id="vq" type="number" min="0.001" step="any" value="1"></label><label>Desc. (R$)<input id="vdi" type="number" min="0" step="0.01" value="0"></label><button class="btn ghost" id="vadd" type="button">Adicionar</button></div>
    <ul class="list" id="cart"></ul>
    <label>Desconto geral (R$)<input id="vdesc" type="number" min="0" step="0.01" value="0"></label>
    <div class="total"><span>Subtotal <b id="vsub"></b> · Total</span><b id="vtot"></b></div>
    <h3>Pagamentos</h3><div class="addrow pay"><label>Forma<select id="pf">${opts("forma", "PIX")}</select></label><label>Valor (R$)<input id="pv" type="number" min="0.01" step="0.01"></label>
      <label id="pcw">Parcelas<input id="pp" type="number" min="1" value="1"></label><label id="pbw">Bandeira<input id="pb"></label><label id="paw">Autorização<input id="pa"></label><button class="btn ghost" id="padd" type="button">Adicionar</button></div>
    <ul class="list" id="pays"></ul><p class="hint" id="resta"></p><p class="err" id="verr" role="alert"></p>
    <button class="btn" id="vfin" ${cx ? "" : "disabled"}>Finalizar venda</button></section>
    <section class="panel"><h2>Últimas vendas</h2>${
      vd.length
        ? `<ul class="list">${[...vd]
            .reverse()
            .slice(0, 12)
            .map(
              (v) =>
                `<li><time>${fmtDate(v.dataVenda)}</time><div><strong>${brl(v.valorTotal)}</strong><span>${esc(v.numero)} · ${esc(v.clienteId ? nm(cl, v.clienteId) : "Consumidor final")}</span></div>${tag(v.status, "statusVenda")}<button class="link" data-v="${v.id}">Ver</button></li>`,
            )
            .join("")}</ul>`
        : '<p class="empty">Nenhuma venda registrada ainda.</p>'
    }</section></div>`;
  const draw = () => {
    $("#cart").innerHTML = cart.length
      ? cart
          .map(
            (i, n) =>
              `<li><div><strong>${esc(i.descricao)}</strong><span>${fq(i.quantidade)} × ${brl(i.precoUnitario)}${i.desconto ? " − " + brl(i.desconto) : ""}</span></div><button class="link del" data-r="${n}" type="button">Remover</button></li>`,
          )
          .join("")
      : '<li class="empty">Adicione itens à venda.</li>';
    $("#pays").innerHTML = pays
      .map(
        (p, n) =>
          `<li><div><strong>${esc(lbl("forma", p.forma))} · ${brl(p.valor)}</strong><span>${p.forma === "CARTAO_CREDITO" ? p.parcelas + "x " : ""}${esc(p.bandeira || "")}</span></div><button class="link del" data-pr="${n}" type="button">Remover</button></li>`,
      )
      .join("");
    $("#vsub").textContent = brl(subtotal());
    $("#vtot").textContent = brl(total());
    $("#resta").textContent = cart.length
      ? resta() === 0
        ? "Pagamentos conferem com o total."
        : `Falta pagar ${brl(resta())}.`
      : "";
    $("#pv").value = resta() > 0 ? resta() : "";
    const f = $("#pf").value;
    $("#pcw").style.display = f === "CARTAO_CREDITO" ? "" : "none";
    $("#pbw").style.display = $("#paw").style.display = f.startsWith("CARTAO")
      ? ""
      : "none";
  };
  draw();
  $("#vdesc").oninput = draw;
  $("#pf").onchange = draw;
  $("#cart").onclick = (e) => {
    if (e.target.dataset.r) {
      cart.splice(+e.target.dataset.r, 1);
      draw();
    }
  };
  $("#pays").onclick = (e) => {
    if (e.target.dataset.pr) {
      pays.splice(+e.target.dataset.pr, 1);
      draw();
    }
  };
  $("#vadd").onclick = () => {
    const [t, id] = $("#vit").value.split(":"),
      q = num($("#vq").value),
      dsc = num($("#vdi").value),
      it = (t === "p" ? pr : sv).find((x) => x.id == id);
    if (!it || !(q > 0)) return;
    const ja = cart
      .filter((c) => c.produtoId === it.id && t === "p")
      .reduce((s, c) => s + c.quantidade, 0);
    if (t === "p" && !cfg.permiteVendaSemEstoque && ja + q > saldo(it.id)) {
      $("#verr").textContent =
        `Estoque insuficiente: saldo de ${it.nome} é ${fq(saldo(it.id))}.`;
      return;
    }
    const preco = num(t === "p" ? it.precoVenda : it.preco);
    if (dsc > preco * q) {
      $("#verr").textContent = "Desconto do item maior que o valor do item.";
      return;
    }
    $("#verr").textContent = "";
    cart.push({
      produtoId: t === "p" ? it.id : null,
      servicoId: t === "s" ? it.id : null,
      descricao: it.nome,
      quantidade: q,
      precoUnitario: preco,
      desconto: dsc,
    });
    draw();
  };
  $("#padd").onclick = () => {
    const v = num($("#pv").value),
      f = $("#pf").value;
    if (!(v > 0)) return;
    if (v > resta() + 0.001) {
      $("#verr").textContent = "Valor maior que o restante a pagar.";
      return;
    }
    $("#verr").textContent = "";
    pays.push({
      forma: f,
      valor: v,
      parcelas: f === "CARTAO_CREDITO" ? +$("#pp").value || 1 : 1,
      bandeira: f.startsWith("CARTAO") ? $("#pb").value || null : null,
      codigoAutorizacao: f.startsWith("CARTAO") ? $("#pa").value || null : null,
    });
    draw();
  };
  $("#vfin").onclick = async () => {
    if (!cart.length)
      return ($("#verr").textContent = "Adicione ao menos um item.");
    if (desc() > subtotal())
      return ($("#verr").textContent = "Desconto maior que o subtotal.");
    if (resta() !== 0)
      return ($("#verr").textContent =
        "A soma dos pagamentos deve ser igual ao total.");
    const bt = $("#vfin");
    bt.disabled = true;
    try {
      await api.post("/vendas", {
        clienteId: +$("#vcl").value || null,
        funcionarioId: +$("#vfn").value || null,
        itens: cart,
        desconto: desc(),
        pagamentos: pays,
      });
      toast("Venda registrada");
      PAGES.vendas(el);
    } catch (e) {
      $("#verr").textContent = e.message;
      bt.disabled = false;
    }
  };
  el.onclick = async (e) => {
    const id = e.target.dataset.v;
    if (!id) return;
    const v = vd.find((x) => x.id == id);
    const dlg = () =>
      openDialog(
        `Venda ${esc(v.numero)} ${tag(v.status, "statusVenda")}`,
        `${kv([["Data", fmtDT(v.dataVenda)], ["Cliente", esc(v.clienteId ? nm(cl, v.clienteId) : "Consumidor final")], ["Vendedor", esc(nm(fn, v.funcionarioId))], ["Subtotal", brl(v.subtotal)], ["Desconto", brl(v.desconto)], ["Total", `<b>${brl(v.valorTotal)}</b>`], v.motivoCancelamento ? ["Cancelamento", esc(v.motivoCancelamento)] : null])}
      <h3>Itens</h3><ul class="list">${v.itens.map((i) => `<li><div><strong>${esc(i.descricao)}</strong><span>${fq(i.quantidade)} × ${brl(i.precoUnitario)}</span></div><b>${brl(i.quantidade * i.precoUnitario - i.desconto)}</b></li>`).join("")}</ul>
      <h3>Pagamentos</h3><ul class="list">${v.pagamentos.map((p) => `<li><div><strong>${esc(lbl("forma", p.forma))} · ${brl(p.valor)}</strong><span>${tag(p.status, "statusPag")} ${p.estornos?.length ? "Estornado: " + brl(sum(p.estornos.map((z) => z.valor))) : ""}</span></div>${p.status === "APROVADO" ? `<button class="link del" data-es="${p.id}" type="button">Estornar</button>` : ""}</li>`).join("")}</ul>
      <p class="acts2"><button class="btn ghost" id="vrec" type="button">Imprimir recibo</button>${v.status !== "CANCELADA" ? '<button class="btn ghost" id="vcan" type="button">Cancelar venda</button>' : ""}</p>`,
        {
          wide: true,
          onOpen: (f) => {
            f.onclick = (ev) => {
              if (ev.target.id === "vrec") return recibo(v, cl, fn);
              const es = ev.target.dataset.es,
                p = es && v.pagamentos.find((z) => z.id == es);
              if (p)
                formDialog(
                  "Estornar pagamento",
                  [
                    {
                      k: "valor",
                      l: "Valor a estornar (R$)",
                      t: "money",
                      req: 1,
                      d: +(
                        p.valor - sum((p.estornos || []).map((z) => z.valor))
                      ).toFixed(2),
                      w: 3,
                    },
                    { k: "motivo", l: "Motivo", req: 1, w: 3 },
                  ],
                  null,
                  {},
                  async (d) => {
                    await api.post(`/pagamentos/${p.id}/estornar`, d);
                    toast("Estorno registrado");
                    PAGES.vendas(el);
                  },
                  { ok: "Estornar" },
                );
              if (ev.target.id === "vcan")
                formDialog(
                  "Cancelar venda",
                  [{ k: "motivo", l: "Motivo do cancelamento", req: 1, w: 6 }],
                  null,
                  {},
                  async (d) => {
                    await api.post(`/vendas/${v.id}/cancelar`, d);
                    toast(
                      "Venda cancelada. O estoque foi devolvido; estorne os pagamentos para devolver o dinheiro.",
                    );
                    PAGES.vendas(el);
                  },
                  { ok: "Cancelar venda" },
                );
            };
          },
        },
      );
    dlg();
  };
};

/* ================= PRODUTOS, ESTOQUE E COMPRAS ================= */
PAGES.produtos = (el, sub) =>
  tabs(
    el,
    "produtos",
    "Produtos e estoque",
    [
      [
        "lista",
        "Produtos",
        (c) => crud(c, "produtos", { embedded: true, title: "Produtos" }),
      ],
      ["mov", "Movimentações", viewMov],
      ["compras", "Compras", viewCompras],
      [
        "categorias",
        "Categorias",
        (c) => crud(c, "categorias", { embedded: true, title: "Categorias" }),
      ],
      [
        "fornecedores",
        "Fornecedores",
        (c) =>
          crud(c, "fornecedores", { embedded: true, title: "Fornecedores" }),
      ],
    ],
    sub,
  );

async function viewMov(el) {
  const [mv, pr, us, sal] = await lists(
    "estoque",
    "produtos",
    "usuarios",
    "estoque/saldos",
  );
  let fp = "";
  el.innerHTML = `<header class="top"><div><h2>Movimentações de estoque</h2><p class="sub">O saldo vem sempre das movimentações.</p></div><button class="btn" id="nmov">Nova movimentação</button></header>
  <div class="bar2"><select id="fp" aria-label="Produto"><option value="">Todos os produtos</option>${pr.map((p) => `<option value="${p.id}">${esc(p.nome)} (saldo ${fq(sal.find((s) => s.produtoId === p.id)?.saldo)})</option>`).join("")}</select></div>
  <div class="panel tablewrap"><table><thead><tr><th>Data</th><th>Produto</th><th>Tipo</th><th>Qtd</th><th>Custo unit.</th><th>Motivo</th><th>Origem</th><th>Usuário</th></tr></thead><tbody id="mrows"></tbody></table></div>`;
  const draw = () => {
    const l = mv.filter((m) => !fp || m.produtoId == fp);
    $("#mrows").innerHTML = l.length
      ? l
          .map(
            (m) =>
              `<tr><td data-l="Data">${fmtDT(m.dataHora)}</td><td data-l="Produto">${esc(nm(pr, m.produtoId))}</td><td data-l="Tipo">${esc(lbl("movEstoque", m.tipo))}</td><td data-l="Qtd">${m.tipo.includes("SAIDA") ? "−" : "+"}${fq(m.quantidade)}</td><td data-l="Custo">${m.custoUnitario != null ? brl(m.custoUnitario) : "—"}</td><td data-l="Motivo">${esc(m.motivo || "—")}</td><td data-l="Origem">${m.compraId ? "Compra #" + m.compraId : m.vendaId ? "Venda #" + m.vendaId : "Manual"}</td><td data-l="Usuário">${esc(nm(us, m.usuarioId))}</td></tr>`,
          )
          .join("")
      : '<tr><td colspan="8" class="empty">Nenhuma movimentação.</td></tr>';
  };
  draw();
  $("#fp").onchange = (e) => {
    fp = e.target.value;
    draw();
  };
  $("#nmov").onclick = () =>
    formDialog(
      "Nova movimentação",
      [
        {
          k: "produtoId",
          l: "Produto",
          t: "ref",
          ref: "produtos",
          req: 1,
          w: 4,
        },
        {
          k: "tipo",
          l: "Tipo",
          t: "sel",
          e: "movEstoque",
          req: 1,
          d: "ENTRADA",
          w: 2,
        },
        {
          k: "quantidade",
          l: "Quantidade",
          t: "num",
          step: "0.001",
          req: 1,
          w: 2,
        },
        {
          k: "custoUnitario",
          l: "Custo unitário (entradas)",
          t: "money",
          w: 2,
        },
        { k: "motivo", l: "Motivo (obrigatório em ajustes)", w: 2 },
        { k: "observacoes", l: "Observações", t: "area", w: 6 },
      ],
      null,
      { produtos: pr },
      async (d) => {
        if (!(d.quantidade > 0))
          throw new Error("Informe uma quantidade maior que zero.");
        if (d.tipo.startsWith("AJUSTE") && !d.motivo)
          throw new Error("Informe o motivo do ajuste.");
        if (
          !d.tipo.includes("ENTRADA") &&
          d.quantidade >
            num(sal.find((s) => s.produtoId === d.produtoId)?.saldo)
        )
          throw new Error(
            "Saldo insuficiente: o estoque não pode ficar negativo.",
          );
        await api.post("/estoque", d);
        toast("Movimentação registrada");
        viewMov(el);
      },
    );
}

async function viewCompras(el) {
  const [cp, fo, pr] = await lists("compras", "fornecedores", "produtos");
  el.innerHTML = `<header class="top"><div><h2>Compras de fornecedores</h2><p class="sub">O estoque só aumenta quando a compra é recebida.</p></div><button class="btn" id="ncp">Nova compra</button></header>
  <div class="panel tablewrap"><table><thead><tr><th>Nº</th><th>Fornecedor</th><th>Data</th><th>Itens</th><th>Total</th><th>Status</th><th><span class="sr">Ações</span></th></tr></thead><tbody>${
    cp.length
      ? [...cp]
          .reverse()
          .map(
            (
              c,
            ) => `<tr><td data-l="Nº">${esc(c.numero || "#" + c.id)}</td><td data-l="Fornecedor">${esc(nm(fo, c.fornecedorId))}</td><td data-l="Data">${fmtDate(c.dataCompra)}</td><td data-l="Itens">${esc(c.itens.map((i) => `${fq(i.quantidade)}× ${nm(pr, i.produtoId)}`).join(", "))}</td><td data-l="Total">${brl(c.valorTotal)}</td><td data-l="Status">${tag(c.status, "statusCompra")}</td>
    <td class="acts">${c.status === "PENDENTE" ? `<button class="link" data-rc="${c.id}">Receber</button><button class="link del" data-cc="${c.id}">Cancelar</button>` : ""}</td></tr>`,
          )
          .join("")
      : '<tr><td colspan="7" class="empty">Nenhuma compra registrada.</td></tr>'
  }</tbody></table></div>`;
  el.onclick = (e) => {
    const r = e.target.dataset.rc,
      c = e.target.dataset.cc;
    if (r)
      confirmar(
        "Marcar a compra como recebida? Isso lança uma entrada no estoque para cada item.",
        async () => {
          await api.post(`/compras/${r}/receber`, {});
          toast("Compra recebida");
          viewCompras(el);
        },
        "Receber",
      );
    if (c)
      confirmar(
        "Cancelar esta compra? Nada será lançado no estoque.",
        async () => {
          await api.post(`/compras/${c}/cancelar`, {});
          toast("Compra cancelada");
          viewCompras(el);
        },
        "Cancelar compra",
      );
  };
  $("#ncp").onclick = () => {
    let linhas = [];
    openDialog(
      "Nova compra",
      `<div class="fgrid"><label style="--w:4">Fornecedor<select name="fornecedorId" required><option value="">Selecione…</option>${fo
        .filter((f) => f.ativo !== false)
        .map((f) => `<option value="${f.id}">${esc(lab(f))}</option>`)
        .join("")}</select></label>
      <label style="--w:2">Nº do documento <small>(opcional)</small><input name="numero"></label></div>
      <div class="addrow"><label>Produto<select id="cpr">${pr
        .filter((p) => p.ativo !== false)
        .map(
          (p) =>
            `<option value="${p.id}" data-c="${p.precoCusto}">${esc(p.nome)}</option>`,
        )
        .join(
          "",
        )}</select></label><label>Qtd<input id="cq" type="number" min="0.001" step="any" value="1"></label><label>Custo unit.<input id="cc" type="number" min="0" step="0.01"></label><button class="btn ghost" id="cadd" type="button">Adicionar</button></div>
      <ul class="list" id="clin"></ul><div class="total"><span>Total</span><b id="ctot"></b></div><label>Observações <small>(opcional)</small><input name="observacoes"></label>`,
      {
        wide: true,
        ok: "Registrar compra",
        onOpen: (f) => {
          const sync = () => {
            $("#cc").value =
              f.querySelector("#cpr").selectedOptions[0]?.dataset.c ?? "";
          };
          sync();
          $("#cpr").onchange = sync;
          const draw = () => {
            $("#clin").innerHTML =
              linhas
                .map(
                  (l, n) =>
                    `<li><div><strong>${esc(nm(pr, l.produtoId))}</strong><span>${fq(l.quantidade)} × ${brl(l.custoUnitario)}</span></div><button class="link del" type="button" data-x="${n}">Remover</button></li>`,
                )
                .join("") || '<li class="empty">Adicione itens.</li>';
            $("#ctot").textContent = brl(
              sum(linhas.map((l) => l.quantidade * l.custoUnitario)),
            );
          };
          draw();
          $("#cadd").onclick = () => {
            const q = num($("#cq").value),
              c = num($("#cc").value);
            if (q > 0) {
              linhas.push({
                produtoId: +$("#cpr").value,
                quantidade: q,
                custoUnitario: c,
              });
              draw();
            }
          };
          $("#clin").onclick = (e) => {
            if (e.target.dataset.x) {
              linhas.splice(+e.target.dataset.x, 1);
              draw();
            }
          };
        },
        onSubmit: async (f) => {
          if (!f.fornecedorId.value) throw new Error("Escolha o fornecedor.");
          if (!linhas.length) throw new Error("Adicione ao menos um item.");
          await api.post("/compras", {
            fornecedorId: +f.fornecedorId.value,
            numero: f.numero.value || null,
            observacoes: f.observacoes.value || null,
            itens: linhas,
          });
          toast("Compra registrada");
          viewCompras(el);
        },
      },
    );
  };
}

/* ---------- Recibo (usa Empresa e ConfiguracaoRecibo) ---------- */
async function recibo(v, cl, fn) {
  const [emp, rc] = await Promise.all([
      api.get("/empresa"),
      api.get("/configuracoes/recibo"),
    ]),
    e = emp || {},
    r = rc || {};
  const end = [
    e.logradouro,
    e.numero,
    e.bairro,
    [e.cidade, e.uf].filter(Boolean).join("/"),
  ]
    .filter(Boolean)
    .join(", ");
  openDialog(
    "Recibo",
    `<div id="recibo" class="recibo"><h3>${esc(r.cabecalho || e.nomeFantasia || e.razaoSocial || "")}</h3>
    ${r.exibirCnpj && e.cnpj ? `<p>CNPJ ${esc(e.cnpj)}</p>` : ""}${r.exibirEndereco && end ? `<p>${esc(end)}</p>` : ""}${r.exibirTelefone && e.telefone ? `<p>${esc(e.telefone)}</p>` : ""}
    <hr><p>Venda <b>${esc(v.numero)}</b> · ${fmtDT(v.dataVenda)}</p><p>Cliente: ${esc(v.clienteId ? nm(cl, v.clienteId) : "Consumidor final")}</p>${v.funcionarioId ? `<p>Vendedor: ${esc(nm(fn, v.funcionarioId))}</p>` : ""}
    ${v.status === "CANCELADA" ? '<p class="warn"><b>VENDA CANCELADA</b></p>' : ""}<hr>
    ${v.itens.map((i) => `<div class="rl"><span>${fq(i.quantidade)} × ${esc(i.descricao)}</span><span>${brl(i.quantidade * i.precoUnitario - num(i.desconto))}</span></div>`).join("")}<hr>
    <div class="rl"><span>Subtotal</span><span>${brl(v.subtotal)}</span></div>${num(v.desconto) ? `<div class="rl"><span>Desconto</span><span>− ${brl(v.desconto)}</span></div>` : ""}
    <div class="rl t"><span>TOTAL</span><span>${brl(v.valorTotal)}</span></div><hr>
    ${v.pagamentos.map((p) => `<div class="rl"><span>${esc(lbl("forma", p.forma))}${p.forma === "CARTAO_CREDITO" && p.parcelas > 1 ? " " + p.parcelas + "x" : ""}</span><span>${brl(p.valor)}</span></div>`).join("")}
    ${r.observacoesPadrao ? `<hr><p>${esc(r.observacoesPadrao)}</p>` : ""}${r.rodape ? `<p class="c">${esc(r.rodape)}</p>` : ""}</div>
    <p class="c2"><button class="btn" id="rprint" type="button">Imprimir</button></p>`,
    {
      onOpen: () => {
        $("#rprint").onclick = () => {
          document.body.classList.add("imp-recibo");
          window.print();
        };
      },
    },
  );
}
