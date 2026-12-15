/* Cadastros dirigidos por esquema: cada módulo é a descrição dos campos do contrato.
   Tipos: text, tel, email, num, money, date, dt, time, area, bool, pw, sel (e = enum), ref (ref = recurso)
   w = largura (1 a 6). soft = desativa em vez de apagar (regra do contrato). */
const END = [
  { k: "cep", l: "CEP", w: 2, mask: "cep" },
  { k: "logradouro", l: "Logradouro", w: 4 },
  { k: "numero", l: "Número", w: 2 },
  { k: "complemento", l: "Complemento", w: 2 },
  { k: "uf", l: "UF", t: "sel", e: "uf", w: 2 },
  { k: "bairro", l: "Bairro", w: 3 },
  { k: "cidade", l: "Cidade", w: 3 },
];
const ATIVO = { k: "ativo", l: "Cadastro ativo", t: "bool", d: true, w: 6 };

const MODS = {
  clientes: {
    s: "cliente",
    soft: true,
    search: ["nome", "telefone", "cpfCnpj", "email"],
    extra: ["animais"],
    fields: [
      { k: "nome", l: "Nome", req: 1, w: 6 },
      { k: "cpfCnpj", l: "CPF/CNPJ", w: 3, mask: "doc" },
      { k: "telefone", l: "Telefone", t: "tel", req: 1, w: 3 },
      { k: "email", l: "E-mail", t: "email", w: 3 },
      { k: "whatsapp", l: "O telefone tem WhatsApp", t: "bool", w: 3 },
      ...END,
      { k: "observacoes", l: "Observações", t: "area", w: 6 },
      ATIVO,
    ],
    cols: [
      "nome",
      "telefone",
      "email",
      {
        l: "Animais",
        f: (c, x) =>
          x.animais.filter((a) => a.clienteId === c.id && a.ativo !== false)
            .length,
      },
    ],
    detail: "cliente",
    del: 1,
  },
  animais: {
    s: "animal",
    soft: true,
    search: ["nome", "raca"],
    fields: [
      { k: "nome", l: "Nome", req: 1, w: 3 },
      { k: "clienteId", l: "Tutor", t: "ref", ref: "clientes", req: 1, w: 3 },
      { k: "especie", l: "Espécie", t: "sel", e: "especie", req: 1, w: 2 },
      { k: "raca", l: "Raça", w: 2 },
      { k: "sexo", l: "Sexo", t: "sel", e: "sexo", w: 2 },
      { k: "nascimento", l: "Nascimento", t: "date", w: 2 },
      { k: "pesoKg", l: "Peso (kg)", t: "num", step: "0.001", w: 2 },
      { k: "pelagem", l: "Pelagem", w: 2 },
      { k: "castrado", l: "Castrado", t: "bool", w: 6 },
      { k: "alerta", l: "Alerta (aparece em destaque no atendimento)", w: 6 },
      { k: "observacoes", l: "Observações", t: "area", w: 6 },
      ATIVO,
    ],
    cols: [
      "nome",
      "clienteId",
      "especie",
      "raca",
      { k: "pesoKg", u: " kg" },
      {
        l: "Alerta",
        f: (a) =>
          a.alerta ? `<em class="tag warn">${esc(a.alerta)}</em>` : "—",
      },
    ],
    detail: "animal",
    del: 1,
  },
  servicos: {
    s: "serviço",
    soft: true,
    search: ["nome"],
    fields: [
      { k: "nome", l: "Nome", req: 1, w: 6 },
      { k: "descricao", l: "Descrição", t: "area", w: 6 },
      { k: "preco", l: "Preço (R$)", t: "money", req: 1, w: 3 },
      {
        k: "duracaoMinutos",
        l: "Duração (minutos)",
        t: "num",
        step: "1",
        req: 1,
        w: 3,
      },
      ATIVO,
    ],
    cols: ["nome", "preco", { k: "duracaoMinutos", u: " min" }],
  },
  produtos: {
    s: "produto",
    soft: true,
    search: ["nome", "sku", "codigoBarras"],
    extra: ["estoque/saldos", "categorias"],
    fields: [
      { k: "nome", l: "Nome", req: 1, w: 6 },
      { k: "sku", l: "SKU", w: 3 },
      { k: "codigoBarras", l: "Código de barras", w: 3 },
      { k: "categoriaId", l: "Categoria", t: "ref", ref: "categorias", w: 3 },
      {
        k: "fornecedorId",
        l: "Fornecedor principal",
        t: "ref",
        ref: "fornecedores",
        w: 3,
      },
      { k: "unidade", l: "Unidade", t: "sel", e: "unidade", req: 1, w: 2 },
      { k: "precoCusto", l: "Preço de custo", t: "money", w: 2 },
      { k: "precoVenda", l: "Preço de venda", t: "money", req: 1, w: 2 },
      {
        k: "estoqueMinimo",
        l: "Estoque mínimo",
        t: "num",
        step: "0.001",
        w: 3,
      },
      { k: "descricao", l: "Descrição", t: "area", w: 6 },
      ATIVO,
    ],
    cols: [
      "nome",
      { l: "Categoria", f: (p, x) => esc(nm(x.categorias, p.categoriaId)) },
      "precoVenda",
      {
        l: "Saldo",
        f: (p, x) => {
          const s = num(
            x["estoque/saldos"].find((z) => z.produtoId === p.id)?.saldo,
          );
          return `${fq(s)}${s <= num(p.estoqueMinimo) ? ' <em class="tag warn">repor</em>' : ""}`;
        },
      },
      { k: "estoqueMinimo" },
    ],
  },
  categorias: {
    s: "categoria",
    soft: true,
    search: ["nome"],
    fields: [
      { k: "nome", l: "Nome", req: 1, w: 3 },
      { k: "descricao", l: "Descrição", w: 3 },
      ATIVO,
    ],
    cols: ["nome", "descricao"],
  },
  fornecedores: {
    s: "fornecedor",
    soft: true,
    search: ["razaoSocial", "nomeFantasia", "cnpj"],
    fields: [
      { k: "razaoSocial", l: "Razão social", req: 1, w: 4 },
      { k: "nomeFantasia", l: "Nome fantasia", w: 2 },
      { k: "cnpj", l: "CNPJ", w: 3, mask: "doc" },
      { k: "inscricaoEstadual", l: "Inscrição estadual", w: 3 },
      { k: "email", l: "E-mail", t: "email", w: 3 },
      { k: "telefone", l: "Telefone", t: "tel", w: 3 },
      ...END,
      { k: "observacoes", l: "Observações", t: "area", w: 6 },
      ATIVO,
    ],
    cols: ["razaoSocial", "cnpj", "telefone", "email"],
  },
  funcionarios: {
    s: "funcionário",
    soft: true,
    search: ["nome", "cargo", "cpf"],
    extra: ["usuarios"],
    fields: [
      { k: "nome", l: "Nome", req: 1, w: 4 },
      { k: "cpf", l: "CPF", w: 2, mask: "doc" },
      { k: "cargo", l: "Cargo", w: 3 },
      { k: "telefone", l: "Telefone", t: "tel", w: 3 },
      {
        k: "comissao",
        l: "Comissão (%)",
        t: "num",
        step: "0.01",
        min: 0,
        max: 100,
        d: 0,
        w: 2,
      },
      { k: "admissao", l: "Admissão", t: "date", w: 2 },
      { k: "desligamento", l: "Desligamento", t: "date", w: 2 },
      {
        k: "userId",
        l: "Usuário de acesso (opcional)",
        t: "ref",
        ref: "usuarios",
        w: 6,
      },
      ATIVO,
    ],
    cols: [
      "nome",
      "cargo",
      "telefone",
      { k: "comissao", u: "%" },
      "admissao",
      {
        l: "Acesso",
        f: (f, x) => (f.userId ? esc(nm(x.usuarios, f.userId)) : "—"),
      },
    ],
  },
  usuarios: {
    s: "usuário",
    soft: true,
    search: ["name", "email"],
    fields: [
      { k: "name", l: "Nome", w: 3 },
      { k: "username", l: "Nome de usuário", w: 3 },
      { k: "email", l: "E-mail", t: "email", req: 1, w: 3 },
      {
        k: "papel",
        l: "Perfil de acesso",
        t: "sel",
        e: "papel",
        req: 1,
        d: "ATENDENTE",
        w: 3,
      },
      { k: "senha", l: "Senha (deixe em branco para manter)", t: "pw", w: 6 },
      ATIVO,
    ],
    cols: [
      "name",
      "email",
      { k: "papel", e: "papel" },
      { k: "ultimoLogin", l: "Último acesso" },
    ],
  },
  despesas: {
    s: "despesa",
    search: ["descricao"],
    sort: (a, b) => a.vencimento.localeCompare(b.vencimento),
    extra: ["fornecedores"],
    filter: { k: "status", e: "statusDesp" },
    fields: [
      { k: "descricao", l: "Descrição", req: 1, w: 6 },
      {
        k: "categoria",
        l: "Categoria",
        t: "sel",
        e: "catDesp",
        req: 1,
        d: "OUTROS",
        w: 3,
      },
      {
        k: "fornecedorId",
        l: "Fornecedor",
        t: "ref",
        ref: "fornecedores",
        w: 3,
      },
      { k: "valor", l: "Valor (R$)", t: "money", req: 1, w: 3 },
      { k: "vencimento", l: "Vencimento", t: "date", req: 1, w: 3 },
      { k: "observacoes", l: "Observações", t: "area", w: 6 },
    ],
    cols: [
      "descricao",
      { k: "categoria", e: "catDesp" },
      "valor",
      "vencimento",
      { k: "status", e: "statusDesp", tag: 1 },
    ],
    acts: (d) =>
      d.status === "PENDENTE"
        ? [
            ["pagar", "Pagar"],
            ["cancelar", "Cancelar", "del"],
          ]
        : [],
  },
};

