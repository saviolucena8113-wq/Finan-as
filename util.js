export const R = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const $ = id => document.getElementById(id);
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const hoje = () => new Date().toLocaleDateString('pt-BR');

/* Reduz a foto antes de ler (mais rápido e leve) */
export async function reduzir(file, max = 1600) {
  try {
    const b = await createImageBitmap(file), s = Math.min(1, max / Math.max(b.width, b.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(b.width * s); cv.height = Math.round(b.height * s);
    cv.getContext('2d').drawImage(b, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  } catch (e) { return file; }
}
