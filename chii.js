// 치이카와 마을 친구들. 그림은 가족보드와 같이 AniList(공개 서비스)에서 불러오고, 여기에 저장하지 않는다.
const CHII_URL = "https://s4.anilist.co/file/anilistcdn/character/large/";
const CHII = [
  ["치이카와", "b288497-SwvcX32INEHD.png", ["와~! 기록했어?", "으엥… 아껴 보자!"]],
  ["하치와레", "b288498-OdHiY9TX3Qpm.png", ["같이 힘내자!", "괜찮아, 어떻게든 될 거야!"]],
  ["우사기", "b288499-BR8llXagiDBS.png", ["야하! 우라우라!", "푸이~!"]],
  ["모몽가", "b288500-5e0XSZz0W97a.png", ["모몽~! 칭찬해 줘!", "사 줘~ 아니, 참아!"]],
  ["라코", "b288503-nBgwdHdBixfG.png", ["차근차근 하면 돼.", "무리하지 마."]],
  ["쿠리만쥬", "b288502-aepNSDaAQQev.png", ["하~ 잘했다.", "간식은 조금만…"]],
  ["시사", "b320258-nu08J3r0IZ21.png", ["어서 와~", "시사~!"]],
  // 아래 셋은 위험할 때만 나타난다.
  ["포셰트 갑옷씨", "b288501-1HKeRw1U4PWB.png", []],
  ["노동 갑옷씨", "b288507-lZEhW71MnC1u.png", []],
  ["라멘 갑옷씨", "b288508-TIwVO7FlM5qA.png", []]
];
const FRIENDS = 7;

// 그림 가장자리가 한 가지 색이면 바깥에서부터 지워 캐릭터만 남긴다. (가족보드의 방식)
const CUT = {};
function cutBackground(src){
  return CUT[src] || (CUT[src] = new Promise(resolve => {
    const o = new Image();
    o.crossOrigin = "anonymous";
    o.onerror = () => resolve(null);
    o.onload = () => {
      try {
        const W = o.naturalWidth, H = o.naturalHeight, N = W * H, c = document.createElement("canvas");
        c.width = W; c.height = H;
        const x = c.getContext("2d");
        x.drawImage(o, 0, 0);
        const d = x.getImageData(0, 0, W, H), p = d.data, edge = [];
        for (let i = 0; i < W; i++) edge.push(i, (H-1)*W + i);
        for (let j = 0; j < H; j++) edge.push(j*W, j*W + W - 1);
        if (p[3] < 20) return resolve(null); // 이미 투명한 그림
        const keyOf = i => (p[i*4] >> 4) + "," + (p[i*4+1] >> 4) + "," + (p[i*4+2] >> 4);
        const bins = {};
        edge.forEach(i => bins[keyOf(i)] = (bins[keyOf(i)] || 0) + 1);
        const [top, count] = Object.entries(bins).sort((a,b) => b[1] - a[1])[0];
        if (count / edge.length < 0.55) return resolve(null); // 배경 그림이면 그대로
        const base = [0,1,2].map(k => { const l = edge.filter(i => keyOf(i) === top); return l.reduce((a,i) => a + p[i*4+k], 0) / l.length; });
        const near = i => (p[i*4]-base[0])**2 + (p[i*4+1]-base[1])**2 + (p[i*4+2]-base[2])**2 < 44*44;
        const seen = new Uint8Array(N), q = new Int32Array(N);
        let h = 0, t = 0;
        const add = i => { if (!seen[i] && near(i)){ seen[i] = 1; q[t++] = i; } };
        edge.forEach(add);
        while (h < t){
          const i = q[h++], cx = i % W;
          if (cx > 0) add(i-1);
          if (cx < W-1) add(i+1);
          if (i >= W) add(i-W);
          if (i < N-W) add(i+W);
        }
        if (t < N*0.12 || t > N*0.9) return resolve(null);
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let i = 0; i < N; i++){
          if (seen[i]){ p[i*4+3] = 0; continue; }
          const cx = i % W, cy = (i - cx) / W;
          x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
        }
        x.putImageData(d, 0, 0);
        const out = document.createElement("canvas");
        out.width = x1-x0+1; out.height = y1-y0+1;
        out.getContext("2d").drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
        resolve(out.toDataURL("image/png"));
      } catch { resolve(null); }
    };
    o.src = src + "?c=1";
  }));
}

