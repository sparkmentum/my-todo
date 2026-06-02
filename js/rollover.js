// 자정 자동 이월(열 때 정산) — 과거 날짜의 미완료 항목을 다음날로 복사.
// 탭이 닫혀 있던 동안의 누락분을 앱 열 때 하루씩 연쇄 적용해 오늘까지 따라오게 한다.

import { addDays, todayKey, daysBetween } from './dates.js'
import { carryForward } from './model.js'

// state.todos 를 받아 이월 정산된 새 todos 배열과 변경 여부를 반환 (불변, 순수 함수)
export function reconcileRollover(todos, today, nowISO) {
  // 가장 오래된 미완료 미이월 항목의 날짜부터 오늘 직전까지 하루씩 처리
  let working = todos
  let changed = false

  // 처리해야 할 가장 이른 날짜 찾기
  const pendingDates = working
    .filter((t) => !t.done && !t.carriedTo && t.date < today)
    .map((t) => t.date)
  if (pendingDates.length === 0) return { todos: working, changed: false }

  const earliest = pendingDates.reduce((a, b) => (a < b ? a : b))
  const span = daysBetween(earliest, today) // > 0

  for (let i = 0; i < span; i++) {
    const fromDate = addDays(earliest, i)
    const nextDate = addDays(fromDate, 1)
    const carried = []
    working = working.map((t) => {
      if (!t.done && !t.carriedTo && t.date === fromDate) {
        carried.push(carryForward(t, nextDate, nowISO))
        return { ...t, carriedTo: nextDate } // 원본은 그 날짜에 미완료로 남김(통계용)
      }
      return t
    })
    if (carried.length > 0) {
      working = [...working, ...carried]
      changed = true
    }
  }

  return { todos: working, changed }
}

// 앱 부팅 시 1회 호출용 래퍼
export function runRollover({ getTodos, setTodos, setLastOpenDate, lastOpenDate }) {
  const today = todayKey()
  const nowISO = new Date().toISOString()

  if (lastOpenDate !== today) {
    const { todos, changed } = reconcileRollover(getTodos(), today, nowISO)
    if (changed) {
      setTodos(todos, { lastOpenDate: today })
    } else {
      setLastOpenDate(today)
    }
  }
}
