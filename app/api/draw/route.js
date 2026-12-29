// 이야기 한 줄 → 펜화 한 장. 첫 장면은 그림체 견본을, 다음 장면부터는 첫 장면 그림을 보여 주어 얼굴을 잇는다.
import { readPass, usedBy, usedAll, takeOne, PER_PERSON, TOTAL } from '../../../lib/server';
import { STYLE_B64 } from '../../../lib/style';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 240;

const STYLE = '첨부한 그림에서는 그림체만 따라 주세요. 또렷하게 닫힌 검은 펜선, 빗금으로 넣은 옷 주름, 끝까지 다 그린 배경, 얼룩 없는 따뜻한 베이지색 종이. 색은 이야기에서 중요한 물건 한두 개에만 진한 주황과 진한 파랑으로 테두리 안을 깔끔하게 칠하고 나머지는 색을 넣지 마세요. 물감 번짐, 흐린 부분 없이 완성된 그림으로 그려 주세요. 세로 9:16, 인물은 크게, 그림은 위쪽 4/5에만 그리고 맨 아래 1/5은 빈 종이로 남겨 주세요. 글자, 숫자, 로고, 테두리, 생각 풍선, 말풍선, 화살표는 넣지 말고 한 순간의 한 장면만 그려 주세요. 인형이나 책에 유명한 캐릭터를 닮은 그림은 넣지 마세요.';
const clean = (s, n) => String(s || '').replace(/[<>"\n\r]/g, ' ').trim().slice(0, n);

export async function POST(req) {
  let undo = null;
  try {
    const b = await req.json();
    const id = readPass(b.pass);
    if (!id) return Response.json({ error: '다시 들어와 주세요.', again: true }, { status: 401 });
    const line = clean(b.line, 80), who = clean(b.who, 160);
    const story = (Array.isArray(b.story) ? b.story : []).slice(0, 5).map((x) => clean(x, 80)).filter(Boolean).join(' / ');
    if (line.length < 2 || !who) return Response.json({ error: '이야기를 적어 주세요.' }, { status: 400 });
    const [mine, all] = await Promise.all([usedBy(id), usedAll()]);
    if (mine >= PER_PERSON) return Response.json({ error: `그림은 한 분이 ${PER_PERSON}장까지 그릴 수 있어요. 모두 쓰셨어요.`, left: 0 }, { status: 429 });
    if (all >= TOTAL) return Response.json({ error: '준비한 그림 수를 모두 썼어요. 연구소로 알려 주세요.' }, { status: 429 });
    undo = await takeOne(id);

    const first = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.first || '') && b.first.length < 3_500_000 ? b.first.split(',')[1] : null;
    const prompt = `주인공: ${who}. ${first ? '첨부한 그림과 같은 인물이에요. 얼굴, 머리, 옷을 똑같이 그려 주세요.' : '첨부한 그림 속 인물은 그리지 말고 새 인물로 그려 주세요.'} ${story ? `앞뒤 이야기(누가 누구인지, 어떤 상황인지 알기 위한 참고이고 다른 문장은 그리지 마세요): ${story} ` : ''}그릴 문장: "${line}" 이 한 문장을 한 장면의 그림으로 그려 주세요. 문장에 나오는 사람(선생님, 어머님, 졸업생, 아이 등)과 행동을 정확히 그리고 문장에 없는 사람이나 선물을 새로 넣지 마세요. 자세와 장소는 이야기에 맞게 새로 정해 주세요. ${STYLE}`;
    const ref = Buffer.from(first || STYLE_B64, 'base64');
    let last = '';
    for (const model of [process.env.STORY_MODEL || 'gpt-image-2.5-sunburst', 'gpt-image-2.6-sunburst']) {
      const fd = new FormData();
      fd.append('model', model);
      fd.append('image[]', new Blob([ref], { type: 'image/jpeg' }), 'ref.jpg');
      fd.append('prompt', prompt);
      fd.append('size', '1008x1792');
      fd.append('quality', process.env.STORY_QUALITY || 'high');
      fd.append('output_format', 'jpeg');
      fd.append('output_compression', '92');
      const r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: fd });
      const d = await r.json().catch(() => ({}));
      const img = d.data?.[0]?.b64_json;
      if (r.ok && img) {
        if (process.env.STORY_DEV) console.log(model, JSON.stringify(d.usage));
        return Response.json({ img: 'data:image/jpeg;base64,' + img, left: PER_PERSON - mine - 1 });
      }
      last = d.error?.code || d.error?.message || String(r.status);
      console.error('draw', model, r.status, d.error?.message);
      if (r.status === 429 && !/quota|billing/i.test(last)) { await undo(); return Response.json({ error: '지금 그리는 분이 많아요. 잠시 후 다시 눌러 주세요.', busy: true }, { status: 503 }); } // 1분에 20장 한도 → 화면이 기다렸다 다시 부른다
      if (!/model/i.test(last)) break;
    }
    await undo(); undo = null;
    const why = /moderation|safety/i.test(last) ? '이 문장은 그림으로 그리기 어렵대요. 표현을 조금 부드럽게 바꿔 주세요.' : /billing|quota/i.test(last) ? '그림 준비금이 떨어졌어요. 연구소로 알려 주세요.' : '그림이 잘 안 그려졌어요. 다시 눌러 주세요.';
    return Response.json({ error: why }, { status: 502 });
  } catch (e) {
    console.error(e);
    if (undo) await undo();
    return Response.json({ error: '그림이 잘 안 그려졌어요. 다시 눌러 주세요.' }, { status: 500 });
  }
}
