// 화면(index.html)과 같이 쓰기 기능을 잇는다.
import {createSync, mergeLocal, LISTS} from "./sync-core.js";

const BACKUP = KEY + "-backup", SEEN = KEY + "-synced";
const gate = id => $(id);
const showGate = part => {
  $("gate").hidden = !part;
  ["gateWait", "loginForm", "moveBox"].forEach(id => gate(id).hidden = id !== part);
};
const countOf = d => LISTS.reduce((a, n) => a + d[n].length, 0);
const readLocal = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(null); } };

function status(text){ $("syncStatus").textContent = text; $("syncError").textContent = text; $("syncError").hidden = !text; }

// 상대가 고친 내용을 보여준다. 입력 중인 칸은 건드리지 않는다.
let pending = false;
function refresh(){
  const typing = document.activeElement && document.activeElement.closest("main") && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (typing || (tab === "home" && (!$("payForm").hidden || !$("balForm").hidden || !$("loanForm").hidden || !$("extraForm").hidden))){ pending = true; return; }
  pending = false;
  if (tab === "home") renderHome();
  if (tab === "fixed") renderFixed();
  if (tab === "list") renderList();
  if (tab === "settings") renderSettings();
  if (tab === "write") renderForm();
  const p = periodFor(viewDate);
  $("periodLabel").textContent = monthName(p);
}
document.addEventListener("focusout", () => setTimeout(() => { if (pending) refresh(); }, 100));

window.startCloud = service => {
  let started = false;
  service.onUser(user => {
    if (!user){
      if (!started) showGate("loginForm");
      return;
    }
    if (started) return;
    started = true;
    showGate("gateWait");
    $("who").textContent = user.email;

    // 로그인 전에 이 기기에만 적어 둔 기록
    const local = readLocal();
    data = clean(null);
    const sync = createSync({
      backend: service.backend,
      getData: () => data,
      setData: next => data = next,
      clean,
      onRemote: refresh,
      onReady(){
        cloud = sync;
        localStorage.setItem(SEEN, "1");
        const open = () => { showGate(null); resetForm(); resetFixed(); show(countOf(data) ? "home" : "help"); };
        if (!countOf(local)) return open();
        $("moveText").textContent = `이 휴대폰에 따로 적어 둔 기록이 ${countOf(local)}건 있어. 같이 쓰는 가계부에 올릴까?`;
        const done = () => { localStorage.setItem(BACKUP, JSON.stringify(local)); localStorage.removeItem(KEY); open(); };
        $("moveYes").onclick = () => { data = mergeLocal(data, local); sync.push(); done(); };
        $("moveNo").onclick = done;
        showGate("moveBox");
      },
      onError(error){
        const denied = error && error.code === "permission-denied";
        const text = denied ? "이 계정은 가계부를 볼 수 없어." : "저장소와 연결하지 못했어. 인터넷을 확인해 줘.";
        status(text); $("gateText").textContent = text;
      }
    });
    sync.start({trustCache: localStorage.getItem(SEEN) === "1" && !navigator.onLine});
  });

  $("loginForm").onsubmit = async e => {
    e.preventDefault();
    $("loginError").textContent = "확인하고 있어…";
    try { await service.signIn($("loginEmail").value.trim(), $("loginPassword").value); $("loginPassword").value = ""; $("loginError").textContent = ""; }
    catch (error){
      $("loginError").textContent = error.code === "auth/network-request-failed" ? "인터넷을 확인해 줘."
        : error.code === "auth/too-many-requests" ? "여러 번 틀렸어. 잠시 뒤에 다시 해 줘." : "이메일이나 비밀번호가 맞지 않아.";
    }
  };
  $("loginReset").onclick = async () => {
    const email = $("loginEmail").value.trim();
    if (!email) return $("loginError").textContent = "위에 이메일을 먼저 적어 줘.";
    try { await service.reset(email); $("loginError").textContent = "등록된 주소라면 비밀번호 재설정 메일이 갈 거야."; }
    catch { $("loginError").textContent = "메일을 보내지 못했어."; }
  };
  $("logout").onclick = async e => {
    if (e.target.textContent !== "한 번 더 누르면 로그아웃") return e.target.textContent = "한 번 더 누르면 로그아웃";
    await service.signOut();
    localStorage.removeItem(SEEN);
    location.reload();
  };
};

// 저장 서비스를 불러오지 못하면 알려 준다.
import("./cloud.js").catch(() => {
  showGate("gateWait");
  $("gateText").textContent = "연결하지 못했어. 인터넷을 확인하고 앱을 다시 열어 줘.";
});
