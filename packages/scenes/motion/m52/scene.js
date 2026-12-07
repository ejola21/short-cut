// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"ph\"><img id=\"im\"></div><div id=\"s1\"></div><div id=\"s2\"></div>\n<div class=\"mh\" id=\"mh\"><span id=\"mhi\" data-slot=\"mh\">월간 일상</span></div>\n<div id=\"rule\"></div><div class=\"no\" id=\"no\" data-slot=\"no\" data-fit-spacing=\".3\" data-fit=\"940\">봄호 · 일곱 번째 이야기</div>\n<div id=\"st\"><span data-slot=\"st\" data-fit=\"180\">이번 호<br>추천</span></div>\n<div id=\"arts\"><div class=\"bd\" id=\"bd\"><span data-slot=\"bd\" data-fit=\"400\">특집</span></div><div class=\"a1\" id=\"a1\"></div>\n <div class=\"sm\" id=\"a2\"><i></i><span data-slot=\"a2\" data-fit=\"900\">하루 10분, 아침이 달라지는 법</span></div><div class=\"sm\" id=\"a3\"><i></i><span data-slot=\"a3\" data-fit=\"900\">지금 바로 써먹는 정리법 일곱 가지</span></div></div>\n<div id=\"bar\"><div></div></div>\n</div>",
  "defaults": {
    "mh": "월간 일상",
    "no": "봄호 · 일곱 번째 이야기",
    "st": "이번 호|추천",
    "bd": "특집",
    "a1": "작게 시작한|사람들의 {비밀}",
    "a2": "하루 10분, 아침이 달라지는 법",
    "a3": "지금 바로 써먹는 정리법 일곱 가지"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 제호는 명조 글꼴이 다 불려 온 뒤에 폭을 재야 맞는다(먼저 재면 다른 글꼴 폭으로 재서 넘친다) → 사진과 글꼴이 모두 준비되면 폭을 맞추고 시작
    const mhi=$("#mhi"), fitMh=()=>{let fs=236,k=0; mhi.style.fontSize=fs+"px"; while(mhi.offsetWidth>950&&k++<70){fs*=.95; mhi.style.fontSize=fs+"px";}};
    M.defer(); {const im=$("#im"); Promise.all([new Promise(r=>{im.onload=im.onerror=r; im.src="/scenes/_media/photos/027.jpg";}), document.fonts.load('900 236px "Noto Serif KR"',mhi.textContent).catch(()=>{})]).then(()=>{fitMh(); M.finish(); M.render(M.time||0);});}
    // 큰 기사 제목: 줄마다 따로 올라오게 나눠 넣고, 가장 긴 줄이 넘치면 글자를 줄인다
    const a1=$("#a1"); a1.innerHTML=M.txt("a1","작게 시작한|사람들의 {비밀}").split("|").map(l=>`<div class="ln"><span>${M.fmt(l)}</span></div>`).join("");
    const lns=$$("#a1 .ln span"); {let fs=128,k=0; while(Math.max(...lns.map(s=>s.offsetWidth))>950&&k++<60){fs*=.95; a1.style.fontSize=fs+"px";}}
    const chs=M.split(mhi), sms=[$("#a2"),$("#a3")];
    M.render=t=>{ M.time=t;
      // 사진은 처음부터 끝까지 천천히 다가온다
      $("#ph").style.transform=`scale(${lerp(1,1.17,t/6)})`; $("#ph").style.opacity=lerp(.25,1,out(prog(t,0,.5)));
      // 제호: 글자가 하나씩 위에서 내려앉는다
      chs.forEach((c,i)=>{const k=out5(prog(t,.2+i*.1,.55)); c.style.transform=`translateY(${(1-k)*-90}px) scale(${lerp(1.25,1,k)})`; c.style.opacity=clamp(prog(t,.2+i*.1,.2));});
      $("#rule").style.transform=`scaleX(${inout(prog(t,.85,.55))})`;
      const n=out5(prog(t,1.1,.45)); $("#no").style.opacity=n; $("#no").style.letterSpacing=lerp(.3,.12,n)+"em";
      // 기사 제목들이 아래에서 차례로 얹힌다
      const b=back(prog(t,1.5,.35)); $("#bd").style.transform=`rotate(${lerp(-14,-4,b)}deg) scale(${lerp(1.7,1,out5(prog(t,1.5,.3)))})`; $("#bd").style.opacity=clamp(prog(t,1.5,.08));
      lns.forEach((s,i)=>{const k=out5(prog(t,1.8+i*.3,.55)); s.style.transform=`translateY(${(1-k)*110}%) skewY(${(1-k)*5}deg)`;});
      const L=1.8+lns.length*.3+.3;
      sms.forEach((s,i)=>{const k=out5(prog(t,L+i*.42,.45)); s.style.opacity=k; s.style.transform=`translateX(${(1-k)*-50}px)`; s.firstElementChild.style.transform=`scaleY(${back(prog(t,L+i*.42+.1,.35))*(1+.1*Math.sin(t*3+i*2))})`;});
      // 동그란 딱지와 막대 무늬
      const s=spring(prog(t,L+.95,.7)); $("#st").style.transform=`scale(${s}) rotate(${lerp(-30,12,out(prog(t,L+.95,.5)))+Math.sin(t*2.1)*3}deg)`; $("#st").style.opacity=clamp(prog(t,L+.95,.08));
      $("#bar").style.opacity=out(prog(t,L+1.1,.4));
    };
  }, "m52")
}
