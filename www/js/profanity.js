// 도쿠도쿠(DokuDoku) v0.6.14 — 닉네임 욕설·비속어·우회·사칭 차단 필터

const KO_PROFANITY_PARTS = [
  '시발', '씨발', '시팔', '씨팔', '시빨', '씨빨', '씨바', '시바', '씨댕', '시댕',
  '병신', '븅신', '빙신', '븡신', '병싄', '지랄', '지럴', '쥐랄',
  '개새끼', '개새', '새끼', '개색', '개샊', '개년', '개놈', '개자식',
  '미친년', '미친놈', '미친새', '미친것', '쌍년', '쌍놈', '썅', '호로', '후레',
  '존나', '졸라', '존만', '좆', '보지', '자지', '꼬추', '성교', '섹스', '야동',
  '강간', '창녀', '창남', '걸레', '느금마', '느금', '니애미', '니애비', '애미', '애비', '엠창',
  '꺼져', '닥쳐', '뒤져', '뒈져', '죽어라', '자살',
  '한남', '한녀', '틀딱', '급식충', '일베', '메갈', '워마드',
];

const KO_CHOSUNG_BANNED = [
  'ㅅㅂ', 'ㅆㅂ', 'ㅅㅍ', 'ㅆㅍ', 'ㅂㅅ', 'ㅈㄹ', 'ㅁㅊ', 'ㄱㅅㄲ', 'ㄴㄱㅁ', 'ㅈㄴ', 'ㅈ같', 'ㅗ',
];

const EN_PROFANITY_PARTS = [
  'fuck', 'fuk', 'fck', 'shit', 'bitch', 'asshole', 'bastard', 'cunt',
  'dick', 'pussy', 'whore', 'slut', 'nigger', 'nigga', 'faggot', 'retard',
  'porn', 'hentai', 'rape', 'nazi', 'hitler', 'motherfucker', 'bullshit',
  'cocksucker', 'blowjob', 'handjob', 'jackoff', 'jerkoff', 'suckmy',
];

const EN_PROFANITY_EXACT = new Set([
  'ass', 'sex', 'cum', 'cock', 'tit', 'tits', 'wtf', 'stfu', 'kys', 'milf', 'bdsm',
]);

const KO_IMPERSONATION_PARTS = [
  '운영자', '관리자', '운영진', '개발자', '어드민', '공식', '도쿠도쿠', '고객센터', '안내원',
];

const EN_IMPERSONATION_PARTS = [
  'admin', 'administrator', 'moderator', 'official', 'dokudoku', 'gamemaster', 'developer', 'support',
];

const EN_IMPERSONATION_EXACT = new Set(['gm', 'mod', 'staff', 'system', 'master']);

function normalizeKeepAlnum(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]/g, '');
}

function normalizeNoDigits(str) {
  return normalizeKeepAlnum(str).replace(/[0-9]/g, '');
}

function normalizeEnglishLeet(str) {
  return (str || '')
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z]/g, '');
}

/**
 * 닉네임 유효성(공백·욕설·우회·운영자 사칭)을 검사합니다.
 * @param {string} rawNick
 * @returns {{ ok: boolean, clean?: string, reason?: 'empty'|'profanity'|'impersonation' }}
 */
export function validateNickname(rawNick) {
  const clean = (rawNick || '').trim().slice(0, 16);
  if (!clean) {
    return { ok: false, reason: 'empty' };
  }

  const noDigits = normalizeNoDigits(clean);
  const enLeet = normalizeEnglishLeet(clean);
  const enOnly = noDigits.replace(/[^a-z]/g, '');

  // 1) 운영자·공식 사칭 차단
  if (
    KO_IMPERSONATION_PARTS.some((w) => noDigits.includes(w)) ||
    EN_IMPERSONATION_PARTS.some((w) => enLeet.includes(w) || enOnly.includes(w)) ||
    (enOnly && EN_IMPERSONATION_EXACT.has(enOnly)) ||
    (enLeet && EN_IMPERSONATION_EXACT.has(enLeet))
  ) {
    return { ok: false, reason: 'impersonation' };
  }

  // 2) 한국어 욕설 및 초성 욕설 차단 (공백·숫자·기호 끼워넣기 우회 포함)
  if (
    KO_PROFANITY_PARTS.some((w) => noDigits.includes(w)) ||
    KO_CHOSUNG_BANNED.some((w) => noDigits.includes(w))
  ) {
    return { ok: false, reason: 'profanity' };
  }

  // 3) 영어 욕설 차단 (리트스피크 및 숫자/기호 끼워넣기 우회 포함)
  if (
    EN_PROFANITY_PARTS.some((w) => enLeet.includes(w) || enOnly.includes(w)) ||
    (enOnly && EN_PROFANITY_EXACT.has(enOnly)) ||
    (enLeet && EN_PROFANITY_EXACT.has(enLeet))
  ) {
    return { ok: false, reason: 'profanity' };
  }

  return { ok: true, clean };
}
