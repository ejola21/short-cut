// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"glow\"></div>\n<canvas id=\"cb\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"hill\" style=\"left:380px;top:1650px;width:1100px;height:520px;background:#C6D2E1\"></div>\n<div class=\"tree\" style=\"left:96px;top:1470px;width:150px;height:260px\"></div><div class=\"tree\" style=\"left:214px;top:1560px;width:104px;height:180px\"></div><div class=\"tree\" style=\"left:872px;top:1500px;width:124px;height:214px\"></div>\n<div class=\"hill\" style=\"left:-260px;top:1700px;width:1600px;height:560px;background:#EAF0F7\"></div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"900\">겨울 인사</div>\n<div class=\"l1\" id=\"l1\" data-slot=\"l1\" data-fit=\"940\">첫눈 오는 날</div>\n<div class=\"l2\" id=\"l2\" data-slot=\"l2\" data-fit=\"940\">따뜻한 하루 보내세요</div>\n<div class=\"ln\" id=\"ln\"></div>\n<div class=\"sign\" id=\"sign\" data-slot=\"sign\" data-fit=\"900\">우리 가게 드림</div>\n<canvas id=\"cf\" width=\"1080\" height=\"1920\"></canvas>\n</div>",
  "defaults": {
    "top": "겨울 인사",
    "l1": "첫눈 오는 날",
    "l2": "따뜻한 하루 보내세요",
    "sign": "우리 가게 드림"
  },
  "overrides": {},
  "seconds": 7
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const gb=$("#cb").getContext("2d"), gf=$("#cf").getContext("2d"), rnd=M.rand(42), F=[], H=2060, WD=1300;
    // 눈송이의 처음 값만 만들어 둔다(z 가 클수록 가깝다: 크고 빠르고 또렷하다). 위치는 seek 에서 t 로 계산한다
    for(let i=0;i<270;i++){const z=Math.pow(rnd(),1.6); F.push({z, x0:rnd()*WD, y0:rnd()*H, r:1.6+z*9, v:55+z*185, sw:12+z*46, sf:.5+rnd()*1.1, ph:rnd()*6.28, wind:14+z*34, al:.35+z*.6, front:z>.8});}
    const show=(el,t,t0,dur,dy,blur)=>{const k=inout(prog(t,t0,dur)); el.style.opacity=k; el.style.transform=`translateY(${(1-k)*dy}px)`; el.style.filter=k<1?`blur(${(1-k)*blur}px)`:"none";};
    // 명조 글꼴은 파일이 커서 늦게 온다 → 다 온 뒤에 글자 크기 맞추기를 한 번 더 한다(안 그러면 긴 글자가 넘친다)
    M.defer();
    const refit=()=>{$$("[data-fit]").forEach(el=>{el.style.fontSize="";}); M.slots(); M.finish(); M.render(M.time||0);};
    const allText=$$("[data-slot]").map(el=>el.textContent).join("");
    Promise.all([document.fonts.load('900 150px "Noto Serif KR"',allText),document.fonts.load('600 40px "Pretendard"',allText)]).then(refit,refit);
    M.render=t=>{ M.time=t;
      gb.clearRect(0,0,1080,1920); gf.clearRect(0,0,1080,1920);
      for(const f of F){const y=((f.y0+f.v*t)%H)-70, x=(((f.x0+f.wind*t+Math.sin(t*f.sf+f.ph)*f.sw)%WD)+WD)%WD-110, g=f.front?gf:gb;
        g.globalAlpha=f.al*(f.front?.8:1);
        if(f.r>5){const gr=g.createRadialGradient(x,y,0,x,y,f.r*1.5); gr.addColorStop(0,"rgba(255,255,255,1)"); gr.addColorStop(.45,"rgba(255,255,255,.85)"); gr.addColorStop(1,"rgba(255,255,255,0)"); g.fillStyle=gr; g.beginPath(); g.arc(x,y,f.r*1.5,0,6.2832); g.fill();}
        else{g.fillStyle="#fff"; g.beginPath(); g.arc(x,y,f.r,0,6.2832); g.fill();}}
      gb.globalAlpha=1; gf.globalAlpha=1;
      $("#glow").style.opacity=.6+.4*inout(prog(t,.8,2.5))+.08*Math.sin(t*1.1);
      // 글자는 흐릿하게 있다가 조용히 또렷해진다
      show($("#top"),t,.4,1.0,14,6); show($("#l1"),t,.9,1.5,22,16); show($("#l2"),t,2.2,1.4,20,12); show($("#sign"),t,3.8,1.1,12,6);
      const w=150*inout(prog(t,3.3,1.0)); $("#ln").style.width=w+"px"; $("#ln").style.left=(540-w/2)+"px"; $("#ln").style.opacity=.7;
    };
  }, "m42")
}
