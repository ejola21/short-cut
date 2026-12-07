// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"beam\"></div><div id=\"floor\"></div><div id=\"sh\"></div>\n<div class=\"c tag\" id=\"tag\"><span><b style=\"font-weight:700\" data-slot=\"tag\" data-fit=\"560\">알려드려요</b></span></div>\n<div class=\"c t1\" id=\"t1\"><span data-slot=\"t1\" data-fit=\"940\">이번 주 토요일</span></div>\n<div class=\"c t2\" id=\"t2\"><span data-slot=\"t2\" data-fit=\"920\"><em>새 메뉴</em> 나와요!</span></div>\n<svg id=\"wv\" viewBox=\"0 0 1080 1920\"><path/><path/><path/><path/></svg>\n<div id=\"bits\"></div>\n<div class=\"note\" id=\"note\"><span data-slot=\"sub\" data-fit=\"330\">자세한 내용은<br>고정 댓글에서</span></div>\n<div id=\"ch\">\n <svg class=\"a\" id=\"tail\" style=\"left:0;top:0\" width=\"380\" height=\"420\" viewBox=\"0 0 380 420\"><g fill=\"none\" stroke-linecap=\"round\"><path d=\"M50 372 Q-52 366 -46 268 Q-40 206 4 216\" stroke=\"#1B1E4B\" stroke-width=\"58\"/><path d=\"M50 372 Q-52 366 -46 268 Q-40 206 4 216\" stroke=\"#3DD6B0\" stroke-width=\"38\"/></g></svg>\n <svg class=\"a\" style=\"left:0;top:-40px\" width=\"380\" height=\"200\" viewBox=\"0 0 380 200\"><g fill=\"#3DD6B0\" stroke=\"#1B1E4B\" stroke-width=\"10\" stroke-linejoin=\"round\"><polygon points=\"52,150 78,22 170,96\"/><polygon points=\"328,150 302,22 210,96\"/></g><g fill=\"#FF9E8F\"><polygon points=\"82,116 90,62 130,96\"/><polygon points=\"298,116 290,62 250,96\"/></g></svg>\n <div class=\"a body\"></div><div class=\"a belly\"></div>\n <div class=\"a chk\" style=\"left:112px\"></div><div class=\"a chk\" style=\"left:284px\"></div>\n <div class=\"a eye\" style=\"left:166px\"></div><div class=\"a eye\" style=\"left:266px\"></div>\n <svg class=\"a sq\" style=\"left:154px\" viewBox=\"0 0 60 60\"><path d=\"M12 10 L48 30 L12 50\"/></svg><svg class=\"a sq\" style=\"left:256px\" viewBox=\"0 0 60 60\"><path d=\"M48 10 L12 30 L48 50\"/></svg>\n <div class=\"a mo\" id=\"mo\"></div>\n</div>\n<svg id=\"mg\" viewBox=\"0 0 420 300\"><g stroke=\"#1B1E4B\" stroke-width=\"10\" stroke-linejoin=\"round\"><rect x=\"118\" y=\"186\" width=\"50\" height=\"100\" rx=\"18\" fill=\"#FFC21A\"/><path d=\"M66 112 L306 26 L306 274 L66 188 Z\" fill=\"#FF4B3A\"/><path d=\"M150 82 L196 65 L196 235 L150 218 Z\" fill=\"#FFF4DE\"/><rect x=\"24\" y=\"106\" width=\"52\" height=\"88\" rx=\"16\" fill=\"#FFC21A\"/><ellipse cx=\"312\" cy=\"150\" rx=\"36\" ry=\"132\" fill=\"#FFF4DE\"/><ellipse cx=\"316\" cy=\"150\" rx=\"14\" ry=\"74\" fill=\"#1B1E4B\" stroke=\"none\"/></g></svg>\n<svg id=\"arm\" viewBox=\"0 0 1080 1920\"><g stroke-linecap=\"round\"><line id=\"a1\" stroke=\"#1B1E4B\" stroke-width=\"64\"/><line id=\"a2\" stroke=\"#3DD6B0\" stroke-width=\"44\"/></g><circle id=\"paw\" r=\"30\" fill=\"#3DD6B0\" stroke=\"#1B1E4B\" stroke-width=\"10\"/></svg>\n</div>",
  "defaults": {
    "tag": "알려드려요",
    "t1": "이번 주 토요일",
    "t2": "{새 메뉴} 나와요!",
    "sub": "자세한 내용은|고정 댓글에서"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const S=[1.2,2.1,3.0,3.9,4.8], pulse=t=>S.reduce((m,s)=>t>=s?Math.max(m,Math.exp(-(t-s)*5)):m,0);
    const arcs=$$("#wv path"), eyes=$$(".eye"), sqs=$$(".sq"), rad=d=>d*Math.PI/180;
    const bits=[...Array(6)].map((_,i)=>{const e=document.createElement("div"); e.className="bit"; $("#bits").appendChild(e); return e;});
    M.render=t=>{
      const p=pulse(t), on=clamp(prog(t,1.2,.08));
      // 1) 캐릭터가 들어와 숨을 들이쉬고 확성기를 든다
      const ex=(1-out5(prog(t,.1,.55)))*-560, inh=inout(prog(t,.65,.45))*(1-on), hopk=Math.sin(prog(t,.1,.55)*Math.PI)*-60;
      $("#ch").style.transform=`translate(${ex}px,${hopk}px) rotate(${-inh*5+p*6}deg) scale(${1-inh*.05+p*.06},${1+inh*.09-p*.07})`;
      $("#sh").style.transform=`translateX(${ex}px) scale(${1+p*.06})`;
      $("#tail").style.transform=`rotate(${Math.sin(t*3.4)*7}deg)`; $("#tail").style.transformOrigin="50px 372px";
      eyes.forEach(e=>{e.style.opacity=on<1?1:0; e.style.transform=`scaleY(${1-Math.sin(prog(t,.45,.16)*Math.PI)*.9})`;});
      sqs.forEach(e=>{e.style.opacity=on; e.style.transform=`scale(${1+p*.2})`;});
      $("#mo").style.transform=`scale(${lerp(.3,1,on)*(1-inh*.4)+p*.22},${lerp(.14,.8,on)+p*.42})`;
      const ang=lerp(34,-50,back(prog(t,.72,.42)))-p*7, ox=425+ex, oy=1405-inh*26+hopk;
      $("#mg").style.transform=`translate(${ex}px,${-inh*26+hopk}px) rotate(${ang}deg) scale(${1+p*.13})`;
      const c=Math.cos(rad(ang)), s=Math.sin(rad(ang)), sx=440+ex, sy=1470+hopk;
      const gx=ox+113*c-90*s, gy=oy+113*s+90*c;
      ["#a1","#a2"].forEach(q=>{const l=$(q); l.setAttribute("x1",sx); l.setAttribute("y1",sy); l.setAttribute("x2",gx); l.setAttribute("y2",gy);});
      $("#paw").setAttribute("cx",gx); $("#paw").setAttribute("cy",gy);
      // 2) 외치면 소리 물결이 퍼진다
      const u=t-1.2; $("#beam").style.clipPath=`circle(${out(prog(t,1.2,.6))*1700}px at 632px 1159px)`; $("#beam").style.opacity=.75+p*.25;
      arcs.forEach((a,i)=>{const ph=((u*.9+i/4)%1+1)%1, born=u-ph/.9, r=lerp(80,292,ph), a0=rad(-50-26), a1=rad(-50+26);
        a.setAttribute("d",`M${632+r*Math.cos(a0)} ${1159+r*Math.sin(a0)} A${r} ${r} 0 0 1 ${632+r*Math.cos(a1)} ${1159+r*Math.sin(a1)}`);
        a.style.opacity=born>=0?Math.sin(ph*Math.PI):0; a.style.strokeWidth=lerp(22,10,ph);});
      bits.forEach((b,i)=>{const ph=((u*.7+i/6)%1+1)%1, born=u-ph/.7, a=rad(-50+(i%3-1)*24+(i>2?10:-8)), d=lerp(60,330,out(ph)); b.style.opacity=born>=0?clamp((1-ph)*2.5):0; b.style.transform=`translate(${d*Math.cos(a)}px,${d*Math.sin(a)}px) scale(${lerp(1,.4,ph)})`;});
      // 3) 공지 두 줄이 확성기에서 튀어나온다(나오기 전에는 모양을 바꾸지 않는다 — 글자 폭을 제대로 재려고)
      const fly=(q,st,cy,rot)=>{const e=$(q); if(t<st){e.style.opacity=0; e.style.transform="none"; return;} const k=back(prog(t,st,.5)); e.style.opacity=clamp(prog(t,st,.1));
        e.style.transform=`translate(${(1-k)*92}px,${(1-k)*(1159-cy)+Math.sin(t*2.4+cy)*5}px) rotate(${rot}deg) scale(${lerp(.08,1,k)+p*.035})`;};
      fly("#tag",1.34,378,-3); fly("#t1",1.5,514,-3); fly("#t2",1.95,690,-3);
      // 4) 쪽지
      const n=$("#note"); if(t<2.9){n.style.opacity=0; n.style.transform="none";} else {const k=back(prog(t,2.9,.5)); n.style.opacity=clamp(prog(t,2.9,.12)); n.style.transform=`translateX(${(1-k)*420}px) rotate(${lerp(14,4,k)+Math.sin(t*2)*1.2}deg)`;}
    };
  }, "m94")
}
