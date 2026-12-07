// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"rays\"></div>\n<canvas id=\"cb\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"k\">CONFETTI · 41</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"940\">드디어 해냈어요</div>\n<div class=\"big\" id=\"big\" data-slot=\"big\" data-fit=\"940\">축하해요!</div>\n<div class=\"lw\" id=\"lw\"><span class=\"pill\" data-slot=\"sub\" data-fit=\"820\"><em>1주년</em>을 함께해 주셔서 고마워요</span></div>\n<canvas id=\"cf\" width=\"1080\" height=\"1920\"></canvas>\n</div>",
  "defaults": {
    "top": "드디어 해냈어요",
    "big": "축하해요!",
    "sub": "{1주년}을 함께해 주셔서 고마워요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const gb=$("#cb").getContext("2d"), gf=$("#cf").getContext("2d"), rnd=M.rand(41), COL=["#FF3D7F","#FFC400","#2D6BFF","#18C29C","#8A4DFF"], P=[];
    // 조각의 처음 값만 만들어 둔다: 쏘는 시각·자리·빠르기·모양. 위치는 seek 에서 t 로 계산한다
    function burst(t0,n,pw){for(let side=0;side<2;side++)for(let i=0;i<n;i++){const ang=(10+rnd()*50)*Math.PI/180, sp=(1500+rnd()*2900)*pw, front=rnd()<.11, kind=rnd()<.55?0:rnd()<.5?1:2, sc=front?1.7:1;
      P.push({t0:t0+rnd()*.25, x0:side?1120:-40, y0:1790+rnd()*70, vx:(side?-1:1)*Math.sin(ang)*sp, vy:-Math.cos(ang)*sp, k:1.5+rnd()*.9, vt:190+rnd()*170,
        w:(kind===2?9+rnd()*5:16+rnd()*14)*sc, h:(kind===2?52+rnd()*36:kind===1?0:22+rnd()*20)*sc, kind, col:COL[Math.floor(rnd()*5)], rot:rnd()*6.28, spin:(rnd()-.5)*9, fr:3+rnd()*6, ph:rnd()*6.28, sw:20+rnd()*60, sf:1.2+rnd()*2, front});}}
    burst(.3,125,1); burst(2.75,75,.9);
    M.render=t=>{
      $("#rays").style.transform=`rotate(${t*7}deg)`; $("#rays").style.opacity=clamp(prog(t,.2,.8));
      gb.clearRect(0,0,1080,1920); gf.clearRect(0,0,1080,1920);
      for(const p of P){const u=t-p.t0; if(u<=0) continue;
        // 쏘아 올린 힘은 금방 줄고(공기 저항) 그 뒤로는 일정한 빠르기로 팔랑팔랑 떨어진다
        const e=(1-Math.exp(-p.k*u))/p.k, x=p.x0+p.vx*e+Math.sin(u*p.sf+p.ph)*p.sw*clamp(u/1.2), y=p.y0+p.vt*u+(p.vy-p.vt)*e;
        if(y>1990||y<-80||x<-80||x>1160) continue;
        const g=p.front?gf:gb, flip=Math.cos(u*p.fr+p.ph);
        g.save(); g.translate(x,y); g.rotate(p.rot+p.spin*u); g.scale(1,Math.sign(flip||1)*Math.max(.14,Math.abs(flip))); g.globalAlpha=clamp(u/.08)*(flip<0?.72:1); g.fillStyle=p.col;
        if(p.kind===1){g.beginPath(); g.arc(0,0,p.w*.5,0,6.2832); g.fill();} else g.fillRect(-p.w/2,-p.h/2,p.w,p.h);
        g.restore();}
      // 가운데 축하 문구가 톡 뜬다(두 번째로 터질 때 한 번 더 들썩)
      const b=back(prog(t,.8,.5)), again=1+.07*Math.sin(Math.PI*prog(t,2.8,.4));
      $("#big").style.transform=`scale(${lerp(.3,1,b)*again*(1+.012*Math.sin(t*3))}) rotate(${lerp(-8,0,out(prog(t,.8,.5)))+1.2*Math.sin(t*1.6)}deg)`; $("#big").style.opacity=clamp(prog(t,.8,.1));
      const a=out5(prog(t,1.05,.45)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*30}px)`;
      const s=back(prog(t,1.45,.5)); $("#lw").style.transform=`scale(${lerp(.4,1,s)})`; $("#lw").style.opacity=clamp(prog(t,1.45,.1));
    };
  }, "m41")
}
