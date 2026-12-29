import { makePass, readPass, usedBy, PER_PERSON } from '../../../lib/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const b = await req.json();
    if (b.pass) {
      const id = readPass(b.pass);
      return id ? Response.json({ ok: true, left: Math.max(0, PER_PERSON - (await usedBy(id))) }) : Response.json({ error: '다시 들어와 주세요.' }, { status: 401 });
    }
    const pass = makePass();   // 성함·전화번호 없이 휴대폰마다 하나씩 (그림 횟수를 세는 데만 쓴다)
    return Response.json({ ok: true, pass, left: PER_PERSON });
  } catch (e) {
    console.error(e);
    return Response.json({ error: '잠시 후 다시 해 주세요.' }, { status: 500 });
  }
}
