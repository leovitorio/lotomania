/* Fecha a tela de abertura (definida no index.html) com um fade. */
const INICIO = performance.now();
const MINIMO_MS = 900; // tempo mínimo para a animação não "piscar"

let fechada = false;
export function fecharSplash() {
  if (fechada) return;
  fechada = true;
  const el = document.getElementById('splash');
  if (!el) return;
  const espera = Math.max(0, MINIMO_MS - (performance.now() - INICIO));
  setTimeout(() => {
    el.classList.add('saindo');
    setTimeout(() => el.remove(), 400);
  }, espera);
}
