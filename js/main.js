// 앱 진입점 — 부팅(이월 정산), 뷰 상태 관리, 이벤트 바인딩, 알림 폴링.

import * as store from './store.js'
import { createTodo, toggleDone, applyEdit } from './model.js'
import { todayKey, addDays, fromKey, biweeklyKeys, monthLabel } from './dates.js'
import { runRollover } from './rollover.js'
import { renderBiweekly } from './views/biweekly.js'
import { renderMonthly } from './views/monthly.js'
import { renderStats } from './stats.js'
import { renderRetro } from './retro.js'
import * as notify from './notify.js'

// ---- UI 상태 (스토어와 분리된 화면 상태) ----
const ui = {
  mode: 'biweekly', // 'biweekly' | 'monthly'
  anchorKey: todayKey(), // 2주 뷰 기준일
  year: fromKey(todayKey()).getFullYear(),
  month: fromKey(todayKey()).getMonth(),
}

const el = {}

// 추가 직후 같은 날짜 입력칸에 포커스를 되돌려 연속 입력이 가능하게 한다.
let pendingFocusDate = null

function cacheEls() {
  el.view = document.getElementById('view')
  el.periodLabel = document.getElementById('period-label')
  el.toggleBi = document.getElementById('toggle-biweekly')
  el.toggleMo = document.getElementById('toggle-monthly')
  el.prev = document.getElementById('nav-prev')
  el.next = document.getElementById('nav-next')
  el.today = document.getElementById('nav-today')
  el.statsBtn = document.getElementById('btn-stats')
  el.retroBtn = document.getElementById('btn-retro')
  el.notifyBtn = document.getElementById('btn-notify')
  el.authBtn = document.getElementById('btn-auth')
  el.panel = document.getElementById('panel')
  el.panelBody = document.getElementById('panel-body')
  el.panelTitle = document.getElementById('panel-title')
  el.panelClose = document.getElementById('panel-close')
}

// ---- todo 핸들러 ----
const handlers = {
  onAdd: (dateKey, textValue) => {
    pendingFocusDate = dateKey // 추가 후 같은 칸에 다시 포커스
    store.addTodo(createTodo(dateKey, textValue, new Date().toISOString()))
  },
  onToggle: (id) => {
    store.replaceTodo(id, (t) => toggleDone(t, new Date().toISOString()))
  },
  onDelete: (id) => {
    store.removeTodo(id)
  },
  onEdit: (id, text) => {
    store.replaceTodo(id, (t) => applyEdit(t, text))
  },
  rerender: () => render(),
}

function todosByDate() {
  const map = {}
  for (const t of store.getTodos()) {
    ;(map[t.date] ||= []).push(t)
  }
  return map
}

// ---- 렌더 ----
function render() {
  const byDate = todosByDate()
  if (ui.mode === 'biweekly') {
    const keys = biweeklyKeys(ui.anchorKey)
    el.periodLabel.textContent = `${labelOf(keys[0])} – ${labelOf(keys[13])}`
    renderBiweekly(el.view, { anchorKey: ui.anchorKey, todosByDate: byDate, handlers })
  } else {
    el.periodLabel.textContent = monthLabel(ui.year, ui.month)
    renderMonthly(el.view, { year: ui.year, month: ui.month, todosByDate: byDate, handlers })
  }
  el.toggleBi.classList.toggle('is-active', ui.mode === 'biweekly')
  el.toggleMo.classList.toggle('is-active', ui.mode === 'monthly')

  // 추가 직후 해당 날짜 입력칸으로 포커스 복원 (연속 입력)
  if (pendingFocusDate) {
    const input = el.view.querySelector(`.cell__input[data-date="${pendingFocusDate}"]`)
    if (input) input.focus()
    pendingFocusDate = null
  }
}

