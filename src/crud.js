
const STATUS_AG = ['Aguardando', 'Confirmado', 'Em andamento', 'Concluído', 'Cancelado'];
const MODS = {
  clientes: { singular: 'cliente', fields: [
    { k: 'nome', l: 'Nome', req: 1 }, { k: 'telefone', l: 'Telefone', t: 'tel', req: 1 },
    { k: 'email', l: 'E-mail', t: 'email' }, { k: 'cpf', l: 'CPF' }], cols: ['nome', 'telefone', 'email'] },
  animais: { singular: 'animal', fields: [
    { k: 'nome', l: 'Nome', req: 1 }, { k: 'clienteId', l: 'Tutor', t: 'ref', ref: 'clientes', req: 1 },
    { k: 'especie', l: 'Espécie', t: 'sel', opts: ['Cão', 'Gato', 'Ave', 'Roedor', 'Outro'], req: 1 },
    { k: 'raca', l: 'Raça' }, { k: 'idade', l: 'Idade (anos)', t: 'num' }, { k: 'peso', l: 'Peso (kg)', t: 'num' },
    { k: 'observacoes', l: 'Observações', t: 'area' }], cols: ['nome', 'clienteId', 'especie', 'raca', 'peso'] },
  servicos: { singular: 'serviço', fields: [
    { k: 'nome', l: 'Nome', req: 1 }, { k: 'preco', l: 'Preço (R$)', t: 'money', req: 1 },
    { k: 'duracao', l: 'Duração (min)', t: 'num', req: 1 }, { k: 'comissao', l: 'Comissão (%)', t: 'num' }], cols: ['nome', 'preco', 'duracao', 'comissao'] },
  produtos: { singular: 'produto', fields: [
    { k: 'nome', l: 'Nome', req: 1 }, { k: 'categoria', l: 'Categoria' }, { k: 'preco', l: 'Preço (R$)', t: 'money', req: 1 },
    { k: 'estoque', l: 'Em estoque', t: 'num', req: 1 }, { k: 'minimo', l: 'Estoque mínimo', t: 'num' }], cols: ['nome', 'categoria', 'preco', 'estoque', 'minimo'] },
  funcionarios: { singular: 'funcionário', fields: [
    { k: 'nome', l: 'Nome', req: 1 }, { k: 'cargo', l: 'Cargo' }, { k: 'email', l: 'E-mail', t: 'email', req: 1 },
    { k: 'perfil', l: 'Perfil de acesso', t: 'sel', opts: ['Administrador', 'Atendente', 'Operacional'], req: 1 },
    { k: 'comissao', l: 'Comissão (%)', t: 'num' }], cols: ['nome', 'cargo', 'perfil', 'comissao'] },
  agendamentos: { singular: 'agendamento', sort: (a, b) => (a.data + a.hora).localeCompare(b.data + b.hora), fields: [
    { k: 'data', l: 'Data', t: 'date', req: 1 }, { k: 'hora', l: 'Hora', t: 'time', req: 1 },
    { k: 'animalId', l: 'Animal', t: 'ref', ref: 'animais', req: 1 }, { k: 'servicoId', l: 'Serviço', t: 'ref', ref: 'servicos', req: 1 },
    { k: 'funcionarioId', l: 'Profissional', t: 'ref', ref: 'funcionarios' },
    { k: 'status', l: 'Status', t: 'sel', opts: STATUS_AG, req: 1 }], cols: ['data', 'hora', 'animalId', 'servicoId', 'funcionarioId', 'status'] },
  despesas: { singular: 'despesa', fields: [
    { k: 'descricao', l: 'Descrição', req: 1 }, { k: 'valor', l: 'Valor (R$)', t: 'money', req: 1 },
    { k: 'vencimento', l: 'Vencimento', t: 'date', req: 1 }, { k: 'status', l: 'Situação', t: 'sel', opts: ['Pendente', 'Paga'], req: 1 }], cols: ['descricao', 'valor', 'vencimento', 'status'] }
};

function cell(f, v, refs) {
  if (v == null || v === '') return '—';
  if (f.t === 'money') return brl(v);
  if (f.t === 'date') return fmtDate(v);
  if (f.t === 'ref') return esc(nm(refs[f.ref], v));
  if (f.k === 'status') return `<em class="tag ${['Cancelado', 'Pendente'].includes(v) ? 'warn' : ''}">${esc(v)}</em>`;
  if (f.k === 'estoque' || f.k === 'minimo') return esc(v);
  return esc(v) + (f.k === 'comissao' ? '%' : '');
}

