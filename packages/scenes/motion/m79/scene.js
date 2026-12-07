// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k c\" id=\"k\" data-slot=\"k\">손님 설문</div><div class=\"h c\" id=\"h\"><span data-slot=\"h\" data-fit=\"940\">다시 오겠다고 답한 손님</span></div>\n<div class=\"floor\" id=\"f0\" style=\"top:852px\"></div><div class=\"floor\" id=\"f1\" style=\"top:1152px\"></div>\n<div id=\"ppl\" style=\"left:0;top:0\"></div>\n<div class=\"c\" id=\"big\" data-w=\"940\"><span data-slot=\"pre\">10명 중</span> <em id=\"em\"><span id=\"n\">0</span><span data-slot=\"unit\">명</span></em></div>\n<div class=\"sub c\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"900\">한 번 온 손님이 <em>또</em> 와요</span></div>\n</div>",
  "defaults": {
    "k": "손님 설문",
    "h": "다시 오겠다고 답한 손님",
    "n": "7",
    "pre": "10명 중",
    "unit": "명",
    "sub": "한 번 온 손님이 {또} 와요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // 색칠할 사람 수: 적어 준 글자에서 숫자만 골라 0~10 으로 맞춘다
    let N=Math.round(parseFloat(String(M.txt("n","7")).replace(/[^0-9.]/g,""))); if(!(N>=0)) N=7; N=clamp(N,0,10);
    const ICON='<path d="M12 256V172a68 68 0 0 1 136 0V256Z"/><circle cx="80" cy="52" r="44"/>';
    const P=[...Array(10)].map((_,i)=>{const d=document.createElement("div"); d.className="a p"; d.style.left=(90+(i%5)*185)+"px"; d.style.top=(590+Math.floor(i/5)*300)+"px";
      d.innerHTML=`<svg viewBox="0 0 160 256" class="g">${ICON}</svg><svg viewBox="0 0 160 256" class="o">${ICON}</svg>`; $("#ppl").appendChild(d); return {d,o:d.querySelector(".o"),g:d.querySelector(".g")};});
    const T0=1.5, STEP=Math.min(.32,2.6/Math.max(N,1)), END=T0+N*STEP+.25, big=$("#big"), em=$("#em"), nEl=$("#n");
    big._full=big.innerHTML.replace('<span id="n">0</span>',N);
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-w]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), max=+el.dataset.w; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      $("#f0").style.transform=`scaleX(${out5(prog(t,.35,.5))})`; $("#f1").style.transform=`scaleX(${out5(prog(t,.45,.5))})`;
      let cnt=0; const after=clamp((t-END)/.5);
      P.forEach((p,i)=>{const t0=.45+i*.07, a=back(prog(t,t0,.45)), on=i<N, ci=T0+i*STEP, f=on?out(prog(t,ci,.34)):0, hop=on?Math.sin(clamp((t-ci)/.42)*Math.PI):0;
        if(on&&t>=ci+.1) cnt++;
        // 한 명씩 폴짝 뛰며 아래에서 위로 색이 찬다. 다 끝나면 색칠된 사람들만 살짝 들썩인다
        const wave=on?6*Math.sin(t*4.2-i*.7)*after:0;
        p.d.style.opacity=clamp(prog(t,t0,.12))*(on?1:lerp(1,.6,after));
        p.d.style.transform=`translateY(${(1-a)*70-hop*38-Math.max(0,wave)}px) scale(${1-.06*hop},${1+.1*hop})`;
        p.o.style.clipPath=`inset(${(1-f)*100}% 0 0 0)`;});
      // 큰 문구: 숫자가 한 명씩 올라가며 톡톡 튄다
      const ba=out5(prog(t,1.1,.45)), ls=T0+(cnt-1)*STEP+.1, pop=cnt>0?Math.sin(clamp((t-ls)/.26)*Math.PI):0, fin=Math.sin(clamp((t-END)/.5)*Math.PI);
      nEl.textContent=cnt; big.style.opacity=ba; big.style.transform=`translateY(${(1-ba)*50}px) scale(${1+.05*fin})`; em.style.transform=`scale(${1+.14*pop})`;
      const sa=out5(prog(t,END+.25,.5)); $("#sub").style.opacity=sa; $("#sub").style.transform=`translateY(${(1-sa)*36}px)`;
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m79")
}
