/* Funcionários e usuários, configurações do sistema e auditoria. */
PAGES.funcionarios = (el, sub) =>
  tabs(
    el,
    "funcionarios",
    "Funcionários",
    [
      [
        "equipe",
        "Funcionários",
        (c) =>
          crud(c, "funcionarios", { embedded: true, title: "Funcionários" }),
      ],
      [
        "usuarios",
        "Usuários de acesso",
        (c) =>
          crud(c, "usuarios", { embedded: true, title: "Usuários de acesso" }),
      ],
    ],
    sub,
  );

/* ---------- Configurações (registros únicos) ---------- */
const CFG_FORMS = {
  empresa: {
    url: "/empresa",
    f: [
      { k: "razaoSocial", l: "Razão social", req: 1, w: 4 },
      { k: "nomeFantasia", l: "Nome fantasia", w: 2 },
      { k: "cnpj", l: "CNPJ", req: 1, w: 3, mask: "doc" },
      { k: "inscricaoEstadual", l: "Inscrição estadual", w: 3 },
      { k: "email", l: "E-mail", t: "email", w: 3 },
      { k: "telefone", l: "Telefone", t: "tel", w: 3 },
      ...END,
    ],
  },
  sistema: {
    url: "/configuracoes/sistema",
    f: [
      { k: "nomeSistema", l: "Nome do sistema", req: 1, w: 3 },
      { k: "fusoHorario", l: "Fuso horário", req: 1, w: 3 },
      { k: "moeda", l: "Moeda (3 letras)", req: 1, w: 2 },
      { k: "tema", l: "Tema", t: "sel", e: "tema", req: 1, w: 2 },
      {
        k: "diasAlertaVencimento",
        l: "Alertar vencimentos (dias)",
        t: "num",
        step: "1",
        w: 2,
      },
      {
        k: "permiteVendaSemEstoque",
        l: "Permitir venda sem estoque",
        t: "bool",
        w: 6,
      },
      {
        k: "alertaEstoqueBaixo",
        l: "Alertar estoque baixo no painel",
        t: "bool",
        w: 6,
      },
    ],
  },
  agendamento: {
    url: "/configuracoes/agendamento",
    f: [
      {
        k: "duracaoPadraoMinutos",
        l: "Duração padrão (min)",
        t: "num",
        step: "1",
        w: 2,
      },
      {
        k: "intervaloEntreAgendamentosMinutos",
        l: "Intervalo entre agendamentos (min)",
        t: "num",
        step: "1",
        w: 2,
      },
      {
        k: "antecedenciaMinimaMinutos",
        l: "Antecedência mínima (min)",
        t: "num",
        step: "1",
        w: 2,
      },
      {
        k: "diasAntecedenciaMaxima",
        l: "Agendar até quantos dias à frente",
        t: "num",
        step: "1",
        w: 3,
      },
      {
        k: "limiteCancelamentoHoras",
        l: "Limite para cancelar (horas)",
        t: "num",
        step: "1",
        w: 3,
      },
      {
        k: "permiteEncaixe",
        l: "Permitir encaixe (horários sobrepostos)",
        t: "bool",
        w: 6,
      },
      {
        k: "confirmacaoAutomatica",
        l: "Confirmar agendamentos automaticamente",
        t: "bool",
        w: 6,
      },
    ],
  },
  recibo: {
    url: "/configuracoes/recibo",
    f: [
      { k: "cabecalho", l: "Cabeçalho", w: 6 },
      { k: "rodape", l: "Rodapé", w: 6 },
      { k: "observacoesPadrao", l: "Observações padrão", t: "area", w: 6 },
      { k: "exibirLogo", l: "Exibir logo", t: "bool", w: 3 },
      { k: "exibirCnpj", l: "Exibir CNPJ", t: "bool", w: 3 },
      { k: "exibirEndereco", l: "Exibir endereço", t: "bool", w: 3 },
      { k: "exibirTelefone", l: "Exibir telefone", t: "bool", w: 3 },
    ],
  },
};
async function viewCfg(el, key, title) {
  const c = CFG_FORMS[key],
    v = (await api.get(c.url)) || {};
  el.innerHTML = `<form class="panel" id="cf"><h2>${title}</h2><div class="fgrid">${c.f.map((f) => fieldHTML(f, v[f.k], {})).join("")}</div><p class="err" id="ferr" role="alert"></p><button class="btn">Salvar</button></form>`;
  $("#cf").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const d = readFields(e.target, c.f);
      c.f
        .filter((x) => x.mask === "doc")
        .forEach((x) => {
          if (!validarDoc(d[x.k])) throw new Error(`${x.l} inválido.`);
        });
      await api.put(c.url, d);
      if (key === "sistema") {
        CFG = d;
        applyTheme();
      }
      toast("Configuração salva");
      if (key === "sistema") route();
    } catch (er) {
      $("#ferr").textContent = er.message;
    }
  };
}
async function viewHorarios(el) {
  const h = await api.get("/configuracoes/horarios");
  el.innerHTML = `<form class="panel" id="hf"><h2>Horário de funcionamento</h2><div class="hor">${h.map((d) => `<div class="hrow"><b>${esc(lbl("dia", d.diaSemana))}</b><label class="chk"><input type="checkbox" data-a="${d.diaSemana}" ${d.aberto ? "checked" : ""}> Aberto</label><input type="time" data-o="${d.diaSemana}" value="${d.abertura || ""}" aria-label="Abertura"><span>às</span><input type="time" data-f="${d.diaSemana}" value="${d.fechamento || ""}" aria-label="Fechamento"></div>`).join("")}</div><p class="err" id="ferr" role="alert"></p><button class="btn">Salvar horários</button></form>`;
  $("#hf").onsubmit = async (e) => {
    e.preventDefault();
    const novo = h.map((d) => {
      const a = e.target.querySelector(`[data-a="${d.diaSemana}"]`).checked,
        o = e.target.querySelector(`[data-o="${d.diaSemana}"]`).value,
        f = e.target.querySelector(`[data-f="${d.diaSemana}"]`).value;
      return {
        ...d,
        aberto: a,
        abertura: a ? o : null,
        fechamento: a ? f : null,
      };
    });
    const ruim = novo.find(
      (d) =>
        d.aberto &&
        (!d.abertura || !d.fechamento || d.fechamento <= d.abertura),
    );
    if (ruim)
      return ($("#ferr").textContent =
        `${lbl("dia", ruim.diaSemana)}: informe abertura e fechamento, com o fechamento depois da abertura.`);
    try {
      await api.put("/configuracoes/horarios", novo);
      toast("Horários salvos");
    } catch (er) {
      $("#ferr").textContent = er.message;
    }
  };
}
PAGES.configuracoes = (el, sub) =>
  tabs(
    el,
    "configuracoes",
    "Configurações",
    [
      ["empresa", "Empresa", (c) => viewCfg(c, "empresa", "Dados da empresa")],
      [
        "sistema",
        "Sistema",
        (c) => viewCfg(c, "sistema", "Preferências do sistema"),
      ],
      [
        "agendamento",
        "Agendamento",
        (c) => viewCfg(c, "agendamento", "Regras de agendamento"),
      ],
      ["horarios", "Horários", viewHorarios],
      ["recibo", "Recibo", (c) => viewCfg(c, "recibo", "Modelo do recibo")],
    ],
    sub,
  );

