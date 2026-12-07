// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<svg id=\"staff\" viewBox=\"0 0 1080 1920\"><path/><path/><path/><path/><path/></svg>\n<div id=\"glow\"></div>\n<div class=\"c tag\" id=\"tag\"><span data-slot=\"tag\" data-fit=\"900\">천천히, 한 음씩</span></div>\n<div id=\"tx\"><div class=\"t1\" id=\"t1\"><span data-slot=\"t1\" data-fit=\"680\">한 음씩 모여<br><em>음악</em>이 돼요</span></div><div class=\"sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"700\">오늘 한 줄부터 시작해요</span></div></div>\n<div id=\"minis\"></div><div id=\"notes\"></div>\n<div id=\"kb\"><div class=\"a base\"></div><div class=\"a felt\"></div><div id=\"wks\"></div><div id=\"bks\"></div></div>\n</div>",
  "defaults": {
    "tag": "천천히, 한 음씩",
    "t1": "한 음씩 모여|{음악}이 돼요",
    "sub": "오늘 한 줄부터 시작해요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const SH=[   // 음표 세 가지 모양(직접 그림)
     '<svg viewBox="0 0 100 120"><ellipse cx="38" cy="96" rx="25" ry="18" transform="rotate(-22 38 96)"/><rect x="54" y="12" width="9" height="84" rx="4"/></svg>',
     '<svg viewBox="0 0 100 120"><ellipse cx="34" cy="96" rx="25" ry="18" transform="rotate(-22 34 96)"/><rect x="50" y="12" width="9" height="84" rx="4"/><path d="M54 12 Q62 40 92 54 Q78 32 59 12Z M54 14 Q66 36 90 60 L90 50Z"/></svg>',
     '<svg viewBox="0 0 100 120"><ellipse cx="22" cy="102" rx="20" ry="15" transform="rotate(-22 22 102)"/><ellipse cx="76" cy="90" rx="20" ry="15" transform="rotate(-22 76 90)"/><rect x="34" y="26" width="8" height="78" rx="4"/><rect x="88" y="14" width="8" height="78" rx="4"/><path d="M34 22 L96 10 V30 L34 42Z"/></svg>'];
    const COL=["#0E2A47","#fff","#FFD84A"], KX=i=>40+20+i*120+57, CX=540, CY=760, E=2.85, G0=.35, GAP=.26;
    const wks=[...Array(8)].map((_,i)=>{const e=document.createElement("div"); e.className="a wk"; e.style.left=(20+i*120)+"px"; $("#wks").appendChild(e); return e;});
    [0,1,3,4,5].forEach(i=>{const e=document.createElement("div"); e.className="a bk"; e.style.left=(20+(i+1)*120-40)+"px"; $("#bks").appendChild(e);});
    const SEQ=[0,2,4,7,5,3,6,1], LOOP=[4,2,5,0,7,3,6,1], L0=E+.5, LG=.34;
    const press=[...SEQ.map((k,i)=>({t:G0+i*GAP,k})), ...LOOP.map((k,j)=>({t:L0+j*LG,k,mini:j}))];
    const notes=SEQ.map((k,i)=>{const e=document.createElement("div"); e.className="a nt"; e.innerHTML=SH[i%3]; e.style.color=e.style.fill=COL[i%3]; $("#notes").appendChild(e); return {e,k,t0:G0+i*GAP,i};});
    const minis=LOOP.map((k,j)=>{const e=document.createElement("div"); e.className="a mn"; e.innerHTML=SH[(j+1)%3]; e.style.fill=COL[(j+1)%3]; $("#minis").appendChild(e); return {e,k,t0:L0+j*LG,j};});
    const lines=$$("#staff path");
    M.render=t=>{
      // 뒤에 흐르는 오선
      lines.forEach((p,n)=>{let d=""; for(let x=-20;x<=1100;x+=56){const y=640+n*58+34*Math.sin(x*.0062+t*1.1)+12*Math.sin(x*.015-t*1.7+n); d+=(x<0?"M":"L")+x+" "+y.toFixed(1);} p.setAttribute("d",d); p.style.opacity=clamp(prog(t,.1+n*.06,.4));});
      // 건반: 올라와서 차례로 눌린다
      const ku=out5(prog(t,0,.5)); $("#kb").style.transform=`translateY(${(1-ku)*460}px)`;
      wks.forEach((w,i)=>{const d=press.reduce((m,p)=>p.k===i?Math.max(m,Math.sin(prog(t,p.t-.04,.3)*Math.PI)):m,0); w.style.transform=`translateY(${d*8}px) scaleY(${1-d*.02})`; w.style.background=d>.25?"#FFD84A":"#FFFDF5";});
      // 음표: 눌린 건반에서 떠올라 한자리에 모여 돌다가, 문구가 뜰 때 바깥으로 벌어진다
      const ex=back(prog(t,E,.6)), rx=lerp(118,452,ex), ry=lerp(118,372,ex), sw=1.7*Math.min(t,E)+.2*Math.max(0,t-E);
      notes.forEach(o=>{const th=o.i/8*Math.PI*2-Math.PI/2+sw, pw=lerp(1,.6,clamp(ex)), ox=CX+rx*Math.sign(Math.cos(th))*Math.abs(Math.cos(th))**pw, oy=CY+ry*Math.sign(Math.sin(th))*Math.abs(Math.sin(th))**pw, u=t-o.t0, k=out(clamp(u/.95));
        const sx=KX(o.k), sy=1300, x=lerp(sx,ox,k)+Math.sin(u*7)*26*(1-k), y=lerp(sy,oy,k), pop=Math.sin(prog(t,o.t0+.9,.25)*Math.PI)*.25+Math.sin(prog(t,E,.4)*Math.PI)*.3;
        o.e.style.opacity=u<0?0:clamp(u*8); o.e.style.transform=`translate(${x}px,${y+Math.sin(t*3+o.i)*8}px) rotate(${Math.sin(t*2.2+o.i*1.7)*10}deg) scale(${lerp(.5,1,clamp(u/.3))+pop})`;});
      minis.forEach(o=>{const u=t-o.t0, k=clamp(u/1.0); o.e.style.opacity=u<0?0:Math.sin(k*Math.PI); o.e.style.transform=`translate(${KX(o.k)+Math.sin(u*6+o.j)*22}px,${1300-out(k)*250}px) rotate(${Math.sin(u*5+o.j)*14}deg) scale(${.6+k*.5})`;});
      const gk=out5(prog(t,E,.7)); $("#glow").style.transform=`scale(${lerp(.5,3.2,gk)})`; $("#glow").style.opacity=t<E?0:(1-gk)*.9;
      // 문구
      const a=out5(prog(t,.35,.45)); $("#tag").style.opacity=clamp(prog(t,.35,.25)); $("#tag").style.transform=`translateY(${(1-a)*30}px)`;
      const T=$("#t1"); if(t<E+.05){T.style.opacity=0; T.style.transform="none";} else {const b=back(prog(t,E+.05,.45)), beat=Math.max(...press.map(p=>p.mini!=null?Math.sin(prog(t,p.t,.25)*Math.PI):0)); T.style.opacity=clamp(prog(t,E+.05,.1)); T.style.transform=`scale(${lerp(.3,1,b)+beat*.025})`;}
      const c=out5(prog(t,E+.6,.45)); $("#sub").style.opacity=clamp(prog(t,E+.6,.2)); $("#sub").style.transform=`translateY(${(1-c)*36}px)`;
    };
  }, "m98")
}
