import { useEffect, useRef, useState } from 'react';

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const instalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** Botão "Instalar" no topo. Android/Chrome/Edge: instalador nativo. iPhone: passo a passo. */
export default function InstalarApp() {
  const [prompt, setPrompt] = useState(null);       // evento beforeinstallprompt guardado
  const [jaInstalado, setJaInstalado] = useState(instalado);
  const [dicaIos, setDicaIos] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const antes = e => { e.preventDefault(); setPrompt(e); };
    const depois = () => { setJaInstalado(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', antes);
    window.addEventListener('appinstalled', depois);
    return () => {
      window.removeEventListener('beforeinstallprompt', antes);
      window.removeEventListener('appinstalled', depois);
    };
  }, []);

  useEffect(() => {
    if (!dicaIos) return;
    const fora = e => { if (ref.current && !ref.current.contains(e.target)) setDicaIos(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [dicaIos]);

  const ios = isIos();
  if (jaInstalado || (!prompt && !ios)) return null;

  const instalar = async () => {
    if (prompt) {
      prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === 'accepted') setJaInstalado(true);
      setPrompt(null);
    } else {
      setDicaIos(d => !d);
    }
  };

  return (
    <div className="instalar" ref={ref}>
      <button className="instalar-btn" onClick={instalar} title="Instalar o app">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" />
        </svg>
        <span className="instalar-txt">Instalar</span>
      </button>
      {dicaIos && (
        <div className="instalar-dica">
          <b>Instalar no iPhone</b>
          <ol>
            <li>Toque em <b>Compartilhar</b> <span aria-hidden>⎋</span> na barra do Safari</li>
            <li>Escolha <b>Adicionar à Tela de Início</b></li>
            <li>Abra o app pelo novo ícone</li>
          </ol>
        </div>
      )}
    </div>
  );
}
