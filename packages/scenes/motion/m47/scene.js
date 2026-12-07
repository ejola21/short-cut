// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"stars\"></div>\n<div class=\"tt\" id=\"tt\" data-slot=\"tt\" data-fit=\"940\">목표까지 딱 세 걸음</div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"940\"><em>도착</em>했어요!</div>\n<div id=\"pole\"></div><div id=\"flag\"></div>\n<div class=\"stp\" style=\"left:60px;top:1400px\"><div class=\"a on\"></div><div class=\"a no\">STEP 1</div><div class=\"a nm\"><span data-slot=\"s1\" data-fit=\"270\">기획</span></div></div>\n<div class=\"stp\" style=\"left:380px;top:1180px\"><div class=\"a on\"></div><div class=\"a no\">STEP 2</div><div class=\"a nm\"><span data-slot=\"s2\" data-fit=\"270\">촬영</span></div></div>\n<div class=\"stp\" style=\"left:700px;top:960px\"><div class=\"a on\"></div><div class=\"a no\">STEP 3</div><div class=\"a nm\"><span data-slot=\"s3\" data-fit=\"270\">올리기</span></div></div>\n<div id=\"puffs\"></div><div id=\"cfs\"></div>\n<div id=\"ch\"><div class=\"a tail\" id=\"tail\"></div><div class=\"a tail\" id=\"tail2\"></div><div class=\"a arm\" id=\"al\" style=\"left:-10px\"></div><div class=\"a arm\" id=\"ar\" style=\"left:166px\"></div><div class=\"a leg\" id=\"f1\" style=\"left:44px\"></div><div class=\"a leg\" id=\"f2\" style=\"left:112px\"></div><div class=\"a body\"><div class=\"a band\"></div></div>\n <div class=\"a eye\" style=\"left:46px\"></div><div class=\"a eye\" style=\"left:108px\"></div><div class=\"a mo\" id=\"mo\"></div></div>\n</div>",
  "defaults": {
    "tt": "목표까지 딱 세 걸음",
    "s1": "기획",
    "s2": "촬영",
    "s3": "올리기",
    "last": "{도착}했어요!"
  },
  "overrides": {},
  "seconds": 6.2
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const R=M.rand(47), stars=[...Array(16)].map(()=>{const s=document.createElement("div"); s.className="a star"; s.style.left=(40+R()*1000)+"px"; s.style.top=(130+R()*760)+"px"; const z=.6+R()*1.2; s.dataset.z=z; s.dataset.p=R()*6; $("#stars").appendChild(s); return s;});
    const P=[[-130,1400],[220,1400],[540,1180],[830,960]], S=[.4,1.7,3.0], HD=.6, L=S.map(s=>s+HD), HH=[170,270,270];   // 뛰는 자리 · 뛰기 시작하는 시각 · 내려앉는 시각
    const puffs=[...Array(6)].map(()=>{const p=document.createElement("div"); p.className="a puff"; $("#puffs").appendChild(p); return p;});
    const CC=["#5CF2C0","#FF6B8B","#FFE14D","#FFF4E0"], cfs=[...Array(12)].map((_,i)=>{const c=document.createElement("div"); c.className="a cf"; c.style.background=CC[i%4]; $("#cfs").appendChild(c); return c;});
    const stp=$$(".stp"), eyes=$$("#ch .eye");
    M.render=t=>{
      const a=out5(prog(t,.15,.5)); $("#tt").style.opacity=a; $("#tt").style.transform=`translateY(${(1-a)*30}px)`;
      stars.forEach(s=>{s.style.opacity=.35+.4*Math.sin(t*2.4+ +s.dataset.p); s.style.transform=`scale(${+s.dataset.z})`;});
      // 캐릭터: 세 번 통통 뛰어오른다 (포물선) — 뛰기 전 움츠리고, 내려앉으며 납작해진다
      let x=P[0][0], y=P[0][1], air=0, sq=0, cr=0;
      S.forEach((s,i)=>{ if(t>=s){ const k=clamp((t-s)/HD), e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2; x=lerp(P[i][0],P[i+1][0],lerp(k,e,.4)); y=lerp(P[i][1],P[i+1][1],k)-Math.sin(k*Math.PI)*HH[i]; air=Math.sin(k*Math.PI);
          const d=t-L[i]; sq=d>=0?Math.sin(clamp(d/.28)*Math.PI)*.24:0; if(d>.3&&i<2) y-=Math.abs(Math.sin((d-.3)*8.5))*14*clamp(1-(d-.3)/.5); }
        const c=t-(s-.2); if(c>=0&&t<s) cr=Math.sin(c/.2*Math.PI/2)*.16; });
      const top=clamp(prog(t,3.62,.2)), cheer=t>3.95?Math.abs(Math.sin((t-3.95)*5.2))*lerp(46,20,clamp(prog(t,4,1.2))):0;
      $("#ch").style.transform=`translate(${x}px,${y-cheer}px) rotate(${air*9}deg) scale(${1.3*(1+sq*.7+cr*.5-air*.07)},${1.3*(1-sq-cr+air*.1)})`;
      $("#tail").style.transform=`rotate(${-14+Math.sin(t*9)*10-air*34}deg)`; $("#tail2").style.transform=`rotate(${12+Math.sin(t*9+1)*12-air*20}deg)`;
      $("#f1").style.transform=`rotate(${air*38}deg)`; $("#f2").style.transform=`rotate(${air*-30}deg)`;
      const blink=clamp(1-Math.abs(t-2.62)/.08); eyes.forEach(e=>e.style.transform=`translate(${6*(1-top)}px,${-4*air-3*top}px) scaleY(${(1-blink*.9)*lerp(1,.42,top)})`);
      $("#mo").style.transform=`scale(${lerp(.7,1.25,top)},${lerp(.45,1.1,Math.max(air,top))})`;
      const wv=Math.sin(t*11)*14*top; $("#al").style.transform=`rotate(${lerp(14,150,back(prog(t,3.62,.35)))+air*40+wv}deg)`; $("#ar").style.transform=`rotate(${lerp(-14,-150,back(prog(t,3.62,.35)))-air*40-wv}deg)`;
      // 칸: 밟는 순간 켜지고 살짝 눌렸다 올라온다
      stp.forEach((b,i)=>{const d=t-L[i], on=clamp(d/.12), bump=d>=0?Math.sin(clamp(d/.32)*Math.PI)*16:0, glow=d>=0?Math.sin(clamp(d/.6)*Math.PI):0;
        b.style.transform=`translateY(${bump}px)`; b.querySelector(".on").style.opacity=on; b.style.filter=`brightness(${1+glow*.25})`;
        const col=on>.5?"#1B1035":"#9F8FD9"; b.querySelector(".no").style.color=col; b.querySelector(".nm").style.color=col;
        b.querySelector(".nm").style.transform=`scale(${1+(d>=0?Math.sin(clamp(d/.35)*Math.PI)*.14:0)})`;
        [-1,1].forEach((sd,j)=>{const p=puffs[i*2+j], k=out(clamp(d/.45)); p.style.left=(P[i+1][0]+sd*(50+k*95))+"px"; p.style.top=(P[i+1][1]-10-k*34)+"px"; p.style.transform=`scale(${1-k})`; p.style.opacity=d>0&&k<1?.8:0;}); });
      // 꼭대기: 깃발
      const pl=back(prog(t,3.8,.4)); $("#pole").style.transform=`scaleY(${pl})`; $("#pole").style.opacity=t>3.8?1:0;
      const fl=spring(prog(t,4.1,.6)); $("#flag").style.transform=`scaleX(${fl}) skewY(${Math.sin(t*6)*7}deg)`; $("#flag").style.opacity=t>4.1?1:0;
      cfs.forEach((c,i)=>{const d=t-4.15, k=clamp(d/1.1), ang=-Math.PI*(.12+.76*(i/11)), r=(260+(i%3)*90)*out(k); c.style.transform=`translate(${Math.cos(ang)*r}px,${Math.sin(ang)*r+k*k*320}px) rotate(${d*300+i*40}deg) scale(${1-k*.5})`; c.style.opacity=d>0&&k<1?1-k*k:0;});
      const e=back(prog(t,4.25,.5)); $("#last").style.transform=`scale(${lerp(.5,1,e)+Math.sin(clamp(prog(t,5,.4))*Math.PI)*.04}) translateY(${(1-e)*60}px)`; $("#last").style.opacity=clamp(prog(t,4.25,.12));
    };
  }, "m47")
}
