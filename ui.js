import { state, persist, campo, saldo, substituir } from './store.js';
import { R, $, esc, hoje, reduzir } from './util.js';
import { lerComprovante } from './ocr.js';

let cur = null, EV = null, PC = null, ocrId = 0;

export function render() {
  $('campos').innerHTML = state.campos.map(c => {
    const s = saldo(c);
    return `<div class="card tap" onclick="App.abre(${c.id})"><div class="lbl">${c.t == 'l' ? '🥪' : '💰'} ${esc(c.n)}</div><div class="big ${s < 0 ? 'neg' : ''}">${R(s)}</div><div class="lbl">${c.t == 'l' ? 'Lucro' : 'Saldo'} · toque para abrir</div></div>`;
  }).join('');
  $('v-home').classList.toggle('hide', cur != null);
  $('v-c').classList.toggle('hide', cur == null);
  if (cur != null) telaCampo();
}
const salvar = () => { persist(); render(); };

function telaCampo() {
  const c = campo(cur); if (!c) return volta();
  const s = saldo(c), l = c.t == 'l';
  $('v-c').innerHTML = `<button class="back" onclick="App.volta()">← Voltar</button>
  <div class="card"><input class="nm" value="${esc(c.n)}" onchange="App.ren(this.value)" aria-label="Nome do campo"><div class="lbl">✏️ toque no nome para editar</div>
    <div class="big ${s < 0 ? 'neg' : ''}">${R(s)}</div><div class="lbl">${l ? 'Lucro atual' : 'Saldo disponível'}</div>
    <button onclick="App.pick(${c.id})">📷 Enviar comprovante${l ? ' / nota' : ' / contracheque'}</button>
    <div class="two"><button class="sec" onclick="App.openEd({campo:${c.id},tipo:'e'})">+ ${l ? 'Lucro manual' : 'Entrada'}</button><button class="sec" onclick="App.openEd({campo:${c.id},tipo:'g'})">− ${l ? 'Compra' : 'Gasto'}</button></div>
    <button class="sec" onclick="App.envia()">➡️ Mandar ${l ? 'lucro' : 'saldo'} para outro campo</button></div>
  <div class="card"><h3>Lançamentos</h3>${c.e.length ? c.e.map(x => `<div class="h ${x.ign ? 'ign' : ''}"><div class="row"><b>${esc(x.d)}</b><span class="${x.v < 0 ? 'neg' : 'pos'}">${R(x.v)}</span></div>
    <div class="lbl">${esc(x.dt)}${x.ign ? ' · não descontado' : ''}${x.it && x.it.length ? '<br>' + x.it.map(i => esc(i.n) + ' ' + R(i.v)).join(' · ') : ''}</div>
    <div class="row" style="justify-content:flex-start;margin-top:6px"><button class="sec sm" onclick="App.editE(${x.id})">Editar</button><button class="sec sm" onclick="App.delE(${x.id})">Excluir</button></div></div>`).join('') : '<div class="lbl">Nada ainda.</div>'}</div>
  <button class="sec" onclick="App.delC(event)">Apagar este campo</button>`;
}

/* ---------- foto + leitura ---------- */
export function pick(c) { PC = c; $('file').value = ''; $('file').click(); }
export async function foto(file) {
  if (!file) return;
  receber(await reduzir(file), PC);
}
export function receber(blob, campoId) {
  openEd({ campo: campoId || (state.campos[0] && state.campos[0].id), tipo: 'g', foto: blob });
  ler(blob);
}
async function ler(blob) {
  const my = ++ocrId, st = t => { if (my === ocrId && $('st')) $('st').textContent = t; };
  try {
    const j = await lerComprovante(blob, st);
    if (my !== ocrId || !EV) return;
    setT(j.tipo == 'entrada' ? 'e' : 'g');
    $('edd').value = j.desc || '';
    (j.itens || []).forEach(x => addIt(x.nome, x.valor));
    $('edv').value = j.total || (j.itens || []).reduce((a, x) => a + x.valor, 0) || '';
    st('✅ Li o comprovante. Confira os dados e ajuste se precisar.');
  } catch (e) { st('Não consegui ler (precisa de internet na 1ª vez). Preencha à mão.'); }
}

