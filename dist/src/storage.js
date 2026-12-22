import { RECORD_KEY, RECORD_LIMIT, normalizeRecord, emptyRecord } from "./campaign.js";
import { RULE_VERSION } from "./model.js";

export function loadRecord(storage, onIssue = () => {}) {
  try {
    let raw;
    try {
      storage ??= globalThis.localStorage;
      raw = storage.getItem(RECORD_KEY);
    } catch {
      onIssue("저장 권한을 확인하세요. 지금은 이 탭에서만 진행할 수 있습니다.", true);
      return emptyRecord();
    }
    if (!raw) return emptyRecord();
    if (raw.length > RECORD_LIMIT) throw Error("Record too large");
    const saved = JSON.parse(raw), record = normalizeRecord(saved);
    if (saved?.current && !record.current) onIssue(saved.current.version !== RULE_VERSION ? "이전 규칙의 진행은 이어갈 수 없습니다." : "저장된 진행을 재현할 수 없습니다.");
    return record;
  } catch { onIssue("도시 기록을 불러올 수 없습니다."); return emptyRecord(); }
}
export function saveRecord(record, storage) {
  try {
    storage ??= globalThis.localStorage;
    const raw = JSON.stringify(normalizeRecord(record));
    if (raw.length > RECORD_LIMIT) return false;
    storage.setItem(RECORD_KEY, raw);
    return true;
  } catch { return false; }
}
export function clearRecord(storage) {
  try { storage ??= globalThis.localStorage; storage.removeItem(RECORD_KEY); return true; } catch { return false; }
}

// A city is a single replay. Never splice actions from separate branches.
export function cityGuard(storage) {
  function snapshot() {
    try { return (storage ?? globalThis.localStorage).getItem(RECORD_KEY); }
    catch { return undefined; }
  }
  let observed = snapshot();
  return function run(action, conflict) {
    function check() {
      const latest = snapshot();
      if (latest !== undefined && latest !== observed) return conflict();
      const result = action();
      observed = snapshot();
      return result;
    }
    const locks = globalThis.navigator?.locks;
    return locks ? locks.request(RECORD_KEY, check) : check();
  };
}
