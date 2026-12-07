// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><canvas id=\"cv\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"tag\" id=\"tag\">HEARTS · 89</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"900\">오늘도 와 주셔서</div>\n<div class=\"bigw\" id=\"bigw\"><span class=\"big\" data-slot=\"big\" data-w=\"950\">고맙습니다</span></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\"><em>하트 하나하나</em> 다 보고 있어요</div>\n<div id=\"nsz\" data-slot=\"num\" data-fit=\"640\">1,280</div>\n<div class=\"pillw\" id=\"pillw\"><span class=\"pill\"><svg id=\"ic\" viewBox=\"0 0 100 100\"><path d=\"M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 20 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88Z\"/></svg><span id=\"num\"></span></span></div>\n</div>",
  "defaults": {
    "top": "오늘도 와 주셔서",
    "big": "고맙습니다",
    "sub": "{하트 하나하나} 다 보고 있어요",
    "num": "1,280"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M; const g=$("#cv").getContext("2d"), rnd=M.rand(89), H=[];
    const NUM=$("#nsz").textContent, nm=NUM.match(/^([\d,]+)(.*)$/), TARGET=nm?parseInt(nm[1].replace(/,/g,""),10):0;
    // 하트 조각의 처음 값만 만들어 둔다(태어나는 때·자리·크기·흔들림). 위치는 seek 에서 t 로 계산한다
    const COL=["#FF4D79","#FF7D9C","#FFB3C6","#FF2E63","#FFE3EA","#FF96AE"];
    for(let i=0;i<300;i++){const z=Math.pow(rnd(),1.9), side=rnd()<.3; H.push({b:-2.6+rnd()*9.4, life:2.9+rnd()*1.9-z*.6, x:side?780+rnd()*250:rnd()*1080, s:26+z*92, amp:18+rnd()*52, f:1.4+rnd()*1.8, ph:rnd()*6.28, rot:.15+rnd()*.3, col:COL[Math.floor(rnd()*COL.length)], al:.55+z*.45});}
    for(let i=0;i<90;i++){const z=Math.pow(rnd(),1.5); H.push({b:1.15+rnd()*.5, life:2.2+rnd()*1.6, x:540+(rnd()-.5)*980, s:22+z*70, amp:20+rnd()*50, f:1.6+rnd()*1.8, ph:rnd()*6.28, rot:.15+rnd()*.3, col:COL[Math.floor(rnd()*COL.length)], al:.6+z*.4});}
    H.sort((a,b)=>a.s-b.s);
    const heart=(x,y,s,r)=>{g.save(); g.translate(x,y); g.rotate(r); g.beginPath(); g.moveTo(0,.42*s); g.bezierCurveTo(-.62*s,.02*s,-.52*s,-.48*s,-.24*s,-.48*s); g.bezierCurveTo(-.08*s,-.48*s,0,-.36*s,0,-.26*s); g.bezierCurveTo(0,-.36*s,.08*s,-.48*s,.24*s,-.48*s); g.bezierCurveTo(.52*s,-.48*s,.62*s,.02*s,0,.42*s); g.fill(); g.restore();};
    // 크기가 변하는(scale) 큰 글자는 변형과 무관한 offsetWidth 로 직접 맞춘다(글꼴이 다 온 뒤 한 번 더)
    const fitOwn=()=>$$("[data-w]").forEach(el=>{const max=+el.dataset.w; if(!el.dataset.fs) el.dataset.fs=parseFloat(getComputedStyle(el).fontSize); let fs=+el.dataset.fs, n=0; el.style.fontSize=fs+"px"; while(el.offsetWidth>max&&n++<70){fs*=.95; el.style.fontSize=fs+"px";}});
    M.defer(); fitOwn(); const go=()=>{fitOwn(); M.finish(); M.render(M.time||0);};
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard"].map(f=>document.fonts.load(f,"가A1").catch(()=>0))).then(()=>document.fonts.ready).then(go,go);
    M.render=t=>{ M.time=t;
      $("#tag").style.opacity=.5*prog(t,.1,.4);
      g.clearRect(0,0,1080,1920);
      for(const p of H){ const age=t-p.b; if(age<=0||age>=p.life) continue;
        const u=age/p.life, e=1-Math.pow(1-u,1.5), y=2010-e*2230, x=p.x+Math.sin(age*p.f+p.ph)*p.amp*(.4+u), pop=back(clamp(age/.35));
        // 글자 둘레에서는 옅어져 글자를 가리지 않는다
        const dx=Math.max(70-x,x-1010,0), dy=Math.max(730-y,y-1330,0), near=clamp(Math.hypot(dx,dy)/150);
        g.globalAlpha=p.al*clamp(age/.2)*(1-clamp((u-.72)/.28))*lerp(.22,1,near); g.fillStyle=p.col;
        heart(x,y,p.s*pop*(1+.06*Math.sin(age*6+p.ph)),Math.sin(age*p.f+p.ph+1.2)*p.rot);
      }
      g.globalAlpha=1;
      const a=out5(prog(t,.3,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*30}px)`;
      const b=spring(prog(t,1.05,.8)), beat=t>2?Math.pow(Math.max(0,Math.sin((t-2)*Math.PI/.6)),6)*.035:0; $("#bigw").style.opacity=clamp(prog(t,1.05,.12)); $("#bigw").style.transform=`scale(${lerp(.55,1,b)+beat})`;
      const s=out5(prog(t,1.75,.5)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
      const pl=out5(prog(t,2.35,.5)); $("#pillw").style.opacity=pl; $("#pillw").style.transform=`translateY(${(1-pl)*40}px)`;
      const ne=$("#num"); ne.style.fontSize=getComputedStyle($("#nsz")).fontSize; ne.textContent=!nm?NUM:Math.round(TARGET*lerp(.62,1,out(prog(t,2.4,3.2)))).toLocaleString("ko-KR")+nm[2];
      $("#ic").style.transform=`scale(${1+(t>2?Math.pow(Math.max(0,Math.sin((t-2)*Math.PI/.6)),6)*.28:0)})`;
    };
  }, "m89")
}