/* ---------- campos e formulários ---------- */
function fieldHTML(f, v, refs) {
  const a = `name="${f.k}" ${f.req ? "required" : ""}`,
    st = `style="--w:${f.w || 3}"`,
    val = v ?? f.d ?? "";
  const wrap = (h) =>
      `<label ${st}>${f.l}${f.req ? "" : " <small>(opcional)</small>"}${h}</label>`,
    mk = f.mask || (f.t === "tel" ? "tel" : "");
  if (f.t === "bool")
    return `<label class="chk" ${st}><input type="checkbox" name="${f.k}" ${val === true || val === "true" ? "checked" : ""}> ${f.l}</label>`;
  if (f.t === "sel")
    return wrap(
      `<select ${a}>${f.req ? "" : '<option value=""></option>'}${opts(f.e, val)}</select>`,
    );
  if (f.t === "ref")
    return wrap(
      `<select ${a}><option value="">Selecione…</option>${(refs[f.ref] || [])
        .filter((r) => r.ativo !== false || r.id == val)
        .map(
          (r) =>
            `<option value="${r.id}" ${r.id == val ? "selected" : ""}>${esc(lab(r))}</option>`,
        )
        .join("")}</select>`,
    );
  if (f.t === "area")
    return wrap(`<textarea ${a} rows="3">${esc(val)}</textarea>`);
  const type =
    {
      money: "number",
      num: "number",
      date: "date",
      dt: "datetime-local",
      time: "time",
      tel: "tel",
      email: "email",
      pw: "password",
    }[f.t] || "text";
  const step =
    f.t === "money"
      ? 'step="0.01" min="0"'
      : f.t === "num"
        ? `step="${f.step || "any"}" min="${f.min ?? 0}" ${f.max != null ? `max="${f.max}"` : ""}`
        : "";
  const shown =
    f.t === "dt" && val
      ? toInput(val)
      : f.t === "date" && val
        ? String(val).slice(0, 10)
        : val;
  return wrap(
    `<input ${a} type="${type}" ${step} ${mk ? `data-mask="${mk}" inputmode="numeric"` : ""} value="${f.t === "pw" ? "" : esc(shown)}" ${f.t === "pw" ? 'autocomplete="new-password"' : ""}>`,
  );
}
function readFields(form, fields) {
  const fd = new FormData(form),
    out = {};
  fields.forEach((f) => {
    const v = fd.get(f.k);
    if (f.t === "bool") out[f.k] = fd.has(f.k);
    else if (["num", "money", "ref"].includes(f.t))
      out[f.k] = v === "" || v == null ? null : Number(v);
    else if (f.t === "dt") out[f.k] = v ? new Date(v).toISOString() : null;
    else if (f.t === "pw") {
      if (v) out[f.k] = v;
    } else out[f.k] = v === "" ? null : v;
  });
  return out;
}
function formDialog(title, fields, values, refs, save, o = {}) {
  openDialog(
    title,
    `<div class="fgrid">${fields.map((f) => fieldHTML(f, values?.[f.k], refs)).join("")}</div>${o.extra || ""}`,
    {
      wide: true,
      ok: o.ok,
      onOpen: o.onOpen,
      onSubmit: (f) => {
        const d = readFields(f, fields);
        fields
          .filter((x) => x.mask === "doc")
          .forEach((x) => {
            if (!validarDoc(d[x.k])) throw new Error(`${x.l} inválido.`);
          });
        return save(d, f);
      },
    },
  );
}

