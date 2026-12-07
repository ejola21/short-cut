// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"dots\" id=\"dots\"></div><div class=\"k\">COUNTDOWN · 61</div>\n<div class=\"ring\" id=\"ring\"></div>\n<div class=\"top\" id=\"top\"><span class=\"p\"><i id=\"bl\"></i><span data-slot=\"top\" data-fit=\"700\">행사 예고</span></span></div>\n<div class=\"sh\" id=\"sh\"></div>\n<div id=\"bd\"><div class=\"a hf tp\" id=\"sT\"><div class=\"fc\"></div></div><div class=\"a hf bt\" id=\"sB\"><div class=\"fc\"></div></div><div class=\"a hf tp\" id=\"fT\"><div class=\"fc\"></div></div><div class=\"a hf bt\" id=\"fB\"><div class=\"fc\"></div></div>\n <div class=\"a hg\" style=\"left:-12px\"></div><div class=\"a hg\" style=\"right:-12px\"></div></div>\n<div id=\"pips\"></div>\n<div class=\"nm\" id=\"nm\" data-slot=\"name\" data-fit=\"940\">봄맞이 <em>플리마켓</em></div>\n<div class=\"dt\" id=\"dt\"><span class=\"p\" id=\"dp\"><span data-slot=\"date\" data-fit=\"800\">4월 12일 토요일 · 오후 1시</span></span></div>\n<div id=\"fx\"></div><span id=\"ms\"></span>\n</div>",
  "defaults": {
    "top": "행사 예고",
    "d1": "D-3",
    "d2": "D-2",
    "d3": "D-1",
    "dd": "D-DAY",
    "name": "봄맞이 {플리마켓}",
    "date": "4월 12일 토요일 · 오후 1시"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const INK="#1E1650", IV="#FFF9E8", LM="#FFE45C";
    const TX=[M.txt("d1","D-3"),M.txt("d2","D-2"),M.txt("d3","D-1"),M.txt("dd","D-DAY")], COL=[[INK,IV],[INK,IV],[INK,IV],[LM,INK]];
    const sT=$("#sT"), sB=$("#sB"), fT=$("#fT"), fB=$("#fB"), T=[1.5,2.6,3.7], D=.5, TB=T[2]+D;
    const pips=TX.map((_,i)=>{const d=document.createElement("div"); d.className="a pip"; $("#pips").appendChild(d); return d;});
    const rnd=M.rand(61), BC=[LM,"#6A3DFF","#fff",INK];
    const bits=[...Array(18)].map((_,i)=>{const b=document.createElement("div"); b.className="a bit"; b.style.background=BC[i%4]; $("#fx").appendChild(b); return {el:b,ang:i/18*Math.PI*2+rnd()*.3,r:330+rnd()*330,sp:200+rnd()*500,g:.6+rnd()*.7};});
    const SP=[[150,600,1],[930,560,.7],[1000,1210,.9],[90,1250,.6],[190,1610,.55],[900,1640,.7]];
    const stars=SP.map((s,i)=>{const b=document.createElement("div"); b.className="a star"; b.style.background=i%2?"#6A3DFF":"#fff"; b.style.left=s[0]+"px"; b.style.top=s[1]+"px"; $("#fx").appendChild(b); return b;});
    let FS=null, FR=false; M.defer();
    const measure=()=>{const ms=$("#ms"); FS=TX.map(s=>{ms.textContent=s; return Math.min(340,340*800/Math.max(1,ms.offsetWidth));}); ms.textContent="";};
    const face=(el,i)=>{ if(el._i===i) return; el._i=i; el.style.background=COL[i][0]; const f=el.firstChild; f.textContent=TX[i]; f.style.color=COL[i][1]; f.style.fontSize=FS[i]+"px"; };
    M.render=t=>{ M.time=t; if(!FR) return; if(!FS) measure();
      // 위 알약, 이름, 날짜
      const a=out5(prog(t,.1,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*-40}px)`; $("#bl").style.opacity=t<TB?(Math.floor(t*2.5)%2?.25:1):1;
      const n=out5(prog(t,.55,.5)); $("#nm").style.opacity=n; $("#nm").style.transform=`translateY(${(1-n)*50}px)`;
      const d=back(prog(t,.85,.45)), dk=clamp(prog(t,TB+.25,.12)), dpop=Math.sin(clamp((t-TB-.25)/.4)*Math.PI);
      $("#dt").style.opacity=clamp(prog(t,.85,.15)); $("#dt").style.transform=`scale(${lerp(.7,1,d)*(1+.1*dpop)})`;
      $("#dp").style.background=`rgba(30,22,80,${dk})`; $("#dp").style.color=dk>.5?IV:INK;
      // 숫자 판: 위 반쪽이 앞으로 넘어가며 다음 글자가 나온다
      let i=0; T.forEach((s,j)=>{ if(t>=s) i=j+1; });
      const p=i?inout(prog(t,T[i-1],D)):1;
      if(p<1){ face(sT,i); face(sB,i-1); face(fT,i-1); face(fB,i);
        fT.style.display=p<.5?"block":"none"; fT.style.transform=`perspective(1700px) rotateX(${-p*180}deg)`; fT.style.filter=`brightness(${1-p*1.1})`;
        fB.style.display=p>=.5?"block":"none"; fB.style.transform=`perspective(1700px) rotateX(${(1-p)*180}deg)`; fB.style.filter=`brightness(${lerp(.5,1,(p-.5)*2)})`;
        sB.style.filter=`brightness(${1-.35*Math.sin(p*Math.PI)})`;
      } else { face(sT,i); face(sB,i); fT.style.display=fB.style.display="none"; sB.style.filter=""; }
      let bump=0; T.forEach((s,j)=>{ bump+=Math.sin(clamp((t-s-D+.06)/.32)*Math.PI)*(j===2?2.2:1); });
      const e=back(prog(t,.15,.6)), eo=clamp(prog(t,.15,.15)), wob=Math.sin(t*2.1)*.5;
      const tr=`translateY(${(1-out5(prog(t,.15,.6)))*-260+bump*10}px) rotate(${wob+lerp(-5,0,e)}deg) scale(${lerp(.8,1,e)*(1+.03*bump)})`;
      $("#bd").style.transform=tr; $("#bd").style.opacity=eo; $("#sh").style.transform=tr; $("#sh").style.opacity=.2*eo;
      // 판 아래 점 네 개: 지금 몇 번째인지
      const x=i?(i-1+p):0; let px=540-(22*4+42+26*3)/2;
      pips.forEach((el,k)=>{const w=22+42*clamp(1-Math.abs(x-k)); el.style.left=px+"px"; el.style.width=w+"px"; el.style.opacity=(w>30?1:.3)*a; el.style.background=(k===3&&w>30)?"#6A3DFF":INK; px+=w+26;});
      // 마지막 판이 내려앉는 순간: 고리가 퍼지고 색종이가 튄다
      const rg=prog(t,TB-.05,.7); $("#ring").style.transform=`scale(${lerp(.6,2.4,out5(rg))})`; $("#ring").style.opacity=rg>0&&rg<1?(1-rg)*.9:0;
      const u=t-TB+.05;
      bits.forEach((b,k)=>{ if(u<=0||u>2.2){ b.el.style.opacity=0; return; } const r=out5(clamp(u/.9))*b.r;
        b.el.style.left=(540+Math.cos(b.ang)*r)+"px"; b.el.style.top=(900+Math.sin(b.ang)*r*.8+b.g*260*u*u)+"px"; b.el.style.transform=`rotate(${u*b.sp}deg)`; b.el.style.opacity=clamp(1-(u-1.3)/.8);});
      stars.forEach((s,k)=>{const on=back(prog(t,TB+.1+k*.09,.4)); s.style.transform=`scale(${on*SP[k][2]*(1+.28*Math.sin(t*4+k*1.7))}) rotate(${t*30+k*20}deg)`; s.style.opacity=clamp(prog(t,TB+.1+k*.09,.1));});
      $("#dots").style.backgroundPosition=`${t*14}px ${t*-10}px`;
    };
    Promise.all(["600","800","900"].map(w=>document.fonts.load(w+" 40px Pretendard","가A1").catch(()=>0))).then(()=>document.fonts.ready).then(()=>{ FR=true; M.finish(); M.render(M.time||0); });
  }, "m61")
}
