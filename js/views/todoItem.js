// 단일 todo 항목 렌더 — 체크박스, 취소선/회색(완료), 핀/강조(회의), 삭제 버튼.
// DOM 노드를 생성해 반환. 이벤트는 콜백으로 위임.

import { isMeeting } from '../model.js'

export function renderTodoItem(todo, { onToggle, onDelete }) {
  const li = document.createElement('li')
  li.className = 'todo'
  li.dataset.id = todo.id
  if (todo.done) li.classList.add('todo--done')
  if (isMeeting(todo)) li.classList.add('todo--meeting')

  const checkbox = document.createElement('button')
  checkbox.type = 'button'
  checkbox.className = 'todo__check'
  checkbox.setAttribute('aria-label', todo.done ? '완료 취소' : '완료 표시')
  checkbox.setAttribute('aria-pressed', String(todo.done))
  checkbox.textContent = todo.done ? '✕' : ''
  checkbox.addEventListener('click', () => onToggle(todo.id))

  const label = document.createElement('span')
  label.className = 'todo__text'

  if (isMeeting(todo)) {
    const time = document.createElement('span')
    time.className = 'todo__time'
    time.textContent = todo.time
    label.appendChild(time)
  }

  const text = document.createElement('span')
  text.textContent = todo.text
  label.appendChild(text)

  // 며칠째 미룬 항목 표시
  if (!todo.done && todo.deferCount > 0) {
    const badge = document.createElement('span')
    badge.className = 'todo__defer'
    badge.textContent = `+${todo.deferCount}d`
    badge.title = `${todo.deferCount}번 미뤄짐 (최초 ${todo.originDate})`
    label.appendChild(badge)
  }

  const del = document.createElement('button')
  del.type = 'button'
  del.className = 'todo__del'
  del.setAttribute('aria-label', '삭제')
  del.textContent = '−'
  del.addEventListener('click', () => onDelete(todo.id))

  li.append(checkbox, label, del)
  return li
}