function field(f, v, refs) {
  const a = `name="${f.k}" ${f.req ? 'required' : ''}`;
  if (f.t === 'sel') return `<select ${a}>${f.req ? '' : '<option value=""></option>'}${f.opts.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  if (f.t === 'ref') return `<select ${a}><option value="">Selecione…</option>${refs[f.ref].map(r => `<option value="${r.id}" ${r.id == v ? 'selected' : ''}>${esc(r.nome)}</option>`).join('')}</select>`;
  if (f.t === 'area') return `<textarea ${a} rows="3">${esc(v)}</textarea>`;
  const type = { money: 'number', num: 'number', date: 'date', time: 'time', tel: 'tel', email: 'email' }[f.t] || 'text';
  const num = f.t === 'money' ? 'step="0.01" min="0"' : f.t === 'num' ? 'step="any" min="0"' : '';
  return `<input ${a} type="${type}" ${num} value="${esc(v)}">`;
}

async function crud(el, key, opts = {}) {
  const m = MODS[key], refKeys = [...new Set(m.fields.filter(f => f.t === 'ref').map(f => f.ref))];
  const res = await Promise.all([api.list(key), ...refKeys.map(k => api.list(k))]);
  let items = res[0]; const refs = {}; refKeys.forEach((k, i) => refs[k] = res[i + 1]);
  if (m.sort) items = [...items].sort(m.sort);
  const cols = m.cols.map(k => m.fields.find(f => f.k === k));
  const title = opts.title || key[0].toUpperCase() + key.slice(1);
  const H = opts.embedded ? 'h2' : 'h1';
  el.innerHTML = `
  <header class="top"><div><${H}>${esc(title)}</${H}><p class="sub">${items.length} cadastrados</p></div><button class="btn" id="novo-${key}">Novo ${m.singular}</button></header>
  <input class="search" id="q-${key}" type="search" placeholder="Buscar" aria-label="Buscar em ${esc(title)}">
  <div class="panel tablewrap"><table><thead><tr>${cols.map(c => `<th>${c.l}</th>`).join('')}<th><span class="sr">Ações</span></th></tr></thead><tbody id="rows-${key}"></tbody></table></div>`;
  const rows = $(`#rows-${key}`), reload = () => crud(el, key, opts);
  const draw = () => {
    const q = $(`#q-${key}`).value.trim().toLowerCase();
    const f = items.filter(it => cols.map(c => c.t === 'ref' ? nm(refs[c.ref], it[c.k]) : it[c.k]).join(' ').toLowerCase().includes(q));
    rows.innerHTML = f.length ? f.map(it => `<tr>${cols.map(c => `<td data-l="${c.l}">${cell(c, it[c.k], refs)}</td>`).join('')}
      <td class="acts"><button class="link" data-e="${it.id}">Editar</button><button class="link del" data-d="${it.id}">Excluir</button></td></tr>`).join('')
      : `<tr><td colspan="${cols.length + 1}" class="empty">Nada encontrado. Use “Novo ${m.singular}” para cadastrar.</td></tr>`;
  };
  draw();
  $(`#q-${key}`).oninput = draw;
  $(`#novo-${key}`).onclick = () => form(null);
  rows.onclick = async e => {
    const ed = e.target.dataset.e, dl = e.target.dataset.d;
    if (ed) form(items.find(i => i.id == ed));
    if (dl && confirm(`Excluir este ${m.singular}?`)) {
      try { await api.remove(key, +dl); toast('Excluído'); reload(); } catch (err) { toast(err.message); }
    }
  };
  function form(it) {
    const d = $('#dlg');
    d.innerHTML = `<form method="dialog" id="cf"><h2>${it ? 'Editar' : 'Novo'} ${m.singular}</h2>
      ${m.fields.map(f => `<label>${f.l}${f.req ? '' : ' (opcional)'}${field(f, it ? it[f.k] : (f.t === 'date' ? isoHoje() : ''), refs)}</label>`).join('')}
      <p class="err" id="ferr" role="alert"></p>
      <div class="row"><button class="btn ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn" value="ok">Salvar</button></div></form>`;
    d.showModal();
    $('#cf').onsubmit = async e => {
      if (e.submitter?.value !== 'ok') return;
      e.preventDefault();
      const data = {}, fd = new FormData(e.target);
      m.fields.forEach(f => {
        const v = fd.get(f.k);
        data[f.k] = ['num', 'money', 'ref'].includes(f.t) ? (v === '' ? null : Number(v)) : v;
      });
      try { it ? await api.update(key, it.id, data) : await api.create(key, data); d.close(); toast('Salvo'); reload(); }
      catch (err) { $('#ferr').textContent = err.message; }
    };
  }
}

Object.keys(MODS).filter(k => k !== 'despesas').forEach(k => {
  PAGES[k] = el => crud(el, k, { title: { agendamentos: 'Agenda', produtos: 'Produtos e estoque', funcionarios: 'Funcionários', servicos: 'Serviços' }[k] });
});
