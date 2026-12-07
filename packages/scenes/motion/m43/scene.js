// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><canvas id=\"cv\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"k\" id=\"k\">WAVE DOTS · 43</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"940\">잔잔하게 시작해서</div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\"><em>이번 주말</em>까지만</div>\n</div>",
  "defaults": {
    "top": "잔잔하게 시작해서",
    "w1": "여름 세일",
    "sub": "{이번 주말}까지만"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$}=M;
    const W1=M.txt("w1","여름 세일"), cv=$("#cv"), g=cv.getContext("2d"), C=46, R=20, KEEP=2, TY=880, P=[];
    const fitSize=(s,base)=>Math.min(base,940/Math.max(1,[...s].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?.96:ch===" "?.3:.6),0)));
    M.defer(); // 글자 모양 뽑기: 안 보이는 캔버스에 글자를 그리고, 칠해진 자리만 일정 간격으로 골라 낸다
    function sample(text,size,step){const o=document.createElement("canvas"); o.width=1080; o.height=600; const x=o.getContext("2d"); x.fillStyle="#fff"; x.textAlign="center"; x.textBaseline="middle";
      x.font=`900 ${size}px Pretendard`; x.fillText(text,540,300); const d=x.getImageData(0,0,1080,600).data, pts=[]; for(let yy=step>>1;yy<600;yy+=step)for(let xx=step>>1;xx<1080;xx+=step) if(d[(yy*1080+xx)*4+3]>128) pts.push([xx,yy-300+TY]); return pts;}
    document.fonts.load('900 250px Pretendard',W1).then(()=>{
      const rnd=M.rand(43), size=fitSize(W1,250), NT=C*(R-KEEP); let step=7, T=sample(W1,size,step); while(T.length>NT&&step<16){step++; T=sample(W1,size,step);}
      T.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      // 점의 처음 값: 물결 면에서의 칸(i,j). 가까운 두 줄(KEEP)은 글자가 된 뒤에도 밑줄 물결로 남는다
      const G=[]; for(let j=0;j<R;j++)for(let i=0;i<C;i++){const z=j/(R-1); G.push({i,j,z,bx:540+(i/(C-1)-.5)*1080*lerp(.72,1.3,z),by:lerp(700,1340,Math.pow(z,1.4)),amp:lerp(14,62,z),rad:lerp(2.2,6.6,z),al:lerp(.45,1,z),hot:rnd()<.14,jx:rnd()-.5,keep:j>=R-KEEP});}
      const mv=G.filter(o=>!o.keep).sort((a,b)=>a.bx-b.bx);
      mv.forEach((o,r)=>{const p=T.length?T[Math.floor(r*T.length/mv.length)]:[o.bx,TY]; o.tx=p[0]; o.ty=p[1]; o.d=r/mv.length; o.tr=Math.max(2.4,step*.43);});
      G.filter(o=>o.keep).forEach(o=>{o.tx=150+(o.i/(C-1))*780; o.ty=1290+(o.j-(R-KEEP))*44; o.d=o.i/(C-1); o.tr=o.j===R-1?5.5:3.6;});
      P.push(...G); M.finish(); M.render(M.time||0);
    });
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.3,.5)), gone=inout(prog(t,2.7,.5)); $("#top").style.opacity=a*(1-gone); $("#top").style.transform=`translateY(${(1-a)*30-gone*40}px)`; $("#k").style.opacity=.7*prog(t,.1,.4);
      g.clearRect(0,0,1080,1920);
      for(const p of P){
        // 물결 면: 두 겹의 사인 물결이 칸마다 어긋나게 넘실거린다. 가까운 줄일수록 크게
        const wy=p.by+Math.sin(p.i*.33+t*2.1+p.j*.45)*p.amp+Math.sin(p.i*.12-t*1.4+p.j*.9)*p.amp*.5, wr=p.rad*(1+.3*Math.sin(p.i*.33+t*2.1+p.j*.45+1.2));
        const rise=out5(prog(t,.05+p.i/C*.55,.7)), k=inout(prog(t,2.9+p.d*.55,.9));
        // 글자 자리로 정렬(정렬된 뒤에도 살짝 출렁인다)
        const bob=p.keep?Math.sin(p.tx*.014-t*3)*16:Math.sin(p.tx*.011-t*2.6)*5;
        const x=lerp(p.bx,p.tx,k)+p.jx*(1-k)*6, y=lerp(wy+(1-rise)*260,p.ty+bob,k), r=lerp(wr,p.tr,k);
        g.globalAlpha=lerp(p.al,1,k)*clamp(prog(t,.05+p.i/C*.55,.3)); g.fillStyle=p.hot?"#FFE45C":"#FFF4E0"; g.beginPath(); g.arc(x,y,r,0,6.2832); g.fill();
      }
      g.globalAlpha=1;
      const s=out5(prog(t,4.5,.5)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
    };
  })
}