function cell(c, it, x) {
  if (c.f) return c.f(it, x);
  const f = c.fld,
    v = it[f.k];
  if (v === null || v === undefined || v === "") return "—";
  if (c.tag) return tag(v, c.e);
  if (c.e) return esc(lbl(c.e, v));
  switch (f.t) {
    case "money":
      return brl(v);
    case "num":
      return fq(v) + (c.u || "");
    case "date":
      return fmtDate(v);
    case "dt":
      return fmtDT(v);
    case "bool":
      return v ? "Sim" : "Não";
    case "sel":
      return esc(lbl(f.e, v));
    case "ref":
      return esc(nm(x[f.ref], v));
  }
  if (f.k === "ultimoLogin" || f.k === "dataHora") return fmtDT(v);
  return esc(v) + (c.u || "");
}

async function crud(el, key, o = {}) {
  const m = MODS[key],
    res = m.res || key;
  const rk = [
    ...new Set([
      ...m.fields.filter((f) => f.ref).map((f) => f.ref),
      ...(m.extra || []),
    ]),
  ];
  const [items0, ...rs] = await Promise.all([
    api.list(res),
    ...rk.map((k) => api.list(k)),
  ]);
  const x = {};
  rk.forEach((k, i) => (x[k] = rs[i]));
  const items = m.sort ? [...items0].sort(m.sort) : items0;
  const cols = m.cols.map((c) =>
    typeof c === "string"
      ? { fld: m.fields.find((f) => f.k === c) || { k: c } }
      : c.f
        ? c
        : { ...c, fld: m.fields.find((f) => f.k === c.k) || { k: c.k } },
  );
  const head = (c) => c.l || c.fld.l || c.fld.k,
    H = o.embedded ? "h2" : "h1",
    title = o.title || m.t || key[0].toUpperCase() + key.slice(1);
  let showOff = false,
    flt = "",
    lim = 25;
  el.innerHTML = `
  <header class="top"><div><${H}>${esc(title)}</${H}><p class="sub" id="cnt-${key}"></p></div><button class="btn" id="novo-${key}">Novo ${m.s}</button></header>
  <div class="bar2"><input class="search" id="q-${key}" type="search" placeholder="Buscar" aria-label="Buscar em ${esc(title)}">
    ${m.filter ? `<select id="f-${key}" aria-label="Filtrar"><option value="">Todos</option>${opts(m.filter.e)}</select>` : ""}
    ${m.soft ? `<label class="chk inl"><input type="checkbox" id="off-${key}"> Mostrar inativos</label>` : ""}</div>
  <div class="panel tablewrap"><table><thead><tr>${cols.map((c) => `<th>${head(c)}</th>`).join("")}${m.soft ? "<th>Situação</th>" : ""}<th><span class="sr">Ações</span></th></tr></thead><tbody id="rows-${key}"></tbody></table></div>`;
  const rows = $(`#rows-${key}`),
    reload = () => crud(el, key, o);
  const draw = () => {
    const q = $(`#q-${key}`).value.trim().toLowerCase();
    const f = items.filter(
      (it) =>
        (showOff || it.ativo !== false) &&
        (!flt || it[m.filter.k] === flt) &&
        (m.search || ["nome"])
          .map((k) => it[k])
          .join(" ")
          .toLowerCase()
          .includes(q),
    );
    $(`#cnt-${key}`).textContent = `${f.length} registro(s)`;
    rows.innerHTML = f.length
      ? f
          .slice(0, lim)
          .map(
            (
              it,
            ) => `<tr>${cols.map((c) => `<td data-l="${esc(head(c))}">${cell(c, it, x)}</td>`).join("")}
      ${m.soft ? `<td data-l="Situação"><em class="tag ${it.ativo === false ? "off" : "ok"}">${it.ativo === false ? "Inativo" : "Ativo"}</em></td>` : ""}
      <td class="acts">${m.detail ? `<button class="link" data-a="ver:${it.id}">Ver</button>` : ""}<button class="link" data-a="ed:${it.id}">Editar</button>
      ${(m.acts ? m.acts(it) : []).map(([a, l, c]) => `<button class="link ${c || ""}" data-a="${a}:${it.id}">${l}</button>`).join("")}
      ${m.soft ? `<button class="link ${it.ativo === false ? "" : "del"}" data-a="tg:${it.id}">${it.ativo === false ? "Reativar" : "Desativar"}</button>` : ""}${m.del ? `<button class="link del" data-a="rm:${it.id}">Excluir</button>` : ""}</td></tr>`,
          )
          .join("") +
        (f.length > lim
          ? `<tr><td colspan="${cols.length + 2}" class="empty"><button class="link" data-a="more:0">Mostrar mais (${f.length - lim} restantes)</button></td></tr>`
          : "")
      : `<tr><td colspan="${cols.length + 2}" class="empty">Nada encontrado. Use “Novo ${m.s}” para cadastrar.</td></tr>`;
  };
  draw();
  $(`#q-${key}`).oninput = () => {
    lim = 25;
    draw();
  };
  if (m.filter)
    $(`#f-${key}`).onchange = (e) => {
      flt = e.target.value;
      lim = 25;
      draw();
    };
  if (m.soft)
    $(`#off-${key}`).onchange = (e) => {
      showOff = e.target.checked;
      draw();
    };
  const save = (id) => async (data) => {
    try {
      id ? await api.update(res, id, data) : await api.create(res, data);
    } catch (e) {
      throw e;
    }
    toast("Salvo");
    reload();
  };
  $(`#novo-${key}`).onclick = () =>
    formDialog(`Novo ${m.s}`, m.fields, null, x, save(null));
  rows.onclick = async (e) => {
    const [a, id] = (e.target.dataset.a || "").split(":");
    if (!a) return;
    if (a === "more") {
      lim += 25;
      return draw();
    }
    const it = items.find((i) => i.id == id);
    if (a === "rm")
      confirmar(
        `Excluir <b>${esc(lab(it))}</b>? O cadastro sai das listas, mas o histórico (agendamentos e vendas) é preservado.`,
        async () => {
          await api.remove(res, it.id);
          toast("Excluído");
          reload();
        },
        "Excluir",
      );
    if (a === "ed") formDialog(`Editar ${m.s}`, m.fields, it, x, save(it.id));
    if (a === "ver") DETAIL[m.detail](it);
    if (a === "tg") {
      await api.update(res, it.id, { ativo: it.ativo === false });
      toast(it.ativo === false ? "Reativado" : "Desativado");
      reload();
    }
    if (a === "pagar")
      confirmar(
        `Registrar o pagamento de <b>${esc(it.descricao)}</b> (${brl(it.valor)})? Será lançado como saída no caixa aberto.`,
        async () => {
          await api.post(`/despesas/${it.id}/pagar`, {});
          toast("Despesa paga");
          reload();
        },
        "Pagar",
      );
    if (a === "cancelar")
      formDialog(
        "Cancelar despesa",
        [{ k: "motivo", l: "Motivo do cancelamento", req: 1, w: 6 }],
        null,
        {},
        async (d) => {
          await api.post(`/despesas/${it.id}/cancelar`, d);
          toast("Despesa cancelada");
          reload();
        },
        { ok: "Cancelar despesa" },
      );
  };
}

