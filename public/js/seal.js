// The seal: one ring per source. The pattern is drawn from the brief's own
// fingerprint, so no two briefs look the same, and a failed source breaks its ring.
export const setHash=hash=>{ bytes=hash.match(/../g).map(x=>parseInt(x,16)); };
const TAU=Math.PI*2, COL=['#b9e2d3','#f2b5a2','#e9f6f0'], still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let bytes=[127];
function ring(size,i,broken,dim){
  const c=document.createElement('canvas'); c.width=c.height=size;
  const g=c.getContext('2d'),h=size/2,b=k=>bytes[(i*4+k)%bytes.length];
  const R=h*(.43+i*.0705),A=h*(.044+b(0)/255*.026),n=14+b(1)%7*2+i*5,m=2+b(2)%6,T=10,ph=b(3)/255*TAU;
  g.lineWidth=Math.max(.75,size/1150)*(broken?1.5:1);
  g.strokeStyle=broken?'#ff4b2b':COL[(i+bytes[0]%3)%3];
  g.globalAlpha=broken?1:dim?.3:i%2?.78:.92;
  const shards=broken?[[0,1.15,.035],[1.5,1.3,-.03],[3.25,.8,.055],[4.5,1.15,-.02]]:[[0,TAU,0]];
  shards.forEach(([from,len,off],j)=>{
    g.save(); g.translate(h,h); const a0=ph+from;
    if(broken){ g.translate(Math.cos(a0+len/2)*off*h*1.3,Math.sin(a0+len/2)*off*h*1.3); g.rotate(off*(j%2?2.4:1.6)); }
    const steps=Math.round(len/TAU*n*26);
    for(let s=0;s<T;s++){ g.beginPath();
      for(let k=0;k<=steps;k++){ const t=a0+len*k/steps,r=R+A*Math.sin(n*t+TAU*s/T)*(.62+.38*Math.cos(m*t+s*.4)); g[k?'lineTo':'moveTo'](r*Math.cos(t),r*Math.sin(t)); }
      g.stroke(); }
    g.restore();
  });
  return c;
}
export function seal(cv){
  const g=cv.getContext('2d'); let px=0,now=null,old=null,start=0,t0=0,seen=true,id=0,kept={},used=null;
  const get=(i,broken,dim)=>kept[[i,broken,dim]]??=ring(px,i,broken,dim); // draw each ring once
  const draw=t=>{ const age=still?1e6:t-start,mix=still||!old?1:Math.min(1,(t-t0)/420);
    g.clearRect(0,0,px,px);
    for(let i=0;i<8;i++){ const a=Math.min(1,Math.max(0,(age-i*110)/800)),e=1-(1-a)**3; if(!a)continue;
      const spin=still?0:(i%2?-1:1)*(t/1000*.014+(1-e)*.9);
      const put=(im,al)=>{ if(al<=0)return; g.save(); g.globalAlpha=al*e; g.translate(px/2,px/2); g.rotate(spin); g.drawImage(im,-px/2,-px/2); g.restore(); };
      if(mix<1)put(old[i],1-mix); put(now[i],mix); }
    if(!still&&seen)id=requestAnimationFrame(draw); };
  const kick=()=>{ cancelAnimationFrame(id); id=requestAnimationFrame(draw); };
  const io=new IntersectionObserver(([e])=>{ const was=seen; seen=e.isIntersecting; if(seen&&!was)kick(); }); io.observe(cv);
  return (fails,pick)=>{ const size=Math.min(1500,Math.round(cv.clientWidth*Math.min(2.2,devicePixelRatio||1)))||900;
    if(size!==px||used!==bytes){ old=null; used=bytes; cv.width=cv.height=px=size; kept={}; } else old=now;
    t0=performance.now(); start=start||t0;
    now=Array.from({length:8},(_,i)=>get(i,fails.includes(i),pick!=null&&pick!==i)); kick(); };
}
