// 단일 todo 항목 렌더 — 체크박스, 취소선/회색(완료), 핀/색상 강조(고정 일정),
// 클릭 시 인라인 수정(Enter 완료/Esc 취소), 삭제 버튼. 이벤트는 콜백으로 위임.

import { isMeeting, displayText, colorIndex } from '../model.js'

export function renderTodoItem(todo, { onToggle, onDelete, onEdit, rerender, colorIndex: colorOverride }) {
  const li = document.createElement('li')
  li.className = 'todo'
  li.dataset.id = todo.id
  if (todo.done) li.classList.add('todo--done')
  if (isMeeting(todo)) {
    // 같은 날 고정 일정은 시간순으로 4색 순환(colorOverride), 없으면 항목 해시 색
    const ci = colorOverride ?? colorIndex(todo)
    li.classList.add('todo--meeting', `todo--c${ci}`)
  }

  const checkbox = document.createElement('button')
  checkbox.type = 'button'
  checkbox.className = 'todo__check'
  checkbox.setAttribute('aria-label', todo.done ? '완료 취소' : '완료 표시')
  checkbox.setAttribute('aria-pressed', String(todo.done))
  checkbox.textContent = todo.done ? '✕' : ''
  checkbox.addEventListener('click', () => onToggle(todo.id))

  const label = document.createElement('span')
  label.className = 'todo__text'
  label.title = '클릭하여 수정'

  if (isMeeting(todo)) {
    const time = document.createElement('span')
    time.className = 'todo__time'
    time.textContent = todo.time
    label.appendChild(time)
  }

  const text = document.createElement('span')
  text.className = 'todo__body'
  text.textContent = displayText(todo)
  label.appendChild(text)

  // 며칠째 미룬 항목 표시
  if (!todo.done && todo.deferCount > 0) {
    const badge = document.createElement('span')
    badge.className = 'todo__defer'
    badge.textContent = `+${todo.deferCount}d`
    badge.title = `${todo.deferCount}번 미뤄짐 (최초 ${todo.originDate})`
    label.appendChild(badge)
  }

  label.addEventListener('click', () => startEdit(li, todo, { onEdit, rerender }))

  const del = document.createElement('button')
  del.type = 'button'
  del.className = 'todo__del'
  del.setAttribute('aria-label', '삭제')
  del.textContent = '−'
  del.addEventListener('click', () => onDelete(todo.id))

  li.append(checkbox, label, del)
  return li
}

// 인라인 수정: li 내용을 입력창으로 교체. Enter 저장, Esc/blur는 변경 없으면 취소.
function startEdit(li, todo, { onEdit, rerender }) {
  const input = document.createElement('input')
  input.type = 'text'
  input.className = 'todo__edit'
  input.value = todo.text
  li.innerHTML = ''
  li.classList.add('todo--editing')
  li.appendChild(input)
  input.focus()
  input.setSelectionRange(todo.text.length, todo.text.length)

  let finished = false
  const commit = () => {
    if (finished) return
    finished = true
    const value = input.value.trim()
    if (value && value !== todo.text) onEdit(todo.id, value)
    else rerender() // 변경 없음 → 원래대로 다시 그림
  }
  const cancel = () => {
    if (finished) return
    finished = true
    rerender()
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancel()
    }
  })
  input.addEventListener('blur', commit)
}
