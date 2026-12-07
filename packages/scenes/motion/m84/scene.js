// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"bushes\" style=\"left:0;top:0\"></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\">처음이라면</div><div class=\"h\" id=\"h\"><span data-slot=\"h\" data-fit=\"900\">이 순서로 가면 돼요</span></div>\n<svg id=\"g\" viewBox=\"0 0 1080 1920\"><defs><mask id=\"mk\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"1080\" height=\"1920\"><path id=\"mp\" class=\"rd\" stroke=\"#fff\" stroke-width=\"130\" stroke-linecap=\"round\"/></mask></defs>\n <g mask=\"url(#mk)\"><path class=\"rd edge\"/><path class=\"rd road\"/><path class=\"rd dash\"/></g><path class=\"rd\" id=\"trail\"/></svg>\n<div id=\"marks\" style=\"left:0;top:0\"></div>\n<div id=\"dot\"></div>\n<div class=\"bd\"><span data-slot=\"s1\" data-w=\"330\">주제 정하기</span></div><div class=\"bd\"><span data-slot=\"s2\" data-w=\"330\">한 줄로 적기</span></div>\n<div class=\"bd\"><span data-slot=\"s3\" data-w=\"330\">찍고 다듬기</span></div><div class=\"bd\"><span data-slot=\"s4\" data-w=\"330\">올리고 답하기</span></div>\n<div id=\"fp\"></div><div id=\"flag\"><span data-slot=\"goal\" data-w=\"170\">도착!</span></div><div id=\"cfs\" style=\"left:0;top:0\"></div>\n</div>",
  "defaults": {
    "k": "처음이라면",
    "h": "이 순서로 가면 돼요",
    "s1": "주제 정하기",
    "s2": "한 줄로 적기",
    "s3": "찍고 다듬기",
    "s4": "올리고 답하기",
    "goal": "도착!"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,spring,$,$$}=M;
    // 지그재그 길: 가로로 가다가 반원으로 꺾어 내려오기를 세 번
    const PATH="M170 650H830A145 145 0 0 1 830 940H250A145 145 0 0 0 250 1230H830A145 145 0 0 1 830 1520H300"; $$(".rd").forEach(p=>p.setAttribute("d",PATH));
    const trail=$("#trail"), mp=$("#mp"), LEN=trail.getTotalLength(), ARC=Math.PI*145;
    const SP=[[360,650,190],[690,940,660+ARC+140],[400,1230,660+ARC*2+580+150],[740,1520,660+ARC*3+1160+90]], boards=$$(".bd");
    const E=t=>{const p=prog(t,2.6,2.4); return lerp(p,inout(p),.5);};                       // 점이 길 위를 얼마나 갔는지(0~1)
    const S=SP.map(([x,y,l],i)=>{const f=l/LEN; let a=2.6,b=5.0; for(let n=0;n<30;n++){const m=(a+b)/2; E(m)<f?a=m:b=m;}   // 점이 이 푯말을 지나는 시각
      const d=document.createElement("div"); d.className="a disc"; d.style.left=x+"px"; d.style.top=y+"px"; d.textContent=i+1; $("#marks").appendChild(d);
      const po=document.createElement("div"); po.className="a pole"; po.style.left=x+"px"; po.style.top=(y-88)+"px"; $("#marks").appendChild(po);
      return {x,y,f,tp:a,d,po,bd:boards[i],i,ta:.45+f*1.1};});
    const rnd=M.rand(84);
    [[965,545,70],[905,585,46],[205,795,62],[270,820,40],[770,1085,66],[700,1110,42],[150,1392,58],[900,1690,74],[180,1700,50]].forEach(([x,y,r])=>{const b=document.createElement("div"); b.className="a bush"; M.set(b,{left:(x-r)+"px",top:(y-r)+"px",width:r*2+"px",height:r*2+"px"}); $("#bushes").appendChild(b);});
    const CF=[...Array(12)].map((_,i)=>{const e=document.createElement("div"); e.className="a cf"; e.style.background=i%3?"#FFD84A":"#fff"; $("#cfs").appendChild(e); return {e,a:-Math.PI*(.05+.9*i/11)+(rnd()-.5)*.3,d:120+rnd()*150,s:.6+rnd()*.8};});
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-w]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), max=+el.dataset.w; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();
      // 푯말 판은 폭을 잰 뒤 번호 위에 가운데를 맞춘다(화면 밖으로 나가지 않게)
      S.forEach(s=>{const w=s.bd.offsetWidth, l=clamp(s.x-w/2,60,1020-w); s.bd.style.left=l+"px"; s.bd.style.top=(s.y-186)+"px"; s.bd.style.transformOrigin=`${s.x-l}px 100%`;});};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateX(${(1-a)*-40}px)`;});
      $$(".bush").forEach((b,i)=>b.style.transform=`scale(${out5(prog(t,.2+i*.05,.5))*(1+.03*Math.sin(t*1.8+i))})`);
      // 길이 처음부터 끝까지 깔리고, 길이 닿는 대로 번호 푯말이 선다
      const rd=prog(t,.4,1.1); mp.style.strokeDasharray=`${LEN*rd} ${LEN*2}`; mp.style.strokeOpacity=rd>0?1:0;
      const e=E(t), arrived=t>=5.0;
      trail.style.strokeDasharray=`${LEN*e} ${LEN*2}`; trail.style.opacity=e>0?1:0;
      S.forEach(s=>{const on=t>=s.tp, hop=Math.sin(clamp((t-s.tp)/.42)*Math.PI), idle=clamp((t-5.3)/.5);
        s.d.style.transform=`scale(${back(prog(t,s.ta,.35))*(1+.28*hop)})`; s.d.style.background=on?"#FFD84A":"#FFF6DC";
        s.po.style.transform=`scaleY(${out5(prog(t,s.ta+.1,.25))})`;
        const bk=back(prog(t,s.ta+.2,.42)); s.bd.style.transform=`translateY(${-16*hop-3*Math.sin(t*2.4+s.i*1.5)*idle}px) rotate(${lerp(-10,0,out5(prog(t,s.ta+.2,.5)))+3*hop}deg) scale(${bk})`; s.bd.style.opacity=clamp(prog(t,s.ta+.2,.08));
        s.bd.style.background=on?"#FFFFFF":"#FFF6DC";});
      // 점 하나가 길을 따라 끝까지 간다
      const pos=trail.getPointAtLength(LEN*e), ds=back(prog(t,2.2,.35));
      M.set($("#dot"),{left:pos.x+"px",top:pos.y+"px",opacity:clamp(prog(t,2.2,.08)),transform:`scale(${ds*(1+.14*Math.sin(t*(arrived?7:11)))})`,boxShadow:`0 0 0 ${10+8*Math.sin(t*6)}px rgba(255,216,74,.3)`});
      // 도착: 깃대가 서고 깃발이 펴진다
      $("#fp").style.transform=`scaleY(${out5(prog(t,4.95,.3))})`;
      const fl=spring(prog(t,5.12,.8)), wv=clamp((t-5.5)/.4); $("#flag").style.transform=`skewY(${3.5*Math.sin(t*5.2)*wv}deg) scaleX(${fl*(1+.03*Math.sin(t*5.2+1)*wv)})`; $("#flag").style.opacity=clamp(prog(t,5.12,.06));
      CF.forEach(c=>{const k=out5(prog(t,5.18,.9)); M.set(c.e,{left:(400+Math.cos(c.a)*c.d*k)+"px",top:(1376+Math.sin(c.a)*c.d*k+90*k*k)+"px",opacity:k>0&&k<1?1-k*k:0,transform:`scale(${c.s})`});});
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m84")
}