function chiiImage(index){
  const [name, file] = CHII[index], src = CHII_URL + file, img = new Image();
  img.alt = name;
  img.className = "chii";
  // 못 불러오면 작은 모양으로 바꾼다.
  img.onerror = () => { const s = document.createElement("span"); s.className = "chii fallback"; s.textContent = "🐭"; img.replaceWith(s); };
  img.src = src;
  cutBackground(src).then(url => { if (url){ img.src = url; img.classList.add("cut"); } });
  return img;
}

// data-chi="번호"가 붙은 자리에 그림을 넣는다.
document.querySelectorAll("[data-chi]").forEach(box => box.append(chiiImage(Number(box.dataset.chi))));

// 화분 주위의 친구들. 화분이 자랄수록 친구가 늘어난다.
const SPOTS = [[1,4], [75,4], [18,54], [62,58], [0,112], [77,114], [20,140]];
function renderFriends(level, mood){
  const box = document.getElementById("friends"), count = Math.min(FRIENDS, 3 + level);
  const say = document.getElementById("say"), line = mood === "happy" ? 0 : 1;
  const talk = (i, text) => say.textContent = `${CHII[i][0]}: ${text}`;
  if (box.children.length !== count){
    box.replaceChildren(...Array.from({length:count}, (_, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "friend";
      b.style.cssText = `left:${SPOTS[i][0]}%;bottom:${SPOTS[i][1]}px;animation-delay:-${(i*0.7) % 3}s`;
      b.setAttribute("aria-label", CHII[i][0]);
      b.append(chiiImage(i));
      return b;
    }));
  }
  [...box.children].forEach((b, i) => b.onclick = () => talk(i, CHII[i][2][b.dataset.line ^= 1]));
  box.closest(".scene").dataset.mood = mood;
  document.getElementById("friendCount").textContent = count < FRIENDS ? `친구 ${count}명 · 화분이 자라면 더 놀러 와` : `친구 ${count}명이 모두 모였어!`;
  // 아래 말풍선은 화면의 안내를 친구가 전해 주는 것처럼 보여준다.
  const speaker = new Date().getDate() % count;
  talk(speaker, `${CHII[speaker][2][line]} ${say.textContent}`);
}

