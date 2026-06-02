// todo 도메인 모델 — 생성/변경 헬퍼(모두 불변), 시간 파싱, 고정 일정 판별, 하루 정렬.

// 고정 일정 키워드(회의/미팅/통화 등). 시간이 함께 있으면 자동으로 고정 일정 처리되지만,
// 회고 분류 등에서 참고용으로 유지한다.
const MEETING_RE = /회의|미팅|통화|콜|meeting|call/i

// 강조 박스 파스텔 팔레트(분홍/라벤더/노랑/초록) — Vitra DSW 카드 배경 톤 참고.
export const MEETING_COLORS = 4

const pad = (n) => String(n).padStart(2, '0')

// 텍스트에서 시간 파싱 → { time: 'HH:MM'|null, raw: 매칭된 원본 문자열|null }.
// 지원: '14:00', '14시', '오후 2시', '오전 9시 30분', '2pm', '9:30am'. ('2시간' 같은 건 제외)
export function extractTime(text) {
  if (!text) return { time: null, raw: null }

  // 1) HH:MM (24h) — 09:30, 14:00
  let m = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)
  if (m) return { time: `${pad(Number(m[1]))}:${m[2]}`, raw: m[0] }

  // 2) 오전/오후 N시 [M분]
  m = text.match(/(오전|오후)\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/)
  if (m) {
    let h = Number(m[2]) % 12
    if (m[1] === '오후') h += 12
    const min = m[3] ? Number(m[3]) : 0
    return { time: `${pad(h)}:${pad(min)}`, raw: m[0] }
  }

  // 3) N시 [M분] (24h 가정, '시간'은 제외)
  m = text.match(/\b(\d{1,2})\s*시(?!간)(?:\s*(\d{1,2})\s*분)?/)
  if (m && Number(m[1]) <= 23) {
    const min = m[2] ? Number(m[2]) : 0
    return { time: `${pad(Number(m[1]))}:${pad(min)}`, raw: m[0] }
  }

  // 4) N[:MM]am/pm
  m = text.match(/\b(\d{1,2})(?::([0-5]\d))?\s*([ap])m\b/i)
  if (m) {
    let h = Number(m[1]) % 12
    if (m[3].toLowerCase() === 'p') h += 12
    return { time: `${pad(h)}:${m[2] || '00'}`, raw: m[0] }
  }

  return { time: null, raw: null }
}

// 하위호환: 시간 문자열만 필요할 때
export function parseTime(text) {
  return extractTime(text).time
}

// 고정 일정 = 시간이 기입된 항목(회의/미팅/통화 키워드 여부와 무관하게 시간만 있으면 강조·핀).
export function isMeeting(todo) {
  return Boolean(todo.time)
}

// 화면 표시용 텍스트 — 시간 배지를 따로 보여주므로 본문에서 시간 문자열을 제거(중복 방지).
export function displayText(todo) {
  if (!todo.time) return todo.text
  const { raw } = extractTime(todo.text)
  if (!raw) return todo.text
  return todo.text.replace(raw, '').replace(/\s{2,}/g, ' ').trim()
}

// 고정 일정 강조 박스 색 인덱스(0~3) — origin 기준 해시로 항목마다 안정적인 색 부여.
export function colorIndex(todo) {
  const s = todo.originId || todo.id || todo.text || ''
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % MEETING_COLORS
}

// 새 todo 생성 (불변 객체 반환)
export function createTodo(date, text, nowISO) {
  const id = crypto.randomUUID()
  return {
    id,
    date,
    text: text.trim(),
    done: false,
    createdAt: nowISO,
    completedAt: null,
    time: extractTime(text).time,
    originId: id,
    originDate: date,
    deferCount: 0,
    carriedTo: null,
    notified: false,
  }
}

// 완료 토글 (불변)
export function toggleDone(todo, nowISO) {
  const done = !todo.done
  return { ...todo, done, completedAt: done ? nowISO : null }
}

// 텍스트 수정 (불변) — 시간 재파싱, 알림 플래그 초기화
export function applyEdit(todo, newText) {
  const text = newText.trim()
  return { ...todo, text, time: extractTime(text).time, notified: false }
}

// 이월 복사본 생성 (다음날, deferCount+1, origin 유지) (불변)
export function carryForward(todo, nextDate, nowISO) {
  return {
    ...todo,
    id: crypto.randomUUID(),
    date: nextDate,
    createdAt: nowISO,
    completedAt: null,
    done: false,
    deferCount: todo.deferCount + 1,
    carriedTo: null,
    notified: false,
  }
}

// 하루치 정렬: ① 미완료 회의(시간순) ② 일반 미완료(생성순) ③ 완료(맨 아래, 완료순)
export function sortDayTodos(todos) {
  const rank = (t) => {
    if (t.done) return 2
    return isMeeting(t) ? 0 : 1
  }
  return [...todos].sort((a, b) => {
    const ra = rank(a)
    const rb = rank(b)
    if (ra !== rb) return ra - rb
    if (ra === 0) return a.time.localeCompare(b.time) // 회의: 시간순
    if (ra === 2) return (a.completedAt || '').localeCompare(b.completedAt || '') // 완료: 완료순
    return a.createdAt.localeCompare(b.createdAt) // 일반: 생성순
  })
}
