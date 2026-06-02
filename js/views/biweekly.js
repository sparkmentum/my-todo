// 2주(14칸) 뷰 — 일~토 2줄 그리드. 각 칸: 날짜 헤더 + 정렬된 todo 목록 + 입력창.

import { biweeklyKeys, shortLabel, weekdayKo, todayKey } from '../dates.js'
import { sortDayTodos, isMeeting, MEETING_COLORS } from '../model.js'
import { renderTodoItem } from './todoItem.js'

export function renderBiweekly(container, { anchorKey, todosByDate, handlers }) {
  container.innerHTML = ''
  const grid = document.createElement('div')
  grid.className = 'grid grid--biweekly'

  const today = todayKey()

  for (const key of biweeklyKeys(anchorKey)) {
    grid.appendChild(renderDayCell(key, today, todosByDate[key] || [], handlers))
  }
  container.appendChild(grid)
}

function renderDayCell(key, today, todos, handlers) {
  const cell = document.createElement('section')
  cell.className = 'cell'
  if (key === today) cell.classList.add('cell--today')
  const dow = weekdayKo(key)
  if (dow === '일') cell.classList.add('cell--sun')
  if (dow === '토') cell.classList.add('cell--sat')

  const head = document.createElement('header')
  head.className = 'cell__head'
  head.innerHTML = `<span class="cell__date">${shortLabel(key)}</span><span class="cell__dow">${dow}</span>`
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
  input.placeholder = '+ 할 일'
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
