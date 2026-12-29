'use client';
import { useEffect, useRef, useState } from 'react';
import { QS, LOOK, whoText, caption } from '../lib/text';
import { load, save } from '../lib/store';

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
  const [me, setMe] = useState({ name: '', phone: '' });
  const [kid, setKid] = useState('');
  const [slogan, setSlogan] = useState('');
  const [look, setLook] = useState({ sex: '여자', age: '40대', hair: '단발', curl: '생머리', glass: '안경 안 껴요', wear: '' });
  const [ans, setAns] = useState({});
  const [fin, setFin] = useState({});       // 다듬은 문장
  const [body, setBody] = useState('');     // 다듬은 본문글
  const [fix, setFix] = useState(false);
  const [pics, setPics] = useState({});     // {q1: {src, line}}
  const [busy, setBusy] = useState({});     // {q1: true}
  const [errs, setErrs] = useState({});
  const [msg, setMsg] = useState('');
  const [cap, setCap] = useState(null);     // 직접 고친 본문글
  const [film, setFilm] = useState(null);   // 준비된 영상 {f, lines}
  const [prep, setPrep] = useState('');
  const [play, setPlay] = useState(false);
  const [job, setJob] = useState(null);
  const [copied, setCopied] = useState(false);
  const cv = useRef(null), at = useRef(0), pr = useRef({}), made = useRef(null);
  pr.current = pics;

  useEffect(() => { (async () => {
    const s = await load('draft'); let p = '';
    try { p = localStorage.getItem('story-pass') || ''; } catch {}
    if (s) { setMe(s.me || { name: '', phone: '' }); setKid(s.kid || ''); setSlogan(s.slogan || ''); if (s.look?.curl) setLook(s.look); setAns(s.ans || {}); setFin(s.fin || {}); setBody(s.body || ''); setPics(s.pics || {}); setCap(s.cap ?? null); }
    if (p) { const d = await post('/api/enter', { pass: p }).catch(() => ({})); if (d.ok) { setPass(p); setLeft(d.left); } }
    setReady(true);
  })(); }, []);
  useEffect(() => { if (!ready) return; const h = setTimeout(() => save('draft', { me, kid, slogan, look, ans, fin, body, pics, cap }), 400); return () => clearTimeout(h); }, [ready, me, kid, slogan, look, ans, fin, body, pics, cap]);

  const lines = QS.filter((q) => (ans[q.id] || '').trim().length > 1);
  const say = (id) => (fin[id] ?? ans[id] ?? '').trim();   // 영상과 그림에 쓰는 문장
  const smooth = lines.length > 0 && lines.every((q) => fin[q.id]);
  const name = kid.trim();
  const shown = lines.filter((q) => pics[q.id]);
  const working = Object.values(busy).some(Boolean);
  const all = lines.length >= 3 && shown.length === lines.length && !working;
  const text = cap ?? caption(name || '우리 어린이집', slogan.trim(), ans, body);

  const enter = async () => {
    setMsg('');
    const d = await post('/api/enter', me).catch(() => ({ error: '인터넷 연결을 확인해 주세요.' }));
    if (d.error) return setMsg(d.error);
    try { localStorage.setItem('story-pass', d.pass); } catch {}
    setPass(d.pass); setLeft(d.left);
  };
  const one = async (q, first) => {
    setBusy((p) => ({ ...p, [q.id]: true })); setErrs((p) => ({ ...p, [q.id]: '' }));
    const line = say(q.id);
    const d = await post('/api/draw', { pass, line, who: whoText(look), first }).catch(() => ({ error: '인터넷 연결이 끊겼어요. 다시 눌러 주세요.' }));
    if (d.again) { setPass(''); }
    if (d.left != null) setLeft((l) => (l == null ? d.left : Math.min(l, d.left)));
    if (d.img) setPics((p) => ({ ...p, [q.id]: { src: d.img, line } })); else setErrs((p) => ({ ...p, [q.id]: d.error }));
    setBusy((p) => ({ ...p, [q.id]: false }));
    return d.img;
  };
  const lack = () => (!name ? '어린이집 이름을 적어 주세요.' : !slogan.trim() ? '2027년 우리 어린이집 슬로건을 적어 주세요.' : lines.length < 3 ? '이야기를 세 줄 이상 적어 주세요.' : '');
  // 적은 글을 이어지는 문장으로 다듬기
  const polish = async () => {
    const m = lack(); setMsg(m); if (m) return;
    if (cap != null && !confirm('직접 고친 본문글이 새로 다듬은 글로 바뀌어요. 괜찮으세요?')) return;
    setFix(true);
    const d = await post('/api/polish', { pass, name, slogan: slogan.trim(), ans }).catch(() => ({ error: '인터넷 연결이 끊겼어요. 다시 눌러 주세요.' }));
    setFix(false);
    if (d.again) setPass('');
    if (d.error) return setMsg(d.error);
    setFin(d.lines); setBody(d.body); setCap(null);
    setTimeout(() => document.querySelector('#fin')?.scrollIntoView({ behavior: 'smooth' }), 100);
  };
  const drawAll = async () => {
    const m = lack(); setMsg(m); if (m) return;
    const todo = lines.filter((q) => !pics[q.id]);
    if (left != null && todo.length > left) return setMsg(`남은 그림이 ${left}장이라 ${todo.length}장을 그릴 수 없어요. 이야기를 ${lines.length - (todo.length - left)}줄로 줄여 주세요.`);
    let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    setTimeout(() => document.querySelector('#pics')?.scrollIntoView({ behavior: 'smooth' }), 100);
    // 첫 장면을 먼저 그리고, 그 얼굴을 보여 주며 나머지를 함께 그린다
    let base = Object.values(pics)[0]?.src, rest = todo;
    if (!base) { base = await one(todo[0]); rest = todo.slice(1); }
    if (base) { const f = await small(base); await Promise.all(rest.map((q) => one(q, f))); }
    try { lock?.release(); } catch {}
  };
  const again = async (q) => {
    if (!confirm(`이 장면을 다시 그릴까요? 지금 그림은 사라져요. (남은 그림 ${left ?? '?'}장)`)) return;
    const other = lines.find((x) => x.id !== q.id && pics[x.id]);
    await one(q, other ? await small(pics[other.id].src) : undefined);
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
  const canShare = job?.file && navigator.canShare?.({ files: [job.file] });
  const set = (k, v) => setLook((p) => ({ ...p, [k]: v }));

  if (!ready) return <main className="wrap"><p className="lead">여는 중이에요</p></main>;
  return (
    <main className="wrap">
      <h1>원장이 담백하게 전하는 내년 다짐</h1>
      <p className="lead">이야기를 적으면 펜으로 그린 릴스와 본문글이 만들어져요.</p>

      {!pass ? (
        <section>
          <h2>들어가기</h2>
          <p className="hint">챌린지 앱에 등록한 성함과 전화번호를 적어 주세요.</p>
          <label className="f">성함<input value={me.name} autoComplete="name" onChange={(e) => { const v = e.target.value; setMe((p) => ({ ...p, name: v })); }} /></label>
          <label className="f">전화번호<input value={me.phone} inputMode="tel" autoComplete="tel" onChange={(e) => { const v = e.target.value; setMe((p) => ({ ...p, phone: v })); }} onKeyDown={(e) => e.key === 'Enter' && enter()} /></label>
          {msg && <p className="err">{msg}</p>}
          <button className="btn go" onClick={enter}>들어가기</button>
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
            <button className={'btn' + (smooth ? '' : ' go')} disabled={fix || working} onClick={polish}>{fix ? '다듬는 중이에요 (10초쯤)' : smooth ? '다시 다듬기' : '문장 다듬기'}</button>
          </section>

          {smooth && (
            <section id="fin">
              <h2>4. 다듬은 문장</h2>
              <p className="hint">한 줄이 그림 한 장과 자막이 돼요. 사실과 다른 곳이 없는지 읽어 보고, 눌러서 고쳐 주세요.</p>
              {lines.map((q, i) => (
                <textarea key={q.id} rows={2} maxLength={70} aria-label={`다듬은 문장 ${i + 1}`} value={fin[q.id]} onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); setFin((p) => ({ ...p, [q.id]: v || ' ' })); }} />
              ))}
              {msg && <p className="err">{msg}</p>}
              {!all && <button className="btn go" disabled={working} onClick={drawAll}>{working ? '그리는 중이에요' : shown.length ? '빠진 장면 그리기' : '그림 그리기'}</button>}
            </section>
          )}

          {(shown.length > 0 || working || Object.values(errs).some(Boolean)) && (
            <section id="pics">
              <h2>5. 장면 그림</h2>
              <p className="hint">{working ? '첫 장면을 그린 뒤 나머지를 함께 그려요. 2~4분쯤 걸려요. 화면을 끄지 말고 기다려 주세요.' : `마음에 안 드는 장면은 다시 그릴 수 있어요. 남은 그림 ${left ?? 0}장`}</p>
              <div className="pics">
                {lines.map((q) => (
                  <div className="pic" key={q.id}>
                    <div className={'box' + (busy[q.id] ? ' busy' : pics[q.id] ? ' has' : '')}>{busy[q.id] ? '그리는 중' : pics[q.id] ? <img src={pics[q.id].src} alt={say(q.id)} /> : errs[q.id] || '차례를 기다려요'}</div>
                    <p>{say(q.id)}</p>
                    {!working && pics[q.id] && pics[q.id].line !== say(q.id) && <p className="hint">글이 바뀌었어요. 그림도 바꾸려면 다시 그려 주세요.</p>}
                    {!working && pics[q.id] && errs[q.id] && <p className="hint">⚠ {errs[q.id]}</p>}
                    {!working && pics[q.id] && left > 0 && <button className="btn small" onClick={() => again(q)}>다시 그리기</button>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {all && (
            <section>
              <h2>6. 내 릴스</h2>
              {prep && <p className="hint">{prep}</p>}
              {film && !job?.url && (
                <>
                  <div className="film"><canvas ref={cv} width={720} height={1280} /><button aria-label={play ? '멈추기' : '미리 보기'} onClick={() => setPlay(!play)}>{!play && job?.p == null && <span>▶ 미리 보기</span>}</button></div>
                  {job?.p != null ? (<><div className="bar"><i style={{ width: `${job.p * 100}%` }} /></div><p className="hint">영상을 만드는 중이에요. {Math.round(job.p * 100)}% 다른 화면으로 가지 말고 기다려 주세요.</p></>) : <button className="btn go" onClick={make}>영상 만들기</button>}
                  {job?.err && <p className="err">{job.err}</p>}
                </>
              )}
              {job?.url && (
                <div className="done">
                  <video src={job.url} controls playsInline />
                  {canShare && <button className="btn go" onClick={async () => { try { await navigator.share({ files: [job.file] }); } catch (e) { if (e?.name !== 'AbortError') alert('공유 창을 열 수 없어요. 「내려받기」를 눌러 주세요.'); } }}>사진첩에 저장</button>}
                  <a className={'btn' + (canShare ? '' : ' go')} href={job.url} download={job.fn}>내려받기</a>
                  <p className="hint" style={{ marginTop: 10 }}>{canShare ? '「사진첩에 저장」을 누른 뒤 「동영상 저장」을 고르세요. ' : ''}소리는 없어요. 음악은 인스타그램에서 골라 주세요. AI로 그린 그림이니 올릴 때 「AI 정보」 표시를 켜 주세요.</p>
                </div>
              )}
            </section>
          )}

          {smooth && (
            <section>
              <h2>7. 본문글</h2>
              <p className="hint">적은 이야기로 만들었어요. 눌러서 고칠 수 있어요.</p>
              <textarea id="cap" rows={14} value={text} onChange={(e) => setCap(e.target.value)} />
              <button className="btn go" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { alert('복사가 안 돼요. 글을 길게 눌러 복사해 주세요.'); } }}>{copied ? '복사했어요' : '글 복사하기'}</button>
              {cap != null && <button className="btn" onClick={() => { if (confirm('직접 고친 글을 지우고 이야기로 다시 만들까요?')) setCap(null); }}>이야기로 다시 만들기</button>}
            </section>
          )}
        </>
      )}
    </main>
  );
}
