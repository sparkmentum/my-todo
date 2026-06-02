// 월 뷰 — 해당 월 달력 그리드. 각 칸은 요약(개수)과 항목 목록 + 입력창.
// 2주 뷰와 동일한 셀 구조를 쓰되 다른 달의 칸은 흐리게 표시.

import { monthGrid, shortLabel, weekdayKo, todayKey, WEEKDAYS_KO } from '../dates.js'
import { sortDayTodos, isMeeting, MEETING_COLORS } from '../model.js'
import { renderTodoItem } from './todoItem.js'

export function renderMonthly(container, { year, month, todosByDate, handlers }) {
  container.innerHTML = ''

  const dowRow = document.createElement('div')
  dowRow.className = 'grid grid--month dow-row'
  for (const d of WEEKDAYS_KO) {
    const c = document.createElement('div')
    c.className = 'dow-cell'
    if (d === '일') c.classList.add('dow-cell--sun')
    if (d === '토') c.classList.add('dow-cell--sat')
    c.textContent = d
    dowRow.appendChild(c)
  }
  container.appendChild(dowRow)

  const grid = document.createElement('div')
  grid.className = 'grid grid--month'
  const { keys, inMonth } = monthGrid(year, month)
  const today = todayKey()

  for (const key of keys) {
    grid.appendChild(
      renderDayCell(key, today, inMonth(key), todosByDate[key] || [], handlers)
    )
  }
  container.appendChild(grid)
}

function renderDayCell(key, today, inThisMonth, todos, handlers) {
  const cell = document.createElement('section')
  cell.className = 'cell cell--month'
  if (!inThisMonth) cell.classList.add('cell--muted')
  if (key === today) cell.classList.add('cell--today')
  const dow = weekdayKo(key)
  if (dow === '일') cell.classList.add('cell--sun')
  if (dow === '토') cell.classList.add('cell--sat')

  const head = document.createElement('header')
  head.className = 'cell__head'
  head.innerHTML = `<span class="cell__date">${shortLabel(key)}</span>`
  cell.appendChild(head)

  const list = document.createElement('ul')
  list.className = 'cell__list'
  let meetingIdx = 0
  for (const todo of sortDayTodos(todos)) {
    const opts = isMeeting(todo)
      ? { ...handlers, colorIndex: meetingIdx++ % MEETING_COLORS }
      : handlers
    list.appendChild(renderTodoItem(todo, opts))
  }
  cell.appendChild(list)

  cell.appendChild(renderInput(key, handlers))
  return cell
}

function renderInput(key, handlers) {
  const form = document.createElement('form')
  form.className = 'cell__form'
  const input = document.createElement('input')
  input.type = 'text'
  input.className = 'cell__input'
  input.placeholder = '+'
  input.dataset.date = key
  input.setAttribute('aria-label', `${key} 할 일 추가`)
  form.appendChild(input)
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const value = input.value.trim()
    if (value) {
      handlers.onAdd(key, value)
      input.value = ''
    }
  })
  return form
}
