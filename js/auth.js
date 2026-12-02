// Cliente Supabase + utilitários de tela. As funções puras ficam em js/util.js (carregar antes deste).
const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);

function mascara(el, fn) { el.addEventListener('input', () => { el.value = fn(soDigitos(el.value)); }); }

function mostrar(el, tipo, texto) { el.className = 'msg ' + tipo; el.textContent = texto; }