/* ---------- Auditoria ---------- */
PAGES.auditoria = async (el) => {
  const [lg, us] = await lists("auditoria", "usuarios");
  let fa = "",
    fe = "";
  const ents = [...new Set(lg.map((l) => l.entidade).filter(Boolean))].sort();
  el.innerHTML = `<header class="top"><div><h1>Auditoria</h1><p class="sub">Registro de tudo que foi criado, alterado ou apagado. Somente leitura.</p></div></header>
  <div class="bar2"><select id="fa" aria-label="Ação"><option value="">Todas as ações</option>${opts("acao")}</select><select id="fe" aria-label="Entidade"><option value="">Todas as entidades</option>${ents.map((e) => `<option>${esc(e)}</option>`).join("")}</select></div>
  <div class="panel tablewrap"><table><thead><tr><th>Quando</th><th>Ação</th><th>Entidade</th><th>Descrição</th><th>Usuário</th><th>IP</th><th><span class="sr">Detalhes</span></th></tr></thead><tbody id="arows"></tbody></table></div>`;
  const draw = () => {
    const l = lg
      .filter((x) => (!fa || x.acao === fa) && (!fe || x.entidade === fe))
      .slice(0, 200);
    $("#arows").innerHTML = l.length
      ? l
          .map(
            (x) =>
              `<tr><td data-l="Quando">${fmtDT(x.criadoEm)}</td><td data-l="Ação">${esc(lbl("acao", x.acao))}</td><td data-l="Entidade">${esc(x.entidade || "—")} ${x.entidadeId ? "#" + esc(x.entidadeId) : ""}</td><td data-l="Descrição">${esc(x.descricao || "—")}</td><td data-l="Usuário">${esc(nm(us, x.usuarioId))}</td><td data-l="IP">${esc(x.ip || "—")}</td><td class="acts">${x.dadosNovos || x.dadosAnteriores ? `<button class="link" data-l2="${x.id}">Dados</button>` : ""}</td></tr>`,
          )
          .join("")
      : '<tr><td colspan="7" class="empty">Nenhum registro.</td></tr>';
  };
  draw();
  $("#fa").onchange = (e) => {
    fa = e.target.value;
    draw();
  };
  $("#fe").onchange = (e) => {
    fe = e.target.value;
    draw();
  };
  $("#arows").onclick = (e) => {
    const x = lg.find((l) => l.id == e.target.dataset.l2);
    if (x)
      openDialog(
        "Dados do registro",
        `<h3>Antes</h3><pre>${esc(JSON.stringify(x.dadosAnteriores, null, 2) || "—")}</pre><h3>Depois</h3><pre>${esc(JSON.stringify(x.dadosNovos, null, 2) || "—")}</pre>`,
        { wide: true },
      );
  };
};