/* ---------- editor ---------- */
export function openEd(o) {
  EV = { t: o.tipo, id: o.id || null };
  const cs = state.campos.map(c => `<option value="${c.id}" ${c.id == o.campo ? 'selected' : ''}>${esc(c.n)}</option>`).join('');
  $('ed').innerHTML = `<h3>${o.id ? 'Editar lançamento' : 'Lançamento'}</h3>${o.foto ? '<img id="pv" class="pv" alt="comprovante">' : ''}<div id="st" class="lbl"></div>
  <div class="lbl" style="margin-top:8px">Em qual campo?</div><select id="edc">${cs}</select>
  <div class="two" style="margin-top:8px"><button id="tg" class="sec" onclick="App.setT('g')">− Gasto</button><button id="te" class="sec" onclick="App.setT('e')">+ Entrada</button></div>
  <input id="edd" placeholder="Descrição (ex: farmácia, contracheque)" value="${esc(o.desc || '')}">
  <div id="its"></div><button class="sec" onclick="App.addIt()">+ Adicionar produto</button>
  <input id="edv" type="number" inputmode="decimal" step="0.01" placeholder="Valor total R$" value="${o.v != null ? o.v : ''}">
  <label id="lsub" class="lbl" style="display:block;margin-top:10px"><input type="checkbox" id="eds" style="width:auto;margin:0 6px 0 0" ${o.ign ? '' : 'checked'}> Descontar este gasto do saldo do campo</label>
  <button onclick="App.saveE()">Salvar</button><button class="sec" onclick="App.closeE()">Cancelar</button>`;
  if (o.foto) $('pv').src = URL.createObjectURL(o.foto);
  (o.it || []).forEach(x => addIt(x.n, x.v));
  setT(o.tipo); $('ed').classList.remove('hide'); window.scrollTo(0, 0);
}
export function setT(t) {
  EV.t = t; $('tg').style.outline = t == 'g' ? '3px solid var(--ac)' : ''; $('te').style.outline = t == 'e' ? '3px solid var(--ac)' : '';
  $('lsub').classList.toggle('hide', t != 'g');
}
export function addIt(n, v) {
  const d = document.createElement('div'); d.className = 'it';
  d.innerHTML = `<input placeholder="Produto" value="${esc(n || '')}"><input type="number" inputmode="decimal" step="0.01" placeholder="R$" value="${v != null && v !== '' ? esc(v) : ''}">`;
  d.lastChild.oninput = soma; $('its').appendChild(d);
}
function soma() { let t = 0; $('its').querySelectorAll('.it').forEach(r => t += parseFloat(r.lastChild.value) || 0); $('edv').value = t ? t.toFixed(2) : ''; }
export function closeE() { $('ed').classList.add('hide'); EV = null; ocrId++; }
export function saveE() {
  const v = Math.abs(parseFloat($('edv').value)); if (!(v > 0)) return;
  const c = campo($('edc').value), g = EV.t == 'g', it = [];
  $('its').querySelectorAll('.it').forEach(r => { const [a, b] = r.querySelectorAll('input'), x = parseFloat(b.value); if (x > 0) it.push({ n: a.value || 'item', v: x }); });
  const x = { id: EV.id || Date.now(), d: $('edd').value.trim() || (g ? 'Gasto' : 'Entrada'), dt: hoje(), v: g ? -v : v, ign: g && !$('eds').checked, it };
  state.campos.forEach(k => k.e = k.e.filter(y => y.id != EV.id));
  c.e.unshift(x); closeE(); salvar();
}
export function editE(id) { const x = campo(cur).e.find(y => y.id == id); openEd({ campo: cur, id, tipo: x.v < 0 ? 'g' : 'e', desc: x.d, v: Math.abs(x.v), ign: x.ign, it: x.it }); }
export function delE(id) { const c = campo(cur); c.e = c.e.filter(x => x.id != id); salvar(); }

/* ---------- campos ---------- */
export function abre(id) { cur = id; render(); window.scrollTo(0, 0); }
export function volta() { cur = null; render(); }
export function ren(v) { const c = campo(cur); if (v.trim()) { c.n = v.trim(); salvar(); } }
export function novoCampo() { const n = $('nn').value.trim(); if (!n) return; state.campos.push({ id: Date.now(), n, t: $('nt').value, e: [] }); $('nn').value = ''; salvar(); }
export function delC(ev) {
  const b = ev.target;
  if (b.dataset.c) { state.campos = state.campos.filter(c => c.id != cur); cur = null; salvar(); }
  else { b.dataset.c = 1; b.textContent = 'Toque de novo para confirmar'; }
}

/* ---------- mandar para outro campo ---------- */
export function envia() {
  const c = campo(cur), o = state.campos.filter(k => k.id != cur); if (!o.length) return;
  $('pop').innerHTML = `<div class="card" id="pp"><h3>Mandar ${c.t == 'l' ? 'lucro' : 'saldo'} de ${esc(c.n)}</h3><div class="lbl">Para qual campo?</div><select id="pd">${o.map(k => `<option value="${k.id}">${esc(k.n)}</option>`).join('')}</select><input id="pv2" type="number" inputmode="decimal" step="0.01" placeholder="Valor R$" value="${Math.max(0, saldo(c)) || ''}"><button onclick="App.okEnvia()">Mandar</button><button class="sec" onclick="document.getElementById('pop').innerHTML=''">Cancelar</button></div>`;
  $('pp').scrollIntoView();
}
export function okEnvia() {
  const v = parseFloat($('pv2').value), c = campo(cur), d = campo($('pd').value); if (!(v > 0) || !d) return;
  const id = Date.now(), dt = hoje();
  c.e.unshift({ id, d: 'Enviado para ' + d.n, dt, v: -v, it: [] });
  d.e.unshift({ id: id + 1, d: 'Recebido de ' + c.n, dt, v, it: [] });
  $('pop').innerHTML = ''; salvar();
}

/* ---------- backup ---------- */
export function backup() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
  a.download = 'financas-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
}
export async function restaurar(file) {
  try { const j = JSON.parse(await file.text()); if (j && Array.isArray(j.campos)) { substituir(j); location.reload(); } } catch (e) {}
}

window.App = { pick, abre, volta, ren, novoCampo, delC, envia, okEnvia, openEd, setT, addIt, saveE, closeE, editE, delE, backup };
