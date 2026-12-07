// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><canvas id=\"cv\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"k\" id=\"k\">PARTICLES · 07</div><div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"980\">이번 주 <em>금요일</em>에 만나요</div>\n</div>",
  "defaults": {
    "w1": "신메뉴",
    "w2": "NEW",
    "sub": "이번 주 {금요일}에 만나요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$}=M; const W1=M.txt("w1","신메뉴"), W2=M.txt("w2","NEW"), fitSize=(s,base)=>Math.min(base,1000/Math.max(1,[...s].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?.96:.6),0))); const cv=$("#cv"), g=cv.getContext("2d"); let P=[];
    M.defer(); function sample(text,size,cy){const o=document.createElement("canvas"); o.width=1080; o.height=600; const x=o.getContext("2d"); x.fillStyle="#fff"; x.textAlign="center"; x.textBaseline="middle";
      x.font=`900 ${size}px Pretendard`; x.fillText(text,540,300); const d=x.getImageData(0,0,1080,600).data, pts=[]; for(let yy=0;yy<600;yy+=9)for(let xx=0;xx<1080;xx+=9) if(d[(yy*1080+xx)*4+3]>128) pts.push([xx,yy-300+cy]); return pts;}
    document.fonts.load('900 300px Pretendard',W1+W2).then(()=>{
      const A=sample(W1,fitSize(W1,330),900), B=sample(W2,fitSize(W2,190),900), n=Math.max(A.length,B.length), rnd=M.rand(11);
      for(let i=0;i<n;i++){const a=A[i%A.length], b=B[Math.floor(rnd()*B.length)], ang=rnd()*Math.PI*2, r=500+rnd()*900;
        P.push({sx:540+Math.cos(ang)*r, sy:900+Math.sin(ang)*r*1.5, ax:a[0], ay:a[1], bx:b[0], by:b[1], d:rnd(), s:2.4+rnd()*2.6, hot:rnd()<.12});}
      M.finish(); M.render(M.time||0);
    });
    M.render=t=>{ M.time=t;
      $("#k").style.opacity=prog(t,.1,.4);
      g.clearRect(0,0,1080,1920);
      for(const p of P){
        const k1=out5(prog(t,.3+p.d*.9,1.1)), burst=Math.sin(clamp(prog(t,3.2,.5))*Math.PI), k2=inout(prog(t,3.4+p.d*.5,.9));
        let x=lerp(p.sx,p.ax,k1), y=lerp(p.sy,p.ay,k1);
        x=lerp(x,p.bx,k2)+(p.ax-540)*burst*.35+Math.sin(t*2+p.d*20)*2.5; y=lerp(y,p.by,k2)+(p.ay-900)*burst*.6+Math.cos(t*2.3+p.d*17)*2.5;
        g.globalAlpha=clamp(prog(t,.3+p.d*.9,.3)); g.fillStyle=p.hot||k2>.5&&p.d<.5?"#D1FE17":"#F2F3F5"; g.beginPath(); g.arc(x,y,p.s*(1+burst*.6),0,6.2832); g.fill();
      }
      g.globalAlpha=1;
      const s=out5(prog(t,4.6,.5)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
    };
  })
}
