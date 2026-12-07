// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"tws\" style=\"inset:0\"></div>\n<div class=\"lab\">REVIEW · 70</div>\n<div class=\"hd c\" id=\"hd\"><span data-slot=\"hd\" data-fit=\"900\">이번 주 받은 별점</span></div>\n<div class=\"num c\" id=\"num\"><span id=\"nv\" data-fit=\"900\">0.0</span></div>\n<div id=\"stars\" style=\"left:114px;top:0\"></div><div id=\"sps\" style=\"left:0;top:0\"></div>\n<div class=\"cnt c\" id=\"cnt\"><span data-slot=\"cnt\" data-fit=\"900\">후기 128개</span></div>\n<div class=\"rv\" id=\"v1\" style=\"top:1050px\"><div class=\"a av\" style=\"background:#FF7A59\"></div><div class=\"a nm\"><span data-slot=\"n1\" data-fit=\"420\">처음 온 손님</span></div><div class=\"a tx\" id=\"x1\" data-slot=\"r1\" data-fit=\"660\">또 오고 싶어요</div><div class=\"a cr\" id=\"c1\"></div><div class=\"a ms\"></div></div>\n<div class=\"rv\" id=\"v2\" style=\"top:1310px\"><div class=\"a av\" style=\"background:#6C8DF5\"></div><div class=\"a nm\"><span data-slot=\"n2\" data-fit=\"420\">단골 손님</span></div><div class=\"a tx\" id=\"x2\" data-slot=\"r2\" data-fit=\"660\">친구한테도 알려 줬어요</div><div class=\"a cr\" id=\"c2\"></div><div class=\"a ms\"></div></div>\n</div>",
  "defaults": {
    "hd": "이번 주 받은 별점",
    "sc": "4.9",
    "cnt": "후기 128개",
    "n1": "처음 온 손님",
    "r1": "또 오고 싶어요",
    "n2": "단골 손님",
    "r2": "친구한테도 알려 줬어요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    const SC=M.txt("sc","4.9"), NUM=parseFloat(SC), OK=isFinite(NUM)&&NUM>=0, DEC=OK?((SC.split(".")[1]||"").replace(/[^0-9].*$/,"").length):0;
    M.$("#nv").textContent=OK?NUM.toFixed(DEC):SC;          // 글자 크기 맞춤은 다 찬 숫자 기준으로
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 별 모양(둥근 모서리)
    const SP=(()=>{const p=[]; for(let i=0;i<10;i++){const a=(-90+i*36)*Math.PI/180, r=i%2?21:45; p.push((50+r*Math.cos(a)).toFixed(1)+","+(53+r*Math.sin(a)).toFixed(1));} return p.join(" ");})();
    const starSvg=(fill,stroke,sw)=>`<svg viewBox="0 0 100 100"><polygon points="${SP}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/></svg>`;
    const FR=[0,1,2,3,4].map(i=>OK?clamp(NUM-i):1), TOT=FR.reduce((a,b)=>a+b,0)||1, ST0=.95, GAP=.3;
    const stars=FR.map((f,i)=>{const d=document.createElement("div"); d.className="a st"; d.style.left=(i*174)+"px"; d.innerHTML=starSvg("rgba(255,255,255,.07)","#8A4A63",6)+`<div class="on">${starSvg("#FFC83D","#FFC83D",8)}</div>`; $("#stars").appendChild(d); return {d,on:d.querySelector(".on"),f};});
    const sps=[]; stars.forEach((s,i)=>{for(let j=0;j<6;j++){const b=document.createElement("div"); b.className="a sp"; $("#sps").appendChild(b); sps.push({b,i,a:(j*60+i*17)*Math.PI/180});}});
    const rnd=M.rand(70), tws=[...Array(16)].map(()=>{const b=document.createElement("div"); b.className="a tw"; const x=60+rnd()*960, y=260+rnd()*1380, s=.6+rnd()*1.4; b.style.left=x+"px"; b.style.top=y+"px"; $("#tws").appendChild(b); return {b,s,ph:rnd()*6.28};});
    // 후기 글자는 한 자씩 쳐진다(칸은 미리 잡아 두고 보이기만)
    const mk=id=>{const el=$(id); M.split(el); return [...el.children].filter(child=>child.nodeName==="SPAN");}, T1=mk("#x1"), T2=mk("#x2");
    $$(".ms").forEach(m=>{for(let i=0;i<5;i++){m.insertAdjacentHTML("beforeend",starSvg("#FFB300","#FFB300",8)); m.lastChild.style.left=(i*40)+"px";}});
    const type=(t,chs,car,tx,s,e)=>{const n=Math.round(clamp((t-s)/(e-s))*chs.length); chs.forEach((c,i)=>{c.style.opacity=i<n?1:0;});
      const last=n>0?chs[n-1]:null; car.style.left=(tx.offsetLeft+(last?last.offsetLeft+last.offsetWidth:0)+6)+"px"; car.style.opacity=(t>s-.2&&t<e+.5&&(t<e||Math.floor(t*5)%2===0))?1:0;};
    M.render=t=>{

      tws.forEach(o=>{o.b.style.opacity=.12+.3*(.5+.5*Math.sin(t*2.2+o.ph)); o.b.style.transform=`scale(${o.s})`;});
      const h=out5(prog(t,.1,.5)); $("#hd").style.opacity=h; $("#hd").style.transform=`translateY(${(1-h)*-30}px)`;
      // 별이 차례로 채워지며 통통 튀고 숫자가 같이 오른다
      let F=0, bump=0;
      stars.forEach((s,i)=>{const st=ST0+i*GAP, ap=back(prog(t,.3+i*.09,.4)), f=out(prog(t,st,.26)), b=spring(prog(t,st,.75)), on=t>=st&&s.f>0;
        F+=s.f*f; bump=Math.max(bump,Math.sin(clamp((t-st)/.3)*Math.PI)*(s.f>0?1:0));
        const wave=t>4.9?Math.max(0,Math.sin((t-4.9)*3.2-i*.55))*.07:0, idle=Math.sin(t*1.7+i)*2;
        s.d.style.opacity=clamp(prog(t,.3+i*.09,.12)); s.d.style.transform=`translateY(${on?-(1-b)*0+Math.sin(clamp((t-st)/.42)*Math.PI)*-46:0}px) rotate(${on?lerp(-22,0,out(prog(t,st,.5)))+idle:0}deg) scale(${ap*(on?lerp(.55,1,b):1)*(1+wave)})`;
        s.on.style.clipPath=`inset(0 ${(100-(8+84*s.f*f)).toFixed(2)}% 0 0)`; s.on.style.opacity=on?1:0;});
      sps.forEach(o=>{const st=ST0+o.i*GAP, k=out5(prog(t,st+.02,.55)), r=70+k*80, live=stars[o.i].f>0&&k>0&&k<1; o.b.style.left=(114+o.i*174+78+Math.cos(o.a)*r)+"px"; o.b.style.top=(748+82+Math.sin(o.a)*r)+"px"; o.b.style.transform=`scale(${(1-k)*1.5})`; o.b.style.opacity=live?1:0;});
      const nv=$("#nv"); nv.textContent=OK?(NUM*F/TOT).toFixed(DEC):SC;
      const na=out5(prog(t,.25,.5)), fin=Math.sin(clamp((t-(ST0+4*GAP+.3))/.4)*Math.PI);
      $("#num").style.opacity=na; $("#num").style.transform=`translateY(${(1-na)*50}px) scale(${1+.035*bump+.07*fin})`;
      const c=out5(prog(t,2.5,.45)); $("#cnt").style.opacity=.8*c; $("#cnt").style.transform=`translateY(${(1-c)*24}px)`;
      // 후기 카드 두 장
      [["#v1",2.75,-1.6],["#v2",3.95,1.4]].forEach(([s,st,rot],i)=>{const k=back(prog(t,st,.55)); $(s).style.opacity=clamp(prog(t,st,.15)); $(s).style.transform=`translate(${(1-k)*260}px,${Math.sin(t*1.3+i*2)*5}px) rotate(${lerp(rot*4,rot*.4,out(prog(t,st,.6)))}deg)`;
        $$(s+" .ms svg").forEach((m,j)=>{const q=back(prog(t,st+1.15+j*.06,.3)); m.style.transform=`scale(${q})`;});});
      type(t,T1,$("#c1"),$("#x1"),3.0,3.75); type(t,T2,$("#c2"),$("#x2"),4.2,5.05);
    };
  }, "m70")
}
