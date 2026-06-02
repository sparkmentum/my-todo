// todo 도메인 모델 — 생성/변경 헬퍼(모두 불변), 시간 파싱, 회의 판별, 하루 정렬.

const MEETING_RE = /회의|미팅|meeting/i

// 텍스트에서 시간 파싱 → 'HH:MM' 또는 null.
// 지원: '14:00', '14시', '오후 2시', '오전 9시 30분', '2pm', '9:30am'
export function parseTime(text) {
  if (!text) return null

  // 1) HH:MM (24h) — 09:30, 14:00
  const hm = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)
  if (hm) return `${hm[1].padStart(2, '0')}:${hm[2]}`

  // 2) 오전/오후 N시 [M분]
  const ko = text.match(/(오전|오후)\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/)
  if (ko) {
    let h = Number(ko[2]) % 12
    if (ko[1] === '오후') h += 12
    const m = ko[3] ? Number(ko[3]) : 0
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }

  // 3) N시 [M분] (24h 가정)
  const kor24 = text.match(/\b(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/)
  if (kor24) {
    const h = Number(kor24[1])
    if (h <= 23) {
      const m = kor24[2] ? Number(kor24[2]) : 0
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    }
  }

  // 4) N[:MM]am/pm
  const en = text.match(/\b(\d{1,2})(?::([0-5]\d))?\s*([ap])m\b/i)
  if (en) {
    let h = Number(en[1]) % 12
    if (en[3].toLowerCase() === 'p') h += 12
    const m = en[2] ? en[2] : '00'
    return `${String(h).padStart(2, '0')}:${m}`
  }

  return null
}

// 고정 일정(회의/미팅 키워드 + 시간 기입)
export function isMeeting(todo) {
  return MEETING_RE.test(todo.text) && Boolean(todo.time)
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
    time: parseTime(text),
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
