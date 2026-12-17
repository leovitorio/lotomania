import { useCallback, useLayoutEffect, useRef } from 'react';

/** Função com identidade fixa que sempre chama a versão mais recente de `fn`
    (evita re-renderizar componentes memorizados só porque a função mudou). */
export function useStable(fn) {
  const ref = useRef(fn);
  useLayoutEffect(() => { ref.current = fn; });
  return useCallback((...args) => ref.current(...args), []);
}
