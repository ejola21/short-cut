// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"sm\"></div>\n<svg width=\"0\" height=\"0\" style=\"position:absolute\"><defs>\n <filter id=\"chalk\" x=\"-3%\" y=\"-3%\" width=\"106%\" height=\"106%\"><feTurbulence type=\"fractalNoise\" baseFrequency=\".85\" numOctaves=\"2\" seed=\"3\" result=\"n\"/><feColorMatrix in=\"n\" type=\"matrix\" values=\"0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.4 2.15\" result=\"m\"/><feComposite in=\"SourceGraphic\" in2=\"m\" operator=\"in\" result=\"g\"/><feTurbulence type=\"fractalNoise\" baseFrequency=\".04\" numOctaves=\"2\" seed=\"5\" result=\"w\"/><feDisplacementMap in=\"g\" in2=\"w\" scale=\"5\" xChannelSelector=\"R\" yChannelSelector=\"G\"/></filter>\n <filter id=\"boil\" x=\"-3%\" y=\"-3%\" width=\"106%\" height=\"106%\"><feTurbulence type=\"fractalNoise\" baseFrequency=\".8\" numOctaves=\"2\" seed=\"9\" result=\"n\"/><feColorMatrix in=\"n\" type=\"matrix\" values=\"0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.4 2.1\" result=\"m\"/><feComposite in=\"SourceGraphic\" in2=\"m\" operator=\"in\" result=\"g\"/><feTurbulence id=\"bt\" type=\"fractalNoise\" baseFrequency=\".028\" numOctaves=\"2\" seed=\"1\" result=\"w\"/><feDisplacementMap in=\"g\" in2=\"w\" scale=\"10\" xChannelSelector=\"R\" yChannelSelector=\"G\"/></filter>\n</defs></svg>\n<div id=\"head\"><div class=\"a lab\" id=\"lab\" data-slot=\"lab\" data-fit=\"220\">1교시</div><div class=\"a tp\" id=\"tp\" data-slot=\"top\" data-fit=\"535\">찍기 전에 꼭 기억하기</div></div>\n<div id=\"q\" data-slot=\"quote\" data-fit=\"860\"><em>처음 3초</em>에<br><em>한 문장</em>으로<br><em>결론</em>부터</div>\n<svg id=\"ann\" viewBox=\"0 0 1080 1920\"><path id=\"c1\" class=\"y\" pathLength=\"1\"/><path id=\"k1\" class=\"y\" pathLength=\"1\"/><path id=\"k2\" class=\"y\" pathLength=\"1\"/><path id=\"k3\" class=\"y\" pathLength=\"1\"/><path id=\"u1\" class=\"p\" pathLength=\"1\"/><path id=\"ar\" class=\"y\" pathLength=\"1\"/><path id=\"ah\" class=\"y\" pathLength=\"1\"/></svg>\n<div id=\"memo\" data-slot=\"memo\" data-fit=\"560\">이게 제일 중요!</div>\n<div class=\"tray\"></div><div class=\"stick\" style=\"left:120px;width:120px;background:#F3F1E7;transform:rotate(-4deg)\"></div><div class=\"stick\" style=\"left:270px;width:84px;background:#FF9DB0;transform:rotate(3deg)\"></div>\n</div>",
  "defaults": {
    "lab": "1교시",
    "top": "찍기 전에 꼭 기억하기",
    "quote": "{처음 3초}에|{한 문장}으로|{결론}부터",
    "memo": "이게 제일 중요!"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const q=$("#q"); q.innerHTML=q.innerHTML.split(/<br\s*\/?>/i).map(s=>`<span class="ln">${s}</span>`).join("");
    const lns=$$(".ln",q), ems=$$("em",q), memo=$("#memo"), rnd=M.rand(67), mch=M.split(memo).map(el=>({el,r:(rnd()-.5)*11,y:(rnd()-.5)*10}));
    const f=n=>n.toFixed(1), draw=(id,p)=>{const el=$("#"+id); el.style.strokeDasharray="1 1"; el.style.strokeDashoffset=1-clamp(p); el.style.opacity=p>0?1:0;};
    let L=null, FR=false; M.defer();
    const layout=()=>{ const qh=q.offsetHeight, qt=Math.round(900-qh/2), ql=q.offsetLeft; q.style.top=qt+"px";
      const R=ems.map(e=>({x:ql+e.offsetLeft,y:qt+e.offsetTop,w:e.offsetWidth,h:e.offsetHeight})), j=()=>(rnd()-.5);
      ["c1","k1","k2","k3","u1","ar","ah"].forEach(id=>$("#"+id).setAttribute("d",""));
      if(R[0]){ const r=R[0], cx=r.x+r.w/2, cy=r.y+r.h/2+2, rx=r.w/2+30, ry=r.h/2+2, N=70, rot=-3*Math.PI/180; let d="";       // 동그라미: 한 바퀴 조금 넘게, 끝이 살짝 벗어나게
        for(let k=0;k<=N;k++){const u=k/N, th=(-150+408*u)*Math.PI/180, m=lerp(.95,1.08,u)+.025*Math.sin(u*11+1), x=Math.cos(th)*rx*m, y=Math.sin(th)*ry*m; d+=(k?"L":"M")+f(cx+x*Math.cos(rot)-y*Math.sin(rot))+" "+f(cy+x*Math.sin(rot)+y*Math.cos(rot));}
        $("#c1").setAttribute("d",d);
        const bx=cx+rx*.86, by=cy-ry*.98; [-72,-46,-18].forEach((a,i)=>{const t=a*Math.PI/180; $("#k"+(i+1)).setAttribute("d",`M${f(bx+Math.cos(t)*26)} ${f(by+Math.sin(t)*26)}L${f(bx+Math.cos(t)*78)} ${f(by+Math.sin(t)*78)}`);}); }
      if(R[1]){ const r=R[1], y=r.y+r.h*.96;                                                                                  // 밑줄: 갔다가 돌아오는 두 줄
        $("#u1").setAttribute("d",`M${f(r.x-14)} ${f(y+5)}Q${f(r.x+r.w*.5)} ${f(y-12+j()*6)} ${f(r.x+r.w+20)} ${f(y-3)}L${f(r.x+r.w+2)} ${f(y+17)}Q${f(r.x+r.w*.45)} ${f(y+12+j()*6)} ${f(r.x+8)} ${f(y+27)}`); }
      const bottom=qt+qh, mw=memo.offsetWidth, mh=memo.offsetHeight; let mx=540, my=bottom+175, A=null;
      const tg=R[2]||R[R.length-1]; if(tg){ const r=tg, ex=r.x+r.w/2, ey=r.y+r.h+(R[2]?18:50), sg=ex<540?1:-1; mx=clamp(ex+sg*(mw/2+120),70+mw/2,1010-mw/2); my=Math.max(my,ey+150);            // 화살표: 메모에서 나와 낱말 아래를 가리킨다
        const sx=mx-sg*(mw/2+22), sy=my+6; $("#ar").setAttribute("d",`M${f(sx)} ${f(sy)}Q${f(ex-sg*6)} ${f(sy+10)} ${f(ex)} ${f(ey)}`); $("#ah").setAttribute("d",`M${f(ex-30)} ${f(ey+34)}L${f(ex)} ${f(ey)}L${f(ex+24)} ${f(ey+40)}`); A=1; }
      memo.style.left=(mx-mw/2)+"px"; memo.style.top=(my-mh/2)+"px";
      return {R,A,lw:$("#lab").offsetWidth}; };
    M.render=t=>{ M.time=t; if(!FR) return; if(!L) L=layout();
      // 위 칸과 작은 줄
      const a=out(prog(t,.1,.4)), b=inout(prog(t,.25,.5)); $("#lab").style.opacity=a; $("#lab").style.transform=`scale(${lerp(.8,1,back(prog(t,.1,.4)))})`;
      $("#tp").style.left=(110+L.lw+28)+"px"; $("#tp").style.clipPath=`inset(0 ${(1-b)*100}% 0 0)`;
      // 문장이 한 줄씩 써진다
      lns.forEach((ln,i)=>{const k=prog(t,.3+i*.5,.5); ln.style.clipPath=`inset(-20px ${(1-inout(k))*100}% -20px -20px)`;});
      // 동그라미 → 밑줄 → 화살표와 메모
      draw("c1",inout(prog(t,2.15,.6))); [0,1,2].forEach(i=>draw("k"+(i+1),out(prog(t,2.8+i*.09,.14))));
      draw("u1",inout(prog(t,3.25,.6)));
      draw("ar",inout(prog(t,4.5,.45))); draw("ah",out(prog(t,4.93,.16)));
      mch.forEach((c,i)=>{const k=back(prog(t,4.05+i*.06,.25)), o=clamp(prog(t,4.05+i*.06,.08)); c.el.style.opacity=o; c.el.style.transform=`translateY(${c.y+(1-k)*14}px) rotate(${c.r}deg) scale(${lerp(.6,1,k)})`;});
      memo.style.transform=`rotate(-4deg)`; memo.style.opacity=L.A||t>=4.05?1:0;
      // 손으로 그린 선이 살짝살짝 떨린다
      $("#bt").setAttribute("seed",1+Math.floor(t*5)%3);
      ems.forEach((e,i)=>{const ts=[2.6,3.7,4.95][i]||9, pu=Math.sin(clamp((t-ts)/.35)*Math.PI); e.style.display="inline-block"; e.style.transform=`scale(${1+.04*pu})`;});
    };
    Promise.all(["600","800","900"].map(w=>document.fonts.load(w+" 40px Pretendard","가A1").catch(()=>0))).then(()=>document.fonts.ready).then(()=>{ FR=true; M.finish(); M.render(M.time||0); });
  }, "m67")
}
