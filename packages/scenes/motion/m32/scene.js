// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"dots\"></div>\n<div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"900\">팔로워가 이렇게 늘었어요</div>\n<div id=\"rope\"></div>\n<div class=\"card\" id=\"ca\"><div class=\"a lb\" data-slot=\"la\" data-fit=\"600\">석 달 전</div><div class=\"a n\" id=\"na\" data-fit=\"650\"></div></div>\n<div class=\"card\" id=\"cb\"><div class=\"a lb\" data-slot=\"lb\" data-fit=\"760\">지금</div><div class=\"a n\" id=\"nb\" data-fit=\"800\"></div></div>\n<div id=\"arr\"><svg viewBox=\"0 0 130 130\"><path id=\"ap\" d=\"M65 30 L65 96 M37 70 L65 98 L93 70\"/></svg></div>\n<div id=\"rays\" style=\"left:0;top:0\"></div>\n<div id=\"chip\"><span id=\"gap\" data-fit=\"520\"></span></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"900\">매일 <em>한 편씩</em> 올렸더니</div>\n</div>",
  "defaults": {
    "h": "팔로워가 이렇게 늘었어요",
    "la": "석 달 전",
    "a": "1200",
    "lb": "지금",
    "b": "2880",
    "unit": "명",
    "gap": "2.4배",
    "last": "매일 {한 편씩} 올렸더니"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 숫자만 골라 쓰기(쉼표·단위가 섞여 있어도 됨)
    const num=(s,d)=>{const m=String(s).replace(/,/g,"").match(/\d+(\.\d+)?/); return m?parseFloat(m[0]):d;};
    const A=num(M.txt("a","1200"),1200), B=num(M.txt("b","2880"),2880), UNIT=M.esc(M.txt("unit","명"));
    const DEC=Number.isInteger(A)&&Number.isInteger(B)?0:1, F=x=>(DEC?Math.round(x*10)/10:Math.round(x)).toLocaleString("ko-KR",{minimumFractionDigits:DEC,maximumFractionDigits:DEC});
    const VAL=x=>`${F(x)}<span style="font-size:.36em;letter-spacing:0;margin-left:10px">${UNIT}</span>`;
    // 늘어난 폭: 따로 적지 않으면 두 숫자로 계산한다(2배 이상이면 "N배", 아니면 "+N%")
    const auto=()=>{ if(!(A>0)) return ""; const r=B/A; if(r>=2) return (Math.round(r*10)/10)+"배"; const p=Math.round((r-1)*100); return (p>=0?"+":"")+p+"%"; };
    const given=M.P.gap!=null&&String(M.P.gap).trim()!==""; $("#gap").textContent=given?String(M.P.gap):(auto()||"2.4배");
    const na=$("#na"), nb=$("#nb"); na._full=VAL(A); nb._full=VAL(Math.max(A,B)); na.innerHTML=na._full; nb.innerHTML=nb._full;
    const rays=[...Array(9)].map(()=>{const r=document.createElement("div"); r.className="a ray"; $("#rays").appendChild(r); return r;});
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.45)); $("#h").style.opacity=a; $("#h").style.transform=`translateY(${(1-a)*30}px)`;
      $("#dots").style.transform=`translate(${-t*6}px,${-t*9}px)`;
      // 앞 카드가 비스듬히 내려앉고 숫자가 올라간다
      const ka=spring(prog(t,.25,.8)), da=out(prog(t,.25,.4)); $("#ca").style.transform=`translateY(${(1-da)*-120}px) rotate(${lerp(-10,-2.5,ka)}deg) scale(${lerp(.85,1,ka)})`; $("#ca").style.opacity=clamp(prog(t,.25,.12));
      na.innerHTML=VAL(A*out5(prog(t,.5,.85)));
      // 가운데: 점선이 내려오고 화살표 동그라미가 굴러 들어온다
      const cw=$("#chip").offsetWidth, x0=(1080-(130+26+cw))/2, ax=x0+65, cx=x0+156+cw/2;
      $("#rope").style.left=ax+"px"; $("#rope").style.height=(220*inout(prog(t,1.2,.4)))+"px"; $("#rope").style.backgroundPosition=`0 ${t*24}px`;
      const kr=back(prog(t,1.35,.45)); $("#arr").style.left=x0+"px"; $("#arr").style.transform=`rotate(${(1-out5(prog(t,1.35,.5)))*-160}deg) scale(${kr})`; $("#arr").style.opacity=clamp(prog(t,1.35,.1));
      $("#ap").setAttribute("transform",`translate(0 ${7*Math.sin(t*5)})`);
      // 뒤 카드가 쿵 들어오고, 앞 숫자에서 이어서 올라간다 → 다 오르면 한 번 들썩
      const kb=out5(prog(t,1.6,.4)), cnt=out5(prog(t,1.9,1.2)), bump=Math.sin(clamp((t-2.95)/.4)*Math.PI), sh=(1-prog(t,1.95,.35))*(t>1.95?1:0);
      $("#cb").style.transform=`translate(${7*sh*Math.sin(t*90)}px,${(1-kb)*60+6*sh*Math.cos(t*70)}px) rotate(${1.5+.8*bump}deg) scale(${lerp(1.3,1,kb)+.025*bump})`; $("#cb").style.opacity=clamp(prog(t,1.6,.12));
      nb.innerHTML=VAL(lerp(A,B,cnt)); nb.style.transform=`scale(${1+.06*bump})`;
      // 늘어난 폭이 톡 — 빗금이 퍼진다
      const kc=spring(prog(t,3.2,.8)), ch=$("#chip"); ch.style.left=(x0+156)+"px"; ch.style.transform=`rotate(${-4+2.5*Math.sin(t*2.8)}deg) scale(${kc})`; ch.style.opacity=clamp(prog(t,3.2,.08));
      const rk=out5(prog(t,3.25,.6)); rays.forEach((r,i)=>{const ang=-200+i*27.5, rad=ang*Math.PI/180, d=cw/2*.55+70+rk*70; r.style.left=(cx+Math.cos(rad)*(cw/2+20+rk*60))+"px"; r.style.top=(900+Math.sin(rad)*(95+rk*60))+"px"; r.style.transform=`rotate(${ang+90}deg) scaleY(${1-rk})`; r.style.opacity=rk>0&&rk<1?1:0;});
      const l=out5(prog(t,3.85,.45)); $("#last").style.opacity=l; $("#last").style.transform=`translateX(${(1-l)*-50}px)`;
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m32")
}
