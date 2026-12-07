// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><canvas id=\"cv\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"tag\" id=\"tag\">ARROWS · 88</div>\n<div class=\"topw\" id=\"topw\"><span class=\"top\" data-slot=\"top\" data-w=\"940\">다들 그냥 지나치지만</span></div>\n<div class=\"word\" id=\"word\"><span id=\"wd\" data-slot=\"word\" data-w=\"540\" style=\"display:inline-block\">여기</span></div>\n<div class=\"ul\" id=\"ul\"></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\"><em>딱 하나</em>만 보고 가세요</div>\n</div>",
  "defaults": {
    "top": "다들 그냥 지나치지만",
    "word": "여기",
    "sub": "{딱 하나}만 보고 가세요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M; const g=$("#cv").getContext("2d"), rnd=M.rand(88);
    // 줄마다 크기·간격·빠르기가 다른 화살표들. 위치는 흐른 거리 S(t) 로만 정한다
    const COL=["#E24C00","#E24C00","#C93F00","#FFB27A","#FFE7D1"], LANES=[], CY=965;
    for(let i=0;i<11;i++){const mid=i===5, len=mid?96:72+rnd()*52, gap=mid?240:200+rnd()*90, v=mid?380:230+rnd()*300, n=Math.ceil(1320/gap)+1, off=mid?1392.4:rnd()*gap, cols=[...Array(n)].map(()=>COL[Math.floor(rnd()*COL.length)]);
      LANES.push({y:145+i*164, len, gap, v, n, L:n*gap, off, cols, mid, dimTo:(i>=4&&i<=6)?0:(i===3||i===7)?.3:.6});}
    LANES[5].cols[0]="#E24C00";
    const S=t=>t<=2?t:t<=2.8?2+(t-2)-.88*(t-2)*(t-2)/1.6:2.448+.12*(t-2.8);
    const arrow=(x,y,len,col,al)=>{if(al<=0)return; const tip=x+len*.42; g.globalAlpha=al; g.strokeStyle=col; g.lineWidth=len*.16; g.lineCap="round"; g.lineJoin="round"; g.beginPath(); g.moveTo(x-len*.42,y); g.lineTo(tip,y); g.moveTo(tip-len*.3,y-len*.3); g.lineTo(tip,y); g.lineTo(tip-len*.3,y+len*.3); g.stroke();};
    const mix=(a,b,k)=>{const h=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)), A=h(a), B=h(b); return `rgb(${A.map((v,i)=>Math.round(lerp(v,B[i],k))).join(",")})`;};
    // 크기가 변하는(scale) 글자는 공용 맞춤이 폭을 작게 재므로, 변형과 무관한 offsetWidth 로 직접 맞춘다(글꼴이 다 온 뒤 한 번 더)
    const fitOwn=()=>$$("[data-w]").forEach(el=>{const max=+el.dataset.w; if(!el.dataset.fs) el.dataset.fs=parseFloat(getComputedStyle(el).fontSize); let fs=+el.dataset.fs, n=0; el.style.fontSize=fs+"px"; while(el.offsetWidth>max&&n++<70){fs*=.95; el.style.fontSize=fs+"px";}});
    M.defer(); fitOwn(); const go=()=>{fitOwn(); M.finish(); M.render(M.time||0);};
    Promise.all(["800 40px Pretendard","900 40px Pretendard"].map(f=>document.fonts.load(f,"가A1").catch(()=>0))).then(()=>document.fonts.ready).then(go,go);
    M.render=t=>{ M.time=t;
      $("#tag").style.opacity=.5*prog(t,.1,.4);
      g.clearRect(0,0,1080,1920); const s=S(t), dim=inout(prog(t,2.25,.6)), enter=out(prog(t,0,.5));
      for(const ln of LANES) for(let j=0;j<ln.n;j++){ if(ln.mid&&j===0&&t>=2.2) continue;
        const x=((j*ln.gap+ln.off+s*ln.v)%ln.L)-130, wob=Math.sin(t*3+j*1.3+ln.y)*3;
        arrow(x,ln.y+wob,ln.len,ln.cols[j],lerp(1,ln.dimTo,dim)*enter);}
      // 가운데 줄의 한 개가 커지며 검게 바뀌고, 낱말 쪽을 콕콕 찌른다
      const m=LANES[5], fx=((m.off+s*m.v)%m.L)-130;
      if(t>=2.2){ const mv=inout(prog(t,2.2,.7)), gr=back(prog(t,2.25,.75)), poke=t>3.1?Math.pow(Math.max(0,Math.sin((t-3.1)*5.2)),2)*26:0;
        const fl=out(prog(t,2.2,.6)); g.globalAlpha=(1-fl)*.9; g.strokeStyle="#FFF3E4"; g.lineWidth=lerp(16,2,fl); g.beginPath(); g.arc(lerp(fx,255,mv),CY,lerp(50,330,fl),0,6.2832); g.stroke();
        arrow(lerp(fx,250,mv)+poke,CY,lerp(96,370,gr),mix("#E24C00","#1A1208",clamp(prog(t,2.25,.4))),1); }
      g.globalAlpha=1;
      const a=back(prog(t,.3,.5)); $("#topw").style.opacity=clamp(prog(t,.3,.15)); $("#topw").style.transform=`translateY(${(1-a)*40+Math.sin(t*1.8)*3}px) scale(${lerp(.8,1,a)})`;
      const w=back(prog(t,2.75,.5)), hit=t>3.1?Math.pow(Math.max(0,Math.sin((t-3.1)*5.2-.5)),2)*.035:0; $("#word").style.opacity=clamp(prog(t,2.75,.12)); $("#word").style.transform=`translateX(${(1-w)*120}px) scale(${lerp(.7,1,w)+hit})`;
      $("#ul").style.width=($("#wd").offsetWidth*out5(prog(t,3.15,.5)))+"px";
      const sb=out5(prog(t,3.5,.5)); $("#sub").style.opacity=sb; $("#sub").style.transform=`translateY(${(1-sb)*36}px)`;
    };
  }, "m88")
}
