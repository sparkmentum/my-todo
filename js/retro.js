// 회고 — 업무 종류(카테고리) 분석 + '자동화로 처리 가능한 일' 추천 (키워드 규칙 기반).

// 카테고리 정의 (순서대로 매칭, 먼저 맞는 카테고리로 분류)
const CATEGORIES = [
  { key: '회의·커뮤니케이션', re: /회의|미팅|미팅|콜|통화|논의|싱크|sync|meeting|1on1/i },
  { key: '이메일', re: /이메일|메일|회신|답장|mail/i },
  { key: '문서작업', re: /보고서|문서|작성|정리|기획서|제안서|초안|슬라이드|ppt|deck|노션|notion/i },
  { key: '개발', re: /개발|코드|코딩|버그|배포|리팩|구현|커밋|pr|deploy|api/i },
  { key: '디자인', re: /디자인|시안|figma|피그마|목업|와이어/i },
  { key: '리서치·분석', re: /리서치|조사|분석|검색|찾아|서치|research|벤치마킹/i },
  { key: '운영·잡무', re: /정산|입력|업데이트|확인|점검|예약|신청|등록|결제|송금|스케줄/i },
]

// 자동화 친화 키워드 → Claude/자동화로 처리 가능한 후보
const AUTOMATABLE = /이메일|메일|회신|답장|정리|요약|초안|검색|조사|리서치|번역|입력|리마인드|일정|스케줄|보고서|문서 ?작성|데이터/i

function categorize(text) {
  for (const c of CATEGORIES) {
    if (c.re.test(text)) return c.key
  }
  return '기타'
}

// 분석 결과 계산 (순수 함수)
export function analyze(todos) {
  const counts = new Map()
  const automatable = []
  for (const t of todos) {
    const cat = categorize(t.text)
    counts.set(cat, (counts.get(cat) || 0) + 1)
    if (AUTOMATABLE.test(t.text)) automatable.push(t)
  }
  const total = todos.length
  const categories = [...counts.entries()]
    .map(([key, count]) => ({ key, count, pct: total ? Math.round((count / total) * 100) : 0 }))
    .sort((a, b) => b.count - a.count)

  // 자동화 후보는 미완료 우선 + 내용 중복 제거
  const seen = new Set()
  const autoUnique = automatable
    .sort((a, b) => Number(a.done) - Number(b.done))
    .filter((t) => {
      const k = t.text.trim().toLowerCase()
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })

  return { total, categories, automatable: autoUnique }
}

export function renderRetro(container, todos) {
  container.innerHTML = ''
  const { total, categories, automatable } = analyze(todos)

  if (total === 0) {
    container.appendChild(text('p', 'empty', '분석할 할 일이 없습니다. 먼저 할 일을 적어 보세요.'))
    return
  }

  container.appendChild(text('h3', 'stats__title', '업무 종류 분석'))
  container.appendChild(text('p', 'retro__hint', `총 ${total}건의 할 일을 분석했습니다. 어떤 종류의 일이 많은지 살펴보세요.`))
  container.appendChild(renderBars(categories))

  container.appendChild(text('h3', 'stats__title', '자동화로 처리 가능한 일'))
  if (automatable.length === 0) {
    container.appendChild(text('p', 'empty', '자동화 후보로 보이는 항목이 없습니다.'))
  } else {
    container.appendChild(text('p', 'retro__hint', 'Claude/자동화로 대신 처리할 수 있어 보이는 일들입니다. 향후 업무 자동화 후보로 검토해 보세요.'))
    container.appendChild(renderAutoList(automatable))
  }
}

function renderBars(categories) {
  const wrap = document.createElement('div')
  wrap.className = 'bars'
  const max = Math.max(...categories.map((c) => c.count), 1)
  for (const c of categories) {
    const row = document.createElement('div')
    row.className = 'bar-row'
    const w = Math.round((c.count / max) * 100)
    row.innerHTML = `
      <span class="bar-label">${c.key}</span>
      <span class="bar-track"><span class="bar-fill" style="width:${w}%"></span></span>
      <span class="bar-value">${c.count} (${c.pct}%)</span>`
    wrap.appendChild(row)
  }
  return wrap
}

function renderAutoList(todos) {
  const ul = document.createElement('ul')
  ul.className = 'auto-list'
  for (const t of todos) {
    const li = document.createElement('li')
    const status = t.done ? '완료' : '대기'
    li.innerHTML = `<span class="auto-status auto-status--${t.done ? 'done' : 'open'}">${status}</span> <span class="auto-text"></span>`
    li.querySelector('.auto-text').textContent = t.text
    ul.appendChild(li)
  }
  return ul
}

function text(tag, className, content) {
  const el = document.createElement(tag)
  el.className = className
  el.textContent = content
  return el
}
