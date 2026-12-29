// 서버에서만 쓰는 것: 입장표, 그림 횟수 세기
// 보관함은 겨울 챌린지 앱 것을 함께 쓴다. 횟수만 story-use/ 밑에 쓴다.
import { list, put, del } from '@vercel/blob';
import crypto from 'node:crypto';

export const PER_PERSON = process.env.STORY_DEV ? 100 : 30;   // 한 사람이 그릴 수 있는 그림 수 (다섯 장 + 다시 그리기)
export const TOTAL = 1000;      // 모두 합쳐 그릴 수 있는 그림 수
const token = () => process.env.STORY_BLOB_TOKEN;
const USE = (process.env.STORY_DEV ? 'dev/' : '') + 'story-use/';
const sign = (s) => crypto.createHmac('sha256', process.env.STORY_SALT).update(s).digest('hex').slice(0, 32);

// 휴대폰(브라우저)마다 아무 뜻 없는 번호를 하나 준다
export const makePass = () => { const id = crypto.randomBytes(16).toString('hex'); const exp = Date.now() + 40 * 864e5; return `${id}.${exp}.${sign(id + exp)}`; };
export function readPass(p) {
  const [id, exp, s] = String(p || '').split('.');
  return id && exp && s && s === sign(id + exp) && +exp > Date.now() ? id : null;
}
async function count(prefix) {
  let n = 0, cursor;
  do { const r = await list({ prefix, cursor, limit: 1000, token: token() }); n += r.blobs.length; cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return n;
}
export const usedBy = (id) => count(`${USE}${id}/`);
export const usedAll = () => count(USE);
export async function takeOne(id) {
  const b = await put(`${USE}${id}/${Date.now()}-${crypto.randomBytes(3).toString('hex')}.txt`, '1', { access: 'public', addRandomSuffix: false, token: token() });
  return () => del(b.url, { token: token() }).catch(() => {});
}
// 문장 다듬기 횟수
export const POLISH = process.env.STORY_DEV ? 100 : 10;
const PUSE = (process.env.STORY_DEV ? 'dev/' : '') + 'story-polish/';
export const polishCount = (id) => count(`${PUSE}${id}/`);
export const takePolish = (id) => put(`${PUSE}${id}/${Date.now()}-${crypto.randomBytes(3).toString('hex')}.txt`, '1', { access: 'public', addRandomSuffix: false, token: token() });
