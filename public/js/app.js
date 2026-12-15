/* Núcleo: utilitários, enums do contrato, diálogos, menu e rotas. */
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const num = (v) => Number(v || 0);
const brl = (v) =>
  num(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fq = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const sum = (a) => a.reduce((s, x) => s + num(x), 0);
const pad = (n) => String(n).padStart(2, "0");
const isoDia = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoHoje = () => isoDia(new Date());
const ldia = (s) => isoDia(new Date(s));
const fmtDate = (s) =>
  s
    ? new Date(String(s).slice(0, 10) + "T12:00").toLocaleDateString("pt-BR")
    : "—";
const fmtDT = (s) =>
  s
    ? new Date(s).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
const hhmm = (s) =>
  new Date(s).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
const toInput = (s) => {
  const d = new Date(s);
  return isoDia(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
};
const lab = (x) =>
  x ? x.nome || x.name || x.razaoSocial || x.email || "#" + x.id : "—";
const nm = (arr, id) => lab((arr || []).find((x) => x.id == id));
const fill = (d, p) => {
  let o = "",
    i = 0;
  for (const c of p) {
    if (i >= d.length) break;
    o += c === "#" ? d[i++] : c;
  }
  return o;
};
const MASK = {
  doc: (v) => {
    const d = v.replace(/\D/g, "").slice(0, 14);
    return d.length <= 11
      ? fill(d, "###.###.###-##")
      : fill(d, "##.###.###/####-##");
  },
  tel: (v) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    return d.length > 10
      ? fill(d, "(##) #####-####")
      : fill(d, "(##) ####-####");
  },
  cep: (v) => fill(v.replace(/\D/g, "").slice(0, 8), "#####-###"),
};
document.addEventListener("input", (e) => {
  const m = MASK[e.target.dataset?.mask];
  if (m) {
    const v = m(e.target.value);
    if (v !== e.target.value) e.target.value = v;
  }
});
window.addEventListener("afterprint", () =>
  document.body.classList.remove("imp-recibo"),
);
const validarDoc = (v) => {
  const d = String(v || "").replace(/\D/g, "");
  if (!d) return true;
  if (/^(\d)\1+$/.test(d)) return false;
  if (d.length === 11) {
    const c = (n) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i);
      return ((s * 10) % 11) % 10;
    };
    return c(9) == d[9] && c(10) == d[10];
  }
  if (d.length === 14) {
    const c = (n) => {
      let s = 0,
        p = n - 7;
      for (let i = 0; i < n; i++) {
        s += +d[i] * p--;
        if (p < 2) p = 9;
      }
      const r = s % 11;
      return r < 2 ? 0 : 11 - r;
    };
    return c(12) == d[12] && c(13) == d[13];
  }
  return false;
};
const lists = (...n) => Promise.all(n.map((x) => api.list(x)));
const idade = (n) => {
  if (!n) return "—";
  const m = Math.floor((Date.now() - new Date(n)) / 2629800000);
  return m >= 12 ? Math.floor(m / 12) + " ano(s)" : m + " mes(es)";
};

/* Enums do contrato: 'VALOR:Rótulo' */
const E = (s) =>
  s.split(",").map((x) => {
    const [v, l] = x.split(":");
    return [v, l || v[0] + v.slice(1).toLowerCase().replace(/_/g, " ")];
  });
