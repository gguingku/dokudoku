// 게임을 켤 때 나오는 인트로: PLAYZIP 로고 영상 → 낙엽에서 튀어나온 도토리가 말랑한 제목을 띄운다 → 톡 누르면 시작.
// 그림 다시 만들기: tools/intro/letters.py(글자·구름·잎 3D 렌더) → pack.py. 주소에 nointro=1을 붙이면 건너뛴다.
const D = 'assets/intro/';
const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const el = (cls, tag = 'div', parent) => { const e = document.createElement(tag); e.className = cls; parent?.append(e); return e; };
const pic = (name, parent, cls = '') => { const i = el(cls, 'img', parent); i.alt = ''; i.draggable = false; i.src = `${D}${name}.webp`; return i; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 제목 배치: [그림, 왼쪽%, 위%, 너비%] (제목 상자 100 × 82 기준). 뒤에 _b 그림이 있으면 눈을 깜빡인다
const TITLE = {
  ko: [['do1', 6, -8, 48, 1], ['ku1', 46, -4, 48, 1], ['do2', 8, 40, 48, 1], ['ku2', 48, 44, 48, 1]],
  en: [['D1', -1, 1, 43], ['o', 21, 0, 43], ['k', 41.5, 1, 43], ['u', 59, 0, 43], ['D', 2, 38, 43], ['o', 24, 37, 43], ['k', 44.5, 38, 43], ['u', 62, 37, 43]],
};
// 도토리 표정: [그림판, 칸]
const FACE = { smile: ['idle', 0], shut: ['idle', 3], happy: ['hop', 2], laugh: ['dance', 1] };
const setFace = (n, f) => { const [s, i] = FACE[f]; n.style.backgroundImage = `url(assets/acorn_guide/${s}.webp)`; n.style.backgroundPosition = `${(i % 3) * 50}% ${Math.floor(i / 3) * 100}%`; };
// 말랑한 착지: 납작 → 길쭉 → 잦아들기
const JELLY = [[1, 1], [1.24, .74], [.86, 1.17], [1.1, .91], [.955, 1.05], [1.02, .98], [1, 1]].map(([x, y]) => ({ transform: `scale(${x}, ${y})` }));
const jelly = (n, d = 850) => n.animate(JELLY, { duration: d, easing: 'ease-out', composite: 'add' });

export function playIntro({ lang, audio, bgm }) {
  return new Promise((finish) => {
    const root = document.getElementById('intro') || el('intro', 'div', document.body); root.id = 'intro'; root.className = 'intro';
    const running = []; const loop = (n, frames, duration, o = {}) => running.push(n.animate(frames, { duration, iterations: Infinity, easing: 'ease-in-out', ...o }));
    let stage = 'logo'; let over = false; let logoEnd;

    // ---- 장면 ----
    const scene = el('in-scene', 'div', root); pic('scene', scene, 'in-fill'); const plate = el('in-plate', 'div', scene); pic('scene', plate, 'in-bg'); el('in-haze', 'div', plate);
    const hero = el('in-hero', 'div', plate); const face = el('', 'i', hero); const face2 = el('', 'b', hero); setFace(face, 'laugh'); setFace(face2, 'happy');
    const pile = pic('pile', plate, 'in-pile'); el('in-dusk', 'div', scene); const air = el('', 'div', scene);
    const title = el('in-title', 'div', scene); const cloud = el('in-cloud', 'div', title); pic('cloud', cloud);
    const puffs = [['puff1', -14, 70, 50], ['puff2', 70, 74, 46], ['puff2', -12, -14, 32], ['puff1', 78, -22, 36]].map(([n, x, y, w]) => { const p = el('in-puff', 'div', title); Object.assign(p.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, aspectRatio: 1 }); pic(n, p); return p; });
    const letters = TITLE[lang].map(([n, x, y, w, blink]) => {
      const c = el('in-ch', 'div', title); Object.assign(c.style, { left: `${x}%`, top: `${y * 100 / 82}%`, width: `${w}%` });
      const s = el('', 'span', c); pic(n, s); if (blink) s.b = pic(`${n}_b`, s); return { c, s };
    });
    const tap = el('in-tap', 'div', scene); tap.textContent = lang === 'ko' ? '톡 눌러서 시작하기' : 'Tap to start';

    const snd = (...a) => { if (audio.ctx?.state === 'running' || window.AndroidHaptics) audio.sfx(...a); };
    const leaf = (x, y) => { const n = pic(`leaf${1 + Math.floor(Math.random() * 3)}`, air, 'in-leaf'); const w = Math.min(innerWidth, innerHeight * .6) * (.055 + Math.random() * .05); n.style.width = `${w}px`; n.style.left = `${x - w / 2}px`; n.style.top = `${y - w / 2}px`; return n; };
    const burst = () => {
      const r = pile.getBoundingClientRect(); const cx = r.left + r.width * .5; const cy = r.top + r.height * .25; const U = r.width;
      for (let i = 0; i < 26; i++) {
        const n = leaf(cx + (Math.random() - .5) * U * .5, cy); const vx = (Math.random() - .5) * U * 1.7; const up = U * (.45 + Math.random() * .95); const spin = (Math.random() - .5) * 900; const T = 1500 + Math.random() * 900;
        const f = []; for (let k = 0; k <= 12; k++) { const t = k / 12; f.push({ transform: `translate(${vx * (1 - (1 - t) ** 2)}px, ${-up * 4 * t * (1 - t) + U * .75 * t * t}px) rotate(${spin * t}deg) rotateY(${spin * t * .8}deg)`, opacity: t > .8 ? (1 - t) * 5 : 1 }); }
        n.animate(f, { duration: T, fill: 'both' }).onfinish = () => n.remove();
      }
    };
    const fall = () => { // 살랑살랑 떨어지는 잎
      const n = leaf(Math.random() * innerWidth, -40); const s = (Math.random() < .5 ? -1 : 1) * (30 + Math.random() * 40); const H = innerHeight + 90;
      n.animate([0, .25, .5, .75, 1].map((t, i) => ({ transform: `translate(${i % 2 ? s : -s * .4}px, ${H * t}px) rotate(${s * 6 * t}deg) rotateY(${s * 7 * t}deg)`, easing: 'ease-in-out' })), 7000 + Math.random() * 4000).onfinish = () => n.remove();
    };
    const float = () => { // 둥실둥실
      loop(title, [{ transform: 'translate(-50%, -50%)' }, { transform: 'translate(-50%, calc(-50% - var(--u) * 1.8))' }, { transform: 'translate(-50%, -50%)' }], 4200);
      loop(cloud.firstChild, [{ transform: 'scale(1)' }, { transform: 'scale(1.018, .985)' }, { transform: 'scale(1)' }], 3300);
      letters.forEach(({ c, s }, i) => {
        const d = 2700 + (i * 370) % 900; const a = i % 2 ? -1 : 1;
        loop(c, [{ transform: `translateY(0) rotate(${-1.6 * a}deg)` }, { transform: `translateY(calc(var(--u) * -2.1)) rotate(${1.8 * a}deg)` }, { transform: `translateY(0) rotate(${-1.6 * a}deg)` }], d, { delay: -i * 410 });
        loop(s, [{ transform: 'scale(1.03, .965)' }, { transform: 'scale(.975, 1.03)' }, { transform: 'scale(1.03, .965)' }], d, { delay: -i * 410 });
      });
      puffs.forEach((p, i) => loop(p, [{ transform: 'translateX(-4%)' }, { transform: 'translateX(5%) translateY(-3%)' }, { transform: 'translateX(-4%)' }], 5200 + i * 900));
      loop(face, [{ transform: 'scale(1.02, .975)' }, { transform: 'scale(.985, 1.02)' }, { transform: 'scale(1.02, .975)' }], 1900); loop(face2, [{ transform: 'scale(1.02, .975)' }, { transform: 'scale(.985, 1.02)' }, { transform: 'scale(1.02, .975)' }], 1900);
    };
    const live = async () => { // 눈 깜빡임, 가끔 한 글자씩 말랑
      while (!over) {
        await wait(1500 + Math.random() * 1300); if (over) return;
        const L = letters[Math.floor(Math.random() * letters.length)]; jelly(L.s, 900);
        const b = L.s.b; if (b) { b.style.opacity = 1; b.previousSibling.style.opacity = 0; setTimeout(() => { b.style.opacity = 0; b.previousSibling.style.opacity = 1; }, 170); }
        if (Math.random() < .5) { face2.style.opacity = face2.style.opacity === '1' ? 0 : 1; face.style.opacity = 1 - face2.style.opacity; jelly(hero, 800); }
        if (!document.hidden) fall();
      }
    };

    const showTitle = async () => {
      if (stage !== 'logo') return; stage = 'title'; root.classList.add('title');
      try { audio.ensureCtx(); if (bgm && (audio.ctx?.state === 'running' || window.AndroidHaptics)) audio.startBgmIfNeeded(); } catch { /* 소리 없이 계속 */ }
      if (REDUCED) { for (const n of [cloud, ...puffs, ...letters.map((l) => l.c), hero]) n.style.opacity = 1; tap.style.opacity = 1; stage = 'ready'; return; }
      plate.animate([{ scale: 1.1 }, { scale: 1 }], { duration: 2600, easing: 'cubic-bezier(.2,.7,.2,1)' });
      await wait(420); if (over) return;
      pile.animate([0, -1.4, 1.5, -1.6, 1.2, 0].map((r) => ({ transform: `rotate(${r}deg) scaleY(${1 + Math.abs(r) * .012})` })), { duration: 520 }); snd('tick'); snd('tick', { delay: .22, rate: 1.2 });
      await wait(520); if (over) return;
      // 뿅!
      burst(); snd('poof'); snd('giggle', { delay: .18 }); jelly(pile, 700); hero.style.opacity = 1;
      const y = (p, sx, sy, r = 0) => ({ transform: `translateY(${p}%) rotate(${r}deg) scale(${sx}, ${sy})` });
      hero.animate([{ ...y(42, .8, .7), easing: 'cubic-bezier(.15,.75,.45,1)' }, { ...y(-34, .93, 1.1, -7), offset: .36, easing: 'ease-in-out' }, { ...y(-32, 1, 1, 6), offset: .5, easing: 'cubic-bezier(.6,0,.9,.6)' }, { ...y(4, .95, 1.07), offset: .74, easing: 'ease-out' }, { ...y(9, 1.2, .76), offset: .81 }, { ...y(-5, .93, 1.08), offset: .89 }, { ...y(0, 1, 1), offset: 1 }], { duration: 1500, fill: 'both' });
      setTimeout(() => { if (!over) { jelly(pile, 600); snd('thock'); } }, 1130);
      await wait(200); if (over) return;
      const pop = (n, d, from) => { n.style.opacity = 1; return n.animate([{ transform: from, opacity: 0 }, { transform: 'scale(1.09)', opacity: 1, offset: .55 }, { transform: 'scale(.97)', offset: .78 }, { transform: 'scale(1)', opacity: 1 }], { duration: d, easing: 'ease-out' }); };
      pop(cloud, 700, 'translateY(60%) scale(.15)');
      const gap = letters.length > 4 ? 95 : 190;
      await wait(260);
      for (let i = 0; i < letters.length; i++) {
        if (over) return; const { c, s } = letters[i]; c.style.opacity = 1;
        c.animate([{ transform: 'translateY(170%) scale(.2) rotate(-25deg)', opacity: 0, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'translateY(-26%) scale(.95, 1.12) rotate(6deg)', opacity: 1, offset: .6, easing: 'ease-in' }, { transform: 'none', opacity: 1 }], { duration: 480 });
        setTimeout(() => { if (!over) { jelly(s, 1000); snd(`combo${Math.min(i + 1, 8)}`, { v: .7 }); } }, 460);
        await wait(gap);
      }
      puffs.forEach((p, i) => pop(p, 600 + i * 90, 'scale(.2)'));
      await wait(620); if (over) return;
      stage = 'ready'; root.classList.add('ready'); float(); live();
    };
    const start = () => {
      if (over || (stage !== 'ready' && stage !== 'title')) return; over = true; document.removeEventListener('visibilitychange', vis);
      try { audio.ensureCtx(); audio.sfx('reveal', { v: .8 }); } catch { /* 소리 없이 계속 */ }
      if (!REDUCED) letters.forEach(({ s }, i) => setTimeout(() => jelly(s, 500), i * 25));
      setTimeout(() => { // 말랑임이 끝날 즈음 뒤에서 게임을 펼치고 걷어 낸다
        try { finish(); } finally { requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('bye'))); setTimeout(() => { running.forEach((a) => a.cancel()); root.remove(); }, 700); }
      }, REDUCED ? 0 : 260);
    };

    // ---- 로고 영상. 못 틀면 바로 제목으로 ----
    const v = el('in-logo', 'video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disablePictureInPicture = true;
    const vis = () => { if (stage === 'logo') { if (document.hidden) v.pause(); else v.play().catch(() => {}); } };
    logoEnd = () => { if (stage !== 'logo') return; clearTimeout(guard); showTitle(); setTimeout(() => { v.pause(); v.remove(); }, 320); };
    let guard = setTimeout(logoEnd, 5500);
    if (REDUCED) setTimeout(logoEnd, 0);
    else {
      const mp4 = v.canPlayType('video/mp4; codecs="avc1.4D401F, mp4a.40.2"'); v.src = `${D}playzip.${mp4 ? 'mp4' : 'webm'}`; root.prepend(v);
      v.addEventListener('ended', logoEnd); v.addEventListener('error', logoEnd); v.volume = .8; v.muted = !audio.enabled;
      v.play().catch(() => { if (stage !== 'logo') return; v.muted = true; v.play().catch(logoEnd); }); // 브라우저가 소리를 막으면 소리 없이
      document.addEventListener('visibilitychange', vis);
    }
    root.addEventListener('click', () => (stage === 'logo' ? logoEnd() : start()));
    // 뒤로 가기: 로고는 건너뛰고, 제목에서는 원래대로 '한 번 더 누르면 나가요'
    window.__doku = { closeTopLayer: () => { if (stage !== 'logo') return false; logoEnd(); return true; } };
  });
}
