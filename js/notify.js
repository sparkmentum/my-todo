// 회의 30분 전 알림 — 탭이 열려 있는 동안만 동작(정적 사이트 한계).
// 30초마다 오늘 회의를 점검해 [시작-30분, 시작) 구간 진입 시 1회 알림.

import { isMeeting } from './model.js'
import { todayKey } from './dates.js'

const CHECK_INTERVAL_MS = 30 * 1000
const LEAD_MS = 30 * 60 * 1000

export function isSupported() {
  return 'Notification' in window
}

export function permission() {
  return isSupported() ? Notification.permission : 'denied'
}

export async function requestPermission() {
  if (!isSupported()) return 'denied'
  if (Notification.permission === 'granted') return 'granted'
  try {
    return await Notification.requestPermission()
  } catch (error) {
    console.error('알림 권한 요청 실패:', error)
    return 'denied'
  }
}

// 회의 시작 시각(ms) 계산
function meetingStartMs(todo, now) {
  const [h, m] = todo.time.split(':').map(Number)
  const d = new Date(now)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

// 알림 대상 점검 → 알림 발송하고, notified 처리할 id 목록 반환 (부수효과: Notification)
export function checkDue(todos, now = Date.now()) {
  if (permission() !== 'granted') return []
  const today = todayKey()
  const fired = []
  for (const t of todos) {
    if (t.notified || t.done || !isMeeting(t) || t.date !== today) continue
    const start = meetingStartMs(t, now)
    const lead = start - LEAD_MS
    // 알림 시점 도달 & 아직 시작 전
    if (now >= lead && now < start) {
      new Notification('30분 후 일정', {
        body: `${t.time}  ${t.text}`,
        tag: t.id,
      })
      fired.push(t.id)
    }
  }
  return fired
}

// 폴링 시작. getTodos()로 최신 상태를 읽고, onFired(ids)로 notified 처리 위임.
export function startPolling({ getTodos, onFired }) {
  const tick = () => {
    try {
      const ids = checkDue(getTodos())
      if (ids.length > 0) onFired(ids)
    } catch (error) {
      console.error('알림 점검 실패:', error)
    }
  }
  tick()
  return setInterval(tick, CHECK_INTERVAL_MS)
}
