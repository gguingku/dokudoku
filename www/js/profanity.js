// 도쿠도쿠(DokuDoku) v0.6.16 — 닉네임 욕설·비속어·우회·사칭 차단 필터 (정상 단어 오탐 방지 강화)

// 정상적인 일상 단어(시바견, 새끼고양이, 수학공식, grape 등)가 욕설로 오탐되지 않도록 먼저 제외
const SAFE_WORDS_KO = [
  '시바견', '시바이누', '시바코기',
  '새끼고양이', '새끼강아지', '새끼곰', '새끼여우', '새끼토끼', '새끼호랑이', '새끼사자', '새끼양', '새끼오리', '새끼손가락', '새끼발가락', '아기새끼', '강아지새끼', '고양이새끼',
  '수학공식', '물리공식', '화학공식', '근의공식', '마법공식', '성공공식', '합격공식', '공식집',
  '시발점', '시발역',
];

const SAFE_WORDS_EN = [
  'grape', 'grapes', 'grapefruit', 'drape', 'drapes', 'scrape', 'scraper', 'trapeze', 'therapist', 'therapy',
  'classic', 'class', 'glass', 'grass', 'pass', 'mass', 'bass', 'compass', 'assassin', 'embassy', 'cassette',
  'peacock', 'cockpit', 'cocktail', 'hancock', 'hitchcock',
  'title', 'titan', 'entity', 'identity', 'constitution', 'institution', 'superstition', 'competition',
  'document', 'cucumber', 'accumulate', 'circumstance', 'succumb', 'scunthorpe',
  'essex', 'sussex', 'middlesex', 'unisex', 'sextant',
];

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
  'porn', 'hentai', 'rapist', 'nazi', 'hitler', 'motherfucker', 'bullshit',
  'cocksucker', 'blowjob', 'handjob', 'jackoff', 'jerkoff', 'suckmy',
];

const EN_PROFANITY_EXACT = new Set([
  'ass', 'sex', 'cum', 'cock', 'tit', 'tits', 'rape', 'wtf', 'stfu', 'kys', 'milf', 'bdsm',
]);

const KO_IMPERSONATION_PARTS = [
  '운영자', '관리자', '운영진', '개발자', '어드민', '도쿠도쿠', '고객센터', '안내원',
  '공식계정', '공식운영', '공식관리', '공식채널', '공식팀', '공식안내',
];

const KO_IMPERSONATION_EXACT = new Set(['공식', '운영', '관리']);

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

function stripSafeWords(str, safeList) {
  let out = str;
  for (const w of safeList) {
    if (out.includes(w)) {
      out = out.split(w).join('');
    }
  }
  return out;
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

  const noDigitsRaw = normalizeNoDigits(clean);
  const noDigits = stripSafeWords(noDigitsRaw, SAFE_WORDS_KO);
  const enOnlyRaw = noDigitsRaw.replace(/[^a-z]/g, '');
  const enOnly = stripSafeWords(enOnlyRaw, SAFE_WORDS_EN);
  const enLeetRaw = normalizeEnglishLeet(clean);
  const enLeet = stripSafeWords(enLeetRaw, SAFE_WORDS_EN);

  // 1) 운영자·공식 사칭 차단
  if (
    KO_IMPERSONATION_PARTS.some((w) => noDigits.includes(w)) ||
    KO_IMPERSONATION_EXACT.has(noDigitsRaw) ||
    EN_IMPERSONATION_PARTS.some((w) => enLeet.includes(w) || enOnly.includes(w)) ||
    (enOnlyRaw && EN_IMPERSONATION_EXACT.has(enOnlyRaw)) ||
    (enLeetRaw && EN_IMPERSONATION_EXACT.has(enLeetRaw))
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
