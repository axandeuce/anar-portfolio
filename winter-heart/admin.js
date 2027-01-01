// Winter Heart: админ самбар. Нууц үгээр нээгдэнэ (web_shell.html дуудна).
// Нууц үг энд байхгүй: сервер дээрх admin_stats функц шалгаж, зөв бол л тоонуудыг буцаана.
{
const STEPS = ['Мөсөн чулуу','Дуртай дуу','Хүчтэй салхи','Дуртай хоол','Чонын харц','Цэцэг ба өнгө','Эвдэрсэн гүүр','Анхны дурсамж','Хөлдсөн гол','Нууц зуршил','Хамтын зураг','Хамт очих газар','Оньсого, шүлэг','Уурлах үед','Цасан нуранги','Кино, анимэ','Мөр хөөх','Өглөөний зуршил','Өхөөрдөм үг','Хаалганы цоож'];
const ASK = new Set([1,3,5,7,9,11,13,15,17,18]);
const PLACE = {windows:'Windows', web:'Браузер', linux:'Linux', macos:'Mac', other:'Бусад'};
const CSS = `
#admin{position:fixed;inset:0;z-index:20;overflow:auto;touch-action:auto;user-select:text;-webkit-user-select:text;background:#0b1130;color:#fff1d6;font:16px/1.5 Departure,ui-monospace,monospace;--gold:#ffc86b;--dim:#aab4dc;--line:#2b3770;--card:#131b45}
#admin *{touch-action:auto}
#admin header{background:#1a2459;padding:28px max(5vw,16px) 24px;border-bottom:4px solid var(--gold)}
#admin .in{max-width:1200px;margin:auto}
#admin .bar{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:20px}
#admin h2{font-size:clamp(26px,5vw,42px);line-height:1.15;font-weight:400;margin:0;max-width:34ch;text-wrap:balance}
#admin h3{font-size:20px;font-weight:400;margin:0 0 4px}
#admin p{margin:0 0 14px;color:var(--dim);font-size:14px}
#admin button,#admin select{min-height:44px;padding:6px 14px;font:inherit;font-size:16px;color:#fff1d6;background:#0b1130;border:2px solid var(--line);cursor:pointer}
#admin button:hover,#admin select:hover{border-color:var(--gold)}
#admin :focus-visible{outline:3px solid #fff;outline-offset:2px}
#admin .row{display:flex;flex-wrap:wrap;gap:10px}
#admin .nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:18px 20px;margin:26px 0 0}
#admin .nums dt{color:var(--dim);font-size:14px}#admin .nums dd{margin:0;font-size:28px;line-height:1.2;color:#fff1d6}
#admin .nums small{display:block;font-size:13px;color:var(--dim)}
#admin main{padding:28px max(5vw,16px) 60px}
#admin .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:36px;margin-bottom:40px}
#admin .cols{display:flex;gap:4px;height:170px;align-items:flex-end;border-bottom:2px solid var(--line)}
#admin .cols div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;font-size:14px;position:relative}
#admin .cols i{display:block;width:100%;max-width:56px;background:var(--gold);border-radius:4px 4px 0 0;min-height:0}
#admin .axis{display:flex;gap:4px;font-size:13px;color:var(--dim);text-align:center}#admin .axis span{flex:1;min-width:0;white-space:nowrap}
#admin .steps{display:grid;grid-template-columns:minmax(0,13em) minmax(0,1fr) minmax(0,1fr);gap:0 20px;margin-bottom:40px;font-size:15px}
#admin .steps>*{padding:5px 0;border-bottom:1px solid #1c2654}
#admin .steps .h{color:var(--dim);font-size:14px;border-color:var(--line)}
#admin .q::before{content:'? ';color:var(--dim)}
#admin .b{display:flex;align-items:center;gap:8px}#admin .b i{height:12px;background:var(--gold);border-radius:0 4px 4px 0;flex:none}
#admin .b.t i{background:#8fd0ff}#admin .b span{white-space:nowrap;font-size:14px}
#admin [data-tip]:hover::after{content:attr(data-tip);position:absolute;bottom:100%;left:50%;transform:translateX(-50%);z-index:3;background:#fff1d6;color:#0b1130;padding:4px 8px;font-size:13px;white-space:nowrap;pointer-events:none}
#admin table{width:100%;border-collapse:collapse;font-size:15px}#admin th{font-weight:400;text-align:left;color:var(--dim);font-size:14px}
#admin th,#admin td{padding:8px 10px 8px 0;border-bottom:1px solid #1c2654;white-space:nowrap}
#admin .wrap{overflow-x:auto}
#admin .note{border:2px solid var(--line);background:var(--card);padding:12px 16px;margin-bottom:24px;color:#fff1d6;font-size:15px}
#admin form{min-height:100%;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center}#admin form .row{width:auto}
#admin input{width:min(320px,82vw);min-height:48px;padding:8px 14px;font:inherit;font-size:18px;text-align:center;color:#fff1d6;background:#131b45;border:2px solid var(--line)}
#admin form p{margin:0;min-height:1.5em;color:#ffb3bf;font-size:16px}#admin #a-in{background:var(--gold);color:#0b1130;border-color:var(--gold)}
#admin .empty{padding:50px 0;text-align:center;font-size:20px}
@media(min-width:900px){#admin .nums{grid-template-columns:repeat(4,1fr)}}
@media(max-width:600px){#admin .steps{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 14px}#admin .steps .n{grid-column:1/-1;border:0;padding-bottom:0}#admin .steps .h.n{display:none}#admin table .sm{display:none}#admin .row{width:100%}}
`;
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.map(k => k instanceof Node ? k : String(k))); return n; };
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || 0));
const when = v => { const t = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(t) ? t : 0; };
const clock = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const day = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
const limit = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Error('timeout')), ms); })]).finally(() => clearTimeout(t)); };

