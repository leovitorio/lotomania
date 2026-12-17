/* Store mínimo de toast: pode ser chamado de qualquer lugar (componentes ou lib). */
const listeners = new Set();

export function showToast(msg) {
  listeners.forEach(fn => fn(msg));
}

export function subscribeToast(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
