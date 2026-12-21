/* Leitura do comprovante no próprio celular (Tesseract.js, português).
   Precisa de internet na primeira leitura para baixar o leitor. */
const SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const money = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/;
const moneyG = new RegExp(money.source, 'g');
const num = s => parseFloat(s.replace(/\./g, '').replace(',', '.'));

function loadScript() {
  return new Promise((ok, err) => {
    if (window.Tesseract) return ok();
    const s = document.createElement('script');
    s.src = SRC; s.onload = ok; s.onerror = () => err(new Error('sem internet'));
    document.head.appendChild(s);
  });
}

export async function lerComprovante(blob, status) {
  status('⏳ Carregando leitor…');
  await loadScript();
  const w = await Tesseract.createWorker('por', 1, {
    logger: m => { if (m.status === 'recognizing text') status('⏳ Lendo… ' + Math.round(m.progress * 100) + '%'); }
  });
  try {
    const { data } = await w.recognize(blob);
    return interpretar(data.text || '');
  } finally { await w.terminate(); }
}

const acha = (lines, re) => {
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i])) {
      const m = lines[i].match(money) || (lines[i + 1] || '').match(money);
      if (m) return num(m[1]);
    }
  }
  return 0;
};

export function interpretar(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const low = text.toLowerCase();
  const todos = [...text.matchAll(moneyG)].map(m => num(m[1]));
  const res = { tipo: 'gasto', desc: '', total: 0, itens: [] };

  // Contracheque / holerite
  if (/contracheque|holerite|demonstrativo de pagamento|l[ií]quido/.test(low) && !/pix/.test(low)) {
    res.tipo = 'entrada'; res.desc = 'Contracheque';
    res.total = acha(lines, /l[ií]quido/i) || (todos.length ? Math.max(...todos) : 0);
    return res;
  }
  // Cupom / nota de compra
  if (/cupom|nfc-?e|nota fiscal|danfe|\bqtd\b/.test(low) && !/pix/.test(low)) {
    const ruim = /total|troco|dinheiro|desconto|cart[aã]o|pagamento|tribut|cr[eé]dito|d[eé]bito|pix|cpf|cnpj/i;
    for (const l of lines) {
      const m = l.match(/^(.*[A-Za-zÀ-ú].*?)\s+(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})$/);
      if (m && !ruim.test(m[1])) res.itens.push({ nome: m[1].replace(/^[\d\s.\-]+/, '').slice(0, 40) || 'item', valor: num(m[2]) });
    }
    res.total = acha(lines, /total/i) || res.itens.reduce((a, x) => a + x.valor, 0);
    res.desc = (lines[0] || 'Compra').slice(0, 40);
    return res;
  }
  // Pix / transferência
  res.total = acha(lines, /^valor|valor\s*(pago|da transfer|transferido)/i) || (todos[0] || 0);
  res.desc = 'Pix';
  for (let i = 0; i < lines.length; i++) {
    if (/^(para|destino|favorecido|recebedor|quem recebeu|nome)\b/i.test(lines[i])) {
      const rest = lines[i].replace(/^[^:]*:?\s*(para|destino|favorecido|recebedor|quem recebeu|nome)?\s*/i, '').trim();
      const nome = (rest.length > 2 ? rest : lines[i + 1] || '').slice(0, 40);
      if (nome) { res.desc = 'Pix: ' + nome; break; }
    }
  }
  return res;
}