const ENUMS = {
  papel: E(
    "ADMIN:Administrador,GERENTE:Gerente,ATENDENTE:Atendente,TOSADOR:Tosador,VETERINARIO:Veterinário",
  ),
  especie: E(
    "CACHORRO:Cachorro,GATO:Gato,AVE:Ave,ROEDOR:Roedor,REPTIL:Réptil,OUTRO:Outro",
  ),
  sexo: E("MACHO:Macho,FEMEA:Fêmea"),
  statusAg: E(
    "AGENDADO:Agendado,CONFIRMADO:Confirmado,EM_ANDAMENTO:Em andamento,CONCLUIDO:Concluído,CANCELADO:Cancelado,NAO_COMPARECEU:Não compareceu",
  ),
  unidade: E(
    "UNIDADE:Unidade,CAIXA:Caixa,PACOTE:Pacote,FRASCO:Frasco,QUILOGRAMA:Quilograma,GRAMA:Grama,LITRO:Litro,MILILITRO:Mililitro,OUTRO:Outro",
  ),
  movEstoque: E(
    "ENTRADA:Entrada,SAIDA:Saída,AJUSTE_ENTRADA:Ajuste (entrada),AJUSTE_SAIDA:Ajuste (saída)",
  ),
  statusCompra: E("PENDENTE:Pendente,RECEBIDA:Recebida,CANCELADA:Cancelada"),
  statusVenda: E("ABERTA:Aberta,CONCLUIDA:Concluída,CANCELADA:Cancelada"),
  forma: E(
    "DINHEIRO:Dinheiro,PIX:Pix,CARTAO_DEBITO:Cartão de débito,CARTAO_CREDITO:Cartão de crédito,TRANSFERENCIA:Transferência,CHEQUE:Cheque,CONVENIO:Convênio,OUTRO:Outro",
  ),
  statusPag: E(
    "PENDENTE:Pendente,APROVADO:Aprovado,CANCELADO:Cancelado,ESTORNADO:Estornado",
  ),
  statusCaixa: E("ABERTO:Aberto,FECHADO:Fechado"),
  movCaixa: E(
    "SUPRIMENTO:Suprimento,SANGRIA:Sangria,VENDA:Venda,DESPESA:Despesa,ESTORNO:Estorno,AJUSTE_ENTRADA:Ajuste (entrada),AJUSTE_SAIDA:Ajuste (saída)",
  ),
  movCaixaManual: E(
    "SUPRIMENTO:Suprimento (entrada),SANGRIA:Sangria (saída),AJUSTE_ENTRADA:Ajuste (entrada),AJUSTE_SAIDA:Ajuste (saída)",
  ),
  statusDesp: E("PENDENTE:Pendente,PAGA:Paga,CANCELADA:Cancelada"),
  catDesp: E(
    "ALUGUEL:Aluguel,AGUA:Água,ENERGIA:Energia,INTERNET:Internet,TELEFONE:Telefone,SALARIOS:Salários,ENCARGOS:Encargos,MARKETING:Marketing,MANUTENCAO:Manutenção,INSUMOS:Insumos,IMPOSTOS:Impostos,OUTROS:Outros",
  ),
  tema: E("CLARO:Claro,ESCURO:Escuro,SISTEMA:Seguir o sistema"),
  dia: E(
    "SEGUNDA:Segunda-feira,TERCA:Terça-feira,QUARTA:Quarta-feira,QUINTA:Quinta-feira,SEXTA:Sexta-feira,SABADO:Sábado,DOMINGO:Domingo",
  ),
  acao: E(
    "CRIACAO:Criação,ATUALIZACAO:Atualização,EXCLUSAO:Exclusão,CONSULTA:Consulta,LOGIN:Login,LOGOUT:Logout,EXPORTACAO:Exportação,OUTRO:Outro",
  ),
  uf: E(
    "AC,AL,AP,AM,BA,CE,DF,ES,GO,MA,MT,MS,MG,PA,PB,PR,PE,PI,RJ,RN,RS,RO,RR,SC,SP,SE,TO",
  ),
};
const lbl = (e, v) => (ENUMS[e].find((x) => x[0] === v) || [])[1] ?? v ?? "—";
const opts = (e, sel) =>
  ENUMS[e]
    .map(
      ([v, l]) =>
        `<option value="${v}" ${v === sel ? "selected" : ""}>${l}</option>`,
    )
    .join("");
const OKS = [
    "CONCLUIDO",
    "CONCLUIDA",
    "PAGA",
    "APROVADO",
    "RECEBIDA",
    "ABERTO",
  ],
  BADS = ["CANCELADO", "CANCELADA", "NAO_COMPARECEU", "ESTORNADO"];
const tag = (v, e) =>
  `<em class="tag ${OKS.includes(v) ? "ok" : BADS.includes(v) ? "warn" : v === "PENDENTE" ? "mid" : ""}">${esc(lbl(e, v))}</em>`;

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), 2800);
}
function showError(el, e) {
  el.innerHTML = `<div class="panel"><h2>Não foi possível carregar</h2><p class="err">${esc(e.message)}</p><button class="btn" onclick="route()">Tentar novamente</button></div>`;
}

/* Diálogo genérico. onSubmit(form) pode lançar erro: a mensagem aparece no próprio diálogo. */
function openDialog(title, body, o = {}) {
  const d = $("#dlg");
  d.className = o.wide ? "wide" : "";
  d.innerHTML = `<form method="dialog" id="df"><h2>${title}</h2>${body}<p class="err" id="ferr" role="alert"></p><div class="row"><button class="btn ghost" value="cancel" formnovalidate>${o.onSubmit ? "Cancelar" : "Fechar"}</button>${o.onSubmit ? `<button class="btn" value="ok">${o.ok || "Salvar"}</button>` : ""}</div></form>`;
  d.showModal();
  if (o.onOpen) o.onOpen($("#df"));
  $("#df").onsubmit = async (e) => {
    if (e.submitter?.value !== "ok") return;
    e.preventDefault();
    const b = e.submitter;
    b.disabled = true;
    try {
      await o.onSubmit(e.target);
      d.close();
    } catch (err) {
      $("#ferr").textContent = err.message;
      b.disabled = false;
    }
  };
}
const confirmar = (msg, fn, ok = "Confirmar") =>
  openDialog("Confirmação", `<p>${msg}</p>`, { ok, onSubmit: fn });

