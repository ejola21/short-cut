// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"rows\"></div><div class=\"k\">KINETIC TYPE · 12</div>\n<div class=\"stamp\" id=\"stamp\"><div class=\"a t\" data-slot=\"stamp\" data-fit=\"720\">오늘도 <em>한 편</em></div><div class=\"a s\" data-slot=\"sub\" data-fit=\"720\">꾸준히 올리는 사람이 이겨요</div></div>\n</div>",
  "defaults": {
    "words": "저장|공유|댓글|팔로우",
    "stamp": "오늘도 {한 편}",
    "sub": "꾸준히 올리는 사람이 이겨요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const WORDS=M.txt("words","저장|공유|댓글|팔로우").split("|").filter(Boolean), wrap=$("#rows"), R=[];
    for(let i=0;i<7;i++){const d=document.createElement("div"); d.className="a row"+(i===2?" hot":i%3===0?" fill":""); d.style.top=(110+i*250)+"px";
      let h=""; for(let n=0;n<12;n++) h+=`<span>${M.esc(WORDS[(n+i)%WORDS.length])}</span>`; d.innerHTML=h; wrap.appendChild(d); R.push(d);}
    const W=R.map(d=>{const s=d.querySelectorAll("span"); let w=0; for(let n=0;n<WORDS.length;n++) w+=s[n].getBoundingClientRect().width; return w;});
    M.render=t=>{
      // 띠 일곱 줄이 번갈아 좌우로 흐른다. 처음엔 빠르게 들어왔다가 느려진다.
      R.forEach((d,i)=>{const dir=i%2?1:-1, sp=150+i*22, burst=(1-out5(prog(t,0,1.1)))*900, x=((t*sp+burst+i*130)%W[i]); const inn=out5(prog(t,.05+i*.06,.5));
        d.style.transform=`translateX(${dir<0?-x:x-W[i]}px) skewX(${(1-inn)*-18*dir}deg)`; d.style.opacity=inn*(i===2?1:.9);});
      $("#rows").style.filter=`blur(${clamp(prog(t,2.2,.4))*5}px) brightness(${1-clamp(prog(t,2.2,.4))*.35})`;
      // 가운데 도장이 쿵 찍힌다
      const s=prog(t,2.4,.32), hit=clamp(1-Math.abs(t-2.72)/.12); $("#stamp").style.transform=`scale(${lerp(2.4,1,out5(s))}) rotate(${lerp(-14,-4,out5(s))+Math.sin(t*1.4)*.6}deg)`; $("#stamp").style.opacity=clamp(prog(t,2.4,.1));
      $("#rows").style.transform=`translate(${Math.sin(t*90)*hit*12}px,${Math.cos(t*70)*hit*12}px)`;                 // 찍히는 순간 뒤 띠가 살짝 흔들린다
    };
  }, "m12")
}
