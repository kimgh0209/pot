// Firebase 로그인과 저장소 연결
import {initializeApp} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut}
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc,
  onSnapshot, setDoc, deleteDoc, terminate, clearIndexedDbPersistence}
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// 이 값들은 어느 프로젝트인지 알려 주는 공개 정보다. 기록은 보안 규칙이 지킨다.
const app = initializeApp({
  apiKey: "AIzaSyCVNA27AUg6wiswI5l8T-WuPNTvZv02cJg",
  authDomain: "jina-pot.firebaseapp.com",
  projectId: "jina-pot",
  storageBucket: "jina-pot.firebasestorage.app",
  messagingSenderId: "845524241967",
  appId: "1:845524241967:web:24eb40cbb5e27d326d80da"
});
const auth = getAuth(app);
const db = initializeFirestore(app, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})});

// 저장 경로: pot/home (설정), pot/home/{items,salaries,...}/{id}
const home = doc(db, "pot", "home");
const key = id => encodeURIComponent(id);
const backend = {
  watch(name, next, fail){
    const options = {includeMetadataChanges: true};
    if (name === "settings")
      return onSnapshot(home, options, s => next(s.exists() ? [s.data()] : [], s.metadata.fromCache), fail);
    return onSnapshot(collection(home, name), options, s => next(s.docs.map(d => d.data()), s.metadata.fromCache), fail);
  },
  set: (name, id, value) => setDoc(name === "settings" ? home : doc(home, name, key(id)), value),
  remove: (name, id) => deleteDoc(doc(home, name, key(id)))
};

window.startCloud({
  backend,
  onUser: callback => onAuthStateChanged(auth, callback),
  signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
  reset: email => sendPasswordResetEmail(auth, email),
  async signOut(){
    await signOut(auth);
    // 로그아웃하면 이 기기에 남은 사본도 지운다.
    await terminate(db);
    await clearIndexedDbPersistence(db).catch(() => {});
  }
});
