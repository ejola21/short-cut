// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"lab\">ALBUM · 75</div>\n<div class=\"hd c\" id=\"hd\"><span data-slot=\"hd\" data-fit=\"960\">그날의 <em>한 장</em></span></div>\n<div class=\"rg\" id=\"rg\"></div>\n<div class=\"ph\" id=\"ph\"><div class=\"a notch\"></div>\n <div class=\"a top\"><div class=\"a alb\"><span data-slot=\"alb\" data-fit=\"520\">여름 사진첩</span></div><div class=\"a gi\"></div></div>\n <div class=\"a\" id=\"grid\"></div><div class=\"a tap\" id=\"tap\"></div>\n <div class=\"a\" id=\"hero\"><svg id=\"art\" viewBox=\"0 0 100 100\" preserveAspectRatio=\"xMidYMid slice\"><defs><linearGradient id=\"sky\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#3D2C6B\"/><stop offset=\".5\" stop-color=\"#C8507A\"/><stop offset=\".82\" stop-color=\"#FF8A4C\"/><stop offset=\"1\" stop-color=\"#FFD27A\"/></linearGradient><linearGradient id=\"sea\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#3A5A8C\"/><stop offset=\"1\" stop-color=\"#14264A\"/></linearGradient></defs>\n   <rect x=\"-60\" y=\"-10\" width=\"220\" height=\"74\" fill=\"url(#sky)\"/><circle id=\"sunc\" cx=\"50\" cy=\"57\" r=\"13\" fill=\"#FFF0B8\"/><path d=\"M-60 63Q-20 52 14 61Q26 56 36 63Z\" fill=\"#3A2A5E\"/><path d=\"M70 63Q84 57 104 60Q130 54 160 63Z\" fill=\"#4A3270\"/>\n   <rect x=\"-60\" y=\"62.5\" width=\"220\" height=\"60\" fill=\"url(#sea)\"/><g id=\"refl\" fill=\"#FFD27A\"></g>\n   <g id=\"boat\"><path d=\"M61 67.5h9l-1.6 2.6h-5.8z\" fill=\"#1A1430\"/><path d=\"M65.6 66.8V59.6l4 7.2z\" fill=\"#FFF1DC\"/></g>\n   <g id=\"birds\" fill=\"none\" stroke=\"#2A1D4A\" stroke-width=\".7\" stroke-linecap=\"round\"><path d=\"M34 30q2-2.4 4 0q2-2.4 4 0\"/><path d=\"M44 24q1.5-1.8 3 0q1.5-1.8 3 0\"/></g></svg>\n  <div class=\"a scrim\" id=\"scrim\"></div>\n  <div class=\"a ib\" id=\"i1\" style=\"left:34px\"><svg viewBox=\"0 0 48 48\"><path d=\"M30 8L14 24L30 40\" fill=\"none\" stroke=\"#fff\" stroke-width=\"7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div>\n  <div class=\"a ib\" id=\"i2\" style=\"right:34px\"><svg viewBox=\"0 0 48 48\"><path d=\"M24 42C8 30 4 22 4 15a10 10 0 0 1 20-3a10 10 0 0 1 20 3c0 7-4 15-20 27z\" fill=\"#fff\"/></svg></div>\n  <div class=\"a cap\"><div class=\"dt\" id=\"dt\"><span data-slot=\"dt\" data-fit=\"500\">8월 14일</span></div><div class=\"ttl\" id=\"ttl\" data-slot=\"ttl\" data-fit=\"610\">노을 지던<br>그 바다</div><div class=\"sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"600\">다시 가고 싶은 저녁</span></div><div class=\"ul\" id=\"ul\"></div></div></div>\n</div>\n</div>",
  "defaults": {
    "hd": "그날의 {한 장}",
    "alb": "여름 사진첩",
    "dt": "8월 14일",
    "ttl": "노을 지던|그 바다",
    "sub": "다시 가고 싶은 저녁"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 색 블록으로 그린 그림들(실제 사진 아님)
    const PAL=[["#F2C078","#E07A5F","#3D405B"],["#81B29A","#F4F1DE","#3D405B"],["#E9C46A","#2A9D8F","#264653"],["#F4A261","#E76F51","#FFE8D6"],["#CDB4DB","#FFC8DD","#6D597A"],["#A8DADC","#457B9D","#F1FAEE"],["#DDA15E","#606C38","#FEFAE0"]];
    const ART=[
     p=>`<rect width="100" height="100" fill="${p[0]}"/><circle cx="70" cy="30" r="13" fill="${p[2]}"/><ellipse cx="28" cy="98" rx="62" ry="42" fill="${p[1]}"/><ellipse cx="84" cy="104" rx="50" ry="32" fill="${p[2]}"/>`,
     p=>`<rect width="100" height="100" fill="${p[0]}"/><rect width="50" height="50" fill="${p[1]}"/><rect x="50" y="50" width="50" height="50" fill="${p[2]}"/><circle cx="50" cy="50" r="22" fill="${p[0]}" stroke="${p[2]}" stroke-width="5"/>`,
     p=>`<rect width="100" height="100" fill="${p[2]}"/>${[0,1,2,3,4,5].map(i=>`<circle cx="${50+21*Math.cos(i*1.047)}" cy="${50+21*Math.sin(i*1.047)}" r="14" fill="${p[0]}"/>`).join("")}<circle cx="50" cy="50" r="12" fill="${p[1]}"/>`,
     p=>`<rect width="100" height="100" fill="${p[0]}"/><ellipse cx="50" cy="108" rx="40" ry="42" fill="${p[2]}"/><circle cx="50" cy="42" r="19" fill="${p[1]}"/>`,
     p=>`<rect width="100" height="100" fill="${p[1]}"/><rect y="70" width="100" height="30" fill="${p[2]}"/><circle cx="68" cy="56" r="11" fill="none" stroke="${p[0]}" stroke-width="6"/><rect x="30" y="38" width="36" height="38" rx="7" fill="${p[0]}"/>`,
     p=>`<rect width="100" height="100" fill="${p[0]}"/><circle cx="78" cy="22" r="9" fill="#fff"/><path d="M-6 100L34 34L70 100Z" fill="${p[2]}"/><path d="M40 100L72 52L106 100Z" fill="${p[1]}"/>`,
     p=>`<rect width="100" height="100" fill="${p[0]}"/><g transform="rotate(-35 50 50)" fill="${p[1]}"><rect x="-30" y="12" width="160" height="14"/><rect x="-30" y="42" width="160" height="14"/><rect x="-30" y="72" width="160" height="14"/></g><circle cx="74" cy="28" r="12" fill="${p[2]}"/>`,
     p=>`<rect width="100" height="100" fill="${p[0]}"/><rect x="16" y="28" width="32" height="74" fill="${p[2]}"/><rect x="52" y="48" width="34" height="54" fill="${p[1]}"/><g fill="${p[0]}"><rect x="23" y="38" width="7" height="9"/><rect x="34" y="38" width="7" height="9"/><rect x="23" y="56" width="7" height="9"/><rect x="34" y="56" width="7" height="9"/></g>`];
    const COLS=3, ROWS=9, PITCH=230, TR=5, TC=1, SC=TR*PITCH-330, rnd=M.rand(75), grid=$("#grid"), cells=[];
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const d=document.createElement("div"); d.className="a cell"; d.style.left=(c*PITCH)+"px"; d.style.top=(r*PITCH)+"px";
      const me=(r===TR&&c===TC), ty=(r*3+c*5+Math.floor(rnd()*3))%ART.length, p=PAL[(r*2+c+Math.floor(rnd()*4))%PAL.length];
      if(!me) d.innerHTML=`<svg viewBox="0 0 100 100">${ART[ty](p)}</svg>`; else d.style.background="#27456E"; grid.appendChild(d); cells.push({d,me});}
    const refl=$("#refl"), RF=[...Array(7)].map((_,i)=>{const e=document.createElementNS("http://www.w3.org/2000/svg","rect"); e.setAttribute("height",1.5); e.setAttribute("rx",.75); refl.appendChild(e); return e;});
    $("#ttl").style.transformOrigin=$("#dt").style.transformOrigin="0 100%";
    M.render=t=>{

      const h=out5(prog(t,.1,.5)); $("#hd").style.opacity=h; $("#hd").style.transform=`translateY(${(1-h)*-36}px)`;
      // 사진첩이 위로 휙휙 흘러가다 멈춘다
      const y=-SC*(.52*out(prog(t,.7,.85))+.48*out5(prog(t,1.55,1.2)));
      grid.style.transform=`translateY(${y}px)`;
      const k=inout(prog(t,3.0,.7)), bump=Math.sin(clamp((t-3.0)/.8)*Math.PI);
      const p=spring(prog(t,.2,.9)); $("#ph").style.opacity=clamp(prog(t,.2,.15)); $("#ph").style.transform=`translateY(${(1-out(prog(t,.2,.5)))*320}px) scale(${lerp(.88,1,p)*(1+.025*bump)})`;
      cells.forEach(o=>{if(!o.me){o.d.style.opacity=1-.65*k; o.d.style.transform=`scale(${1-.06*k})`;}});
      const tp=clamp(1-Math.abs(t-2.86)/.14); $("#tap").style.opacity=tp; $("#tap").style.transform=`scale(${1.25-.4*tp})`;
      // 한 칸이 화면 가득 커진다
      const cy=170+TR*PITCH+y, hero=$("#hero");
      hero.style.left=lerp(8+TC*PITCH,0,k)+"px"; hero.style.top=lerp(cy,0,k)+"px"; hero.style.width=lerp(220,696,k)+"px"; hero.style.height=lerp(220,1266,k)+"px"; hero.style.borderRadius=lerp(14,0,k)+"px";
      hero.style.transform=`scale(${1-.08*tp})`;
      // 그림 속 작은 움직임: 해가 천천히 지고 물결이 반짝인다
      const sink=clamp(prog(t,3.2,3.3)); $("#sunc").setAttribute("cy",57+sink*2.6); $("#art").style.transform=`scale(${1+.07*sink})`;
      RF.forEach((e,i)=>{const w=(13-i*1.5)*(.75+.25*Math.sin(t*3+i*1.7)); e.setAttribute("width",w); e.setAttribute("x",50-w/2+Math.sin(t*1.6+i)*1.2); e.setAttribute("y",65+i*3.4); e.setAttribute("opacity",(.85-i*.09)*(1-.6*clamp(prog(t,3.6,.5))));});
      $("#boat").setAttribute("transform",`translate(${-t*.5},${Math.sin(t*2)*.25})`); $("#birds").setAttribute("transform",`translate(${t*1.1-3},${Math.sin(t*1.4)*.8})`);
      // 그 위에 제목
      $("#scrim").style.opacity=k; [["#i1",3.5],["#i2",3.6]].forEach(([s,st])=>{const q=back(prog(t,st,.35)); $(s).style.transform=`scale(${q})`; $(s).style.opacity=clamp(prog(t,st,.1));});
      const d=back(prog(t,3.7,.4)); $("#dt").style.opacity=clamp(prog(t,3.7,.1)); $("#dt").style.transform=`scale(${lerp(.5,1,d)})`;
      const a=out5(prog(t,3.85,.55)); $("#ttl").style.opacity=a; $("#ttl").style.transform=`translateY(${(1-a)*70}px) scale(${lerp(1.08,1,a)})`;
      const s=out5(prog(t,4.15,.45)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
      $("#ul").style.width=(out5(prog(t,4.4,.6))*240+Math.sin(t*2.5)*8*clamp(prog(t,5,.3)))+"px";
      const r=out(prog(t,3.05,.9)); $("#rg").style.transform=`scale(${lerp(.7,1.5,r)})`; $("#rg").style.opacity=r>0&&r<1?(1-r)*.7:0;
    };
  }, "m75")
}
