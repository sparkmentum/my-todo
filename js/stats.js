// 통계 — 일자별 표(할일/완료/미룬), 가장 오래 미룬 항목 리스트.

import { fromKey } from './dates.js'

// 일자별 집계: [{ date, total, done, deferred }] (날짜 내림차순)
export function dailyStats(todos) {
  const byDate = new Map()
  for (const t of todos) {
    const row = byDate.get(t.date) || { date: t.date, total: 0, done: 0, deferred: 0 }
    row.total += 1
    if (t.done) row.done += 1
    else row.deferred += 1
    byDate.set(t.date, row)
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date))
}

// 가장 오래 미룬 항목: origin 체인별로 살아있는(미완료) 최신 인스턴스를 deferCount 내림차순.
export function mostDeferred(todos) {
  const byOrigin = new Map()
  for (const t of todos) {
    if (t.done) continue
    const prev = byOrigin.get(t.originId)
    if (!prev || t.deferCount > prev.deferCount) byOrigin.set(t.originId, t)
  }
  return [...byOrigin.values()]
    .filter((t) => t.deferCount > 0)
    .sort((a, b) => b.deferCount - a.deferCount || a.originDate.localeCompare(b.originDate))
}

export function renderStats(container, todos) {
  container.innerHTML = ''

  const daily = dailyStats(todos)
  container.appendChild(sectionTitle('일자별 현황'))
  if (daily.length === 0) {
    container.appendChild(empty('아직 기록된 할 일이 없습니다.'))
  } else {
    container.appendChild(renderDailyTable(daily))
  }

  const deferred = mostDeferred(todos)
  container.appendChild(sectionTitle('가장 오래 미룬 일'))
  if (deferred.length === 0) {
    container.appendChild(empty('미룬 일이 없습니다. 👍'))
  } else {
    container.appendChild(renderDeferredList(deferred))
  }
}

function renderDailyTable(rows) {
  const table = document.createElement('table')
  table.className = 'table'
  table.innerHTML = `
    <thead>
      <tr><th>날짜</th><th>할일</th><th>완료</th><th>미룬</th></tr>
    </thead>
    <tbody></tbody>`
  const tbody = table.querySelector('tbody')
  for (const r of rows) {
    const tr = document.createElement('tr')
    const dow = ['일', '월', '화', '수', '목', '금', '토'][fromKey(r.date).getDay()]
    tr.innerHTML = `<td>${r.date} (${dow})</td><td>${r.total}</td><td>${r.done}</td><td class="${r.deferred > 0 ? 'num-warn' : ''}">${r.deferred}</td>`
    tbody.appendChild(tr)
  }
  return table
}

function renderDeferredList(rows) {
  const ul = document.createElement('ul')
  ul.className = 'deferred-list'
  for (const t of rows) {
    const li = document.createElement('li')
    li.innerHTML = `<span class="deferred-days">${t.deferCount}일째</span> <span class="deferred-text"></span> <span class="deferred-origin">최초 ${t.originDate}</span>`
    li.querySelector('.deferred-text').textContent = t.text
    ul.appendChild(li)
  }
  return ul
}

function sectionTitle(text) {
  const h = document.createElement('h3')
  h.className = 'stats__title'
  h.textContent = text
  return h
}

function empty(text) {
  const p = document.createElement('p')
  p.className = 'empty'
  p.textContent = text
  return p
}
