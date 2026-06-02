// Google 로그인/로그아웃과 로그인 상태 변화 구독.

import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'
import { auth } from './firebase.js'

const provider = new GoogleAuthProvider()

export async function signIn() {
  try {
    await signInWithPopup(auth, provider)
  } catch (error) {
    console.error('Google 로그인 실패:', error)
    throw new Error('로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.')
  }
}

export async function signOutUser() {
  try {
    await signOut(auth)
  } catch (error) {
    console.error('로그아웃 실패:', error)
    throw new Error('로그아웃에 실패했습니다.')
  }
}

// 로그인 상태가 바뀔 때(최초 부팅 포함) cb(user|null) 호출. 구독 해제 함수를 반환.
export function onChange(cb) {
  return onAuthStateChanged(auth, cb)
}