function labelOf(key) {
  const d = fromKey(key)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

// ---- 네비게이션 ----
function navPrev() {
  if (ui.mode === 'biweekly') {
    ui.anchorKey = addDays(ui.anchorKey, -14)
  } else {
    shiftMonth(-1)
  }
  render()
}

function navNext() {
  if (ui.mode === 'biweekly') {
    ui.anchorKey = addDays(ui.anchorKey, 14)
  } else {
    shiftMonth(1)
  }
  render()
}

function navToday() {
  ui.anchorKey = todayKey()
  const t = fromKey(todayKey())
  ui.year = t.getFullYear()
  ui.month = t.getMonth()
  render()
}

function shiftMonth(delta) {
  const d = new Date(ui.year, ui.month + delta, 1)
  ui.year = d.getFullYear()
  ui.month = d.getMonth()
}

function setMode(mode) {
  ui.mode = mode
  render()
}

// ---- 패널(통계/회고) ----
function openPanel(title, renderFn) {
  el.panelTitle.textContent = title
  renderFn(el.panelBody, store.getTodos())
  el.panel.classList.add('is-open')
  el.panel.setAttribute('aria-hidden', 'false')
}

function closePanel() {
  el.panel.classList.remove('is-open')
  el.panel.setAttribute('aria-hidden', 'true')
}

// ---- 알림 ----
function updateNotifyBtn() {
  if (!notify.isSupported()) {
    el.notifyBtn.textContent = '알림 미지원'
    el.notifyBtn.disabled = true
    return
  }
  const p = notify.permission()
  el.notifyBtn.textContent = p === 'granted' ? '알림 켜짐' : '알림 켜기'
  el.notifyBtn.classList.toggle('is-active', p === 'granted')
}

async function onNotifyClick() {
  const result = await notify.requestPermission()
  updateNotifyBtn()
  if (result === 'granted') {
    notify.startPolling({
      getTodos: store.getTodos,
      onFired: (ids) => {
        for (const id of ids) store.replaceTodo(id, (t) => ({ ...t, notified: true }))
      },
    })
  }
}

// ---- 로그인/동기화 ----
let currentUser = null
let authApi = null // 동기화 모듈 로드 성공 시 auth.js 네임스페이스

function updateAuthBtn(user) {
  el.authBtn.textContent = user ? '로그아웃' : '로그인'
  el.authBtn.classList.toggle('is-active', Boolean(user))
  el.authBtn.title = user ? user.email || '' : ''
}

async function onAuthClick() {
  if (!authApi) return
  try {
    if (currentUser) await authApi.signOutUser()
    else await authApi.signIn()
  } catch (error) {
    alert(error.message)
  }
}

// 부팅 정산(이월)은 로그인 상태가 확정된 뒤 1회만 실행한다.
// (로그인 전 로컬 lastOpenDate로 미리 정산하면 기기 간 이월 중복이 생길 수 있어 막는다.)
let appSettled = false
function settleOnce() {
  if (appSettled) return
  appSettled = true
  runRollover({
    getTodos: store.getTodos,
    setTodos: store.setTodos,
    setLastOpenDate: store.setLastOpenDate,
    lastOpenDate: store.getState().lastOpenDate,
  })
}

// Firebase는 CDN에서 동적 로드한다. 실패(오프라인/차단)해도 앱은 로컬 전용으로 계속 동작한다.
async function initSync() {
  try {
    const [auth, sync] = await Promise.all([import('./auth.js'), import('./sync.js')])
    authApi = auth
    el.authBtn.disabled = false
    el.authBtn.addEventListener('click', onAuthClick)
    auth.onChange((user) => {
      currentUser = user
      updateAuthBtn(user)
      sync.handleAuthChange(user, settleOnce)
    })
  } catch (error) {
    console.error('동기화 모듈 로드 실패 — 로컬 전용으로 동작합니다:', error)
    el.authBtn.textContent = '동기화 불가'
    el.authBtn.disabled = true
    settleOnce()
  }
}

// ---- 부팅 ----
function bindEvents() {
  el.toggleBi.addEventListener('click', () => setMode('biweekly'))
  el.toggleMo.addEventListener('click', () => setMode('monthly'))
  el.prev.addEventListener('click', navPrev)
  el.next.addEventListener('click', navNext)
  el.today.addEventListener('click', navToday)
  el.statsBtn.addEventListener('click', () => openPanel('통계', renderStats))
  el.retroBtn.addEventListener('click', () => openPanel('회고하기', renderRetro))
  el.notifyBtn.addEventListener('click', onNotifyClick)
  el.panelClose.addEventListener('click', closePanel)
  el.panel.addEventListener('click', (e) => {
    if (e.target === el.panel) closePanel()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanel()
  })
}

function boot() {
  cacheEls()
  bindEvents()

  store.subscribe(render)
  render() // 로컬 캐시를 즉시 표시(동기화 완료 전에도 빈 화면이 아니도록)

  initSync()
  // 안전망: 동기화가 어떤 이유로든 응답하지 않아도 정산은 진행한다(멱등).
  setTimeout(settleOnce, 5000)

  updateNotifyBtn()
  // 이미 권한이 있으면 폴링 자동 시작
  if (notify.permission() === 'granted') {
    notify.startPolling({
      getTodos: store.getTodos,
      onFired: (ids) => {
        for (const id of ids) store.replaceTodo(id, (t) => ({ ...t, notified: true }))
      },
    })
  }
}

boot()