// Хэн ч бичиж болох өгөгдөл тул утга бүрийг хязгаарлаж цэвэрлэнэ
const clean = r => ({
  device: String(r.device ?? ''), place: Object.hasOwn(PLACE, r.platform) ? r.platform : 'other',
  start: when(r.started_at), last: when(r.updated_at),
  step: num(r.step, -1, 20), done: r.finished === true, secs: num(r.play_seconds, 0, 86400),
  hugs: num(r.hugs, 0, 999), yes: num(r.yes_count, 0, 10), retries: num(r.retries, 0, 999),
  times: Array.isArray(r.step_seconds) ? r.step_seconds.slice(0, 20).map(v => num(v, 0, 3600)) : [],
});

const read = async () => {
  const r = await limit(winterHeart.rpc('admin_stats', {password: pass}), 20000);
  if (!r.ok) throw Error(r.status);
  const d = await r.json();
  if (!Array.isArray(d?.plays)) throw Object.assign(Error('denied'), {why: d?.error === 'wait' ? 'Хэт олон удаа буруу орууллаа. 10 минутын дараа оролдоно уу.' : 'Нууц үг буруу байна.'});
  return d.plays.filter(p => p && typeof p === 'object').map(clean);
};

const style = el('style'); style.textContent = CSS; document.head.append(style);
const root = el('div'); root.id = 'admin'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Админ самбар');
for (const t of ['keydown', 'keyup']) root.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') close(); });
let pass = '', plays = [], notes = [], days = 0, place = '', busy = false;
const close = () => { pass = ''; plays = []; root.remove(); document.getElementById('canvas').focus(); };

const select = (id, label, opts, value, set) => {
  const s = el('select'); s.id = id; s.setAttribute('aria-label', label);
  for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); }
  s.value = value; s.addEventListener('change', () => { set(s.value); draw(); document.getElementById(id)?.focus(); });
  return s;
};
const columns = (title, sub, data) => {
  const top = Math.max(1, ...data.map(d => d.n)), cols = el('div', 'cols'), axis = el('div', 'axis');
  data.forEach((d, i) => {
    const bar = el('i'); bar.style.height = d.n / top * 86 + '%';
    const c = el('div', '', d.n && (data.length < 10 || d.n === top) ? d.n : '', bar); c.dataset.tip = `${d.label}: ${d.n}`;
    cols.append(c); axis.append(el('span', '', data.length < 10 || i % 3 === (data.length - 1) % 3 ? d.label : ''));
  });
  return el('section', '', el('h3', '', title), el('p', '', sub), cols, axis);
};
const bar = (cls, share, text) => { const i = el('i'); i.style.width = `calc((100% - 74px) * ${share.toFixed(3)})`; return el('div', 'b ' + cls, i, el('span', '', text)); };

