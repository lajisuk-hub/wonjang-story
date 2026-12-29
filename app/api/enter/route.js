import { findMember, digitsOf, makePass, readPass, usedBy, PER_PERSON } from '../../../lib/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const b = await req.json();
    if (b.pass) {
      const id = readPass(b.pass);
      return id ? Response.json({ ok: true, left: Math.max(0, PER_PERSON - (await usedBy(id))) }) : Response.json({ error: '다시 들어와 주세요.' }, { status: 401 });
    }
    const digits = digitsOf(b.phone), name = String(b.name || '').trim().slice(0, 30);
    if (!name || !/^0\d{8,10}$/.test(digits)) return Response.json({ error: '성함과 전화번호를 다시 확인해 주세요.' }, { status: 400 });
    if (!(await findMember(name, digits))) return Response.json({ error: '챌린지 앱에 등록된 성함·전화번호와 달라요. 챌린지 앱에 처음 들어갈 때 적은 그대로 적어 주세요.' }, { status: 403 });
    const pass = makePass(digits);
    return Response.json({ ok: true, pass, left: Math.max(0, PER_PERSON - (await usedBy(readPass(pass)))) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: '잠시 후 다시 해 주세요.' }, { status: 500 });
  }
}
