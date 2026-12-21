const K = 'financas_v1';
const padrao = () => ({ campos: [{ id: 1, n: 'Pessoal', t: 'p', e: [] }, { id: 2, n: 'Lanches', t: 'l', e: [] }] });

export let state = padrao();
try { const r = localStorage.getItem(K); if (r) state = JSON.parse(r); } catch (e) {}

export const persist = () => { try { localStorage.setItem(K, JSON.stringify(state)); } catch (e) {} };
export const campo = id => state.campos.find(c => c.id == id);
export const saldo = c => c.e.reduce((a, x) => a + (x.ign ? 0 : x.v), 0);
export const substituir = novo => { state = novo; persist(); };
