// PLAYZIP 로고 등장: 산호색 단추가 통통 떨어지고, 집이 그려지고, 글자가 톡톡 올라온 뒤 크림색이 번지며 넘어간다.
// 로고 원본: assets/intro/playzip.svg (제이스가 2026-12-30에 고른 크림색 바탕 + 산호색 재생 단추)
const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#FE5652', '#F2E7D5', '#F2B233', '#8DBF3A'];
export function playLogo(root, snd, done) {
  const box = document.createElement('div'); box.className = 'in-logo'; root.prepend(box);
  const anims = []; const timers = []; let gone = false; let paused = false;
  const go = (n, frames, duration, delay = 0, easing = 'ease-out') => { const a = n.animate(frames, { duration, delay, easing, fill: 'both' }); anims.push(a); if (paused) a.pause(); return a; };
  // 멈췄다 이어도 소리와 그림이 어긋나지 않게, 할 일도 애니메이션 시계로 잰다
  const at = (ms, fn) => { const a = go(box, [{ outlineColor: 'transparent' }, { outlineColor: 'transparent' }], ms); a.onfinish = () => { if (!gone) fn(); }; timers.push(a); };
  const run = (svg) => {
    const $ = (q) => svg.querySelector(q);
    go($('#disc'), [{ transform: 'scale(0)' }, { transform: 'scale(1.1, .93)', offset: .5 }, { transform: 'scale(.95, 1.05)', offset: .7 }, { transform: 'scale(1.02, .985)', offset: .86 }, { transform: 'scale(1)' }], 620, 80);
    at(120, () => snd('poof', { v: .7 }));
    const play = $('#play');
    go(play, [{ transform: 'translateY(-560px) scale(.9, 1.12)', opacity: 0, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: 'translateY(-420px) scale(.9, 1.12)', opacity: 1, offset: .12, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: 'scale(1.32, .66)', offset: .42 }, { transform: 'translateY(-74px) scale(.9, 1.12)', offset: .6, easing: 'ease-in' }, { transform: 'scale(1.15, .84)', offset: .77 }, { transform: 'scale(.95, 1.06)', offset: .88 }, { transform: 'scale(1)', opacity: 1 }], 860, 420);
    at(785, () => snd('thock', { v: .9 })); at(1085, () => snd('thock', { v: .5, rate: 1.25 }));
    svg.querySelectorAll('.ln').forEach((l, i) => { // 벽 → 지붕 순서로 그린다
      const L = l.getTotalLength(); const d = [1000, 1000, 1180][i]; l.style.strokeDasharray = `${L + 2} ${L + 80}`;
      go(l, i < 2 ? [{ strokeDashoffset: -L - 1 }, { strokeDashoffset: 0 }] : [{ strokeDashoffset: L + 1 }, { strokeDashoffset: 0 }], i < 2 ? 340 : 400, d, 'cubic-bezier(.4,0,.2,1)'); go(l, [{ opacity: 0 }, { opacity: 1 }], 1, d);
    });
    at(1010, () => snd('tick')); at(1190, () => snd('tick', { rate: 1.3 }));
    go($('#chimney'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.35)', offset: .55 }, { transform: 'scaleY(.9)', offset: .8 }, { transform: 'scaleY(1)' }], 380, 1500);
    [...$('#word').children].forEach((c, i) => {
      go(c, [{ transform: 'translateY(70px) scale(.2)', opacity: 0 }, { transform: 'translateY(-24px) scale(.92, 1.16)', opacity: 1, offset: .5 }, { transform: 'scale(1.16, .82)', offset: .72 }, { transform: 'scale(.97, 1.04)', offset: .87 }, { transform: 'scale(1)', opacity: 1 }], 480, 1480 + i * 65);
      at(1640 + i * 65, () => snd(`combo${i + 1}`, { v: .45 }));
    });
    at(2330, () => { snd('star3', { v: .8 }); burst(); });
    go(svg, [{ transform: 'scale(1)' }, { transform: 'scale(1.07, .94)', offset: .3 }, { transform: 'scale(.97, 1.035)', offset: .6 }, { transform: 'scale(1)' }], 520, 2300);
    at(3150, done);
  };
  const burst = () => { for (let i = 0; i < 18; i++) {
    const s = document.createElement('i'); box.append(s); const a = (i / 18) * Math.PI * 2 + Math.random() * .3; const r = 52 + Math.random() * 16; const w = 2 + Math.random() * 2.4;
    Object.assign(s.style, { width: `${w}%`, height: `${w}%`, background: COLORS[i % 4] });
    const p = (k) => `translate(-50%, -50%) translate(calc(var(--l) * ${(Math.cos(a) * r * k / 100).toFixed(3)}), calc(var(--l) * ${(Math.sin(a) * r * k / 100).toFixed(3)}))`;
    go(s, [{ transform: `${p(.8)} scale(0)` }, { transform: `${p(1)} scale(1)`, offset: .35 }, { transform: `${p(1.12)} scale(0)` }], 800, Math.random() * 90);
  } };
  fetch('assets/intro/playzip.svg').then((r) => { if (!r.ok) throw r; return r.text(); }).then((t) => {
    if (gone) return; const svg = document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true); if (svg.namespaceURI !== NS) throw 0; box.append(svg); run(svg);
  }).catch(() => { if (!gone) done(); });
  return {
    pause() { paused = true; anims.forEach((a) => a.playState === 'running' && a.pause()); },
    resume() { paused = false; anims.forEach((a) => a.playState === 'paused' && a.play()); },
    leave() { // 크림색이 화면을 가득 덮은 뒤 숲이 드러난다
      if (gone) return; gone = true; const w = document.createElement('div'); w.className = 'in-wipe'; root.append(w);
      w.animate([{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(.34)', opacity: 1, offset: .22 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: .62 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], { duration: 900, easing: 'ease-in-out', fill: 'both' }).onfinish = () => w.remove();
      setTimeout(() => box.remove(), 540);
    },
  };
}
