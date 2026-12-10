/* Telas com lógica própria: painel, vendas, financeiro e relatórios. */
const lists = (...n) => Promise.all(n.map(x => api.list(x)));
const topo = (title, sub) => `<header class="topo"><div><h1>${title}</h1><p class="sub">${sub}</p></div></header>`;
const strip = a => `<section class="strip">${a.map(([v, l, w]) => `<div><b class="${w ? 'warn' : ''}">${v}</b><span>${l}</span></div>`).join('')}</section>`;
const ranking = (obj, unit) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 5)
  .map(([k, v]) => `<li><div><strong>${esc(k)}</strong></div><em class="tag">${v} ${unit}</em></li>`).join('') || '<li class="empty">Sem dados ainda.</li>';

PAGES.dashboard = async el => {
  const [ag, pr, vd, an, sv] = await lists('agendamentos', 'produtos', 'vendas', 'animais', 'servicos');
  const hoje = isoHoje(), agH = ag.filter(a => a.data === hoje).sort((a, b) => a.hora.localeCompare(b.hora));
  const vH = vd.filter(v => String(v.data).slice(0, 10) === hoje), baixo = pr.filter(p => p.estoque <= p.minimo);
  el.innerHTML = topo('Painel', new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })) +
    strip([[brl(sum(vH.map(v => v.total))), 'vendido hoje'], [agH.length, 'agendamentos hoje'],
      [agH.filter(a => a.status === 'Em andamento').length, 'em andamento'], [baixo.length, 'produtos com estoque baixo', baixo.length]]) + `
  <div class="cols">
    <section class="panel"><h2>Agenda de hoje</h2>${agH.length ? `<ul class="list">${agH.map(a => `<li><time>${esc(a.hora)}</time><div><strong>${esc(nm(an, a.animalId))}</strong><span>${esc(nm(sv, a.servicoId))}</span></div><em class="tag">${esc(a.status)}</em></li>`).join('')}</ul>` : '<p class="empty">Nenhum atendimento hoje. Crie um em Agenda.</p>'}</section>
    <section class="panel"><h2>Repor estoque</h2>${baixo.length ? `<ul class="list">${baixo.map(p => `<li><div><strong>${esc(p.nome)}</strong><span>mínimo ${p.minimo}</span></div><em class="tag warn">${p.estoque} un.</em></li>`).join('')}</ul>` : '<p class="empty">Nenhum produto abaixo do mínimo.</p>'}</section>
  </div>`;
};

PAGES.vendas = async el => {
  const [pr, sv, cl, vd] = await lists('produtos', 'servicos', 'clientes', 'vendas');
  let cart = [];
  el.innerHTML = topo('Vendas', 'Produtos e serviços na mesma venda.') + `
  <div class="cols"><section class="panel"><h2>Nova venda</h2>
    <label>Cliente (opcional)<select id="vcl"><option value="">Sem cadastro</option>${cl.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
    <div class="addrow"><label>Item<select id="vit"><optgroup label="Produtos">${pr.map(p => `<option value="produto:${p.id}">${esc(p.nome)} · ${brl(p.preco)} · ${p.estoque} un.</option>`).join('')}</optgroup>
      <optgroup label="Serviços">${sv.map(s => `<option value="servico:${s.id}">${esc(s.nome)} · ${brl(s.preco)}</option>`).join('')}</optgroup></select></label>
      <label>Qtd<input id="vq" type="number" min="1" value="1"></label><button class="btn ghost" id="vadd" type="button">Adicionar</button></div>
    <ul class="list" id="cart"></ul>
    <div class="addrow two"><label>Desconto (R$)<input id="vdesc" type="number" min="0" step="0.01" value="0"></label>
      <label>Pagamento<select id="vpag"><option>Dinheiro</option><option>Pix</option><option>Cartão de débito</option><option>Cartão de crédito</option></select></label></div>
    <p class="err" id="verr" role="alert"></p>
    <div class="total"><span>Total</span><b id="vtot"></b></div>
    <button class="btn" id="vfin">Finalizar venda</button></section>
    <section class="panel"><h2>Últimas vendas</h2>${vd.length ? `<ul class="list">${[...vd].reverse().slice(0, 10).map(v => `<li><time>${fmtDate(v.data)}</time><div><strong>${brl(v.total)}</strong><span>${esc(v.clienteId ? nm(cl, v.clienteId) : 'Sem cadastro')} · ${esc(v.pagamento)}</span></div></li>`).join('')}</ul>` : '<p class="empty">Nenhuma venda registrada ainda.</p>'}</section></div>`;
  const total = () => Math.max(0, sum(cart.map(i => i.qtd * i.preco)) - (+$('#vdesc').value || 0));
  const draw = () => {
    $('#cart').innerHTML = cart.length ? cart.map((i, n) => `<li><div><strong>${esc(i.nome)}</strong><span>${i.qtd} × ${brl(i.preco)}</span></div><button class="link del" data-r="${n}" type="button">Remover</button></li>`).join('') : '<li class="empty">Adicione itens à venda.</li>';
    $('#vtot').textContent = brl(total());
  };
  draw();
  $('#vdesc').oninput = draw;
  $('#cart').onclick = e => { if (e.target.dataset.r) { cart.splice(+e.target.dataset.r, 1); draw(); } };
  $('#vadd').onclick = () => {
    const [tipo, id] = $('#vit').value.split(':'), qtd = Math.max(1, +$('#vq').value || 1);
    const it = (tipo === 'produto' ? pr : sv).find(x => x.id == id); if (!it) return;
    const ja = cart.find(c => c.tipo === tipo && c.itemId == id), usado = (ja?.qtd || 0) + qtd;
    if (tipo === 'produto' && usado > it.estoque) { $('#verr').textContent = `Estoque insuficiente: ${it.estoque} un. de ${it.nome}.`; return; }
    $('#verr').textContent = '';
    ja ? ja.qtd = usado : cart.push({ tipo, itemId: it.id, nome: it.nome, qtd, preco: it.preco });
    draw();
  };
  $('#vfin').onclick = async () => {
    if (!cart.length) { $('#verr').textContent = 'Adicione ao menos um item.'; return; }
    try {
      await api.create('vendas', { clienteId: +$('#vcl').value || null, itens: cart, desconto: +$('#vdesc').value || 0, pagamento: $('#vpag').value, total: total() });
      toast('Venda registrada'); PAGES.vendas(el);
    } catch (e) { $('#verr').textContent = e.message; }
  };
};

