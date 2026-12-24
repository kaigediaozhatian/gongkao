/* 湖北公考宝典 - 离线刷题应用 */
(function () {
  'use strict';
  const BANK = window.EXAM_BANK;
  const QS = BANK.xingce;
  const SL = BANK.shenlun;
  const QMAP = {};
  QS.forEach(q => { QMAP[q.id] = q; });
  const MODULES = ['常识判断', '言语理解与表达', '数量关系', '判断推理', '资料分析'];
  const STORE = 'hb_gk_baodian_v1';

  const DEFAULT = {
    done: {}, wrong: {}, fav: {}, notes: {}, slScores: {}, history: [], daily: {},
    settings: { font: 16, dark: false, autoNext: false, instant: true, autoClearWrong: true }
  };
  let S;
  try { S = Object.assign({}, DEFAULT, JSON.parse(localStorage.getItem(STORE) || '{}')); }
  catch (e) { S = JSON.parse(JSON.stringify(DEFAULT)); }
  S.settings = Object.assign({}, DEFAULT.settings, S.settings || {});
  ['done', 'wrong', 'fav', 'notes', 'slScores', 'daily'].forEach(k => { if (!S[k]) S[k] = {}; });
  if (!Array.isArray(S.history)) S.history = [];

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { toast('存储空间不足，请导出备份'); }
  }
  function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function qStem(q) {
    const s = (q && q.s) || '';
    if (s.trim()) return s;
    if (q && q.im) return `【图形/图片题】${q.y}年 ${q.m} 第${q.n}题（请看题图）`;
    return '';
  }
  function qImg(q) { return q && q.im ? q.im : ''; }
  function fmtTime(sec) { sec = Math.max(0, Math.floor(sec)); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.add('hidden'), 2000); }
  function openModal(title, html) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('modal').classList.remove('hidden');
  }
  function closeModal() { document.getElementById('modal').classList.add('hidden'); }
  function applyTheme() {
    document.body.classList.toggle('dark', !!S.settings.dark);
    document.documentElement.style.setProperty('--font', (S.settings.font || 16) + 'px');
    document.getElementById('btnTheme').textContent = S.settings.dark ? '☀️' : '🌙';
  }

  let view = 'home';
  let session = null;
  let slView = null;   // {paperIdx, tab:'material'|'answer', secIdx, start}
  let timerId = null;
  let examFilter = 'all';
  let statTab = 'overview';

  function navigate(v) {
    if (timerId) { clearInterval(timerId); timerId = null; }
    view = v;
    document.querySelectorAll('#bottomNav button').forEach(b => b.classList.toggle('active', b.dataset.nav === v));
    render();
    window.scrollTo(0, 0);
  }
  function setNavActive(v) { document.querySelectorAll('#bottomNav button').forEach(b => b.classList.toggle('active', b.dataset.nav === v)); }

  function render() {
    const m = document.getElementById('main');
    if (view === 'home') { setNavActive('home'); m.innerHTML = viewHome(); }
    else if (view === 'quiz') { setNavActive('practice'); renderQuiz(); }
    else if (view === 'practice') { setNavActive('practice'); m.innerHTML = viewPractice(); }
    else if (view === 'shenlun') { setNavActive('shenlun'); m.innerHTML = slView ? viewSLDetail() : viewSLList(); if (slView) startSLTimer(); }
    else if (view === 'wrong') { setNavActive('wrong'); m.innerHTML = viewWrong(); }
    else if (view === 'stats') { setNavActive('stats'); m.innerHTML = viewStats(); }
    else if (view === 'result') { setNavActive('practice'); m.innerHTML = viewResult(); }
  }

  /* ---------------- 首页 ---------------- */
  function viewHome() {
    const doneN = Object.keys(S.done).length;
    const correctN = Object.values(S.done).filter(x => x.ok).length;
    const acc = doneN ? Math.round(correctN / doneN * 100) : 0;
    const years = BANK.meta.years;
    return `
      <div class="card hero">
        <h2>刷真题，稳上岸</h2>
        <p>湖北省考 2007—2026 历年真题 · 完全离线可用</p>
        <div class="hero-stats">
          <div><b>${QS.length}</b><span>行测客观题</span></div>
          <div><b>${SL.length}</b><span>申论真题卷</span></div>
          <div><b>${BANK.meta.shenlunTasks}</b><span>申论作答小题</span></div>
          <div><b>${doneN}</b><span>累计已刷</span></div>
        </div>
      </div>
      <div class="section-title">快捷刷题 <small>已掌握 ${correctN} 题 · 正确率 ${acc}%</small></div>
      <div class="grid">
        <button class="tile accent" data-act="order"><span class="ti">📝</span><b>顺序练习</b><small>按年份逐题精练</small></button>
        <button class="tile" data-act="random"><span class="ti">🎲</span><b>随机练习</b><small>50 题随机抽测</small></button>
        <button class="tile" data-act="examMenu"><span class="ti">⏱️</span><b>模拟考试</b><small>限时整套/百题模考</small></button>
        <button class="tile" data-act="wrongQuick"><span class="ti">📕</span><b>错题重做</b><small>${Object.keys(S.wrong).length} 道待攻克</small></button>
      </div>
      <div class="section-title">行测五大模块 <small>专项突破</small></div>
      <div class="grid">
        ${MODULES.map(m => {
          const arr = QS.filter(q => q.m === m);
          const d = arr.filter(q => S.done[q.id]);
          const ok = d.filter(q => S.done[q.id].ok).length;
          return `<button class="tile" data-act="module" data-val="${m}"><span class="ti">${({ '常识判断': '🏛️', '言语理解与表达': '💬', '数量关系': '🔢', '判断推理': '🧩', '资料分析': '📊' })[m]}</span><b>${m}</b><small>${arr.length} 题 · 已刷 ${d.length}${d.length ? ' · ' + Math.round(ok / d.length * 100) + '%' : ''}</small></button>`;
        }).join('')}
        <button class="tile" data-act="favQuick"><span class="ti">⭐</span><b>我的收藏</b><small>${Object.keys(S.fav).length} 题</small></button>
        <button class="tile" data-act="sl"><span class="ti">📖</span><b>申论真题</b><small>${SL.length} 套 · 含参考答案</small></button>
        <button class="tile" data-act="yearMenu"><span class="ti">🗓️</span><b>按年份套卷</b><small>${years[0]}—${years[years.length - 1]} 年</small></button>
        <button class="tile" data-act="stats"><span class="ti">📈</span><b>学习报告</b><small>正确率与打卡统计</small></button>
      </div>
      <div class="card" style="margin-top:14px">
        <div class="spread"><b>今日练习</b><span class="muted">${today()}</span></div>
        <div class="bar-wrap"><i style="width:${Math.min(100, (S.daily[today()] || 0) / 50 * 100)}%"></i></div>
        <div class="muted">今日已练 ${S.daily[today()] || 0} / 50 题 · 坚持每日刷题</div>
      </div>`;
  }

  /* ---------------- 模式选择 ---------------- */
  function viewPractice() {
    const years = Array.from(new Set(QS.map(q => q.y))).sort((a, b) => b - a);
    return `
      <div class="section-title">选择练习方式</div>
      <div class="card">
        <div class="grid" style="grid-template-columns:repeat(2,1fr)">
          <button class="btn" data-act="order">📝 顺序练习</button>
          <button class="btn ghost" data-act="random">🎲 随机 50 题</button>
          <button class="btn ghost" data-act="wrongQuick">📕 错题重做 (${Object.keys(S.wrong).length})</button>
          <button class="btn ghost" data-act="favQuick">⭐ 收藏练习 (${Object.keys(S.fav).length})</button>
        </div>
      </div>
      <div class="section-title">按模块专项</div>
      <div class="card"><div class="chips">
        ${MODULES.map(m => `<button class="chip" data-act="module" data-val="${m}">${m} · ${QS.filter(q => q.m === m).length}题</button>`).join('')}
      </div></div>
      <div class="section-title">按年份真题卷</div>
      <div class="card">
        <div class="chips">${years.map(y => `<button class="chip" data-act="year" data-val="${y}">${y}年 (${QS.filter(q => q.y === y).length}题)</button>`).join('')}</div>
      </div>
      <div class="section-title">模拟考试</div>
      <div class="card">
        <div class="muted" style="margin-bottom:10px">全真计时，交卷后统一判分并生成错题本，含近三年真题卷与随机百题卷。</div>
        <div class="row">
          ${[2026, 2025, 2024].map(y => `<button class="btn sm" data-act="examYear" data-val="${y}">${y} 真题模考</button>`).join('')}
          <button class="btn sm warn" data-act="examRandom">随机 100 题模考</button>
        </div>
      </div>`;
  }

  /* ---------------- 开始一场练习/考试 ---------------- */
  function startSession(mode, title, list, opts) {
    opts = opts || {};
    if (!list.length) { toast('该分类暂无题目'); return; }
    session = {
      mode, title, ids: list.map(q => q.id), idx: 0,
      answers: {}, revealed: {}, marks: {},
      instant: opts.exam ? false : (S.settings.instant && !opts.forceReview),
      exam: !!opts.exam,
      duration: opts.duration || 0,
      startAt: Date.now(),
      finished: false,
      score: null
    };
    view = 'quiz';
    render();
    if (session.exam) startExamTimer();
  }
  function startExamTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (!session || session.finished || view !== 'quiz') { clearInterval(timerId); timerId = null; return; }
      const el = document.getElementById('examTimer');
      if (el) el.textContent = fmtTime(session.duration - (Date.now() - session.startAt) / 1000);
      if (session.duration && (Date.now() - session.startAt) / 1000 >= session.duration) {
        finishExam();
      }
    }, 1000);
  }

  /* ---------------- 做题页 ---------------- */
  function renderQuiz() {
    if (!session) { view = 'practice'; render(); return; }
    const m = document.getElementById('main');
    const q = QMAP[session.ids[session.idx]];
    if (!q) { session.idx++; if (session.idx >= session.ids.length) { view = 'result'; render(); return; } return renderQuiz(); }
    const chosen = session.answers[q.id];
    const isRevealed = !session.exam && session.revealed[q.id];
    const isExamDone = session.finished;
    const showResult = isRevealed || isExamDone;
    const n = session.idx + 1, total = session.ids.length;
    const isFav = !!S.fav[q.id];
    const right = chosen === q.a;

    let optsHtml = 'ABCD'.split('').map(L => {
      let cls = 'opt';
      if (showResult) {
        if (L === q.a) cls += ' correct';
        else if (chosen === L) cls += ' wrong';
      } else if (chosen === L) cls += ' selected';
      return `<button class="${cls}" data-choose="${L}"><span class="letter">${L}</span><span class="otext">${esc(q.o[L])}</span></button>`;
    }).join('');

    let explainHtml = '';
    if (showResult) {
      explainHtml = `<div class="explain">
        <div class="ex-head ${right ? '' : 'bad'}">${right ? '✓ 回答正确' : '✗ 回答错误'} · 正确答案：${q.a}</div>
        ${q.e ? esc(q.e) : '<span class="muted">本套真题原资料未提供文字解析，可对照教材复盘思路。</span>'}
      </div>`;
    } else if (!session.exam) {
      explainHtml = `<div class="muted" style="text-align:center;margin-top:8px">选择答案后立即判题并显示解析</div>`;
    }

    m.innerHTML = `
      <div class="quiz-head">
        <button class="btn sm ghost" data-act="quitQuiz">‹ 返回</button>
        <div style="text-align:center"><b style="font-size:14px">${esc(session.title)}</b><div class="muted">${n} / ${total}</div></div>
        ${session.exam ? `<span class="timer" id="examTimer">${fmtTime(session.duration - (Date.now() - session.startAt) / 1000)}</span>` : `<button class="btn sm ghost" data-act="sheet">答题卡</button>`}
      </div>
      <div class="progress"><i style="width:${n / total * 100}%"></i></div>
      <div class="card">
        <div class="q-meta">
          <span class="pill blue">${esc(q.m)}</span>
          <span class="pill">${q.y}年 · ${esc(q.p)}</span>
          <span class="pill">第${q.n}题</span>
          <span style="flex:1"></span>
          <button class="icon-btn" data-act="fav" title="收藏">${isFav ? '⭐' : '☆'}</button>
        </div>
        ${q.mat ? `<div class="q-material"><b>给定资料：</b>\n${esc(q.mat)}</div>` : ''}
        ${q.im ? `<div class="q-img-wrap"><img class="q-img" src="${esc(q.im)}" alt="原题图" data-act="zoomImg" title="点击放大查看"><div class="q-img-tip">${esc(q.imt || '原题图')} · 点击图片可放大</div></div>` : ''}
        ${q.s.trim() ? `<div class="q-stem">${esc(q.s)}</div>` : ''}
        <div class="opts">${optsHtml}</div>
        ${explainHtml}
        <div class="quiz-actions">
          <button class="btn ghost" data-act="prev" ${session.idx === 0 ? 'disabled' : ''}>上一题</button>
          ${!session.exam && isRevealed && S.settings.autoNext && session.idx < total - 1
            ? `<button class="btn" data-act="next">下一题 ›</button>`
            : (session.idx === total - 1
              ? `<button class="btn ${session.exam ? 'warn' : 'ok'}" data-act="submit">${session.exam ? '交卷评分' : '完成练习'}</button>`
              : `<button class="btn" data-act="next">下一题 ›</button>`)}
        </div>
        ${session.exam ? `<button class="btn warn block" style="margin-top:10px" data-act="submit">提前交卷并查看成绩</button>` : ''}
        <div class="muted" style="text-align:center;margin-top:10px">快捷键：1-4 选答案 · ←/→ 切题 · F 收藏</div>
      </div>`;
  }

  function choose(L) {
    if (!session || session.finished) return;
    const q = QMAP[session.ids[session.idx]];
    if (!session.exam && session.revealed[q.id]) return;
    session.answers[q.id] = L;
    if (!session.exam) {
      session.revealed[q.id] = true;
      recordAnswer(q, L);
      renderQuiz();
      if (S.settings.autoNext && session.idx < session.ids.length - 1) {
        setTimeout(() => { if (session && view === 'quiz' && session.revealed[q.id]) { session.idx++; renderQuiz(); } }, 700);
      }
    } else {
      document.querySelectorAll('.opt').forEach((el, i) => {
        el.classList.toggle('selected', 'ABCD'[i] === L);
      });
      // 更新答题卡高亮
    }
  }
  function recordAnswer(q, ans) {
    const ok = ans === q.a;
    S.done[q.id] = { a: ans, ok, t: Date.now() };
    S.daily[today()] = (S.daily[today()] || 0) + 1;
    if (ok) {
      if (S.settings.autoClearWrong && S.wrong[q.id]) { S.wrong[q.id]--; if (S.wrong[q.id] <= 0) delete S.wrong[q.id]; }
    } else {
      S.wrong[q.id] = (S.wrong[q.id] || 0) + 1;
    }
    save();
  }
  function navQuiz(step) {
    if (!session) return;
    const ni = session.idx + step;
    if (ni < 0 || ni >= session.ids.length) return;
    session.idx = ni;
    renderQuiz();
  }
  function finishExam() {
    if (!session || session.finished) return;
    session.finished = true;
    session.revealed = {};
    let right = 0;
    session.ids.forEach(id => {
      const q = QMAP[id];
      const ans = session.answers[id];
      if (ans === q.a) right++;
      recordAnswer(q, ans || '-');
    });
    session.score = { right, total: session.ids.length, acc: Math.round(right / session.ids.length * 100), used: Math.round((Date.now() - session.startAt) / 1000) };
    S.history.unshift({ title: session.title, acc: session.score.acc, right, total: session.score.total, date: today(), used: session.score.used });
    if (S.history.length > 50) S.history.length = 50;
    save();
    view = 'result';
    if (timerId) { clearInterval(timerId); timerId = null; }
    render();
  }
  function viewResult() {
    if (!session || !session.score) { view = 'home'; render(); return ''; }
    const sc = session.score;
    const wrongIds = session.ids.filter(id => session.answers[id] !== QMAP[id].a);
    return `
      <div class="card result-score">
        <div class="muted">模考成绩</div>
        <div class="num">${sc.acc}<span style="font-size:24px">分</span></div>
        <div class="muted" style="margin:6px 0 14px">答对 ${sc.right} / ${sc.total} 题 · 用时 ${fmtTime(sc.used)}</div>
        <div class="row" style="justify-content:center">
          <button class="btn" data-act="reviewWrong">📕 复盘错题 (${wrongIds.length})</button>
          <button class="btn ghost" data-act="backHome">返回首页</button>
        </div>
      </div>
      <div class="card">
        <b>逐题对照</b>
        ${session.ids.map((id, i) => {
          const q = QMAP[id], a = session.answers[id], ok = a === q.a, ttl = qStem(q);
          return `<div class="list-item" data-review="${i}"><div><b>${i + 1}. ${esc(ttl.slice(0, 42))}${ttl.length > 42 ? '…' : ''}</b><div class="muted">你的答案 ${a || '未答'} · 正确答案 ${q.a}</div></div><span class="pill ${ok ? 'green' : 'red'}">${ok ? '正确' : '错误'}</span></div>`;
        }).join('')}
      </div>`;
  }
  function openSheet() {
    if (!session) return;
    const cells = session.ids.map((id, i) => {
      let cls = '';
      const a = session.answers[id];
      if (session.exam) { if (a) cls = 'done'; }
      else if (session.revealed[id]) cls = a === QMAP[id].a ? 'right' : 'wrong';
      if (i === session.idx) cls += ' cur';
      return `<button class="as-cell ${cls}" data-goto="${i}">${i + 1}</button>`;
    }).join('');
    openModal('答题卡', `<div class="as-legend"><span><i class="dot" style="background:var(--primary)"></i>已选</span><span><i class="dot" style="background:var(--ok)"></i>正确</span><span><i class="dot" style="background:var(--err)"></i>错误</span><span><i class="dot" style="background:var(--surface2);border:1px solid var(--line)"></i>未做</span></div><div class="answer-sheet">${cells}</div>`);
  }

  /* ---------------- 错题 / 收藏 ---------------- */
  function viewWrong() {
    const ids = Object.keys(S.wrong).filter(id => QMAP[id]);
    const favs = Object.keys(S.fav).filter(id => QMAP[id]);
    return `
      <div class="section-title">错题本 <small>${ids.length} 题</small></div>
      <div class="card">
        ${ids.length ? `<div class="row" style="margin-bottom:12px">
          <button class="btn" data-act="redoWrong">▶ 全部重做</button>
          <button class="btn ghost sm" data-act="clearWrong">清空错题本</button>
        </div>` + ids.slice(0, 120).map(id => {
          const q = QMAP[id], ttl = qStem(q);
          return `<div class="list-item">
            <div style="flex:1" data-jumpq="${id}"><b>${esc(ttl.slice(0, 62))}${ttl.length > 62 ? '…' : ''}</b>
            <div class="muted">${q.y}年 · ${esc(q.m)} · 错 ${S.wrong[id]} 次 · 正确 ${q.a}</div></div>
            <button class="btn sm ghost" data-rmwrong="${id}">移除</button>
          </div>`;
        }).join('') : '<div class="empty"><div class="big">🎉</div>暂无错题，继续保持！</div>'}
      </div>
      <div class="section-title">我的收藏 <small>${favs.length} 题</small></div>
      <div class="card">
        ${favs.length ? `<button class="btn sm" style="margin-bottom:10px" data-act="favQuick">▶ 练习收藏题</button>` +
          favs.map(id => { const q = QMAP[id], ttl = qStem(q);
            return `<div class="list-item"><div style="flex:1" data-jumpq="${id}"><b>${esc(ttl.slice(0, 62))}${ttl.length > 62 ? '…' : ''}</b><div class="muted">${q.y}年 · ${esc(q.m)}${q.im ? ' · 图片题' : ''}</div></div><button class="btn sm ghost" data-rmfav="${id}">取消</button></div>`;
          }).join('') : '<div class="empty"><div class="big">⭐</div>做题时可点击星标收藏重点题</div>'}
      </div>`;
  }

  /* ---------------- 申论 ---------------- */
  function viewSLList() {
    const years = Array.from(new Set(SL.map(p => p.y))).sort((a, b) => b - a);
    return `
      <div class="card hero"><h2>申论历年真题</h2><p>${SL.length} 套真题 · ${BANK.meta.shenlunTasks} 道作答小题 · 附参考答案</p></div>
      <div class="section-title">按年份浏览</div>
      <div class="chips"><button class="chip ${examFilter === 'all' ? 'active' : ''}" data-slfilter="all">全部</button>
        ${years.map(y => `<button class="chip ${examFilter == y ? 'active' : ''}" data-slfilter="${y}">${y}年</button>`).join('')}</div>
      ${SL.filter(p => examFilter === 'all' || p.y == examFilter).slice().reverse().map(p => {
        const done = p.tasks.filter(t => (S.notes[p.id + '#' + t.i] || '').trim().length > 0).length;
        return `<div class="card list-item" data-slopen="${SL.indexOf(p)}" style="cursor:pointer">
          <div style="flex:1"><b>${p.y}年 ${esc(p.p)}</b><div class="muted">${esc(p.t)} · ${p.tasks.length} 小题 · 材料 ${p.mat.length} 字</div></div>
          <div style="text-align:right"><span class="pill ${done === p.tasks.length ? 'green' : 'blue'}">已作答 ${done}/${p.tasks.length}</span><div class="muted">›</div></div>
        </div>`;
      }).join('')}`;
  }
  function startSLTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      const el = document.getElementById('slTimer');
      if (el && slView) el.textContent = fmtTime((Date.now() - slView.start) / 1000);
    }, 1000);
  }
  function viewSLDetail() {
    const p = SL[slView.paperIdx];
    const titles = ['给定资料', '作答与参考', '自评记录'];
    let body = '';
    if (slView.tab === 'material') {
      body = `<div class="spread" style="margin-bottom:8px"><b>给定资料</b><div class="row"><button class="btn sm ghost" data-slf="dec">A-</button><button class="btn sm ghost" data-slf="inc">A+</button></div></div>
        <div class="sl-material" style="font-size:calc(var(--font) - 1px)">${esc(p.mat)}</div>`;
    } else if (slView.tab === 'answer') {
      body = p.tasks.map(t => {
        const key = p.id + '#' + t.i;
        const val = S.notes[key] || '';
        const score = S.slScores[key];
        return `<div class="card" style="margin-bottom:10px">
          <div class="spread"><span class="pill blue">第 ${t.i} 题</span><span class="muted">${val.length} 字</span></div>
          <div style="margin:8px 0;white-space:pre-wrap">${esc(t.p)}</div>
          <textarea class="note" data-slnote="${key}" placeholder="在此作答（自动保存）…">${esc(val)}</textarea>
          <div class="row" style="margin-top:8px">
            <button class="btn sm ghost" data-slref="${key}">👁 显示参考答案</button>
            <div id="ref_${key}" style="display:none;width:100%;margin-top:8px" class="sl-ref">${t.r ? esc(t.r) : '<span class="muted">原资料未提供参考答案</span>'}</div>
          </div>
          ${t.r ? `<div class="row" style="margin-top:8px"><span class="muted">自评：</span>
            ${[['good', '优秀'], ['ok', '达标'], ['low', '待提升']].map(([k, label]) => `<button class="btn sm ${score === k ? 'ok' : 'ghost'}" data-slscore="${key}|${k}">${label}</button>`).join('')}
          </div>` : ''}
        </div>`;
      }).join('');
    } else {
      body = `<div class="card">${p.tasks.map(t => {
        const key = p.id + '#' + t.i;
        return `<div class="list-item"><div><b>第 ${t.i} 题</b><div class="muted">已写 ${(S.notes[key] || '').length} 字</div></div><span class="pill ${S.slScores[key] === 'good' ? 'green' : (S.slScores[key] ? 'blue' : '')}">${({ good: '优秀', ok: '达标', low: '待提升' })[S.slScores[key]] || '未自评'}</span></div>`;
      }).join('')}</div>`;
    }
    return `
      <div class="quiz-head">
        <button class="btn sm ghost" data-act="slBack">‹ 返回列表</button>
        <b style="font-size:14px">${p.y}年 ${esc(p.p)}</b>
        <span class="timer" id="slTimer">${fmtTime((Date.now() - slView.start) / 1000)}</span>
      </div>
      <div class="chips">${titles.map((t, i) => `<button class="chip ${slView.tab === ['material', 'answer', 'score'][i] ? 'active' : ''}" data-sltab="${['material', 'answer', 'score'][i]}">${t}</button>`).join('')}</div>
      <div class="card">${body}</div>`;
  }

  /* ---------------- 统计 ---------------- */
  function viewStats() {
    const doneIds = Object.keys(S.done);
    const ok = doneIds.filter(id => S.done[id].ok).length;
    const acc = doneIds.length ? Math.round(ok / doneIds.length * 100) : 0;
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      days.push({ k, n: S.daily[k] || 0 });
    }
    const maxDay = Math.max(1, ...days.map(d => d.n));
    const modStats = MODULES.map(m => {
      const arr = QS.filter(q => q.m === m);
      const d = arr.filter(q => S.done[q.id]);
      const o = d.filter(q => S.done[q.id].ok).length;
      return { m, total: arr.length, done: d.length, acc: d.length ? Math.round(o / d.length * 100) : 0 };
    });
    return `
      <div class="section-title">学习总览</div>
      <div class="grid" style="grid-template-columns:repeat(2,1fr)">
        <div class="card"><div class="stat-num">${doneIds.length}</div><div class="muted">累计刷题</div></div>
        <div class="card"><div class="stat-num">${acc}%</div><div class="muted">总正确率</div></div>
        <div class="card"><div class="stat-num">${Object.keys(S.wrong).length}</div><div class="muted">错题待攻克</div></div>
        <div class="card"><div class="stat-num">${Object.keys(S.fav).length}</div><div class="muted">收藏题目</div></div>
      </div>
      <div class="card"><b>近 7 天刷题量</b>
        ${days.map(d => `<div class="spread" style="margin-top:8px"><span class="muted">${d.k.slice(5)}</span><span style="flex:1;margin:0 10px"><span class="bar-wrap" style="margin:0"><i style="width:${d.n / maxDay * 100}%"></i></span></span><b style="font-size:12px">${d.n}</b></div>`).join('')}
      </div>
      <div class="card"><b>行测模块掌握情况</b>
        ${modStats.map(x => `<div style="margin-top:10px"><div class="spread"><span>${x.m}</span><span class="muted">${x.done}/${x.total} · ${x.done ? x.acc + '%' : '未开始'}</span></div><div class="bar-wrap"><i style="width:${x.acc}%"></i></div></div>`).join('')}
      </div>
      <div class="card"><div class="spread"><b>模考成绩记录</b><button class="btn sm ghost" data-act="clearHistory">清空记录</button></div>
        ${S.history.length ? S.history.slice(0, 10).map(h => `<div class="list-item"><div><b>${esc(h.title)}</b><div class="muted">${h.date} · 答对 ${h.right}/${h.total} · 用时 ${fmtTime(h.used)}</div></div><span class="pill ${h.acc >= 60 ? 'green' : 'red'}">${h.acc}分</span></div>`).join('') : '<div class="empty" style="padding:20px">暂无模考记录</div>'}
      </div>`;
  }

  /* ---------------- 弹窗：搜索 / 设置 / 年份 / 模考 ---------------- */
  function openSearch() {
    openModal('搜索题库', `<div class="field"><input id="searchInput" placeholder="输入关键词，如：公务员法、二十大、资料分析…" autofocus></div><div id="searchResult" class="muted">输入关键词开始搜索（支持题干、选项、解析、申论标题）</div>`);
    const inp = document.getElementById('searchInput');
    inp.oninput = () => {
      const k = inp.value.trim();
      const box = document.getElementById('searchResult');
      if (k.length < 2) { box.innerHTML = '<div class="muted">至少输入 2 个字</div>'; return; }
      const hits = QS.filter(q => (qStem(q) + ' ' + Object.values(q.o).join(' ') + ' ' + q.e + ' ' + q.y).includes(k)).slice(0, 30);
      const slHits = SL.filter(p => p.t.includes(k) || p.mat.includes(k)).slice(0, 10);
      box.innerHTML = `<div class="muted" style="margin-bottom:8px">行测匹配 ${hits.length} 题 · 申论匹配 ${slHits.length} 套</div>` +
        hits.map(q => { const ttl = qStem(q); return `<div class="list-item" data-jumpq="${q.id}" style="cursor:pointer"><div><b>${esc(ttl.slice(0, 58))}${ttl.length > 58 ? '…' : ''}</b><div class="muted">${q.y}年 · ${esc(q.m)} · 答案 ${q.a}</div></div><span>›</span></div>`; }).join('') +
        slHits.map(p => `<div class="list-item" data-slopen="${SL.indexOf(p)}" style="cursor:pointer"><div><b>📖 ${esc(p.t)}</b><div class="muted">${p.y}年 · 申论真题</div></div><span>›</span></div>`).join('') +
        (!hits.length && !slHits.length ? '<div class="empty">未找到相关题目</div>' : '');
    };
    setTimeout(() => inp.focus(), 80);
  }
  function openSettings() {
    const st = S.settings;
    openModal('设置', `
      <div class="field"><label>字体大小：${st.font}px</label><div class="row">
        <button class="btn sm ghost" data-set="fontDec">A- 缩小</button><button class="btn sm ghost" data-set="fontInc">A+ 放大</button></div></div>
      <div class="field"><label>外观</label><button class="btn sm ghost" data-set="theme">${st.dark ? '☀️ 切换浅色模式' : '🌙 切换深色模式'}</button></div>
      <div class="field"><label>做题模式</label>
        <button class="btn sm ${st.instant ? 'ok' : 'ghost'}" data-set="instant">${st.instant ? '✓ ' : ''}选完立即判题</button>
        <button class="btn sm ${st.autoNext ? 'ok' : 'ghost'}" data-set="autoNext">${st.autoNext ? '✓ ' : ''}答对自动下一题</button>
        <button class="btn sm ${st.autoClearWrong ? 'ok' : 'ghost'}" data-set="autoClearWrong">${st.autoClearWrong ? '✓ ' : ''}答对自动移出错题本</button>
      </div>
      <div class="field"><label>数据备份</label><div class="row">
        <button class="btn sm ghost" data-set="export">导出学习记录</button>
        <button class="btn sm danger" data-set="reset">清空全部进度</button>
      </div></div>
      <div class="muted">题库来源：F:\\BaiduNetdiskDownload 湖北公务员考试真题 PDF/DOC 版</div>`);
  }
  function openYearMenu() {
    const years = Array.from(new Set(QS.map(q => q.y))).sort((a, b) => b - a);
    openModal('按年份练习 / 模考', years.map(y => `<div class="list-item"><div><b>${y}年真题</b><div class="muted">${QS.filter(q => q.y === y).length} 题</div></div><div class="row">
      <button class="btn sm ghost" data-act="year" data-val="${y}">练习</button>
      <button class="btn sm warn" data-act="examYear" data-val="${y}">模考</button></div></div>`).join(''));
  }
  function openExamMenu() {
    openModal('模拟考试', `
      <div class="muted" style="margin-bottom:10px">计时 120 分钟，交卷后统一判分并计入成绩记录。选择题不即时显示答案。</div>
      ${[2026, 2025, 2024, 2023].map(y => `<button class="btn block ghost" style="margin-bottom:8px" data-act="examYear" data-val="${y}">${y} 年湖北行测真题卷（${QS.filter(q => q.y === y).length}题）</button>`).join('')}
      <button class="btn block warn" data-act="examRandom">随机 100 题全真模考</button>`);
  }

  /* ---------------- 事件处理 ---------------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act],[data-choose],[data-nav],[data-slopen],[data-slfilter],[data-sltab],[data-slref],[data-slscore],[data-slf],[data-jumpq],[data-rmwrong],[data-rmfav],[data-goto],[data-review],[data-set]');
    if (!el) return;
    const d = el.dataset;
    if (d.nav) { closeModal(); navigate(d.nav); return; }
    if (d.choose) { choose(d.choose); return; }
    if (d.goto !== undefined) { closeModal(); session.idx = +d.goto; renderQuiz(); return; }
    if (d.review !== undefined) { session.idx = +d.review; view = 'quiz'; render(); return; }
    if (d.jumpq) {
      closeModal();
      startSession('single', '单题精练', [QMAP[d.jumpq]], { forceReview: true });
      session.revealed[d.jumpq] = true;
      renderQuiz(); return;
    }
    if (d.rmwrong) { delete S.wrong[d.rmwrong]; save(); render(); return; }
    if (d.rmfav) { delete S.fav[d.rmfav]; save(); render(); return; }
    if (d.slopen !== undefined) { closeModal(); slView = { paperIdx: +d.slopen, tab: 'material', start: Date.now() }; navigate('shenlun'); return; }
    if (d.slfilter !== undefined) { examFilter = d.slfilter === 'all' ? 'all' : +d.slfilter; render(); return; }
    if (d.sltab) { slView.tab = d.sltab; render(); return; }
    if (d.slf) { S.settings.font = Math.max(13, Math.min(24, S.settings.font + (d.slf === 'inc' ? 1 : -1))); applyTheme(); save(); render(); return; }
    if (d.slref) { const box = document.getElementById('ref_' + d.slref); if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none'; return; }
    if (d.slscore) { const [k, v] = d.slscore.split('|'); S.slScores[k] = v; save(); render(); return; }
    if (d.set) {
      const k = d.set;
      if (k === 'fontDec' || k === 'fontInc') { S.settings.font = Math.max(13, Math.min(24, S.settings.font + (k === 'fontInc' ? 1 : -1))); applyTheme(); save(); openSettings(); }
      else if (k === 'theme') { S.settings.dark = !S.settings.dark; applyTheme(); save(); openSettings(); }
      else if (['instant', 'autoNext', 'autoClearWrong'].includes(k)) { S.settings[k] = !S.settings[k]; save(); openSettings(); }
      else if (k === 'export') {
        const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '湖北公考宝典_学习记录_' + today() + '.json'; a.click();
        toast('已导出学习记录');
      } else if (k === 'reset') {
        if (confirm('确定清空所有做题记录、错题、收藏和笔记？此操作不可恢复。')) {
          S = JSON.parse(JSON.stringify(DEFAULT)); save(); applyTheme(); closeModal(); navigate('home'); toast('已重置');
        }
      }
      return;
    }
    // 通用动作
    switch (d.act) {
      case 'zoomImg': {
        const q = session && QMAP[session.ids[session.idx]];
        if (q && q.im) openModal('原题图 · 点击空白处关闭', `<div class="img-zoom"><img src="${esc(q.im)}" alt="原题图"></div>`);
        break;
      }
      case 'home': navigate('home'); break;
      case 'stats': navigate('stats'); break;
      case 'sl': slView = null; navigate('shenlun'); break;
      case 'slBack': slView = null; navigate('shenlun'); break;
      case 'order': startSession('order', '顺序练习', QS); break;
      case 'random': {
        const arr = QS.slice(); for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
        startSession('random', '随机练习 50 题', arr.slice(0, 50)); break;
      }
      case 'module': startSession('module', d.val + ' 专项', QS.filter(q => q.m === d.val)); break;
      case 'year': closeModal(); startSession('year', d.val + ' 年真题练习', QS.filter(q => q.y == d.val)); break;
      case 'examMenu': openExamMenu(); break;
      case 'yearMenu': openYearMenu(); break;
      case 'examYear': closeModal(); startSession('exam', d.val + ' 年行测模考', QS.filter(q => q.y == d.val), { exam: true, duration: 7200 }); break;
      case 'examRandom': {
        closeModal();
        const arr = QS.slice(); for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
        startSession('exam', '随机 100 题模考', arr.slice(0, 100), { exam: true, duration: 7200 }); break;
      }
      case 'wrongQuick': navigate('wrong'); break;
      case 'redoWrong': startSession('wrong', '错题重做', Object.keys(S.wrong).filter(id => QMAP[id]).map(id => QMAP[id])); break;
      case 'clearWrong': if (confirm('清空错题本？')) { S.wrong = {}; save(); render(); } break;
      case 'favQuick': startSession('fav', '收藏题练习', Object.keys(S.fav).filter(id => QMAP[id]).map(id => QMAP[id])); break;
      case 'quitQuiz': if (session && session.exam && !session.finished) { if (!confirm('模考尚未交卷，确定退出？本次成绩不会保存。')) break; } session = null; navigate('practice'); break;
      case 'prev': navQuiz(-1); break;
      case 'next': navQuiz(1); break;
      case 'submit': if (session.exam) finishExam(); else { session = null; navigate('home'); toast('练习完成！'); } break;
      case 'sheet': openSheet(); break;
      case 'fav': { const id = session.ids[session.idx]; if (S.fav[id]) { delete S.fav[id]; toast('已取消收藏'); } else { S.fav[id] = 1; toast('已加入收藏'); } save(); renderQuiz(); break; }
      case 'reviewWrong': {
        const wrong = session.ids.filter(id => session.answers[id] !== QMAP[id].a).map(id => QMAP[id]);
        if (wrong.length) startSession('review', '模考错题复盘', wrong, { forceReview: true }); else toast('全部答对，无错题');
        break;
      }
      case 'backHome': session = null; navigate('home'); break;
      case 'clearHistory': if (confirm('清空模考成绩记录？')) { S.history = []; save(); render(); } break;
    }
  });
  document.addEventListener('input', e => {
    if (e.target.dataset.slnote) { S.notes[e.target.dataset.slnote] = e.target.value; save(); }
  });
  document.addEventListener('keydown', e => {
    if (view !== 'quiz' || !session || !document.getElementById('modal').classList.contains('hidden')) return;
    if (e.key >= '1' && e.key <= '4') choose('ABCD'[+e.key - 1]);
    else if (e.key === 'ArrowLeft') navQuiz(-1);
    else if (e.key === 'ArrowRight') navQuiz(1);
    else if (e.key.toLowerCase() === 'f') { const id = session.ids[session.idx]; S.fav[id] ? delete S.fav[id] : S.fav[id] = 1; save(); renderQuiz(); }
  });
  document.getElementById('btnSearch').onclick = openSearch;
  document.getElementById('btnSettings').onclick = openSettings;
  document.getElementById('brandHome').onclick = () => navigate('home');

  applyTheme();
  render();
  window.closeModal = closeModal;
})();