async function tabs(el, base, title, list, sub) {
  const cur = list.find((t) => t[0] === sub) || list[0];
  el.innerHTML = `<header class="top"><div><h1>${title}</h1></div></header><nav class="tabs" aria-label="Seções">${list.map((t) => `<a href="#${base}/${t[0]}" class="${t === cur ? "on" : ""}">${t[1]}</a>`).join("")}</nav><div id="tab"></div>`;
  await cur[2]($("#tab"));
}

const PAGES = {};
const ALL = "ADMIN,GERENTE,ATENDENTE,TOSADOR,VETERINARIO";
const NAV = [
  ["dashboard", "Painel", ALL],
  ["clientes", "Clientes", "ADMIN,GERENTE,ATENDENTE,VETERINARIO"],
  ["animais", "Animais", ALL],
  ["agendamentos", "Agenda", ALL],
  ["servicos", "Serviços", "ADMIN,GERENTE,ATENDENTE"],
  ["produtos", "Produtos e estoque", "ADMIN,GERENTE,ATENDENTE"],
  ["vendas", "Vendas", "ADMIN,GERENTE,ATENDENTE"],
  ["financeiro", "Financeiro", "ADMIN,GERENTE"],
  ["funcionarios", "Funcionários", "ADMIN,GERENTE"],
  ["relatorios", "Relatórios", "ADMIN,GERENTE"],
  ["configuracoes", "Configurações", "ADMIN"],
  ["auditoria", "Auditoria", "ADMIN"],
].map(([id, label, roles]) => ({ id, label, roles: roles.split(",") }));

let CFG = null;
function applyTheme() {
  const t = CFG?.tema,
    r = document.documentElement;
  t === "ESCURO"
    ? (r.dataset.theme = "dark")
    : t === "CLARO"
      ? (r.dataset.theme = "light")
      : delete r.dataset.theme;
}

function renderLogin() {
  $("#app").innerHTML = `
  <main class="login">
    <section class="brand"><h1>PetManager</h1><p>Clientes, agenda, estoque e caixa do seu petshop num só lugar.</p></section>
    <form class="loginform" id="lf" novalidate>
      <h2>Entrar</h2>
      <label>E-mail<input name="email" type="email" autocomplete="username" required></label>
      <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      <p class="err" id="err" role="alert"></p>
      <button class="btn" type="submit">Entrar</button>
      ${window.PETMANAGER.USE_MOCK ? '<p class="hint">Modo demonstração: qualquer senha funciona. Use admin@petmanager.com (administrador) ou atendente@petmanager.com (atendente) para ver os perfis.</p>' : ""}
    </form>
  </main>`;
  $("#lf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.target),
      b = e.target.querySelector("button");
    b.disabled = true;
    try {
      await api.login(f.get("email").trim(), f.get("senha"));
      CFG = null;
      location.hash = "#dashboard";
      route();
    } catch (err) {
      $("#err").textContent = err.message;
      b.disabled = false;
    }
  });
}

function shell(cur) {
  const me = api.me(),
    nav = NAV.filter((n) => n.roles.includes(me.papel));
  $("#app").innerHTML = `
  <div class="shell">
    <aside class="side">
      <div class="logo">${esc(CFG?.nomeSistema || "PetManager")}</div>
      <nav aria-label="Principal">${nav.map((n) => `<a href="#${n.id}" class="${n.id === cur.id ? "on" : ""}" ${n.id === cur.id ? 'aria-current="page"' : ""}>${n.label}</a>`).join("")}</nav>
      <div class="me"><span title="${esc(lbl("papel", me.papel))}">${esc(me.nome || me.email || "")}</span><button class="link" id="out">Sair</button></div>
    </aside>
    <main class="main" id="view"><p class="empty">Carregando…</p></main>
  </div>`;
  $("#out").onclick = () => {
    api.logout();
    location.hash = "";
    route();
  };
  return $("#view");
}

async function route() {
  if (!api.isAuth()) return renderLogin();
  if (!CFG) {
    try {
      CFG = (await api.get("/configuracoes/sistema")) || {};
    } catch (e) {
      CFG = {};
    }
    applyTheme();
  }
  const me = api.me(),
    [id, sub] = (location.hash.slice(1) || "dashboard").split("/");
  const item =
    NAV.find((n) => n.id === id && n.roles.includes(me.papel)) || NAV[0];
  const el = shell(item);
  try {
    await PAGES[item.id](el, sub);
  } catch (e) {
    showError(el, e);
  }
}
window.addEventListener("hashchange", route);
document.addEventListener("DOMContentLoaded", route);
