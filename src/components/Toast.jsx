import { useEffect, useRef, useState } from 'react';
import { subscribeToast } from '../lib/toast.js';

export default function Toast() {
  const [msg, setMsg] = useState('');
  const [visible, setVisible] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeToast(text => {
      setMsg(text);
      setVisible(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setVisible(false), 3000);
    });
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
    };
  }, []);

  return <div id="toast" className={visible ? 'show' : ''}>{msg}</div>;
}
