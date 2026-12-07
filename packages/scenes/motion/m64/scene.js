// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<svg id=\"orb\" viewBox=\"-800 -800 1600 1600\"><circle id=\"o1\" r=\"470\" stroke-dasharray=\"2 34\" opacity=\".28\"/><circle id=\"o2\" r=\"700\" stroke-dasharray=\"2 46\" opacity=\".18\"/></svg>\n<div class=\"k\">HASHTAGS · 64</div>\n<div class=\"tt\" id=\"tt\" data-slot=\"title\" data-fit=\"900\">주말<br><em>나들이</em></div>\n<div id=\"pops\"></div>\n<div class=\"pl pa\" id=\"p1\"><i>#</i><span data-slot=\"g1\">봄꽃</span></div><div class=\"pl pb\" id=\"p2\"><i>#</i><span data-slot=\"g2\">도시락</span></div><div class=\"pl pc\" id=\"p3\"><i>#</i><span data-slot=\"g3\">산책길</span></div>\n<div class=\"pl pc\" id=\"p4\"><i>#</i><span data-slot=\"g4\">돗자리</span></div><div class=\"pl pb\" id=\"p5\"><i>#</i><span data-slot=\"g5\">사진</span></div><div class=\"pl pa\" id=\"p6\"><i>#</i><span data-slot=\"g6\">노을</span></div>\n<div class=\"sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"900\">어디부터 갈지 골라 보세요</span></div>\n</div>",
  "defaults": {
    "title": "주말|{나들이}",
    "g1": "봄꽃",
    "g2": "도시락",
    "g3": "산책길",
    "g4": "돗자리",
    "g5": "사진",
    "g6": "노을",
    "sub": "어디부터 갈지 골라 보세요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const P=[1,2,3,4,5,6].map(i=>$("#p"+i)); P.forEach(p=>{const s=p.querySelector("span"); s.textContent=s.textContent.replace(/^\s*#\s*/,"");});
    const ROWS=[[0],[1,2],[3,4],[5]], CY=930, GAP=30;
    const FROM=[[80,-1000],[-1000,-380],[1000,-300],[-1000,330],[1000,420],[-80,1000]], ORD=[1,4,0,3,2,5];     // 날아오는 방향, 도착 순서
    const T0=.85, DT=.3, FLY=.75, TALL=T0+5*DT+FLY;
    const pops=P.map(()=>{const d=document.createElement("div"); d.className="a pop"; $("#pops").appendChild(d); return d;});
    let L=null, FR=false; M.defer();
    const layout=()=>{const th=$("#tt").offsetHeight, ys=[CY-th/2-50-75-186,CY-th/2-50-75,CY+th/2+50+75,CY+th/2+50+75+186], pos=[];
      ROWS.forEach((row,r)=>{const ws=row.map(i=>P[i].offsetWidth), tot=ws.reduce((a,b)=>a+b,0)+GAP*(row.length-1), k=Math.min(1,960/tot); let x=540-tot*k/2;
        row.forEach((i,n)=>{pos[i]={x:x+ws[n]*k/2,y:ys[r],k,w:ws[n]}; x+=(ws[n]+GAP)*k;});});
      return {th,pos,subY:ys[3]+75+48};};
    M.render=t=>{ M.time=t; if(!FR) return; if(!L) L=layout();
      // 가운데 제목
      const a=back(prog(t,.12,.6)), wave=Math.sin(clamp((t-TALL-.1)/.45)*Math.PI);
      const tt=$("#tt"); tt.style.top=(CY-L.th/2)+"px"; tt.style.opacity=clamp(prog(t,.12,.15)); tt.style.transform=`scale(${lerp(.6,1,a)*(1+.045*wave)})`;
      $("#o1").setAttribute("transform",`rotate(${t*7})`); $("#o2").setAttribute("transform",`rotate(${-t*5})`); $("#orb").style.opacity=out(prog(t,.2,.8));
      // 꼬리표 여섯 개가 사방에서 날아와 제자리에
      P.forEach((p,i)=>{const o=ORD.indexOf(i), ts=T0+o*DT, q=prog(t,ts,FLY), e=out5(q), b=back(q), pos=L.pos[i], f=FROM[i];
        const curve=Math.sin(e*Math.PI)*150*(i%2?1:-1), land=Math.sin(clamp((t-ts-FLY*.55)/.3)*Math.PI), pw=Math.sin(clamp((t-TALL-.1-o*.06)/.35)*Math.PI);
        const bob=clamp(prog(t,ts+FLY,.5)), x=pos.x+f[0]*(1-e)+curve*(f[1]>0?-.6:.6)*(Math.abs(f[0])<200?1:.3), y=pos.y+f[1]*(1-e)+(Math.abs(f[0])<200?0:curve)+Math.sin(t*1.9+i*1.3)*6*bob;
        p.style.transform=`translate(${x-pos.w/2}px,${y-75}px) rotate(${(1-b)*(i%2?50:-50)+Math.sin(t*1.5+i)*1.1*bob}deg) scale(${pos.k*lerp(.55,1,b)*(1+.07*land+.09*pw)})`;
        p.style.opacity=clamp(q*8); p.style.filter=q>0&&q<.5?`blur(${(1-q*2)*6}px)`:"";
        const u=prog(t,ts+FLY*.5,.45), d=pops[i]; d.style.left=pos.x+"px"; d.style.top=pos.y+"px"; d.style.transform=`scale(${lerp(.6,2.1,out(u))},${lerp(.5,1.5,out(u))})`; d.style.opacity=u>0&&u<1?(1-u)*.8:0;});
      const s=out5(prog(t,TALL+.35,.5)); $("#sub").style.top=L.subY+"px"; $("#sub").style.opacity=.85*s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
    };
    Promise.all(["600","800","900"].map(w=>document.fonts.load(w+" 40px Pretendard","가A1").catch(()=>0))).then(()=>document.fonts.ready).then(()=>{ FR=true; M.finish(); M.render(M.time||0); });
  }, "m64")
}
