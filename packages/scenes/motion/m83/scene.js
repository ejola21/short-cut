// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k c\" id=\"k\" data-slot=\"k\">막힐 때 꺼내 보기</div><div class=\"h c\" id=\"h\"><span data-slot=\"h\" data-fit=\"940\">소재는 여기서 나와요</span></div>\n<svg id=\"g\" viewBox=\"0 0 1080 1920\"></svg>\n<div id=\"runs\" style=\"left:0;top:0\"></div>\n<div class=\"ring\" id=\"r1\"></div><div class=\"ring\" id=\"r2\"></div>\n<div id=\"core\"><span data-slot=\"core\" data-w=\"264\">오늘<br>뭐 올리지</span></div>\n<div class=\"pill\"><span data-slot=\"w1\" data-w=\"300\">자주 받는 질문</span></div>\n<div class=\"pill\"><span data-slot=\"w2\" data-w=\"300\">만드는 과정</span></div>\n<div class=\"pill\"><span data-slot=\"w3\" data-w=\"300\">실수한 이야기</span></div>\n<div class=\"pill\"><span data-slot=\"w4\" data-w=\"300\">손님 후기</span></div>\n<div class=\"pill\"><span data-slot=\"w5\" data-w=\"300\">전과 후</span></div>\n<div class=\"last c\" id=\"last\"><span data-slot=\"last\" data-fit=\"900\">하나만 골라도 <em>한 편</em>이 돼요</span></div>\n</div>",
  "defaults": {
    "k": "막힐 때 꺼내 보기",
    "h": "소재는 여기서 나와요",
    "core": "오늘|뭐 올리지",
    "w1": "자주 받는 질문",
    "w2": "만드는 과정",
    "w3": "실수한 이야기",
    "w4": "손님 후기",
    "w5": "전과 후",
    "last": "하나만 골라도 {한 편}이 돼요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,spring,$,$$}=M;
    const CX=540, CY=985, NS="http://www.w3.org/2000/svg", END=[[256,606],[818,660],[836,1236],[566,1466],[250,1262]], pills=$$(".pill");
    const B=END.map(([x,y],i)=>{const mx=(CX+x)/2, my=(CY+y)/2, dx=x-CX, dy=y-CY, L=Math.hypot(dx,dy), s=i%2?-1:1, qx=mx-dy/L*70*s, qy=my+dx/L*70*s;
      const p=document.createElementNS(NS,"path"); p.setAttribute("d",`M${CX} ${CY} Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x} ${y}`); $("#g").appendChild(p);
      const LEN=p.getTotalLength(); p.style.strokeDasharray=LEN+" "+LEN;
      // 가지 중간에서 뻗는 잔가지와 잎(점)
      const a=p.getPointAtLength(LEN*.54), b=p.getPointAtLength(LEN*.54+4), ang=Math.atan2(b.y-a.y,b.x-a.x)+s*1.2, ex=a.x+Math.cos(ang)*60, ey=a.y+Math.sin(ang)*60;
      const tw=document.createElementNS(NS,"line"); tw.setAttribute("x1",a.x); tw.setAttribute("y1",a.y); $("#g").appendChild(tw);
      const lf=document.createElement("div"); lf.className="a leaf"; lf.style.left=ex+"px"; lf.style.top=ey+"px"; $("#runs").appendChild(lf);
      const rn=document.createElement("div"); rn.className="a run"; $("#runs").appendChild(rn);
      return {p,LEN,a,ex,ey,tw,lf,rn,x,y,i,pill:pills[i]};});
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-w]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), max=+el.dataset.w; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();
      // 알약은 폭을 잰 뒤 가지 끝에 가운데를 맞추고, 화면 밖으로 나가지 않게 막는다
      B.forEach(b=>{const w=b.pill.offsetWidth; b.pill.style.left=clamp(b.x-w/2,60,1020-w)+"px"; b.pill.style.top=(b.y-59)+"px";});};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      // 가운데 주제가 통 튀어나오고 물결 고리가 퍼진다
      const cs=spring(prog(t,.45,.9)); $("#core").style.transform=`scale(${cs*(1+.02*Math.sin(t*3))})`; $("#core").style.opacity=clamp(prog(t,.45,.08));
      [["#r1",.6,0],["#r2",.6,1.1]].forEach(([s,t0,off])=>{const first=prog(t,t0+off*.25,.9), lp=t>4.1?((t-4.1+off)%2.2)/2.2:0, k=first<1?first:lp; $(s).style.transform=`scale(${1+k*.75})`; $(s).style.opacity=(first<1&&first>0)||t>4.1?.6*(1-k):0;});
      B.forEach(b=>{const {i}=b, b0=1.0+i*.58, g=out(prog(t,b0,.5)), idle=clamp((t-4.2)/.5);
        // 가지가 차례로 뻗어 나가고, 끝에 낱말 알약이 맺힌다
        b.p.style.strokeDashoffset=b.LEN*(1-g); b.p.style.opacity=g>0?1:0;
        const tk=out5(prog(t,b0+.3,.3)); b.tw.setAttribute("x2",lerp(b.a.x,b.ex,tk)); b.tw.setAttribute("y2",lerp(b.a.y,b.ey,tk)); b.tw.style.opacity=tk>0?1:0;
        b.lf.style.transform=`scale(${back(prog(t,b0+.5,.35))*(1+.18*Math.sin(t*4+i*2)*idle)})`;
        const pk=back(prog(t,b0+.36,.42)); b.pill.style.transform=`translateY(${6*Math.sin(t*2.2+i*1.4)*idle}px) scale(${pk})`; b.pill.style.opacity=clamp(prog(t,b0+.36,.1));
        const lp=t>4.0?((t-4.0+i*.31)%1.55)/1.55:-1, pos=lp>=0?b.p.getPointAtLength(b.LEN*lerp(.2,.86,lp)):null;
        if(pos) M.set(b.rn,{left:pos.x+"px",top:pos.y+"px",opacity:Math.sin(lp*Math.PI)*.95,transform:`scale(${.6+.6*Math.sin(lp*Math.PI)})`}); else b.rn.style.opacity=0;});
      const ls=out5(prog(t,4.3,.5)); $("#last").style.opacity=ls; $("#last").style.transform=`translateY(${(1-ls)*36}px)`;
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m83")
}
