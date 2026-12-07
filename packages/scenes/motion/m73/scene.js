// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"rg\" id=\"r1\" style=\"left:-260px;top:1180px;width:700px;height:700px\"></div><div class=\"rg\" id=\"r2\" style=\"left:720px;top:-120px;width:560px;height:560px\"></div>\n<div class=\"lab\">ROUTE · 73</div>\n<div class=\"hd c\" id=\"hd\"><span data-slot=\"hd\" data-fit=\"960\">생각보다 <em>가까워요</em></span></div>\n<div class=\"ph\" id=\"ph\"><div class=\"a notch\"></div>\n <div class=\"a\" id=\"mg\"><svg class=\"a\" id=\"map\" viewBox=\"0 0 716 1266\"><g id=\"blocks\"></g><g id=\"roads\"></g>\n   <path id=\"ro\" fill=\"none\" stroke=\"#fff\" stroke-width=\"34\" stroke-linecap=\"round\" stroke-linejoin=\"round\" pathLength=\"1\" stroke-dasharray=\"1 1\"/>\n   <path id=\"rt\" fill=\"none\" stroke=\"#2F6BFF\" stroke-width=\"20\" stroke-linecap=\"round\" stroke-linejoin=\"round\" pathLength=\"1\" stroke-dasharray=\"1 1\"/>\n   <path id=\"rf\" fill=\"none\" stroke=\"#fff\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" pathLength=\"1\" stroke-dasharray=\"0.018 0.05\" opacity=\".85\"/></svg>\n  <div class=\"a halo\" id=\"halo\"></div><div class=\"a sdot\" id=\"sdot\"></div><div class=\"a stc\" id=\"stc\"><span data-slot=\"st\" data-fit=\"260\">출발</span></div>\n  <div class=\"a tip\" id=\"tip\"></div><div class=\"a psh\" id=\"psh\"></div><div class=\"a rpl\" id=\"rpl\"></div>\n  <div class=\"a pin\" id=\"pin\"><svg viewBox=\"0 0 116 150\"><path d=\"M58 148C58 148 8 92 8 56a50 50 0 0 1 100 0c0 36-50 92-50 92z\" fill=\"#FF4B3A\" stroke=\"#fff\" stroke-width=\"8\" stroke-linejoin=\"round\"/><circle cx=\"58\" cy=\"56\" r=\"19\" fill=\"#fff\"/></svg></div></div>\n <div class=\"a eta\" id=\"eta\"><span data-slot=\"eta\" data-fit=\"560\">걸어서 5분</span></div>\n <div class=\"a sheet\" id=\"sheet\"><div class=\"a grip\"></div><div class=\"a dst\"><span data-slot=\"dst\" data-fit=\"628\">골목 안 작은 빵집</span></div><div class=\"a info\"><span data-slot=\"info\" data-fit=\"590\">350m · 지금 문 열었어요</span></div><div class=\"a go\" id=\"go\"><span data-slot=\"go\" data-fit=\"560\">길 안내 시작</span></div></div>\n</div>\n</div>",
  "defaults": {
    "hd": "생각보다 {가까워요}",
    "st": "출발",
    "eta": "걸어서 5분",
    "dst": "골목 안 작은 빵집",
    "info": "350m · 지금 문 열었어요",
    "go": "길 안내 시작"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 가상의 지도: 길은 흰 선, 건물은 네모
    const NS="http://www.w3.org/2000/svg", mk=(tag,at,par)=>{const e=document.createElementNS(NS,tag); for(const k in at) e.setAttribute(k,at[k]); par.appendChild(e); return e;};
    const XS=[-310,-80,150,380,540,700,930], XS2=[-310,-80,150,380,700,930], YS=[-270,-30,200,410,650,860,1040,1220,1460], rnd=M.rand(73), FILL=["#DDE6CF","#D6DFC6","#E4DCCB","#D3E0E6","#DDE6CF"], blks=[];
    for(let j=0;j<YS.length-1;j++){const xs=YS[j]>=650?XS2:XS; for(let i=0;i<xs.length-1;i++){const x=xs[i]+30,y=YS[j]+30,w=xs[i+1]-xs[i]-60,h=YS[j+1]-YS[j]-60, park=(xs[i]===380&&YS[j]===650);
      const g=mk("g",{class:"blk"},$("#blocks")); mk("rect",{x,y,width:w,height:h,rx:20,fill:park?"#BFE6A8":FILL[Math.floor(rnd()*FILL.length)]},g);
      if(park){[[70,60,34],[150,96,40],[236,58,30]].forEach(c=>mk("circle",{cx:x+c[0],cy:y+c[1],r:c[2],fill:"#9BD486"},g));}
      else{const n=1+Math.floor(rnd()*2.6); for(let b=0;b<n;b++){const bw=w/n-22, bh=h*(.42+rnd()*.34); mk("rect",{x:x+14+b*(w/n-4),y:y+14+(rnd()>.5?0:h-28-bh),width:Math.max(20,bw),height:bh,rx:10,fill:"#C5D0B6"},g);}}
      blks.push({g,cx:x+w/2,cy:y+h/2});}}
    [-80,150,380,700].forEach(x=>mk("line",{x1:x,y1:-300,x2:x,y2:1500,stroke:"#fff","stroke-width":30},$("#roads"))); mk("line",{x1:540,y1:-300,x2:540,y2:650,stroke:"#fff","stroke-width":30},$("#roads"));
    YS.slice(1,-1).forEach(y=>mk("line",{x1:-340,y1:y,x2:960,y2:y,stroke:"#fff","stroke-width":30},$("#roads")));
    blks.forEach(b=>{b.o=Math.hypot(b.cx-358,b.cy-560)/1400;});
    const PTS=[[150,860],[150,650],[380,650],[380,410],[540,410],[540,300]], D="M"+PTS.map(p=>p.join(" ")).join("L"); ["#ro","#rt","#rf"].forEach(s=>$(s).setAttribute("d",D));
    const SEG=PTS.slice(1).map((p,i)=>Math.hypot(p[0]-PTS[i][0],p[1]-PTS[i][1])), LEN=SEG.reduce((a,b)=>a+b,0);
    const at=q=>{let d=clamp(q)*LEN; for(let i=0;i<SEG.length;i++){if(d<=SEG[i]||i===SEG.length-1){const k=clamp(d/SEG[i]); return [lerp(PTS[i][0],PTS[i+1][0],k),lerp(PTS[i][1],PTS[i+1][1],k)];} d-=SEG[i];}};
    M.render=t=>{

      $("#r1").style.transform=`scale(${1+.05*Math.sin(t*1.2)})`; $("#r2").style.transform=`scale(${1+.06*Math.cos(t*1.1)})`;
      const h=out5(prog(t,.1,.5)); $("#hd").style.opacity=h; $("#hd").style.transform=`translateY(${(1-h)*-36}px)`;
      const p=spring(prog(t,.15,.9)); $("#ph").style.opacity=clamp(prog(t,.15,.15)); $("#ph").style.transform=`translateY(${(1-out(prog(t,.15,.5)))*320}px) scale(${lerp(.88,1,p)})`;
      $("#roads").style.opacity=out(prog(t,.35,.5));
      blks.forEach(b=>{const k=back(prog(t,.45+b.o*.5,.4)); b.g.style.transform=`scale(${lerp(.3,1,k)})`; b.g.style.opacity=clamp(prog(t,.45+b.o*.5,.15));});
      // 출발점에서 시작해 화면이 경로 끝을 따라가다가 다시 물러난다
      const q=inout(prog(t,1.45,1.65)), f=at(q), k=inout(prog(t,1.0,.45))*(1-inout(prog(t,2.95,.6))), s=1+.5*k, cx=lerp(f[0],358,k), cy=lerp(f[1],540,k);
      $("#mg").style.transform=`translate(${cx-f[0]*s}px,${cy-f[1]*s}px) scale(${s})`;
      $("#ro").style.strokeDashoffset=1-q; $("#rt").style.strokeDashoffset=1-q; $("#ro").style.opacity=$("#rt").style.opacity=q>0?1:0;
      const fl=clamp(prog(t,3.2,.4)); $("#rf").style.strokeDashoffset=-t*.11; $("#rf").style.opacity=.85*fl;
      const sd=spring(prog(t,.95,.7)), ph=(t*.9)%1; $("#sdot").style.transform=`scale(${lerp(0,1,sd)})`; $("#halo").style.transform=`scale(${1+ph*2.2})`; $("#halo").style.opacity=t>1.0?(1-ph):0;
      const sc=back(prog(t,1.12,.4)); $("#stc").style.transformOrigin="0 50%"; $("#stc").style.transform=`scale(${sc})`; $("#stc").style.opacity=clamp(prog(t,1.12,.1));
      $("#tip").style.left=f[0]+"px"; $("#tip").style.top=f[1]+"px"; $("#tip").style.opacity=(q>0?1:0)*(1-prog(t,3.45,.15)); $("#tip").style.transform=`scale(${1+.15*Math.sin(t*14)})`;
      // 핀이 톡 떨어진다
      const fall=clamp((t-3.3)/.28), u=Math.max(0,t-3.58), sq=Math.exp(-7*u)*Math.cos(16*u)*(t>3.58?1:0), bob=Math.sin(t*2.4)*5*clamp(prog(t,4.2,.5));
      $("#pin").style.opacity=t>=3.3?1:0; $("#pin").style.transform=`translateY(${-(1-fall*fall)*620-bob}px) scale(${1+.22*sq},${1-.3*sq})`;
      $("#psh").style.opacity=clamp(prog(t,3.4,.2)); $("#psh").style.transform=`scale(${lerp(.3,1,fall)-bob*.02})`;
      const rp=out(prog(t,3.58,.6)); $("#rpl").style.transform=`scale(${rp*1.5})`; $("#rpl").style.opacity=rp>0&&rp<1?1-rp:0;
      const e=spring(prog(t,3.85,.8)); $("#eta").style.transformOrigin="calc(100% - 156px) 120%"; $("#eta").style.opacity=clamp(prog(t,3.85,.08)); $("#eta").style.transform=`translateY(${Math.sin(t*2.4)*-4}px) scale(${lerp(.3,1,e)}) rotate(${lerp(-10,0,out(prog(t,3.85,.5)))}deg)`;
      // 아래에서 도착지 카드가 올라온다
      const sh=back(prog(t,4.2,.55)); $("#sheet").style.transform=`translateY(${(1-sh)*360}px)`;
      const g=clamp(prog(t,4.75,.2)); $("#go").style.transform=`scale(${lerp(.9,1,back(prog(t,4.75,.4)))*(1+.025*Math.sin(t*5)*clamp(prog(t,5.1,.3)))})`; $("#go").style.opacity=lerp(.0,1,g);
    };
  }, "m73")
}
