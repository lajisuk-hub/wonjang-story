'use client';
import { useEffect, useRef, useState } from 'react';
import { QS, LOOK, whoText, caption } from '../lib/text';
import { load, save } from '../lib/store';

// 사용법 영상 (폴더 wonjang-story-guide 에서 만든 것)
const GUIDE = { len: '2분', url: 'https://gmk89blpfsbtumdr.public.blob.vercel-storage.com/homework/wonjang-story-guide-QrX5zhgKNojT8cxeNx58UTIDdR4GL1.mp4' };

const post = async (url, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({ error: '인터넷 연결을 확인하고 다시 눌러 주세요.' }));
  return r.ok ? d : { error: '잠시 후 다시 해 주세요.', ...d };
};
const toImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// 얼굴을 잇는 데 쓸 첫 그림을 작게
const small = async (src) => { const i = await toImg(src), c = document.createElement('canvas'); c.width = 720; c.height = Math.round((720 * i.height) / i.width); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.88); };

export default function Page() {
  const [ready, setReady] = useState(false);
  const [pass, setPass] = useState('');
  const [left, setLeft] = useState(null);
  const [kid, setKid] = useState('');
  const [slogan, setSlogan] = useState('');
  const [look, setLook] = useState({ sex: '여자', age: '40대', hair: '단발', curl: '생머리', glass: '안경 안 껴요', wear: '' });
  const [ans, setAns] = useState({});
  const [fin, setFin] = useState({});       // 다듬은 문장
  const [body, setBody] = useState('');     // 다듬은 본문글
  const [auto, setAuto] = useState('');     // 한 번에 만들기: '' | 'text' | 'draw' | 'film'
  const [pk, setPk] = useState('');         // 본문글을 쓸 때의 어린이집 이름|슬로건
  const [pics, setPics] = useState({});     // {q1: {src, line}}
  const [busy, setBusy] = useState({});     // {q1: true}
  const [errs, setErrs] = useState({});
  const [redo, setRedo] = useState(null);   // 다시 그리기 칸 {id, wish}
  const [msg, setMsg] = useState('');
  const [cap, setCap] = useState(null);     // 직접 고친 본문글
  const [film, setFilm] = useState(null);   // 준비된 영상 {f, lines}
  const [prep, setPrep] = useState('');
  const [play, setPlay] = useState(false);
  const [job, setJob] = useState(null);
  const [copied, setCopied] = useState(false);
  const cv = useRef(null), at = useRef(0), pr = useRef({}), made = useRef(null);
  pr.current = pics;

  // 처음 들어오면 이 휴대폰의 입장표를 저절로 받는다
  const enter = async () => {
    setMsg('');
    const d = await post('/api/enter', {}).catch(() => ({ error: '인터넷 연결을 확인하고 다시 눌러 주세요.' }));
    if (d.error) return setMsg(d.error);
    try { localStorage.setItem('story-pass', d.pass); } catch {}
    setPass(d.pass); setLeft(d.left);
  };
  useEffect(() => { (async () => {
    const s = await load('draft'); let p = '';
    try { p = localStorage.getItem('story-pass') || ''; } catch {}
    if (s) { setKid(s.kid || ''); setSlogan(s.slogan || ''); if (s.look?.curl) setLook(s.look); setAns(s.ans || {}); setFin(s.fin || {}); setBody(s.body || ''); setPk(s.pk || ''); setPics(s.pics || {}); setCap(s.cap ?? null); }
    const d = p ? await post('/api/enter', { pass: p }).catch(() => ({})) : {};
    if (d.ok) { setPass(p); setLeft(d.left); } else await enter();
    setReady(true);
  })(); }, []);
  useEffect(() => { if (!ready) return; const h = setTimeout(() => save('draft', { kid, slogan, look, ans, fin, body, pk, pics, cap }), 400); return () => clearTimeout(h); }, [ready, kid, slogan, look, ans, fin, body, pk, pics, cap]);

  const lines = QS.filter((q) => (ans[q.id] || '').trim().length > 1);
  const say = (id) => (fin[id] ?? ans[id] ?? '').trim();   // 영상과 그림에 쓰는 문장
  const smooth = lines.length > 0 && lines.every((q) => fin[q.id]);
  const name = kid.trim();
  const shown = lines.filter((q) => pics[q.id]);
  const working = Object.values(busy).some(Boolean);
  const all = lines.length >= 3 && shown.length === lines.length && !working;
  const text = cap ?? caption(name || '우리 어린이집', slogan.trim(), ans, body);

  const who = whoText(look);
  const one = async (q, first, now = {}, more = {}) => {
    const at1 = (id) => (now[id] ?? say(id)).trim(), line = at1(q.id), story = lines.map((x) => at1(x.id));
    setBusy((p) => ({ ...p, [q.id]: true })); setErrs((p) => ({ ...p, [q.id]: '' }));
    const raw = (ans[q.id] || '').trim();
    let d;
    for (let n = 0; n < 40; n++) {   // 한꺼번에 몰리면 순서를 기다렸다 이어서 그린다 (길어야 10분쯤)
      d = await post('/api/draw', { pass, line, story, who, first, ...more }).catch(() => ({ error: '인터넷 연결이 끊겼어요. 다시 눌러 주세요.' }));
      if (!d.busy) break;
      setBusy((p) => ({ ...p, [q.id]: 'wait' }));
      await new Promise((r) => setTimeout(r, 8000 + Math.random() * 12000));
      setBusy((p) => ({ ...p, [q.id]: true }));
    }
    if (d.again) { setMsg('적은 내용은 그대로 있어요. 다시 시작해 주세요.'); setPass(''); }
    if (d.left != null) setLeft((l) => (l == null ? d.left : Math.min(l, d.left)));
    if (d.img) setPics((p) => ({ ...p, [q.id]: { src: d.img, line, raw, who, take: more.take || 0 } })); else setErrs((p) => ({ ...p, [q.id]: d.error }));
    setBusy((p) => ({ ...p, [q.id]: false }));
    return d.img;
  };
  const lack = () => (!name ? '어린이집 이름을 적어 주세요.' : !slogan.trim() ? '2027년 우리 어린이집 슬로건을 적어 주세요.' : lines.length < 3 ? '이야기를 세 줄 이상 적어 주세요.' : '');
  // 단추 하나로: 문장 다듬기 → 그림 → 영상 (이미 된 것은 건너뛴다)
  const runAll = async () => {
    const m = lack(); setMsg(m); if (m || auto) return;
    const old = (q) => { const p = pics[q.id]; return !p || (p.raw != null && (p.raw !== ans[q.id].trim() || p.who !== who)); };
    const todo = lines.filter(old), nk = `${name}|${slogan.trim()}`;
    if (left != null && todo.length > left) return setMsg(`남은 그림이 ${left}장이라 새 그림 ${todo.length}장을 그릴 수 없어요.${all && smooth ? ' 지금 있는 그림으로는 영상을 계속 만들 수 있어요. 아래 「문장 고치기」에서 문장을 고친 뒤 「고친 내용으로 영상 만들기」를 눌러 주세요.' : ''}`);
    const write = !smooth || !body || pk !== nk;
    if (write && cap != null && !confirm('직접 고친 본문글이 새 글로 바뀌어요. 괜찮으세요?')) return;
    let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    const stop = (t) => { setAuto(''); setMsg(t); try { lock?.release(); } catch {} };
    setJob(null); setPlay(false); setAuto('text');
    setTimeout(() => document.querySelector('#prog')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
    let now = fin;
    if (write) {
      const d = await post('/api/polish', { pass, name, slogan: slogan.trim(), ans }).catch(() => ({ error: '인터넷 연결이 끊겼어요. 다시 눌러 주세요.' }));
      if (d.again) { setPass(''); }
      if (d.error) return stop(d.error);
      if (!smooth) { now = d.lines; setFin(d.lines); }   // 이름·슬로건만 바뀌었으면 고쳐 둔 문장은 그대로
      setBody(d.body); setPk(nk); setCap(null);
    }
    setAuto('draw');
    // 첫 장면을 먼저 그리고, 그 얼굴을 보여 주며 나머지를 함께 그린다. 안 된 장면은 한 번 더 해 본다
    const keep = lines.find((q) => !todo.includes(q));
    let base = keep && pics[keep.id].src, rest = todo;
    for (let n = 0; n < 2 && rest.length; n++) {
      if (!base) { base = await one(rest[0], undefined, now); if (base) rest = rest.slice(1); }
      if (base && rest.length) { const f = await small(base); const r = await Promise.all(rest.map((q) => one(q, f, now))); rest = rest.filter((_, i) => !r[i]); }
    }
    if (rest.length) return stop(`그림 ${rest.length}장이 안 그려졌어요. 「내 릴스 만들기」를 다시 누르면 빠진 그림부터 이어서 만들어요.`);
    try { lock?.release(); } catch {}
    setAuto('film');
  };
  const again = async (q, wish) => {
    setRedo(null);
    const i = lines.indexOf(q), other = [lines[i - 1], lines[i + 1], ...lines].find((x) => x && x.id !== q.id && pics[x.id]);   // 바로 옆 장면으로 얼굴을 잇는다 (첫 장면은 셋째 장면과 비슷해지기 쉽다)
    await one(q, other ? await small(pics[other.id].src) : undefined, {}, { take: (pics[q.id]?.take || 0) + 1, wish: wish.trim() });
  };

  // 그림이 모두 모이면 영상 준비
  const key = all ? shown.map((q) => q.id + pics[q.id].src.length + pics[q.id].src.slice(-40)).join('|') : '';
  useEffect(() => {
    setJob(null); setPlay(false); at.current = 0;
    if (!key) { setFilm(null); return; }
    let dead = false;
    (async () => {
      try {
        setPrep('영상을 준비하고 있어요');
        await document.fonts.load("56px GowunB", '가');
        const { makeFilm } = await import('../lib/film');
        if (!made.current) made.current = makeFilm();
        const f = made.current; f.scenes.length = 0;
        const ids = shown.map((q) => q.id);
        for (let i = 0; i < ids.length; i++) { const im = await toImg(pr.current[ids[i]].src); await new Promise((r) => setTimeout(r, 30)); if (dead) return; f.load(i, im); setPrep(`영상을 준비하고 있어요 (${i + 1}/${ids.length})`); }
        if (!dead) { setFilm({ f, ids }); setPrep(''); }
      } catch (e) { console.error(e); if (!dead) setPrep('⚠ ' + (e?.message || '영상을 준비하지 못했어요.')); }
    })();
    return () => { dead = true; };
  }, [key]); // eslint-disable-line

  const says = film ? film.ids.map(say) : [];
  const sayKey = says.join('|') + name + '|' + slogan;
  const end = { name, slogan: slogan.trim() };
  useEffect(() => { setJob((j) => (j?.url ? null : j)); }, [sayKey]);
  // 미리보기
  useEffect(() => {
    if (!film || !cv.current || job?.p != null) return;
    const ctx = cv.current.getContext('2d'); ctx.setTransform(cv.current.width / 1080, 0, 0, cv.current.width / 1080, 0, 0);
    const tot = film.f.total(says); let raf = 0, t0 = performance.now() - at.current * 1000;
    const tick = () => { if (play) { at.current = (performance.now() - t0) / 1000; if (at.current >= tot) { at.current = 0; setPlay(false); return; } } film.f.draw(ctx, at.current || 6.3, says, end); if (play) raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, [film, play, sayKey, job?.p != null]); // eslint-disable-line

  const make = async () => {
    setPlay(false); let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    setJob({ p: 0 });
    try {
      const m = await import('../lib/film');
      if (!(await m.canSave())) throw new Error('이 휴대폰(브라우저)은 영상 저장이 안 돼요. 크롬이나 사파리를 최신으로 바꾼 뒤 다시 해 주세요.');
      const b = await m.saveFilm(film.f, says, end, (p) => setJob({ p }));
      const fn = `${name.replace(/[\\/:*?"<>|\s]/g, '')}_내년다짐.mp4`;
      setJob({ url: URL.createObjectURL(b), file: new File([b], fn, { type: 'video/mp4' }), fn });
    } catch (e) { console.error(e); setJob({ err: String(e?.message || e) }); }
    try { lock?.release(); } catch {}
  };
  // 한 번에 만들기의 마지막: 준비가 되면 영상을 만들고, 끝나면 그 자리로 간다
  useEffect(() => {
    if (auto !== 'film') return;
    if (prep.startsWith('⚠')) { setMsg(prep); setAuto(''); return; }
    if (film && !job) { make(); return; }
    if (job?.url || job?.err) { setAuto(''); setTimeout(() => document.querySelector('#film')?.scrollIntoView({ behavior: 'smooth' }), 150); }
  }, [auto, film, job, prep]); // eslint-disable-line
  const canShare = job?.file && navigator.canShare?.({ files: [job.file] });
  const set = (k, v) => setLook((p) => ({ ...p, [k]: v }));

  if (!ready) return <main className="wrap"><p className="lead">여는 중이에요</p></main>;
  return (
    <main className="wrap">
      <h1>원장이 담백하게 전하는 내년 다짐</h1>
      <p className="lead">이야기를 적으면 펜으로 그린 릴스와 본문글이 만들어져요.</p>
      <details className="guide">
        <summary>▶ 사용법 영상 먼저 보기 ({GUIDE.len})</summary>
        <video src={GUIDE.url} poster="/guide.jpg" controls playsInline preload="none" />
      </details>

      {!pass ? (
        <section>
          <p className="hint">{msg || '준비하고 있어요.'}</p>
          {msg && <button className="btn go" onClick={enter}>다시 시작하기</button>}
        </section>
      ) : (
        <>
          <section>
            <h2>1. 내 이야기 다섯 줄</h2>
            <p className="hint">떠오르는 대로 편하게 적어 주세요. 이어지는 문장으로 다듬어 드려요. 세 줄 이상 적어 주세요. 비워 둔 칸은 빠져요. 아이와 부모님 이름은 적지 마세요.</p>
            {QS.map((q, i) => (
              <label className="f" key={q.id}>{i + 1}. {q.q}
                <textarea rows={2} maxLength={80} value={ans[q.id] || ''} placeholder={'예) ' + q.ph} onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); setAns((p) => ({ ...p, [q.id]: v })); setFin((p) => { const { [q.id]: _, ...r } = p; return r; }); }} />
              </label>
            ))}
          </section>

          <section>
            <h2>2. 어린이집 이름과 슬로건</h2>
            <label className="f">어린이집 이름<input id="kid" value={kid} maxLength={20} placeholder="햇살어린이집" onChange={(e) => setKid(e.target.value)} /></label>
            <label className="f">2027년 우리 어린이집 슬로건<input id="slogan" value={slogan} maxLength={32} placeholder="예) 한 아이도 놓치지 않는 따뜻한 눈길" onChange={(e) => setSlogan(e.target.value)} /></label>
            <p className="hint" style={{ marginTop: 6 }}>영상 마지막에 「2027년도 기대해주세요」와 함께 나와요. 본문글에도 들어가요.</p>
          </section>

          <section>
            <h2>3. 그림에 담을 내 모습</h2>
            {[['sex', '성별'], ['age', '나이대'], ['hair', '머리 길이'], ['curl', '머리 모양'], ['glass', '안경']].map(([k, t]) => (
              <div key={k}><label className="f">{t}</label><div className="chips">{LOOK[k].map((v) => <button key={v} className={'chip' + (look[k] === v ? ' on' : '')} aria-pressed={look[k] === v} onClick={() => set(k, v)}>{v}</button>)}</div></div>
            ))}
            <label className="f">자주 입는 옷 (안 적어도 돼요)<input id="wear" value={look.wear} maxLength={30} placeholder="예) 긴 카디건과 긴 치마" onChange={(e) => set('wear', e.target.value)} /></label>
            <p className="hint" style={{ marginTop: 6 }}>비워 두면 원장님다운 옷으로 자유롭게 그려요.</p>
            <p className="hint" style={{ marginTop: 12 }}>적은 이야기는 문장을 다듬고 그림을 그리기 위해 AI에 전달돼요.</p>
            {msg && <p className="err">{msg}</p>}
            <button className="btn go" disabled={!!auto || working} onClick={runAll}>{auto ? '만드는 중이에요' : '내 릴스 만들기'}</button>
            <p className="hint" style={{ marginTop: 10 }}>한 번만 누르면 문장, 그림, 영상, 본문글까지 다 만들어요. 2~3분쯤 걸려요.</p>
          </section>

          {auto && (
            <section id="prog">
              <h2>만들고 있어요</h2>
              <p className="hint">화면을 끄거나 다른 곳으로 가지 말고 기다려 주세요.</p>
              <ol className="steps">
                <li className={auto === 'text' ? 'now' : 'ok'}>문장 이어 쓰기</li>
                <li className={auto === 'draw' ? 'now' : auto === 'film' ? 'ok' : ''}>그림 그리기{auto === 'draw' ? ` (${lines.filter((q) => pics[q.id] && !busy[q.id]).length}/${lines.length})` : ''}</li>
                <li className={auto === 'film' ? 'now' : ''}>영상 만들기{job?.p != null ? ` (${Math.round(job.p * 100)}%)` : ''}</li>
              </ol>
              {Object.values(busy).includes('wait') && <p className="hint">지금 만드는 분이 많아요. 순서가 되면 저절로 이어서 그려요. 그대로 두고 기다려 주세요.</p>}
            </section>
          )}

          {all && !auto && (
            <section id="film">
              <h2>내 릴스</h2>
              {prep && <p className="hint">{prep}</p>}
              {film && !job?.url && (
                <>
                  <div className="film"><canvas ref={cv} width={720} height={1280} /><button aria-label={play ? '멈추기' : '미리 보기'} onClick={() => setPlay(!play)}>{!play && job?.p == null && <span>▶ 미리 보기</span>}</button></div>
                  {job?.p != null ? (<><div className="bar"><i style={{ width: `${job.p * 100}%` }} /></div><p className="hint">영상을 만드는 중이에요. {Math.round(job.p * 100)}% 다른 화면으로 가지 말고 기다려 주세요.</p></>) : <button className="btn go" onClick={() => { setJob(null); setAuto('film'); }}>영상 만들기</button>}
                  {job?.err && <p className="err">{job.err}</p>}
                </>
              )}
              {job?.url && (
                <div className="done">
                  <video src={job.url} controls playsInline autoPlay muted loop />
                  {canShare && <button className="btn go" onClick={async () => { try { await navigator.share({ files: [job.file] }); } catch (e) { if (e?.name !== 'AbortError') alert('공유 창을 열 수 없어요. 「내려받기」를 눌러 주세요.'); } }}>사진첩에 저장</button>}
                  <a className={'btn' + (canShare ? '' : ' go')} href={job.url} download={job.fn}>내려받기</a>
                  <p className="hint" style={{ marginTop: 10 }}>{canShare ? '「사진첩에 저장」을 누른 뒤 「동영상 저장」을 고르세요. ' : ''}소리는 없어요. 음악은 인스타그램에서 골라 주세요. AI로 그린 그림이니 올릴 때 「AI 정보」 표시를 켜 주세요.</p>
                </div>
              )}
            </section>
          )}

          {smooth && !auto && (
            <section>
              <h2>본문글</h2>
              <p className="hint">적은 이야기로 만들었어요. 눌러서 고칠 수 있어요.</p>
              <textarea id="cap" rows={14} value={text} onChange={(e) => setCap(e.target.value)} />
              <button className="btn go" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { alert('복사가 안 돼요. 글을 길게 눌러 복사해 주세요.'); } }}>{copied ? '복사했어요' : '글 복사하기'}</button>
              {cap != null && <button className="btn" onClick={() => { if (confirm('직접 고친 글을 지우고 이야기로 다시 만들까요?')) setCap(null); }}>이야기로 다시 만들기</button>}
            </section>
          )}
          {smooth && !auto && (
            <section id="fin">
              <h2>문장 고치기</h2>
              <p className="hint">영상 자막이에요. 사실과 다른 곳이 있으면 눌러서 고친 뒤 「고친 내용으로 영상 만들기」를 눌러 주세요.</p>
              {lines.map((q, i) => (
                <textarea key={q.id} rows={2} maxLength={70} aria-label={`다듬은 문장 ${i + 1}`} value={fin[q.id]} onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); setFin((p) => ({ ...p, [q.id]: v || ' ' })); }} />
              ))}
              {all && !job?.url && <button className="btn go" disabled={!film || job?.p != null} onClick={() => { setJob(null); setAuto('film'); }}>고친 내용으로 영상 만들기</button>}
            </section>
          )}

          {(shown.length > 0 || working || Object.values(errs).some(Boolean)) && (
            <section id="pics">
              <h2>장면 그림</h2>
              <p className="hint">{working ? '첫 장면을 그린 뒤 나머지를 함께 그려요.' : `마음에 안 드는 장면만 다시 그릴 수 있어요. 남은 그림 ${left ?? 0}장`}</p>
              <div className="pics">
                {lines.map((q) => (
                  <div className="pic" key={q.id}>
                    <div className={'box' + (busy[q.id] ? ' busy' : pics[q.id] ? ' has' : '')}>{busy[q.id] === 'wait' ? '순서를 기다리는 중' : busy[q.id] ? '그리는 중' : pics[q.id] ? <img src={pics[q.id].src} alt={say(q.id)} /> : errs[q.id] || '차례를 기다려요'}</div>
                    <p>{say(q.id)}</p>
                    {!working && pics[q.id] && pics[q.id].line !== say(q.id) && <p className="hint">문장이 바뀌었어요. 그림도 바꾸고 싶으면 다시 그려 주세요.</p>}
                    {!working && pics[q.id] && errs[q.id] && <p className="hint">⚠ {errs[q.id]}</p>}
                    {!working && !auto && pics[q.id] && left > 0 && redo?.id !== q.id && <button className="btn small" onClick={() => setRedo({ id: q.id, wish: '' })}>다시 그리기</button>}
                    {!working && !auto && pics[q.id] && left > 0 && redo?.id === q.id && (
                      <div className="redo">
                        <textarea rows={3} maxLength={80} aria-label="어떻게 바꿀까요" value={redo.wish} placeholder="어떻게 바꿀까요? 예) 마당에서 아이들이 달려오는 모습" onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); setRedo((p) => ({ ...p, wish: v })); }} />
                        <p className="hint">비워 두면 다른 구도로 그려요. 지금 그림은 사라져요. 남은 그림 {left}장</p>
                        <button className="btn small" onClick={() => again(q, redo.wish)}>새로 그리기</button>
                        <button className="btn small" onClick={() => setRedo(null)}>그만두기</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {all && !auto && !job?.url && (
                <>
                  <button className="btn go" disabled={!film || job?.p != null} onClick={() => { setJob(null); setAuto('film'); setTimeout(() => document.querySelector('#prog')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100); }}>지금 그림으로 영상 만들기</button>
                  <p className="hint" style={{ marginTop: 10 }}>그림을 다시 그렸으면 이 단추를 눌러야 영상에도 새 그림이 들어가요.</p>
                </>
              )}
            </section>
          )}

        </>
      )}
    </main>
  );
}
