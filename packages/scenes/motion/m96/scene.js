// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"gr\"></div><div id=\"sh\"></div>\n<div class=\"c top\" id=\"top\"><span data-slot=\"top\" data-fit=\"900\">한 번 더 알려드려요</span></div>\n<svg class=\"ov\" viewBox=\"0 0 1080 1920\"><g stroke-linecap=\"round\"><line id=\"l1\" stroke=\"#10243A\" stroke-width=\"74\"/><line id=\"r1\" stroke=\"#10243A\" stroke-width=\"74\"/><line id=\"l2\" stroke=\"#FFF6E6\" stroke-width=\"52\"/><line id=\"r2\" stroke=\"#FFF6E6\" stroke-width=\"52\"/></g></svg>\n<div id=\"bear\">\n <div class=\"a ear\" style=\"left:52px\"></div><div class=\"a ear\" style=\"left:324px\"></div>\n <div class=\"a bd\"></div><div class=\"a foot\" style=\"left:64px\"></div><div class=\"a foot\" style=\"left:300px\"></div>\n <div class=\"a sct\" id=\"sct\"></div><div class=\"a sc\"></div>\n <div class=\"a hd\"></div><div class=\"a mz\"></div><div class=\"a ns\"></div>\n <svg class=\"a mo\" viewBox=\"0 0 100 70\"><path id=\"mo1\" d=\"M22 14 Q36 30 50 14 Q64 30 78 14\" fill=\"none\"/><path id=\"mo2\" d=\"M22 12 Q50 74 78 12 Z\" fill=\"#FF6B5E\"/></svg>\n <div class=\"a eye\" style=\"left:146px\"></div><div class=\"a eye\" style=\"left:322px\"></div>\n <svg class=\"a hp\" style=\"left:130px\" viewBox=\"0 0 64 50\"><path d=\"M8 40 Q32 0 56 40\"/></svg><svg class=\"a hp\" style=\"left:306px\" viewBox=\"0 0 64 50\"><path d=\"M8 40 Q32 0 56 40\"/></svg>\n <div class=\"a chk\" style=\"left:92px\"></div><div class=\"a chk\" style=\"left:350px\"></div>\n</div>\n<div id=\"tks\"></div>\n<div id=\"bd\">\n <div class=\"a face\" id=\"fa\"><div class=\"a chip\"><span data-slot=\"la\" data-fit=\"240\">질문</span></div><div class=\"a pin\"></div><div class=\"big\"><span data-slot=\"q\" data-fit=\"760\">주말에도<br><em>문 여나요?</em></span></div></div>\n <div class=\"a face\" id=\"fb\"><div class=\"a chip\"><span data-slot=\"lb\" data-fit=\"240\">대답</span></div><div class=\"a pin\"></div><div class=\"big\"><span data-slot=\"ans\" data-fit=\"760\">네! <em>매일</em><br>열어요</span></div></div>\n</div>\n<svg class=\"ov\" viewBox=\"0 0 1080 1920\"><g fill=\"#FFF6E6\" stroke=\"#10243A\" stroke-width=\"11\"><ellipse id=\"pl\" rx=\"46\" ry=\"40\"/><ellipse id=\"pr\" rx=\"46\" ry=\"40\"/></g></svg>\n</div>",
  "defaults": {
    "top": "한 번 더 알려드려요",
    "la": "질문",
    "q": "주말에도|{문 여나요?}",
    "lb": "대답",
    "ans": "네! {매일}|열어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const eyes=$$(".eye"), hps=$$(".hp");
    const tks=[...Array(12)].map((_,i)=>{const e=document.createElement("div"); e.className="a tk"; $("#tks").appendChild(e); return e;});
    const L=(q,x1,y1,x2,y2)=>{const l=$(q); l.setAttribute("x1",x1); l.setAttribute("y1",y1); l.setAttribute("x2",x2); l.setAttribute("y2",y2);};
    M.render=t=>{
      // 1) 팻말을 안고 쑥 올라온다 → 번쩍 든다
      const en=(1-spring(prog(t,.1,.8)))*980, lift=back(prog(t,.85,.5)), low=(1-lift)*850;
      // 2) 한 번 던져 뒤집는다
      const F=3.2, cr=Math.sin(prog(t,F-.22,.3)*Math.PI), toss=Math.sin(prog(t,F,.62)*Math.PI), fl=inout(prog(t,F+.04,.5)), ld=t-(F+.62), cat=ld>0?Math.exp(-ld*8)*Math.cos(ld*22):0;
      const lcr=Math.sin(prog(t,.65,.3)*Math.PI), idle=clamp(prog(t,1.5,.4)), bob=Math.sin(t*3)*8*idle;
      const by=en+bob+cr*34+lcr*30-cat*16;                                      // 곰 몸이 위아래로 움직이는 양
      $("#bear").style.transform=`translateY(${en+bob}px) scale(${1+(cr+lcr)*.05-cat*.03},${1-(cr+lcr)*.07+cat*.04})`;
      $("#sh").style.transform=`translateY(${en}px) scale(${1+cr*.05})`; $("#sct").style.transform=`rotate(${10+Math.sin(t*3.2)*7}deg)`;
      const tilt=Math.sin(t*2)*1.6*idle*(1-toss), bdy=en+low+bob*.6+cr*40+lcr*30-toss*150-cat*18, sx=Math.abs(Math.cos(fl*Math.PI));
      $("#bd").style.transform=`translateY(${bdy}px) rotate(${tilt+toss*(fl-.5)*-6}deg) scaleX(${Math.max(sx,.02)})`;
      $("#fa").style.opacity=fl<.5?1:0; $("#fb").style.opacity=fl<.5?0:1;
      // 팔과 손: 어깨에서 팻말 아래 모서리까지
      const py=884+en+low+bob*.6+cr*40+lcr*30-toss*70-cat*18, dx=Math.sin(tilt*Math.PI/180)*300, sy=1318+by, open=toss*26;
      L("#l1",378,sy,240-open,py+dx); L("#l2",378,sy,240-open,py+dx); L("#r1",702,sy,840+open,py-dx); L("#r2",702,sy,840+open,py-dx);
      $("#pl").setAttribute("cx",240-open); $("#pl").setAttribute("cy",py+dx); $("#pr").setAttribute("cx",840+open); $("#pr").setAttribute("cy",py-dx);
      // 표정: 뒤집은 뒤에는 웃는 눈
      const hap=clamp(prog(t,F+.5,.15)), bl=Math.max(Math.sin(prog(t,1.9,.16)*Math.PI),Math.sin(prog(t,2.7,.16)*Math.PI));
      eyes.forEach(e=>{e.style.opacity=hap<1?1:0; e.style.transform=`translateY(${-toss*8}px) scaleY(${(1-bl*.9)*(1-hap)})`;});
      hps.forEach(h=>{h.style.opacity=hap; h.style.transform=`scaleY(${lerp(.4,1,back(prog(t,F+.5,.3)))})`;});
      $("#mo1").style.opacity=hap<.5?1:0; $("#mo2").style.opacity=hap<.5?0:1;
      // 반짝 선: 번쩍 들었을 때, 뒤집어 받았을 때
      const ev=t>=F+.6?F+.6:1.2, k=out5(prog(t,ev,.6));
      tks.forEach((e,i)=>{const a=i/12*Math.PI*2+.26, rx=520+k*90, ry=350+k*80; e.style.opacity=t<ev?0:(1-k); e.style.transform=`translate(${Math.cos(a)*rx}px,${Math.sin(a)*ry}px) rotate(${a*180/Math.PI+90}deg) scaleY(${1-k*.6})`;});
      const a=out5(prog(t,1.25,.45)); $("#top").style.opacity=clamp(prog(t,1.25,.25)); $("#top").style.transform=`translateY(${(1-a)*30}px)`;
    };
  }, "m96")
}