const draw = () => {
  const now = Date.now(), from = days ? now - days * 864e5 : 0;
  const list = plays.filter(p => p.last >= from && (!place || p.place === place));
  const done = list.filter(p => p.done && p.secs > 0), times = done.map(p => p.secs);
  const couples = new Set(list.map(p => p.device)).size, met = list.filter(p => p.step >= 0).length;
  const refresh = el('button', '', busy ? 'Уншиж байна…' : 'Шинэчлэх'); refresh.id = 'a-new'; refresh.disabled = busy; refresh.onclick = load;
  const out = el('button', '', 'Хаах'); out.id = 'a-close'; out.onclick = close;
  const head = el('header', '', el('div', 'in',
    el('div', 'bar', el('div', 'row',
      select('a-days', 'Хугацаа', [['0', 'Бүх хугацаа'], ['1', 'Сүүлийн 24 цаг'], ['7', 'Сүүлийн 7 хоног'], ['30', 'Сүүлийн 30 хоног']], String(days), v => { days = +v; }),
      select('a-place', 'Хаана тоглосон', [['', 'Windows ба браузер'], ['windows', 'Windows'], ['web', 'Браузер']], place, v => { place = v; })),
      el('div', 'row', refresh, out)),
    el('h2', '', busy && !plays.length ? 'Тоглолтуудыг уншиж байна' : list.length ? `${couples} хос тоглож, ${done.length} удаа гэртээ хүрчээ` : 'Тоглолт хараахан алга')));
  const main = el('main', '', el('div', 'in'));
  const body = main.firstChild;
  for (const n of notes) body.append(el('div', 'note', n));
  if (list.length) {
    const nums = el('dl', 'nums');
    for (const [k, v, s] of [
      ['Тоглогч', couples * 2, `${couples} төхөөрөмж, тус бүр 2 хүн`],
      ['Нийт тоглолт', list.length, `${list.filter(p => now - p.last < 6e5 && !p.done).length} нь яг одоо идэвхтэй`],
      ['Дуусгасан', pct(done.length, list.length) + '%', `${done.length} тоглолт`],
      ['Дундаж хугацаа', times.length ? clock(mean(times)) : '–', times.length ? `голч нь ${clock(median(times))}` : 'дуусгасан тоглолт алга'],
      ['Хамгийн хурдан', times.length ? clock(Math.min(...times)) : '–', times.length ? `хамгийн удаан ${clock(Math.max(...times))}` : ''],
      ['Тэврэлт', done.length ? mean(done.map(p => p.hugs)).toFixed(1) : '–', 'дуусгасан тоглолт бүрд'],
      ['«Тийм» хариулт', done.length ? mean(done.map(p => p.yes)).toFixed(1) + ' / 10' : '–', 'бие биенээ таасан'],
      ['Дахин оролдлого', done.length ? mean(done.map(p => p.retries)).toFixed(1) : '–', 'дуусгасан тоглолт бүрд'],
    ]) nums.append(el('div', '', el('dt', '', k), el('dd', '', v, el('small', '', s))));
    head.firstChild.append(nums);

    const bins = [['< 8', 0, 8], ['8–10', 8, 10], ['10–12', 10, 12], ['12–14', 12, 14], ['14–17', 14, 17], ['17 +', 17, 1e9]];
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const dates = Array.from({length: 14}, (_, i) => { const d = new Date(midnight); d.setDate(d.getDate() - 13 + i); return d; });
    body.append(el('div', 'two',
      columns('Хэдэн минутад дуусгасан', 'Дуусгасан тоглолтын тоо, минутаар. Танилцуулга бичлэг орохгүй.', bins.map(([label, a, b]) => ({label, n: times.filter(s => s / 60 >= a && s / 60 < b).length}))),
      columns('Өдөр тутмын тоглолт', 'Сүүлийн 14 хоногт эхэлсэн тоглолтын тоо.', dates.map(d => ({label: day(d), n: list.filter(p => new Date(p.start).toDateString() === d.toDateString()).length})))));

    const grid = el('div', 'steps', el('div', 'h n', 'Саад, асуулт'), el('div', 'h', 'Давсан тоглолт'), el('div', 'h', 'Зарцуулсан голч хугацаа'));
    const mids = STEPS.map((_, i) => median(list.map(p => p.times[i]).filter(v => v > 0))), slow = Math.max(1, ...mids);
    grid.append(el('div', 'n', 'Бие биенээ олсон'), bar('', met / list.length, `${met} (${pct(met, list.length)}%)`), el('div', 'b', ''));
    STEPS.forEach((name, i) => {
      const n = list.filter(p => p.step > i).length;
      grid.append(el('div', 'n' + (ASK.has(i) ? ' q' : ''), name), bar('', n / list.length, `${n} (${pct(n, list.length)}%)`), bar('t', mids[i] / slow, mids[i] ? clock(mids[i]) : '–'));
    });
    const hard = mids.indexOf(Math.max(...mids));
    body.append(el('h3', '', 'Хаана гацаж, хаана орхиж байна'), el('p', '', mids[hard] ? `Хамгийн удаан нь «${STEPS[hard]}», голч нь ${clock(mids[hard])}. Асуултууд ? тэмдэгтэй.` : 'Асуултууд ? тэмдэгтэй.'), grid);

    const tb = el('tbody');
    for (const p of list.slice(0, 50)) {
      const d = new Date(p.last), state = p.done ? 'Дуусгасан' : now - p.last < 6e5 ? `Тоглож байна, ${Math.max(0, p.step)} / 20` : `Зогссон, ${Math.max(0, p.step)} / 20`;
      tb.append(el('tr', '', el('td', '', `${day(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`), el('td', 'sm', PLACE[p.place]), el('td', '', state), el('td', '', clock(p.secs)), el('td', 'sm', p.hugs), el('td', 'sm', `${p.yes} / 10`), el('td', 'sm', p.retries)));
    }
    const th = (t, c) => el('th', c || '', t);
    body.append(el('h3', '', 'Сүүлийн тоглолтууд'), el('p', '', `Сүүлийн ${Math.min(50, list.length)} тоглолт. Нэр, хариултын үгийг огт хадгалдаггүй.`),
      el('div', 'wrap', el('table', '', el('thead', '', el('tr', '', th('Огноо'), th('Хаана', 'sm'), th('Явц'), th('Хугацаа'), th('Тэврэлт', 'sm'), th('Тийм', 'sm'), th('Дахисан', 'sm'))), tb)));
  } else if (!busy) body.append(el('div', 'empty', 'Хэн нэгэн тоглож эхэлмэгц энд харагдана.'));
  const y = root.scrollTop; root.replaceChildren(head, main); root.scrollTop = y;
};