/* ---------- fichas (cliente e animal) ---------- */
const kv = (p) =>
  `<dl class="kv">${p
    .filter(Boolean)
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v || "—"}</dd></div>`)
    .join("")}</dl>`;
const endereco = (c) =>
  [
    c.logradouro,
    c.numero,
    c.complemento,
    c.bairro,
    [c.cidade, c.uf].filter(Boolean).join("/"),
    c.cep,
  ]
    .filter(Boolean)
    .join(", ");
const DETAIL = {
  async cliente(c) {
    const [an, ag, vd, sv] = await lists(
      "animais",
      "agendamentos",
      "vendas",
      "servicos",
    );
    const meus = an.filter((a) => a.clienteId === c.id),
      ags = ag
        .filter((a) => a.clienteId === c.id)
        .slice(-8)
        .reverse(),
      vds = vd
        .filter((v) => v.clienteId === c.id)
        .slice(-8)
        .reverse();
    openDialog(
      esc(c.nome),
      kv([
        ["Telefone", esc(c.telefone) + (c.whatsapp ? " (WhatsApp)" : "")],
        ["E-mail", esc(c.email)],
        ["CPF/CNPJ", esc(c.cpfCnpj)],
        ["Endereço", esc(endereco(c))],
        ["Observações", esc(c.observacoes)],
      ]) +
        `<h3>Animais (${meus.length})</h3>${meus.length ? `<ul class="list">${meus.map((a) => `<li><div><strong>${esc(a.nome)}</strong><span>${esc(lbl("especie", a.especie))}${a.raca ? " · " + esc(a.raca) : ""}</span></div></li>`).join("")}</ul>` : '<p class="empty">Sem animais.</p>'}
      <h3>Histórico de serviços</h3>${ags.length ? `<ul class="list">${ags.map((a) => `<li><time>${fmtDate(a.inicio)}</time><div><strong>${esc(nm(an, a.animalId))}</strong><span>${esc((a.itens || []).map((i) => nm(sv, i.servicoId)).join(", "))}</span></div>${tag(a.status, "statusAg")}</li>`).join("")}</ul>` : '<p class="empty">Nenhum atendimento.</p>'}
      <h3>Histórico de compras</h3>${vds.length ? `<ul class="list">${vds.map((v) => `<li><time>${fmtDate(v.dataVenda)}</time><div><strong>${brl(v.valorTotal)}</strong><span>Venda ${esc(v.numero)}</span></div>${tag(v.status, "statusVenda")}</li>`).join("")}</ul>` : '<p class="empty">Nenhuma compra.</p>'}`,
      { wide: true },
    );
  },
  async animal(a) {
    const [cl, ag, sv, fn, ax] = await Promise.all([
      ...["clientes", "agendamentos", "servicos", "funcionarios"].map((x) =>
        api.list(x),
      ),
      api.get(`/animais/${a.id}/anexos`),
    ]);
    const ags = ag
        .filter((x) => x.animalId === a.id)
        .slice(-10)
        .reverse(),
      arqs = Array.isArray(ax) ? ax : ax?.data || [];
    const kb = (n) =>
      n > 1048576
        ? (n / 1048576).toFixed(1) + " MB"
        : Math.max(1, Math.round(n / 1024)) + " KB";
    openDialog(
      esc(a.nome),
      (a.alerta ? `<p class="alert">Atenção: ${esc(a.alerta)}</p>` : "") +
        kv([
          ["Tutor", esc(nm(cl, a.clienteId))],
          ["Espécie", esc(lbl("especie", a.especie))],
          ["Raça", esc(a.raca)],
          ["Sexo", esc(lbl("sexo", a.sexo))],
          ["Idade", idade(a.nascimento)],
          ["Peso", a.pesoKg ? fq(a.pesoKg) + " kg" : ""],
          ["Castrado", a.castrado ? "Sim" : "Não"],
          ["Pelagem", esc(a.pelagem)],
          ["Observações", esc(a.observacoes)],
        ]) +
        `<h3>Fotos e documentos</h3><div class="gal">${arqs.map((f) => `<figure>${f.mimeType?.startsWith("image/") && f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="${esc(f.nome)}"></a>` : `<a class="doc" href="${esc(f.url || "#")}" target="_blank" rel="noopener">PDF</a>`}<figcaption>${esc(f.descricao || f.nome)}<small>${kb(f.tamanhoBytes)}</small><button class="link del" type="button" data-rx="${f.id}">Remover</button></figcaption></figure>`).join("") || '<p class="empty">Nenhum arquivo.</p>'}</div>
      <div class="upl"><input type="file" id="upf" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" aria-label="Arquivo"><input id="upd" placeholder="Descrição (opcional)" aria-label="Descrição"><button class="btn ghost" type="button" id="upb">Enviar</button></div>
      <h3>Histórico de atendimentos</h3>${ags.length ? `<ul class="list">${ags.map((x) => `<li><time>${fmtDate(x.inicio)}</time><div><strong>${esc((x.itens || []).map((i) => nm(sv, i.servicoId)).join(", "))}</strong><span>${esc(nm(fn, x.funcionarioId))}</span></div>${tag(x.status, "statusAg")}</li>`).join("")}</ul>` : '<p class="empty">Nenhum atendimento.</p>'}`,
      {
        wide: true,
        onOpen: (f) => {
          f.onclick = async (e) => {
            const id = e.target.dataset.rx;
            if (id) {
              await api.remove("anexos", id);
              toast("Arquivo removido");
              DETAIL.animal(a);
            }
          };
          $("#upb").onclick = async () => {
            const file = $("#upf").files[0];
            if (!file) return ($("#ferr").textContent = "Escolha um arquivo.");
            if (
              !/^(image\/(jpeg|png|webp|gif)|application\/pdf)$/.test(file.type)
            )
              return ($("#ferr").textContent =
                "Use imagem (JPG, PNG, WEBP, GIF) ou PDF.");
            if (file.size > 5 * 1048576)
              return ($("#ferr").textContent = "O arquivo passa de 5 MB.");
            try {
              await api.upload(
                `/animais/${a.id}/anexos`,
                file,
                $("#upd").value,
              );
              toast("Arquivo enviado");
              DETAIL.animal(a);
            } catch (er) {
              $("#ferr").textContent = er.message;
            }
          };
        },
      },
    );
  },
};

["clientes", "animais", "servicos", "funcionarios"].forEach(
  (k) => (PAGES[k] = null),
);
PAGES.clientes = (el) => crud(el, "clientes", { title: "Clientes" });
PAGES.animais = (el) => crud(el, "animais", { title: "Animais" });
PAGES.servicos = (el) => crud(el, "servicos", { title: "Serviços" });
