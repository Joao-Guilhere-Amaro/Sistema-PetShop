/* Núcleo: utilitários, login, menu e rotas. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const sum = a => a.reduce((s, x) => s + Number(x || 0), 0);
const isoHoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const fmtDate = s => s ? new Date(String(s).slice(0, 10) + 'T12:00').toLocaleDateString('pt-BR') : '—';
const nm = (arr, id) => arr.find(x => x.id == id)?.nome || '—';
const PAGES = {};

const NAV = [
  ['dashboard', 'Painel'], ['clientes', 'Clientes'], ['animais', 'Animais'], ['agendamentos', 'Agenda'],
  ['servicos', 'Serviços'], ['produtos', 'Produtos e estoque'], ['vendas', 'Vendas'],
  ['financeiro', 'Financeiro'], ['funcionarios', 'Funcionários'], ['relatorios', 'Relatórios']
].map(([id, label]) => ({ id, label }));

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}
function showError(el, e) {
  el.innerHTML = `<div class="panel"><h2>Não foi possível carregar</h2><p class="err">${esc(e.message)}</p><button class="btn" onclick="route()">Tentar novamente</button></div>`;
}

function renderLogin() {
  $('#app').innerHTML = `
  <main class="login">
    <section class="brand"><h1>PetManager</h1><p>Clientes, agenda, estoque e caixa do seu petshop num só lugar.</p></section>
    <form class="loginform" id="lf" novalidate>
      <h2>Entrar</h2>
      <label>E-mail<input name="email" type="email" autocomplete="username" required></label>
      <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      <p class="err" id="err" role="alert"></p>
      <button class="btn" type="submit">Entrar</button>
      ${window.PETMANAGER.USE_MOCK ? '<p class="hint">Modo demonstração: qualquer e-mail e senha funcionam.</p>' : ''}
    </form>
  </main>`;
  $('#lf').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), b = e.target.querySelector('button');
    b.disabled = true;
    try { await api.login(f.get('email').trim(), f.get('senha')); location.hash = '#dashboard'; route(); }
    catch (err) { $('#err').textContent = err.message; b.disabled = false; }
  });
}

function shell(cur) {
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="side">
      <div class="logo">PetManager</div>
      <nav aria-label="Principal">${NAV.map(n => `<a href="#${n.id}" class="${n.id === cur.id ? 'on' : ''}" ${n.id === cur.id ? 'aria-current="page"' : ''}>${n.label}</a>`).join('')}</nav>
      <div class="me"><span>${esc(api.user())}</span><button class="link" id="out">Sair</button></div>
    </aside>
    <main class="main" id="view"><p class="empty">Carregando…</p></main>
  </div>`;
  $('#out').onclick = () => { api.logout(); location.hash = ''; route(); };
  return $('#view');
}

async function route() {
  if (!api.isAuth()) return renderLogin();
  const item = NAV.find(n => n.id === (location.hash.slice(1) || 'dashboard')) || NAV[0];
  const el = shell(item);
  try { await PAGES[item.id](el); } catch (e) { showError(el, e); }
}
window.addEventListener('hashchange', route);
document.addEventListener('DOMContentLoaded', route);
