/* Animação de jackpot: flash dourado + confetes + foguete (canvas temporário). */
export function celebrarJackpot(){
  // 1) Flash dourado na tela
  document.body.style.animation = 'jackpotFlash 2.4s ease-in-out';
  setTimeout(()=>{ document.body.style.animation=''; }, 2500);

  // 2) Canvas de confetes + foguete
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;z-index:9998;pointer-events:none;';
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // cor da loteria atual (tema)
  const TEMA = getComputedStyle(document.documentElement).getPropertyValue('--orange').trim() || '#F7941D';
  const CORES = ['#FFD700',TEMA,'#ff6b6b','#a29bfe','#55efc4','#fd79a8','#00cec9','#fdcb6e','#fff','#e17055'];
  const TOTAL_DURATION = 4500;
  const start = performance.now();

  // — Confetes —
  const confetes = Array.from({length:160}, ()=>({
    x: Math.random() * canvas.width,
    y: -20 - Math.random()*canvas.height*0.5,
    w: 7 + Math.random()*9,
    h: 4 + Math.random()*6,
    cor: CORES[Math.floor(Math.random()*CORES.length)],
    rot: Math.random()*Math.PI*2,
    vx: (Math.random()-0.5)*3,
    vy: 2.5 + Math.random()*4,
    vr: (Math.random()-0.5)*0.18,
    forma: Math.floor(Math.random()*3), // 0=rect,1=circle,2=triangle
    alpha:1,
  }));

  // — Foguete —
  const rocket = {
    x: canvas.width/2,
    y: canvas.height + 30,
    vy: -18,
    ay: 0.55,
    alpha: 1,
    exploded: false,
    explodeY: canvas.height * 0.28,
    particles: [],
  };

  function explodeRocket(){
    rocket.exploded = true;
    for(let i=0;i<80;i++){
      const ang = Math.random()*Math.PI*2;
      const spd = 2 + Math.random()*7;
      rocket.particles.push({
        x:rocket.x, y:rocket.y,
        vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd,
        cor:CORES[Math.floor(Math.random()*CORES.length)],
        alpha:1, size:3+Math.random()*4,
        ay:0.15,
      });
    }
  }

  function drawRocket(x,y,alpha){
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '36px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚀', x, y);
    // trilha
    for(let i=1;i<=6;i++){
      ctx.globalAlpha = alpha*(0.5/i);
      ctx.beginPath();
      ctx.arc(x + (Math.random()-0.5)*6, y + i*10, 5-i*0.6, 0, Math.PI*2);
      ctx.fillStyle = i%2===0?'#FFD700':TEMA;
      ctx.fill();
    }
    ctx.restore();
  }

  function frame(now){
    const elapsed = now - start;
    const progress = Math.min(elapsed / TOTAL_DURATION, 1);
    ctx.clearRect(0,0,canvas.width,canvas.height);

    // fade out global nos últimos 30%
    const globalAlpha = progress > 0.7 ? 1 - (progress-0.7)/0.3 : 1;

    // Confetes
    confetes.forEach(c=>{
      c.x += c.vx;
      c.y += c.vy;
      c.vy += 0.07; // gravidade leve
      c.rot += c.vr;
      ctx.save();
      ctx.globalAlpha = globalAlpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.cor;
      if(c.forma===0){
        ctx.fillRect(-c.w/2,-c.h/2,c.w,c.h);
      } else if(c.forma===1){
        ctx.beginPath();
        ctx.arc(0,0,c.w/2,0,Math.PI*2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0,-c.h);
        ctx.lineTo(c.w/2,c.h/2);
        ctx.lineTo(-c.w/2,c.h/2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });

    // Foguete
    if(!rocket.exploded){
      rocket.y += rocket.vy;
      rocket.vy += rocket.ay;
      drawRocket(rocket.x, rocket.y, globalAlpha);
      if(rocket.y <= rocket.explodeY) explodeRocket();
    } else {
      rocket.particles.forEach(p=>{
        p.x += p.vx; p.y += p.vy;
        p.vy += p.ay;
        p.alpha = Math.max(0, p.alpha - 0.018);
        ctx.save();
        ctx.globalAlpha = p.alpha * globalAlpha;
        ctx.fillStyle = p.cor;
        ctx.beginPath();
        ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
      });
      // estrelas douradas pulsando no ponto de explosão
      if(elapsed < 2000){
        const pulse = Math.sin(elapsed*0.015)*0.5+0.5;
        ctx.save();
        ctx.globalAlpha = pulse * globalAlpha * 0.7;
        ctx.font = `${28+pulse*16}px serif`;
        ctx.textAlign='center';
        ctx.textBaseline='middle';
        ctx.fillText('⭐', rocket.x, rocket.explodeY);
        ctx.restore();
      }
    }

    if(progress < 1){
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  }

  requestAnimationFrame(frame);
}
