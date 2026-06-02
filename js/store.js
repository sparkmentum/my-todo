// 상태 단일 출처 — localStorage 영속화 + 불변 업데이트. 변경 시 구독자에게 통지.

const STORAGE_KEY = 'todo-tracker/v1'

const initialState = () => ({
  todos: [], // todo 배열
  lastOpenDate: null, // 마지막으로 앱을 연 날짜 key (이월 정산 기준)
})

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return initialState()
    const parsed = JSON.parse(raw)
    return { ...initialState(), ...parsed }
  } catch (error) {
    console.error('상태 로드 실패, 초기 상태로 시작합니다:', error)
    return initialState()
  }
}

function persist(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    console.error('상태 저장 실패:', error)
    throw new Error('데이터를 저장하지 못했습니다. 브라우저 저장공간을 확인해 주세요.')
  }
}

let state = load()
const subscribers = new Set()

// 로컬 변경을 외부(클라우드 동기화)로 흘려보내는 싱크. 미설정 시 로컬 전용으로 동작.
let remoteSink = null

function notify() {
  subscribers.forEach((fn) => fn(state))
}

// state를 (불변으로) 갱신하는 헬퍼. updater는 새 state를 반환해야 한다.
function update(updater) {
  state = updater(state)
  persist(state)
  notify()
  remoteSink?.(state) // 사용자 기인 변경만 클라우드로 푸시 (hydrate는 제외)
}

// 클라우드 동기화 싱크 등록/해제. fn(state) 형태이며 null이면 로컬 전용.
export function setRemoteSink(fn) {
  remoteSink = fn
}

// 외부(클라우드)에서 받은 상태로 통째 교체 — 로컬 캐시에 저장하고 구독자에게 통지하되,
// remoteSink는 호출하지 않아 클라우드로 되쓰는 에코를 막는다.
export function hydrate(nextState) {
  state = { ...initialState(), ...nextState }
  persist(state)
  notify()
}

export function getState() {
  return state
}

export function subscribe(fn) {
  subscribers.add(fn)
  return () => subscribers.delete(fn)
}

export function getTodos() {
  return state.todos
}

export function getTodosByDate(dateKey) {
  return state.todos.filter((t) => t.date === dateKey)
}

export function addTodo(todo) {
  update((s) => ({ ...s, todos: [...s.todos, todo] }))
}

// id에 해당하는 todo를 transform(불변)으로 교체
export function replaceTodo(id, transform) {
  update((s) => ({
    ...s,
    todos: s.todos.map((t) => (t.id === id ? transform(t) : t)),
  }))
}

export function removeTodo(id) {
  update((s) => ({ ...s, todos: s.todos.filter((t) => t.id !== id) }))
}

// 이월 정산 등 여러 건을 한 번에 적용 (todos 배열 통째 교체)
export function setTodos(nextTodos, extra = {}) {
  update((s) => ({ ...s, ...extra, todos: nextTodos }))
}

export function setLastOpenDate(dateKey) {
  update((s) => ({ ...s, lastOpenDate: dateKey }))
}
