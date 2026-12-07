// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<canvas id=\"cv\" width=\"1080\" height=\"1920\"></canvas><div id=\"city\"></div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"900\">팔로워</div>\n<div class=\"num\" id=\"num\" data-slot=\"num\" data-fit=\"940\">1,000명</div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\"><em>감사</em>합니다</div>\n</div>",
  "defaults": {
    "top": "팔로워",
    "num": "1,000명",
    "sub": "{감사}합니다"
  },
  "overrides": {},
  "seconds": 7
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const g=$("#cv").getContext("2d"), rnd=M.rand(44), KD=2.4;
    // 큰 숫자: 숫자로 시작하고 강조({ })가 없으면 0부터 올라간다
    const numEl=$("#num"), FULL=numEl.textContent, mt=numEl.children.length?null:FULL.match(/^([\d,]+)(.*)$/), TARGET=mt?parseInt(mt[1].replace(/,/g,""),10):0, COMMA=mt?mt[1].includes(","):false;
    // 별·건물(처음 값만)
    const STAR=[...Array(80)].map(()=>({x:rnd()*1080,y:rnd()*1500,r:.8+rnd()*1.8,f:.8+rnd()*2.4,ph:rnd()*6.28}));
    (()=>{let x=-20, h=""; while(x<1080){const w=60+rnd()*90, ht=80+rnd()*190; h+=`<div class="a bd" style="left:${x.toFixed(0)}px;top:${(1920-ht).toFixed(0)}px;width:${(w+2).toFixed(0)}px;height:${ht.toFixed(0)}px"></div>`;
      for(let n=0;n<3;n++) if(rnd()<.6) h+=`<div class="a wd" style="left:${(x+12+rnd()*(w-34)).toFixed(0)}px;top:${(1920-ht+16+rnd()*(ht-60)).toFixed(0)}px;opacity:${(.25+rnd()*.5).toFixed(2)}"></div>`; x+=w;} $("#city").innerHTML=h;})();
    // 불꽃: 터지는 시각·자리·색·세기. 조각마다 방향·빠르기·수명만 만들어 두고 위치는 seek 에서 t 로 계산한다
    const SH=[{t:.85,x:300,y:560,c:[255,205,110],n:190,V:1300,sx:-60},{t:1.85,x:800,y:430,c:[255,105,170],n:190,V:1200,sx:70},{t:2.85,x:540,y:640,c:[130,225,255],n:340,V:1800,sx:0},
              {t:4.8,x:190,y:420,c:[255,205,110],n:100,V:680,sx:0,small:1},{t:5.9,x:900,y:400,c:[255,105,170],n:100,V:680,sx:0,small:1}];   // 뒤의 둘은 글자가 뜬 뒤 구석에서 터지는 작은 불꽃
    SH.forEach(s=>{s.p=[...Array(s.n)].map((_,i)=>{const a=rnd()*6.2832, glit=!s.small&&rnd()<.3; return {cx:Math.cos(a),sy:Math.sin(a),v:s.V*(rnd()<.6?.86+.14*rnd():.25+.6*rnd()),life:glit?2.8+rnd()*1.5:1.5+rnd()*1.0,ph:rnd()*6.28,w:glit?3.2:3.4+rnd()*2.8,glit,white:rnd()<.18};});});
    const pos=(s,p,u)=>{const e=(1-Math.exp(-KD*u))/KD; return [s.x+p.cx*p.v*e, s.y+p.sy*p.v*e+(p.glit?95:60)*u*u];};
    M.render=t=>{
      g.clearRect(0,0,1080,1920); g.globalCompositeOperation="lighter"; g.lineCap="round";
      for(const s of STAR){g.globalAlpha=.25+.3*(1+Math.sin(t*s.f+s.ph))/2*2; g.fillStyle="#DDE2FF"; g.beginPath(); g.arc(s.x,s.y,s.r,0,6.2832); g.fill();}
      for(const s of SH){
        // 쏘아 올리는 꼬리
        const ur=prog(t,s.t-.75,.75); if(!s.small&&ur>0&&ur<1){const k=out(ur), k0=out(clamp(ur-.2)); g.globalAlpha=.9; g.strokeStyle="#FFE9B8"; g.lineWidth=8;
          g.beginPath(); g.moveTo(s.x+s.sx*(1-k0)+Math.sin(k0*14)*5,lerp(1940,s.y,k0)); g.lineTo(s.x+s.sx*(1-k)+Math.sin(k*14)*5,lerp(1940,s.y,k)); g.stroke();}
        const u0=t-s.t; if(u0<=0) continue;
        // 터지는 순간의 번쩍임
        if(u0<.35){const f=u0/.35, rr=(s.small?40:90)+f*(s.small?260:620), gr=g.createRadialGradient(s.x,s.y,0,s.x,s.y,rr); gr.addColorStop(0,`rgba(${s.c},${(1-f)*.55})`); gr.addColorStop(1,`rgba(${s.c},0)`); g.globalAlpha=1; g.fillStyle=gr; g.beginPath(); g.arc(s.x,s.y,rr,0,6.2832); g.fill();}
        for(const p of s.p){const k=u0/p.life; if(k>=1) continue;
          const a=Math.pow(1-k,.9)*(k>.5||p.glit?.6+.4*Math.sin(u0*26+p.ph):1), [x1,y1]=pos(s,p,u0), [x0,y0]=pos(s,p,Math.max(0,u0-(p.glit?.04:.17))), col=p.white?"#FFFFFF":`rgb(${s.c})`, w=p.w*(s.small?.75:1);
          g.globalAlpha=clamp(a); g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.stroke();
          g.fillStyle=col; g.beginPath(); g.arc(x1,y1,w*(p.glit?1.1:.95),0,6.2832); g.fill();}
      }
      g.globalAlpha=1; g.globalCompositeOperation="source-over";
      // 가운데 글자가 아래에서 떠오른다
      const r=out5(prog(t,3.1,.9)); numEl.style.opacity=clamp(prog(t,3.1,.35)); numEl.style.transform=`translateY(${(1-r)*150}px) scale(${lerp(.86,1,r)*(1+.012*Math.sin(t*2.2))})`;
      numEl.style.textShadow=`0 0 ${50+18*Math.sin(t*2.2)}px rgba(255,211,122,${.38+.12*Math.sin(t*2.2)})`;
      if(mt){const v=Math.round(TARGET*out(prog(t,3.15,1.15))); numEl.textContent=(COMMA?v.toLocaleString("ko-KR"):String(v))+mt[2];}
      const a=out5(prog(t,3.4,.6)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*60}px)`;
      const b=out5(prog(t,4.0,.6)); $("#sub").style.opacity=b; $("#sub").style.transform=`translateY(${(1-b)*70}px)`;
    };
  }, "m44")
}
