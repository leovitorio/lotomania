import { createContext, useContext } from 'react';
import { LOTERIAS } from './loterias.js';

/** Loteria ativa (configuração de lib/loterias.js) disponível para qualquer componente. */
export const LoteriaContext = createContext(LOTERIAS.lotomania);
export const useLoteria = () => useContext(LoteriaContext);
