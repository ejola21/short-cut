// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"spot\" id=\"spot\"></div>\n<div class=\"pf\" id=\"pf1\" style=\"left:20px\"></div><div class=\"pf\" id=\"pf2\" style=\"right:20px\"></div><div id=\"dust\"></div>\n<div id=\"roll-window\"><div id=\"roll\"><div class=\"a sb\"><span data-slot=\"sub\" data-fit=\"860\">올 한 해를 돌아보며</span></div><div class=\"a hd\"><span data-slot=\"hd\" data-fit=\"900\">고마운 분들</span></div><div class=\"a orn\"></div>\n <div class=\"a nm\" style=\"top:690px\"><span data-slot=\"n1\" data-fit=\"900\">늘 찾아 주신 단골분들</span></div><div class=\"a nm\" style=\"top:824px\"><span data-slot=\"n2\" data-fit=\"900\">첫날부터 함께한 동료들</span></div><div class=\"a nm\" style=\"top:958px\"><span data-slot=\"n3\" data-fit=\"900\">묵묵히 도와준 가족</span></div>\n <div class=\"a nm\" style=\"top:1092px\"><span data-slot=\"n4\" data-fit=\"900\">댓글로 응원해 준 분들</span></div><div class=\"a nm\" style=\"top:1226px\"><span data-slot=\"n5\" data-fit=\"900\">그리고 지금 보고 있는 당신</span></div></div></div>\n<div class=\"fd t\"></div><div class=\"fd b\"></div><div class=\"k\">END CREDITS · 66</div>\n<svg class=\"heart\" id=\"heart\" viewBox=\"0 0 100 100\"><path d=\"M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 20 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88Z\"/></svg>\n<div class=\"last\" id=\"last\"><span data-slot=\"last\" data-fit-spacing=\"11.04px\" data-fit=\"900\">모두 <em>고맙습니다</em></span></div>\n</div>",
  "defaults": {
    "sub": "올 한 해를 돌아보며",
    "hd": "고마운 분들",
    "n1": "늘 찾아 주신 단골분들",
    "n2": "첫날부터 함께한 동료들",
    "n3": "묵묵히 도와준 가족",
    "n4": "댓글로 응원해 준 분들",
    "n5": "그리고 지금 보고 있는 당신",
    "last": "모두 {고맙습니다}"
  },
  "overrides": {},
  "seconds": 7
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const nms=$$(".nm"), rnd=M.rand(66);
    const dust=[...Array(26)].map(()=>{const d=document.createElement("div"); d.className="a du"; $("#dust").appendChild(d); return {el:d,x:70+rnd()*940,y:rnd()*2000,sp:14+rnd()*40,ph:rnd()*6,s:.5+rnd()*1.3,o:.12+rnd()*.3};});
    const STOP=4.5, D=1260;
    M.render=t=>{ M.time=t;
      // 명단이 아래에서 위로 천천히 올라오다 가운데에서 멈춘다
      const x=prog(t,0,STOP), off=D*Math.pow(1-x,1.75);
      $("#roll").style.transform=`translateY(${off}px)`;
      nms.forEach((n,i)=>{const glow=Math.sin(clamp((t-STOP-.05-i*.13)/.5)*Math.PI); n.style.opacity=lerp(.82,1,clamp(prog(t,STOP-.3,.5)))+0; n.style.transform=`scale(${1+.045*glow})`; n.style.color=glow>.3?"#FFE2CF":"#F4EFE4";});
      $("#pf1").style.transform=$("#pf2").style.transform=`translateY(${((off*.7-t*16)%96+96)%96}px)`;
      dust.forEach(p=>{const y=((p.y-t*p.sp-(D-off)*.12)%2000+2000)%2000-40; p.el.style.left=(p.x+Math.sin(t*.7+p.ph)*26)+"px"; p.el.style.top=y+"px"; p.el.style.transform=`scale(${p.s})`; p.el.style.opacity=p.o*(.6+.4*Math.sin(t*2.2+p.ph*3));});
      $("#spot").style.opacity=.75+.25*Math.sin(t*1.3);
      // 멈춘 뒤: 하트가 톡, 마지막 인사
      const h=spring(prog(t,STOP+.45,.8)), beat=Math.max(0,Math.sin((t-STOP-1.2)*Math.PI*1.6))**6*clamp(prog(t,STOP+1.2,.2));
      $("#heart").style.opacity=clamp(prog(t,STOP+.45,.08)); $("#heart").style.transform=`scale(${h*(1+.18*beat)})`;
      const l=out5(prog(t,STOP+.7,.7)); $("#last").style.opacity=l; $("#last").style.transform=`translateY(${(1-l)*46}px) scale(${lerp(.94,1,l)})`; $("#last").style.letterSpacing=lerp(.12,-.02,l)+"em";
    };
  }, "m66")
}
