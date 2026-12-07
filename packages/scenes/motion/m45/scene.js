// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"rays\"></div>\n<div id=\"txt\"><div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"900\">오늘의 칭찬</div><div class=\"t1\" id=\"t1\" data-slot=\"t1\" data-fit=\"930\">참 <em>잘했어요</em>!</div><div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"800\">어제보다 한 걸음 더</div></div>\n<div class=\"tw\" id=\"w1\" style=\"left:110px;top:800px\"></div><div class=\"tw\" id=\"w2\" style=\"left:985px;top:270px\"></div><div class=\"tw\" id=\"w3\" style=\"left:90px;top:330px\"></div>\n<div id=\"head\"><div class=\"a face\"></div><div class=\"a hat\"></div><div class=\"a brim\"></div><div class=\"a pom\" id=\"pom\"></div>\n <div class=\"a chk\" style=\"left:54px\"></div><div class=\"a chk\" style=\"left:350px\"></div>\n <div class=\"a eye\" style=\"left:138px\"></div><div class=\"a eye\" style=\"left:292px\"></div>\n <svg class=\"a arc\" style=\"left:125px\" viewBox=\"0 0 76 52\"><path d=\"M8 44 Q38 -8 68 44\"/></svg><svg class=\"a arc\" style=\"left:279px\" viewBox=\"0 0 76 52\"><path d=\"M8 44 Q38 -8 68 44\"/></svg>\n <div class=\"a mouth\" id=\"mo\"></div></div>\n<div id=\"th\"><div class=\"a arm\"></div><div class=\"a thumb\" id=\"tb\"></div><div class=\"a fist\"></div><div class=\"a cuff\"></div></div>\n<div class=\"sp\"></div><div class=\"sp\"></div><div class=\"sp\"></div><div class=\"sp\"></div><div class=\"sp\"></div>\n<div id=\"ledge\"></div><div id=\"lh\"></div>\n<svg class=\"st\" style=\"left:275px\" viewBox=\"0 0 100 100\"><polygon points=\"50,5 61,38 96,38 68,58 79,92 50,72 21,92 32,58 4,38 39,38\"/></svg><svg class=\"st\" style=\"left:475px\" viewBox=\"0 0 100 100\"><polygon points=\"50,5 61,38 96,38 68,58 79,92 50,72 21,92 32,58 4,38 39,38\"/></svg><svg class=\"st\" style=\"left:675px\" viewBox=\"0 0 100 100\"><polygon points=\"50,5 61,38 96,38 68,58 79,92 50,72 21,92 32,58 4,38 39,38\"/></svg>\n</div>",
  "defaults": {
    "top": "오늘의 칭찬",
    "t1": "참 {잘했어요}!",
    "sub": "어제보다 한 걸음 더"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const eyes=$$(".eye"), arcs=$$(".arc"), sts=$$(".st"), sps=$$(".sp"), tws=$$(".tw");
    M.render=t=>{
      // 1) 난간 뒤에서 얼굴이 통 튀어나온다
      const up=spring(prog(t,.25,.9)), upY=(1-out(prog(t,.25,.4)))*600, happy=clamp(prog(t,1.95,.18));
      const bob=Math.sin(t*3.1)*7*clamp(prog(t,1.1,.4)), nod=Math.sin(clamp(prog(t,2.0,.45))*Math.PI)*-34;
      $("#head").style.transform=`translateY(${upY+bob+nod}px) rotate(${happy*5+Math.sin(t*2.2)*1.6}deg) scale(${lerp(.84,1,up)},${lerp(1.22,1,up)})`;
      $("#pom").style.transform=`translate(${Math.sin(t*3.1+1)*5}px,${(1-up)*-30}px)`;
      const grab=back(prog(t,.55,.35)); $("#lh").style.transform=`scale(${grab})`;
      // 두리번 → 웃는 눈
      const look=Math.sin(clamp(prog(t,.95,.85))*Math.PI*2)*16;
      eyes.forEach(e=>{e.style.transform=`translateX(${look}px) scaleY(${1-happy})`; e.style.opacity=happy<1?1:0;});
      arcs.forEach(a=>{a.style.opacity=happy; a.style.transform=`scaleY(${lerp(.4,1,back(prog(t,1.95,.3)))+Math.sin(t*6)*.04})`;});
      $("#mo").style.transform=`scale(${lerp(.42,1,back(prog(t,1.95,.3)))},${lerp(.3,1,happy)+Math.sin(t*6)*.05*happy})`;
      // 2) 주먹이 올라오고 엄지가 척
      const rise=spring(prog(t,1.25,.7)), flip=back(prog(t,1.85,.32)), wig=Math.sin(t*5)*3.5*clamp(prog(t,2.4,.3)), pump=Math.sin(clamp(prog(t,1.85,.4))*Math.PI)*-40;
      $("#th").style.transform=`translateY(${(1-rise)*470+pump}px) rotate(${wig}deg)`;
      $("#tb").style.transform=`rotate(${lerp(92,0,flip)}deg)`;
      sps.forEach((s,i)=>{const k=out5(prog(t,1.95,.55)), a=-64+i*32; s.style.transform=`rotate(${a}deg) translateY(${-70-k*110}px) scaleY(${1-k})`; s.style.opacity=k>0&&k<1?1:0;});
      const rz=clamp(prog(t,1.95,.5)); $("#rays").style.opacity=rz; $("#rays").style.transform=`rotate(${t*9}deg) scale(${lerp(.6,1,out5(prog(t,1.95,.6)))})`;
      // 3) 칭찬 문구
      const a=clamp(prog(t,.7,.25)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-out5(prog(t,.7,.45)))*30}px)`;
      const b=back(prog(t,2.25,.45)), pulse=Math.sin(clamp(prog(t,4.3,.4))*Math.PI)*.05; $("#t1").style.transform=`scale(${lerp(.3,1,b)+pulse}) rotate(${lerp(-10,-3,out(prog(t,2.25,.5)))}deg)`; $("#t1").style.opacity=clamp(prog(t,2.25,.1));
      const c=back(prog(t,2.85,.45)); $("#sub").style.transform=`translateX(${(1-c)*260}px) rotate(${lerp(8,2,c)}deg)`; $("#sub").style.opacity=clamp(prog(t,2.85,.12));
      tws.forEach((w,i)=>{const k=back(prog(t,2.5+i*.2,.4)); w.style.transform=`scale(${k*(.8+.3*Math.sin(t*4+i*2))}) rotate(${t*50+i*30}deg)`; w.style.opacity=clamp(prog(t,2.5+i*.2,.1));});
      // 4) 난간에 별 세 개
      sts.forEach((s,i)=>{const k=spring(prog(t,3.3+i*.3,.6)); s.style.transform=`scale(${k}) rotate(${lerp(-40,0,out(prog(t,3.3+i*.3,.4)))+Math.sin(t*2.6+i)*4}deg)`; s.style.opacity=clamp(prog(t,3.3+i*.3,.08));});
    };
  }, "m45")
}