PAGES.financeiro = async el => {
  const [cx, vd, dp] = await Promise.all([api.request('GET', '/caixa'), api.list('vendas'), api.list('despesas')]);
  const rec = sum(vd.map(v => v.total)), pagas = sum(dp.filter(d => d.status === 'Paga').map(d => d.valor)), pend = sum(dp.filter(d => d.status !== 'Paga').map(d => d.valor));
  el.innerHTML = topo('Financeiro', 'Caixa, receitas e contas a pagar.') + strip([[brl(rec), 'receitas (vendas)'], [brl(pagas), 'despesas pagas'], [brl(pend), 'a pagar', pend > 0], [brl(rec - pagas), 'saldo']]) + `
  <section class="panel caixa"><div><h2>Caixa ${cx.aberto ? 'aberto' : 'fechado'}</h2><p class="sub">${cx.aberto ? `Aberto em ${new Date(cx.abertura).toLocaleString('pt-BR')} com ${brl(cx.valorInicial)}` : 'Abra o caixa para começar o dia.'}</p></div>
    ${cx.aberto ? '<button class="btn" id="cfx">Fechar caixa</button>' : '<div class="row"><input id="cvi" type="number" min="0" step="0.01" placeholder="Valor inicial (R$)" aria-label="Valor inicial"><button class="btn" id="cab">Abrir caixa</button></div>'}</section>
  <div id="desp"></div>`;
  const act = (p, b) => async () => { try { await api.request('POST', p, b?.()); PAGES.financeiro(el); } catch (e) { toast(e.message); } };
  if (cx.aberto) $('#cfx').onclick = act('/caixa/fechar'); else $('#cab').onclick = act('/caixa/abrir', () => ({ valorInicial: +$('#cvi').value || 0 }));
  await crud($('#desp'), 'despesas', { title: 'Despesas e contas a pagar', embedded: true });
};

PAGES.relatorios = async el => {
  const [vd, ag, an, sv, pr] = await lists('vendas', 'agendamentos', 'animais', 'servicos', 'produtos');
  const porServ = {}, porCli = {}, cl = await api.list('clientes');
  ag.filter(a => a.status !== 'Cancelado').forEach(a => {
    const s = nm(sv, a.servicoId), c = nm(cl, an.find(x => x.id == a.animalId)?.clienteId);
    porServ[s] = (porServ[s] || 0) + 1; porCli[c] = (porCli[c] || 0) + 1;
  });
  const tot = sum(vd.map(v => v.total)), baixo = pr.filter(p => p.estoque <= p.minimo);
  el.innerHTML = `<header class="topo"><div><h1>Relatórios</h1><p class="sub">Resumo geral do estabelecimento.</p></div><button class="btn ghost" onclick="window.print()">Imprimir</button></header>` +
    strip([[brl(tot), 'total vendido'], [vd.length, 'vendas'], [brl(vd.length ? tot / vd.length : 0), 'ticket médio'], [ag.length, 'atendimentos agendados']]) + `
  <div class="cols"><section class="panel"><h2>Serviços mais realizados</h2><ul class="list">${ranking(porServ, 'vezes')}</ul></section>
  <section class="panel"><h2>Clientes mais frequentes</h2><ul class="list">${ranking(porCli, 'visitas')}</ul></section></div>
  <section class="panel" style="margin-top:1.25rem"><h2>Estoque para repor</h2>${baixo.length ? `<ul class="list">${baixo.map(p => `<li><div><strong>${esc(p.nome)}</strong><span>mínimo ${p.minimo}</span></div><em class="tag warn">${p.estoque} un.</em></li>`).join('')}</ul>` : '<p class="empty">Estoque em dia.</p>'}</section>`;
};
