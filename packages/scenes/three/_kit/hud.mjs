// All values and fades come from seek(t); no clock or mutable animation state.
export function counterValue(t, keys) {
  if (t <= keys[0][0]) return keys[0][1]
  if (t >= keys.at(-1)[0]) return keys.at(-1)[1]
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [a, va] = keys[i - 1], [b, vb] = keys[i]
      return Math.exp(Math.log(va) + (Math.log(vb) - Math.log(va)) * (t - a) / (b - a))
    }
  }
}

export function paintCounter(element, value, unit) {
  element.textContent = Math.round(value).toLocaleString('ko-KR')
  const suffix = document.createElement('small')
  suffix.textContent = unit
  element.append(suffix)
}

export function paintCenterText(element, text, opacity = 1) {
  element.textContent = text.replace(/<br\s*\/?>/gu, '\n')
  element.style.whiteSpace = 'pre-line'
  element.style.opacity = opacity
}

export function paintCaption(element, t, lines) {
  const line = lines.find(([start, end]) => t >= start && t < end)
  const clamp = (x) => Math.max(0, Math.min(1, x))
  paintCenterText(element, line?.[2] ?? '', line
    ? Math.min(clamp((t - line[0]) / 0.12), clamp((line[1] - t) / 0.12)) : 0)
}

// 전체 영상 시각을 쓰므로 항목 경계에서도 같은 숫자와 문구가 이어진다.
export function timelineValue(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [a, va] = keys[i - 1], [b, vb] = keys[i];
      return va + (vb - va) * (t - a) / (b - a);
    }
  }
  return keys.at(-1)[1];
}

export function textAt(t, cues = []) {
  return cues.findLast(cue => cue.t <= t)?.text ?? '';
}

export function hudAt(t, start, params) {
  const time = t + start;
  return { value: params.counter ? timelineValue(time, params.counter.values) : null,
    caption: textAt(time, params.captions), center: textAt(time, params.center) };
}

export function createHud(stage, params, start) {
  const overlay = document.createElement('div');
  Object.assign(overlay.style, { position: 'absolute', inset: '0', pointerEvents: 'none', color: '#fff',
    fontFamily: 'Pretendard, sans-serif', textShadow: '0 3px 18px #000, 0 0 5px #000' });
  const label = document.createElement('div'), value = document.createElement('div');
  const caption = document.createElement('div'), center = document.createElement('div');
  Object.assign(label.style, { position: 'absolute', top: '300px', left: '72px', fontSize: '30px', fontWeight: '600' });
  Object.assign(value.style, { position: 'absolute', top: '350px', left: '72px', fontSize: '104px', fontWeight: '800', fontVariantNumeric: 'tabular-nums' });
  for (const element of [caption, center]) Object.assign(element.style, { position: 'absolute', left: '50px', width: '980px',
    textAlign: 'center', lineHeight: '1.32', fontWeight: '700', overflowWrap: 'break-word' });
  Object.assign(caption.style, { top: '1150px', fontSize: '58px', background: '#000', padding: '12px 16px', borderRadius: '12px' });
  Object.assign(center.style, { top: '720px', fontSize: '76px' });
  label.textContent = params.counter?.label ?? '';
  overlay.append(label, value, caption, center); stage.append(overlay);
  return { seek(t) {
    const state = hudAt(t, start, params);
    value.hidden = state.value === null;
    if (state.value !== null) {
      paintCounter(value, state.value, params.counter.unit);
      Object.assign(value.lastElementChild.style, { fontSize: '44px', marginLeft: '8px' });
    }
    caption.hidden = !state.caption;
    paintCenterText(caption, state.caption); paintCenterText(center, state.center);
  } };
}
