/* Única camada que conhece o backend. Todas as telas usam apenas api.*  */
const api = (() => {
  const C = window.PETMANAGER, P = 'petmanager:';
  const tk = () => sessionStorage.getItem(P + 'token');
  const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  /* ---------- backend real ---------- */
  async function http(method, path, body) {
    let r;
    try {
      r = await fetch(C.API_URL + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(tk() ? { Authorization: 'Bearer ' + tk() } : {}) },
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) { throw new Error('Não foi possível conectar ao servidor. Verifique se o backend está rodando.'); }
    if (r.status === 401 && path !== '/auth/login') { logout(); location.hash = ''; location.reload(); throw new Error('Sessão expirada.'); }
    const data = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) throw new Error(data?.message || data?.error || 'Erro ' + r.status);
    return data;
  }

  /* ---------- simulação local (USE_MOCK) ---------- */
  const seed = () => ({
    clientes: [
      { id: 1, nome: 'Marina Souza', telefone: '(82) 99912-3401', email: 'marina@email.com', cpf: '' },
      { id: 2, nome: 'Carlos Lima', telefone: '(82) 98877-1020', email: 'carlos@email.com', cpf: '' }],
    animais: [
      { id: 1, clienteId: 1, nome: 'Thor', especie: 'Cão', raca: 'Golden Retriever', idade: 4, peso: 31, observacoes: 'Sensível a secador' },
      { id: 2, clienteId: 1, nome: 'Mel', especie: 'Gato', raca: 'SRD', idade: 2, peso: 4, observacoes: '' },
      { id: 3, clienteId: 2, nome: 'Bidu', especie: 'Cão', raca: 'Poodle', idade: 6, peso: 7, observacoes: '' }],
    servicos: [
      { id: 1, nome: 'Banho', preco: 55, duracao: 60, comissao: 30 },
      { id: 2, nome: 'Banho e tosa', preco: 90, duracao: 120, comissao: 35 },
      { id: 3, nome: 'Tosa higiênica', preco: 40, duracao: 40, comissao: 30 }],
    produtos: [
      { id: 1, nome: 'Ração premium 15 kg', categoria: 'Alimentação', preco: 189.9, estoque: 3, minimo: 5 },
      { id: 2, nome: 'Shampoo neutro 500 ml', categoria: 'Higiene', preco: 32, estoque: 12, minimo: 4 },
      { id: 3, nome: 'Coleira ajustável M', categoria: 'Acessórios', preco: 45, estoque: 2, minimo: 3 }],
    funcionarios: [
      { id: 1, nome: 'Paula Reis', cargo: 'Tosadora', email: 'paula@petshop.com', perfil: 'Operacional', comissao: 35 },
      { id: 2, nome: 'Rafael Nunes', cargo: 'Gerente', email: 'rafael@petshop.com', perfil: 'Administrador', comissao: 0 }],
    agendamentos: [
      { id: 1, data: hoje(), hora: '09:00', animalId: 1, servicoId: 2, funcionarioId: 1, status: 'Confirmado' },
      { id: 2, data: hoje(), hora: '10:30', animalId: 3, servicoId: 1, funcionarioId: 1, status: 'Em andamento' },
      { id: 3, data: hoje(), hora: '14:00', animalId: 2, servicoId: 3, funcionarioId: 1, status: 'Aguardando' }],
    despesas: [
      { id: 1, descricao: 'Aluguel', valor: 1800, vencimento: hoje(), status: 'Pendente' },
      { id: 2, descricao: 'Conta de energia', valor: 420, vencimento: hoje(), status: 'Paga' }],
    vendas: [
      { id: 1, data: hoje(), clienteId: 1, pagamento: 'Pix', desconto: 0, total: 189.9, itens: [{ tipo: 'produto', itemId: 1, nome: 'Ração premium 15 kg', qtd: 1, preco: 189.9 }] }]
  });
  const load = n => { try { const v = localStorage.getItem(P + n); if (v) return JSON.parse(v); } catch (e) {} return seed()[n] || []; };
  const save = (n, d) => { try { localStorage.setItem(P + n, JSON.stringify(d)); } catch (e) {} };

  async function mock(method, path, body) {
    const [, res, id] = path.split('?')[0].split('/');
    if (path === '/auth/login') return { token: 'demo', usuario: { nome: 'Administrador', email: body.email } };
    if (res === 'caixa') {
      let c = JSON.parse(localStorage.getItem(P + 'caixa') || '{"aberto":false}');
      if (id === 'abrir') c = { aberto: true, valorInicial: +body.valorInicial || 0, abertura: new Date().toISOString() };
      if (id === 'fechar') c = { aberto: false };
      localStorage.setItem(P + 'caixa', JSON.stringify(c)); return c;
    }
    const d = load(res);
    if (method === 'GET') return d;
    if (method === 'POST') {
      const it = { ...body, id: Math.max(0, ...d.map(x => x.id)) + 1 };
      if (res === 'vendas') {
        it.data = new Date().toISOString();
        const pr = load('produtos');
        it.itens.forEach(i => { const p = pr.find(x => x.id == i.itemId); if (i.tipo === 'produto' && p) p.estoque -= i.qtd; });
        save('produtos', pr);
      }
      d.push(it); save(res, d); return it;
    }
    if (method === 'PUT') { save(res, d.map(x => x.id == id ? { ...x, ...body } : x)); return body; }
    if (method === 'DELETE') { save(res, d.filter(x => x.id != id)); return null; }
  }

  const request = (m, p, b) => (C.USE_MOCK ? mock : http)(m, p, b);
  const logout = () => { sessionStorage.removeItem(P + 'token'); sessionStorage.removeItem(P + 'user'); };

  return {
    request,
    isAuth: () => !!tk(),
    user: () => sessionStorage.getItem(P + 'user') || '',
    logout,
    login: async (email, senha) => {
      if (!email || !senha) throw new Error('Informe e-mail e senha.');
      const r = await request('POST', '/auth/login', { email, senha });
      sessionStorage.setItem(P + 'token', r.token);
      sessionStorage.setItem(P + 'user', r.usuario?.nome || email);
    },
    list: async n => { const r = await request('GET', '/' + n); return Array.isArray(r) ? r : (r?.data ?? []); },
    create: (n, item) => request('POST', '/' + n, item),
    update: (n, id, item) => request('PUT', `/${n}/${id}`, item),
    remove: (n, id) => request('DELETE', `/${n}/${id}`)
  };
})();
