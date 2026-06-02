// 날짜 유틸 — 로컬 타임존 기준 YYYY-MM-DD 키, 2주/월 그리드 생성, 표시 포맷.
// 주의: Date 산술은 직접 mental 계산하지 않고 Date 객체 연산으로만 처리한다.

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토']

// 로컬 타임존 기준 'YYYY-MM-DD' (toISOString은 UTC라 날짜가 밀릴 수 있어 사용 금지)
export function toKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// 'YYYY-MM-DD' → 로컬 자정 Date
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayKey() {
  return toKey(new Date())
}

// key 기준 n일 가감한 새 key (불변)
export function addDays(key, n) {
  const d = fromKey(key)
  return toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}

// 두 key 사이의 일수 차 (b - a)
export function daysBetween(aKey, bKey) {
  const ms = fromKey(bKey).getTime() - fromKey(aKey).getTime()
  return Math.round(ms / 86400000)
}

export function weekdayKo(key) {
  return WEEKDAYS_KO[fromKey(key).getDay()]
}

// 칸 헤더용: '6/2' 형태
export function shortLabel(key) {
  const d = fromKey(key)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

// 기준일이 포함된 주의 일요일 key 반환
export function sundayOf(key) {
  const d = fromKey(key)
  return toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()))
}

// 2주(14일) 그리드: anchorKey가 속한 주의 일요일부터 14개 key 배열
export function biweeklyKeys(anchorKey) {
  const start = sundayOf(anchorKey)
  return Array.from({ length: 14 }, (_, i) => addDays(start, i))
}

// 월 그리드: 해당 월을 채우는 일~토 정렬된 key 배열 (앞뒤 달 칸 포함)
export function monthGrid(year, month /* 0-based */) {
  const first = new Date(year, month, 1)
  const gridStart = toKey(new Date(year, month, 1 - first.getDay()))
  const last = new Date(year, month + 1, 0).getDate()
  const totalCells = Math.ceil((first.getDay() + last) / 7) * 7
  return {
    keys: Array.from({ length: totalCells }, (_, i) => addDays(gridStart, i)),
    inMonth: (key) => fromKey(key).getMonth() === month,
  }
}

export function monthLabel(year, month /* 0-based */) {
  return `${year}년 ${month + 1}월`
}

export { WEEKDAYS_KO }
