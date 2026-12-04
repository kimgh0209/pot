// 둘이 쓰는 가계부 맞추기. 저장 서비스(backend)를 몰라도 되게 만들었다.
// backend.watch(경로, 콜백, 실패콜백), backend.set(경로, id, 값), backend.remove(경로, id)
export const LISTS = ["items", "salaries", "fixed", "bills", "sent", "loans", "extras"];
const SETTINGS = ["payday", "pays", "credit", "offset"];

// 키 순서가 달라도 같은 값이면 같은 글자가 되게 한다.
const stable = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x);
const settingsOf = d => Object.fromEntries(SETTINGS.map(k => [k, d[k]]));

export function createSync({backend, getData, setData, clean, onRemote, onReady, onError}){
  // 저장소에 있다고 알고 있는 내용
  const known = Object.fromEntries(LISTS.map(n => [n, new Map()]));
  let knownSettings = null;
  const waiting = new Set([...LISTS, "settings"]);
  let ready = false;

  function arrived(name, fromServer){
    // 서버에서 확인했거나, 전에 맞춰 둔 사본이 있으면 준비된 것으로 본다.
    if (fromServer) waiting.delete(name);
    if (!ready && !waiting.size){ ready = true; onReady(); }
    else if (ready) onRemote();
  }

  function start({trustCache = false} = {}){
    LISTS.forEach(name => backend.watch(name, (docs, fromCache) => {
      known[name] = new Map(docs.map(d => [d.id, stable(d)]));
      setData(clean({...getData(), [name]: docs}));
      arrived(name, trustCache || !fromCache);
    }, onError));
    backend.watch("settings", (docs, fromCache) => {
      const remote = docs[0];
      const next = clean({...getData(), ...(remote || {payday: 21, pays: [], credit: {}, offset: null})});
      knownSettings = stable(settingsOf(next));
      setData(next);
      arrived("settings", trustCache || !fromCache);
    }, onError);
  }

  // 이 기기에서 바뀐 것만 저장소에 보낸다.
  function push(){
    if (!ready) return false;
    const data = getData();
    LISTS.forEach(name => {
      const now = new Map(data[name].map(x => [x.id, JSON.parse(JSON.stringify(x))]));
      const before = known[name];
      known[name] = new Map([...now].map(([id, x]) => [id, stable(x)]));
      now.forEach((x, id) => { if (before.get(id) !== stable(x)) backend.set(name, id, x).catch(onError); });
      before.forEach((_, id) => { if (!now.has(id)) backend.remove(name, id).catch(onError); });
    });
    const settings = stable(settingsOf(data));
    if (settings !== knownSettings){
      knownSettings = settings;
      backend.set("settings", "home", JSON.parse(settings)).catch(onError);
    }
    return true;
  }

  const isEmpty = () => LISTS.every(n => !known[n].size);
  return {start, push, isEmpty};
}

// 이 기기에만 있던 기록을 같이 쓰는 가계부에 합친다. 이미 있는 것은 그대로 둔다.
export function mergeLocal(shared, local){
  const out = {...shared};
  LISTS.forEach(name => {
    const ids = new Set(shared[name].map(x => x.id));
    out[name] = [...shared[name], ...local[name].filter(x => !ids.has(x.id))];
  });
  out.pays = [...new Set([...shared.pays, ...local.pays])];
  out.credit = {...local.credit, ...shared.credit};
  out.offset = shared.offset ?? local.offset;
  if (!shared.salaries.length && !shared.fixed.length) out.payday = local.payday;
  return out;
}