const load = async () => {
  if (busy) return;
  busy = true; notes = []; draw();
  try { plays = await read(); } catch (err) { console.warn(err); notes = [err.why ?? 'Тоглолтуудыг уншиж чадсангүй. «Шинэчлэх» дарж дахин оролдоно уу.']; }
  busy = false; draw();
};
const login = () => {
  const form = el('form'), input = el('input'), msg = el('p'), ok = el('button', '', 'Нэвтрэх'), back = el('button', '', 'Буцах');
  input.id = 'a-pass'; input.type = 'password'; input.autocomplete = 'current-password'; input.setAttribute('aria-label', 'Нууц үг'); input.placeholder = 'Нууц үг';
  msg.setAttribute('role', 'alert'); ok.id = 'a-in'; ok.type = 'submit'; back.type = 'button'; back.onclick = close;
  form.append(el('h2', '', 'Админ самбар'), input, msg, el('div', 'row', back, ok));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (ok.disabled || !input.value.trim()) return;
    ok.disabled = true; msg.textContent = 'Шалгаж байна…';
    try {
      pass = input.value.trim(); plays = await read(); notes = [];
      draw(); document.getElementById('a-close').focus(); return;
    } catch (err) { console.warn(err); pass = ''; msg.textContent = err.why ?? 'Холбогдож чадсангүй. Дахин оролдоно уу.'; }
    ok.disabled = false; input.select(); input.focus();
  });
  root.replaceChildren(form); setTimeout(() => input.focus());
};
// Хаах бүрд түгжигдэнэ
window.winterHeartAdmin = () => { plays = []; notes = []; document.body.append(root); login(); };
}
