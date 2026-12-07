// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"980\">멈추게 하는 <em>한 장면</em></div>\n<div class=\"ph\" id=\"ph\"><div class=\"a notch\"></div><div class=\"a\" id=\"feed\"></div>\n <svg class=\"a heart\" id=\"heart\" viewBox=\"0 0 100 100\"><path d=\"M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 20 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88Z\"/></svg>\n <div class=\"a hand\" id=\"hand\"></div></div>\n<div class=\"pill\" id=\"pill\"><span data-slot=\"pill\" data-fit=\"330\">좋아요</span> <span id=\"cnt\">1,204</span></div>\n</div>",
  "defaults": {
    "top": "멈추게 하는 {한 장면}",
    "cap": "오늘의 표현|Take it easy",
    "who": "@your.name",
    "pill": "좋아요"
  },
  "overrides": {
    "cap": "오늘의 표현|Take it easy"
  },
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring,count}=M;
    const CARDS=[["#FF7A59","#FFB36B","오늘 뭐\n올리지?","@daily.note"],["#3BC9A7","#B6F36A",M.txt("cap","오늘의 표현|Take it easy").replace("|","\n"),M.txt("who","@your.name")],["#7C6CFF","#FF8AD1","저장각\n꿀팁 3개","@tip.box"]];
    const feed=$("#feed"); CARDS.forEach((c,i)=>{const d=document.createElement("div"); d.className="a cardv"; d.style.top=(90+i*850)+"px"; d.style.background=`linear-gradient(160deg,${c[0]},${c[1]})`;
      d.innerHTML=`<div class="a cap">${M.esc(c[2]).replace("\n","<br>")}</div><div class="a who">${M.esc(c[3])}</div><div class="a side"><i></i><i></i><i></i></div>`; feed.appendChild(d);
    const ink=document.createElement("canvas").getContext("2d");
    for(const [key,value,base,weight] of [["cap",c[2],66,900],["who",c[3],30,600]]){
      ink.font=weight+" "+base+"px Pretendard";
      const longest=Math.max(1,...value.split("\n").map(line=>ink.measureText(line).width));
      d.querySelector("."+key).style.fontSize=Math.min(base,base*390/longest)+"px";
    }});
    const bits=[...Array(10)].map((_,i)=>{const b=document.createElement("div"); b.className="a bit"; b.style.background=i%2?"#FFD84A":"#FF3D6E"; $("#ph").appendChild(b); return b;});
    M.render=t=>{
      const a=out5(prog(t,.1,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*40}px)`;
      const p=spring(prog(t,.2,.9)); $("#ph").style.transform=`translateY(${(1-out(prog(t,.2,.5)))*300}px) scale(${lerp(.86,1,p)*.82})`; $("#ph").style.opacity=clamp(prog(t,.2,.15));
      // 피드가 한 장씩 휙 넘어간다 (두 번), 두 번째 카드에서 멈춤
      const s1=inout(prog(t,1.1,.38)), back1=0; const y=-850*s1; feed.style.transform=`translateY(${y}px)`; feed.style.filter=`blur(${Math.sin(s1*Math.PI)*7}px)`;
      // 두 번 톡톡 → 하트
      const taps=[2.15,2.42]; let h=0; taps.forEach(tt=>{h=Math.max(h,clamp(1-Math.abs(t-tt)/.11));});
      $("#hand").style.left="290px"; $("#hand").style.top="330px"; $("#hand").style.opacity=h*.9; $("#hand").style.transform=`scale(${1.2-h*.5})`;
      const hb=spring(prog(t,2.5,.7)), ho=prog(t,3.5,.35); $("#heart").style.transform=`scale(${lerp(0,1.25,hb)*(1+ho*.25)}) rotate(${lerp(-18,0,out(prog(t,2.5,.4)))}deg)`; $("#heart").style.opacity=clamp(prog(t,2.5,.08))*(1-ho);
      bits.forEach((b,i)=>{const k=out5(prog(t,2.55,.7)), ang=i/10*Math.PI*2, r=110+k*210; b.style.left=(290+Math.cos(ang)*r)+"px"; b.style.top=(330+Math.sin(ang)*r)+"px"; b.style.transform=`scale(${(1-k)*1.6})`; b.style.opacity=k>0&&k<1?1:0;});
      const pl=back(prog(t,2.9,.45)); $("#pill").style.transform=`scale(${pl})`; $("#pill").style.opacity=clamp(prog(t,2.9,.1));
      $("#cnt").textContent=count(1204,1987,out(prog(t,3.0,2.2)));
      $("#ph").style.filter=`brightness(${1+.06*Math.sin(t*2)})`;
    };
  }, "m05")
}