// ---- 위험할 때 ----
function span(cls, text){ const s = document.createElement("span"); s.className = cls; if (text) s.textContent = text; return s; }
// 캐릭터 하나에 눈물(cry), 화남(angry), 걱정(worry), 무서움(scary) 효과를 붙인다.
function actor(index, kind){
  const a = span(`actor ${kind}`);
  a.append(chiiImage(index));
  if (kind === "cry") a.append(span("tear left", "💧"), span("tear right", "💧"));
  if (kind === "angry") a.append(span("mark", "💢"));
  if (kind === "worry") a.append(span("mark", "💦"));
  return a;
}
function rain(count, text, cls){
  const box = span(`fall ${cls}`);
  box.setAttribute("aria-hidden", "true");
  for (let i = 0; i < count; i++){
    const d = span("", text);
    d.style.cssText = `left:${(i*37) % 100}%;animation-delay:-${((i*13) % 20)/10}s;animation-duration:${1.4 + (i % 5)/5}s`;
    box.append(d);
  }
  return box;
}
const CAST = {
  1: {cast:[[0,"cry"],[1,"worry"]], shout:"치이카와: 으엥… 천천히 써 줘…"},
  2: {cast:[[2,"angry"],[0,"cry"],[3,"angry"]], shout:"우사기: 야하아아!! 그만 써!!"},
  3: {cast:[[2,"angry"],[0,"cry"],[1,"cry"]], shout:"치이카와: 으아아앙!! 돈이 없어!!"}
};
// 알람 창의 등장인물
function chiiAlarm(level){
  const box = document.getElementById("alarm"), face = document.getElementById("alarmFace");
  box.dataset.level = level;
  face.replaceChildren(...CAST[level].cast.map(([i, kind]) => actor(i, kind)));
  document.getElementById("alarmShout").textContent = CAST[level].shout;
  box.querySelectorAll(".monster, .fall").forEach(e => e.remove());
  if (level >= 2){
    const monsters = level === 3 ? [7, 8, 9] : [8];
    monsters.forEach((i, n) => { const m = actor(i, `scary monster m${n}`); m.setAttribute("aria-hidden", "true"); box.prepend(m); });
  }
  box.prepend(rain(level === 3 ? 28 : 14, level === 3 ? "💧" : "💦", "alarmrain"));
}
// 화분 마당도 단계에 따라 어두워진다.
function chiiDanger(level){
  const scene = document.querySelector(".scene"), say = document.getElementById("say");
  scene.dataset.danger = level;
  scene.querySelectorAll(".stormy, .friend .tear, .friend .mark").forEach(e => e.remove());
  if (!level) return;
  [...document.querySelectorAll(".friend")].forEach((f, i) => {
    if (level >= 2 && i === 2) f.append(span("mark", "💢"));
    else if (level >= 2 || i < 2) f.append(span("tear left", "💧"), span("tear right", "💧"));
  });
  if (level >= 2){
    scene.append(rain(level === 3 ? 26 : 14, "💧", "stormy"), span("stormy bolt", "⚡"));
    (level === 3 ? [7, 9] : [8]).forEach((i, n) => scene.append(actor(i, `scary stormy guard g${n}`)));
  }
  say.textContent = CAST[level].shout;
}
// 잘하고 있을 때 셋이 나와서 추는 BAD 춤(가슴 튕기기). 음악은 넣지 않는다. 누르면 닫힌다.
let danceTimer;
function chiiDance(text){
  document.querySelectorAll(".cheer, .confetti, .dance").forEach(e => e.remove());
  clearTimeout(danceTimer);
  const box = document.createElement("button"), crew = span("crew"), floor = span("floor");
  box.type = "button"; box.className = "dance";
  box.setAttribute("aria-label", `${text} 누르면 닫혀`);
  [1, 0, 2].forEach(i => { const d = span("dancer"); d.append(chiiImage(i)); crew.append(d); });
  floor.append(span("word", "잘했어!"), crew, span("praise", text), span("tap", "누르면 닫혀"));
  const stars = rain(24, "⭐", "sparkle");
  [...stars.children].forEach((d, n) => d.textContent = ["⭐","✨","🎀","💖"][n % 4]);
  box.append(stars, floor);
  box.onclick = () => box.remove();
  document.body.append(box);
  danceTimer = setTimeout(() => box.remove(), 7600);
}
// 적었을 때의 짧은 응원
function chiiCheer(text, big){
  document.querySelectorAll(".cheer, .confetti").forEach(e => e.remove());
  const pop = span("cheer");
  pop.setAttribute("role", "status");
  pop.append(actor(Math.floor(Math.random() * FRIENDS), "happy"), span("", text));
  document.body.append(pop);
  if (big){
    const c = rain(30, "🌸", "confetti");
    [...c.children].forEach((d, n) => d.textContent = ["🌸","⭐","🎀","💖"][n % 4]);
    document.body.append(c);
    setTimeout(() => c.remove(), 3500);
  }
  setTimeout(() => pop.remove(), 2600);
}
