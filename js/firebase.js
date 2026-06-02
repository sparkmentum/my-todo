// Firebase 앱 초기화 — auth/db 싱글톤을 한 곳에서 만들어 공유한다.
// CDN(ESM) 모듈을 직접 import 하므로 별도 빌드 단계가 필요 없다.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
import { firebaseConfig } from './firebase-config.js'

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
