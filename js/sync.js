// Firestore 동기화 — users/{uid} 문서 하나에 전체 상태를 저장한다.
// · 로그인 시: 로컬 캐시와 클라우드를 id 기준으로 병합(데이터 보존) 후 양쪽을 맞춘다.
// · 이후: 로컬 변경은 디바운스해서 클라우드로 푸시, 다른 기기의 변경은 실시간 수신.
// 에코(내 쓰기가 다시 내려오는 것)는 hasPendingWrites 로 걸러 무한 루프를 막는다.

import { doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
import { db } from './firebase.js'
import * as store from './store.js'

const DEBOUNCE_MS = 800

let unsubscribeSnapshot = null
let writeTimer = null
let pendingWrite = null

const docRef = (uid) => doc(db, 'users', uid)

// 상태를 Firestore에 저장 가능한 평범한 객체로 추린다(로컬 상태 모양과 동일).
function serialize(state) {
  return { todos: state.todos, lastOpenDate: state.lastOpenDate ?? null }
}

// 로컬과 클라우드를 id 기준 합집합으로 병합. 충돌(같은 id)은 클라우드 우선.
// → 어느 쪽 항목도 사라지지 않아 첫 로그인 시 데이터 유실을 막는다.
function mergeStates(local, cloud) {
  if (!cloud) return local
  const byId = new Map()
  for (const t of cloud.todos || []) byId.set(t.id, t)
  for (const t of local.todos || []) if (!byId.has(t.id)) byId.set(t.id, t)
  return {
    todos: [...byId.values()],
    lastOpenDate: cloud.lastOpenDate || local.lastOpenDate || null,
  }
}

function scheduleWrite(uid, state) {
  pendingWrite = serialize(state)
  if (writeTimer) clearTimeout(writeTimer)
  writeTimer = setTimeout(() => flushWrite(uid), DEBOUNCE_MS)
}

async function flushWrite(uid) {
  const data = pendingWrite
  pendingWrite = null
  writeTimer = null
  if (!data) return
  try {
    await setDoc(docRef(uid), data)
  } catch (error) {
    console.error('클라우드 저장 실패:', error)
  }
}

function teardown() {
  if (unsubscribeSnapshot) {
    unsubscribeSnapshot()
    unsubscribeSnapshot = null
  }
  if (writeTimer) {
    clearTimeout(writeTimer)
    writeTimer = null
  }
  pendingWrite = null
  store.setRemoteSink(null)
}

// 로그인 상태 변화 처리. onSettled 는 (병합 완료 또는 로컬 전용 확정 시) 1회 호출된다.
export function handleAuthChange(user, onSettled) {
  teardown()

  if (!user) {
    // 로그아웃/미로그인 → 로컬 전용으로 동작.
    onSettled?.()
    return
  }

  const uid = user.uid
  let firstSnapshot = true

  unsubscribeSnapshot = onSnapshot(
    docRef(uid),
    async (snap) => {
      if (snap.metadata.hasPendingWrites) return // 내가 방금 쓴 것의 에코 → 무시

      if (firstSnapshot) {
        firstSnapshot = false
        const cloud = snap.exists() ? snap.data() : null
        const merged = mergeStates(store.getState(), cloud)

        store.hydrate(merged) // 병합 결과를 화면/로컬 캐시에 반영
        try {
          await setDoc(docRef(uid), serialize(merged)) // 로컬 전용 항목을 클라우드로 올림
        } catch (error) {
          console.error('초기 동기화 저장 실패:', error)
        }
        store.setRemoteSink((state) => scheduleWrite(uid, state)) // 이후 변경은 클라우드로 푸시
        onSettled?.()
      } else if (snap.exists()) {
        store.hydrate(snap.data()) // 다른 기기의 변경 수신 → 화면 갱신
      }
    },
    (error) => {
      console.error('클라우드 동기화 구독 실패:', error)
      if (firstSnapshot) {
        firstSnapshot = false
        onSettled?.() // 실패해도 로컬로 진행
      }
    }
  )
}
