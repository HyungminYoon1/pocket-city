import { $, freshSeed, cleanSeed, announce, tool } from "./core.js";
import { BUILDINGS, MAX_TURNS, RULE_VERSION, SCENARIOS, createCity, offers, evaluateCity, goals, scenarioFeedback, place, pass, replay } from "./model.js";
import { emptyRecord, completedCount, recommendedScenario, recordTurn } from "./campaign.js";
import { loadRecord, saveRecord, clearRecord, cityGuard } from "./storage.js";
import { reportCompletion, clearProgress } from "./progress.js";
let storageMessage = "";
const guardCity = cityGuard();
function editCity(action) {
  return guardCity(action, () => {
    const notice = "다른 탭에서 도시 기록이 바뀌어 이번 조작을 저장하지 않았습니다.";
    announce(notice);
    if (confirm(notice + " 최신 기록을 불러올까요?")) location.reload();
  });
}
let storageBlocked = false;
let record = loadRecord(undefined, (message, blocked) => {
  storageMessage = message;
  storageBlocked = !!blocked;
});
let state, selected = 0, resumeState = null;
const planningChallenges = {
  foundations: "확장 순서를 비교하세요. 같은 코드로 주택을 먼저 짓는 계획과 도로·발전소·상점을 먼저 확보하는 계획을 각각 실행하고, 8턴 점검의 신뢰·수입·단절을 기록하세요. 4턴 부담 유예가 끝난 뒤에도 버틸 수 있는 이유를 설명해 보세요.",
  garden: "10턴에 폭염 대비 여유 전력을 계산하세요. 주택 3채의 수요 6에 폭염 2와 상점·진료소 수요를 더해야 합니다. 공원과 진료소 중 어느 쪽으로 9명을 지원할지 정하고, 전력·유지비·발전소 옆 주택의 오염 노출을 함께 비교하세요.",
  transit: "연결 주민 12명과 11턴 이후 통근 수요 6을 감당하려면 연결 도로가 최소 6칸 필요합니다(중앙 도로 포함). 길이 늘어도 주택·공원·상점을 놓을 땅이 남는지 확인하고, 14턴 혼잡 0 점검과 최종 서비스 9명 목표를 함께 만족시키세요.",
};
try {
  if (record.current) {
    resumeState = replay(record.current.seed, record.current.actions, record.current.scenario, record.current.version);
    if (resumeState.outcome !== "playing") resumeState = null;
  }
} catch { storageMessage = "저장된 진행을 재현할 수 없습니다. 새 도시를 시작하세요."; }
$("resume").hidden = !resumeState;
for (const [id, s] of Object.entries(SCENARIOS)) {
  const option = document.createElement("option");
  option.value = id;
  option.textContent = s.name;
  $("scenario").append(option);
}
let savedTurn = record.current ? record.current.actions.length + 1 : 0;
let unsaved = false;
function showSaveState(saved) {
  unsaved = !saved;
  if (saved) savedTurn = record.current ? record.current.actions.length + 1 : 0;
  const previous = savedTurn ? " 마지막 저장은 " + savedTurn + "턴입니다." : "";
  const warning = $("turn-warning");
  warning.hidden = saved;
  warning.textContent = saved ? "" : "기기에 저장하지 못했습니다. 이번 진행은 이 탭에서만 유지됩니다." + previous;
  $("storage-mode").textContent = saved ? "이 브라우저에 저장" : "현재 진행은 이 탭에서만 유지";
}
const saveError = "도시 기록을 저장할 수 없습니다. 이번 진행은 새로고침하면 사라집니다.";
function save() {
  const saved = saveRecord(record);
  showSaveState(saved);
  if (!saved) announce(saveError);
  else if ($("notice").textContent === saveError) announce("");
  return saved;
}
function start(seed = freshSeed(), scenario = $("scenario").value) {
  state = createCity(cleanSeed(seed), scenario);
  $("seed").value = state.seed;
  selected = 0;
  $("scenario").value = scenario;
  $("status").textContent = "건물 선택 → 빈 땅 건설. 4턴까지 부담 0 · 6턴까지 서비스·환경 부담 유예.";
  announce("");
  render();
}
function records() {
  $("history").replaceChildren();
  if (!record.history.length) {
    const p = document.createElement("p");
    p.textContent = "완료 기록 없음";
    $("history").append(p);
  }
  for (const h of [...record.history].reverse()) {
    const row = document.createElement("div"), a = document.createElement("span"), b = document.createElement("strong");
    row.className = "history-row";
    const modern = h.version === RULE_VERSION && Object.hasOwn(SCENARIOS, h.scenario);
    a.textContent = (modern ? SCENARIOS[h.scenario].name + (h.outcome === "won" ? " · 성공" : " · 미달") : "이전 규칙 v1") + " · " + h.seed + " · " + h.date.slice(0, 10);
    b.textContent = h.score + "점";
    row.append(a, b);
    $("history").append(row);
  }
  const count = completedCount(record), nextId = recommendedScenario(record);
  $("record-summary").textContent = "캠페인 " + count + "/3 · 최근 완료 " + record.history.length + "/10 · " + (unsaved ? "이 탭에서만 진행 중" + (savedTurn ? " · 마지막 저장 " + savedTurn + "턴" : "") : "저장된 진행 " + (record.current ? "있음" : "없음"));
  $("progress").textContent = nextId ? "다음 추천: " + SCENARIOS[nextId].name : "세 임무 완료";
  $("achievements").replaceChildren(...Object.entries(SCENARIOS).map(([id, s]) => {
    const p = document.createElement("p"), won = Object.hasOwn(record.achievements, id);
    p.className = won ? "done" : "";
    p.textContent = (won ? "✓ 완료 · " : "○ 미완료 · ") + s.name;
    return p;
  }));
}
function showMetrics(m) {
  $("budget").textContent = state.budget;
  $("population").textContent = m.population;
  $("power").textContent = m.supply + " / " + m.need;
  $("environment").textContent = m.environment;
  $("score").textContent = m.score;
  $("trust").textContent = state.trust;
  $("trust").parentElement.classList.toggle("critical", state.trust < 35);
  $("services").textContent = m.served + " / " + m.population;
  $("transport").textContent = m.trafficDemand + " / " + m.capacity;
  $("economy").textContent = "턴 수입 " + m.income + " − 유지비 " + m.upkeep + " = " + signed(m.netIncome);
  $("diagnostics").textContent = "단절 " + m.isolated + " · 전력 부족 " + m.shortage + " · 실업 " + m.unemployment + " · 혼잡 " + m.traffic + " · 오염 노출 " + m.exposed;
  $("goals").replaceChildren(...goals(state).map(g => {
    const p = document.createElement("p");
    p.className = g.met ? "done" : "";
    p.textContent = (g.met ? "● " : "○ ") + g.label + " · 현재 " + g.value;
    return p;
  }));
}
const signed = n => (n >= 0 ? "+" : "") + n;
function render() {
  const m = evaluateCity(state), scenario = SCENARIOS[state.scenario], done = state.outcome !== "playing";
  showMetrics(m);
  $("turn").textContent = String(Math.min(MAX_TURNS, state.turn + (done ? 0 : 1))).padStart(2, "0");
  $("city-name").textContent = "도시 " + state.seed.slice(0, 18);
  $("mission-title").textContent = scenario.name;
  $("mission-copy").textContent = scenario.subtitle;
  $("planning-challenge").textContent = planningChallenges[state.scenario];
  $("event-status").textContent = (state.turn >= scenario.event.turn ? "적용 중" : scenario.event.turn + "턴") + " · " + scenario.event.name + ": " + scenario.event.desc;
  $("active-scenario").textContent = "선택 변경은 새 도시에 적용";
  $("timeline").replaceChildren();
  for (const entry of [...scenario.checkpoints, scenario.event].sort((a, b) => a.turn - b.turn)) {
    const p = document.createElement("p"), title = document.createElement("strong"), detail = document.createElement("span"), result = state.checkpoints.find(c => c.turn === entry.turn);
    p.className = result ? result.met ? "done" : "critical" : state.turn >= entry.turn ? "done" : "";
    title.textContent = entry.turn + "턴 · " + entry.name + (result ? result.met ? " · 통과" : " · 미달" : state.turn >= entry.turn ? " · 적용 중" : "");
    detail.textContent = (entry.hint || entry.desc) + (result ? result.met ? " · 예산 +4" : " · 신뢰 −12" : "");
    p.append(title, detail);
    $("timeline").append(p);
  }
  $("city").replaceChildren();
  state.board.forEach((cell, i) => {
    const b = document.createElement("button");
    b.className = "plot " + (cell.terrain === "water" ? "water" : cell.building || "empty");
    const disconnected = cell.building && cell.building !== "park" && !m.connected[i];
    if (disconnected) b.classList.add("disconnected");
    if (cell.building === "home" && !m.serviced[i]) b.classList.add("unserved");
    b.disabled = done || cell.terrain === "water";
    const description = cell.terrain === "water" ? "강" : cell.building ? BUILDINGS[cell.building].name + (disconnected ? " · 도로 단절" : "") + (cell.building === "home" ? m.serviced[i] ? " · 서비스 있음" : " · 서비스 없음" : "") : "빈 땅";
    b.setAttribute("aria-label", (Math.floor(i / 5) + 1) + "행 " + ((i % 5) + 1) + "열 " + description);
    if (cell.building) {
      const block = document.createElement("span"), name = document.createElement("span");
      block.className = "building"; block.textContent = BUILDINGS[cell.building].symbol;
      name.className = "plot-name"; name.textContent = BUILDINGS[cell.building].name;
      b.append(block, name);
      if (disconnected || (cell.building === "home" && !m.serviced[i])) {
        const badge = document.createElement("span"); badge.className = "plot-alert";
        badge.textContent = disconnected ? "단절" : "서비스"; b.append(badge);
      }
    }
    b.onclick = event => {
      if (!$("city").contains(b)) return;
      else build(i, event.detail === 0 ? b : null);
    };
    b.onpointerenter = b.onfocus = b.onpointerleave = b.onblur = refreshPreview;
    $("city").append(b);
  });
  $("offers").replaceChildren(...offers(state).map((type, i) => {
    const data = BUILDINGS[type], button = document.createElement("button");
    button.className = "offer" + (selected === i ? " selected" : "");
    button.disabled = done || state.budget < data.cost;
    button.setAttribute("aria-pressed", String(selected === i));
    const left = document.createElement("div"), n = document.createElement("strong"), desc = document.createElement("small"), cost = document.createElement("span");
    n.textContent = data.name; desc.textContent = data.desc; left.append(n, desc);
    cost.textContent = "비용 " + data.cost; button.append(left, cost);
    button.onclick = () => { selected = i; render(); $("offers").children[i].focus(); };
    return button;
  }));
  $("forecast").textContent = [1, 2, 3].filter(n => state.turn + n < MAX_TURNS).map(n => "다음 " + n + "턴: " + offers({ ...state, turn: state.turn + n }).map(t => BUILDINGS[t].name).join(" / ")).join(" · ");
  $("pass").disabled = done;
  const feedback = scenarioFeedback(state);
  $("feedback").replaceChildren(...feedback.slice(0, 3).map(text => {
    const p = document.createElement("p"); p.textContent = text; return p;
  }));
  if (!feedback.length) $("feedback").textContent = state.outcome === "won" ? "최종 목표 달성" : done ? "신뢰 0 · 계획 중단" : "현재 목표 충족 · 20턴까지 유지";
  if (!done) {
    const next = pass(state);
    $("pass").textContent = "건설 쉬기 · 예산 " + signed(next.budget - state.budget) + " · 신뢰 " + signed(next.trust - state.trust);
  }
  refreshPreview();
  records();
  $("endgame").hidden = !done;
  if (done) showResult();
}
function refreshPreview() {
  const city = $("city"), active = document.activeElement;
  const focused = city.contains(active) && active.matches(".plot:not(:disabled)") ? active : null;
  const target = focused || city.querySelector(".plot:hover:not(:disabled)");
  // Resolve against the current board so delayed events from replaced plots cannot reset it.
  preview(target ? Array.from(city.children).indexOf(target) : undefined);
}
function preview(index) {
  if (state.outcome !== "playing") { $("preview").textContent = state.reason; return; }
  const type = offers(state)[selected], b = BUILDINGS[type];
  let message = b.name + " · 비용 " + b.cost + " · " + b.desc;
  if (Number.isInteger(index)) {
    const cell = state.board[index], m = evaluateCity(state);
    if (cell.building) message = BUILDINGS[cell.building].name + " · " + (m.connected[index] ? "중앙 도로 연결" : cell.building === "park" ? "공원은 도로 없이 환경·인접 서비스 제공" : "도로 단절") + (cell.building === "home" ? m.serviced[index] ? " · 생활 서비스 있음" : " · 공원 인접 또는 연결·가동 진료소(거리 2) 필요" : "");
    else if (cell.terrain === "land") {
      try {
        const next = place(state, index, selected), n = evaluateCity(next);
        message = b.name + " 건설·턴 정산 후: 예산 " + next.budget + " (" + signed(next.budget - state.budget) + ") · 신뢰 " + next.trust + " (" + signed(next.trust - state.trust) + ") · 전력 " + n.supply + "/" + n.need + " · 서비스 " + n.served + "/" + n.population + " · 혼잡 " + n.traffic + " · 환경 " + n.environment;
        if (next.lastTurn.checkpoint) message += next.lastTurn.checkpoint.met ? " · 점검 통과" : " · 점검 미달";
        if (next.outcome !== "playing") message += " · " + next.reason;
      } catch (e) { message = e.message; }
    }
  }
  $("preview").textContent = message;
}
function showResult() {
  $("endgame").replaceChildren();
  const h = document.createElement("h2"), p = document.createElement("p"), retry = document.createElement("button");
  h.textContent = (state.outcome === "won" ? "임무 성공" : "임무 미달") + " · " + evaluateCity(state).score + "점";
  p.textContent = state.reason;
  retry.textContent = "같은 조건 재도전";
  retry.onclick = () => newGame(state.seed, state.scenario);
  $("endgame").append(h, p, retry);
  const gaps = scenarioFeedback(state);
  if (gaps.length) {
    const list = document.createElement("ul");
    for (const text of gaps) { const item = document.createElement("li"); item.textContent = text; list.append(item); }
    $("endgame").append(list);
  }
  if (state.outcome === "won") {
    const ids = Object.keys(SCENARIOS), nextId = ids[ids.indexOf(state.scenario) + 1];
    if (nextId) {
      const next = document.createElement("button"); next.textContent = "다음 임무 · " + SCENARIOS[nextId].name;
      next.onclick = () => newGame(state.seed, nextId); $("endgame").append(next);
    }
  }
}
function update(next) {
  state = next;
  record = recordTurn(record, state, new Date().toISOString());
  if (state.outcome !== "playing") {
    resumeState = null;
  } else {
    resumeState = state;
  }
  $("resume").hidden = true;
  if (save() && state.outcome === "won" && !reportCompletion(completedCount(record))) announce("도시 기록은 저장했지만 갤러리 완료 표시를 저장할 수 없습니다.");
  const choices = offers(state);
  selected = Math.max(0, choices.findIndex(type => BUILDINGS[type].cost <= state.budget));
  const last = state.lastTurn;
  $("status").textContent = "수입 " + last.income + " − 유지비 " + last.upkeep + " · 신뢰 " + signed(last.trustDelta) + (last.debt ? " · 미지급 비용 " + last.debt + " (비용당 신뢰 −3)" : "") + (last.event ? " · " + SCENARIOS[state.scenario].event.name + " 시작" : "") + (last.checkpoint ? last.checkpoint.met ? " · 점검 통과: 예산 +4" : " · 점검 미달: 신뢰 −12" : "");
  render();
}
function build(index, keyboardTarget) {
  if (state.outcome !== "playing") return;
  const offer = selected, originalFocus = document.activeElement;
  return editCity(() => {
    if (keyboardTarget && !$("city").contains(keyboardTarget)) return;
    const follow = keyboardTarget && document.activeElement === originalFocus;
    try { update(place(state, index, offer)); }
    catch (e) { $("status").textContent = e.message; return; }
    // The storage lock can defer the turn. Focus the new board after it renders.
    if (!follow) return;
    if (state.outcome !== "playing") {
      const result = $("endgame").querySelector("h2");
      result.tabIndex = -1;
      result.focus();
      return;
    }
    const empty = cell => cell.terrain === "land" && !cell.building;
    const next = state.board.findIndex((cell, i) => i > index && empty(cell));
    const target = next >= 0 ? next : state.board.findIndex(empty);
    if (target >= 0) $("city").children[target].focus();
    else $("pass").focus();
  });
}
$("pass").onclick = () => editCity(() => { if (state.outcome === "playing") update(pass(state)); });
function newGame(seed, scenario = $("scenario").value) {
  return editCity(() => replaceCity(seed, scenario));
}
function replaceCity(seed, scenario) {
  if (state && state.turn > 0 && state.outcome === "playing" && !confirm("진행 중인 도시 대신 새 도시를 시작할까요?")) {
    $("seed").value = state.seed;
    $("scenario").value = state.scenario;
    return;
  }
  record.current = null; resumeState = null; $("resume").hidden = true; start(seed, scenario); save(); records();
}
$("new-city").onclick = () => newGame(freshSeed());
$("seed-form").onsubmit = (event) => {
  event.preventDefault();
  try {
    newGame(cleanSeed($("seed").value));
  } catch (error) {
    announce(error.message);
  }
};
function showSavedCity() {
  state = resumeState;
  $("seed").value = state.seed;
  selected = 0;
  $("scenario").value = state.scenario;
  render();
  $("status").textContent = "저장된 도시를 이어갑니다.";
}
$("resume").onclick = () => {
  if (!resumeState) return;
  $("resume").hidden = true;
  showSavedCity();
};
$("clear").onclick = () => editCity(() => {
  if (confirm("캠페인 업적, 최근 완료 기록, 저장된 진행을 삭제할까요?")) {
    if (!clearRecord()) { announce("도시 기록을 삭제할 수 없습니다."); return; }
    const summaryCleared = clearProgress();
    record = emptyRecord(); showSaveState(true); resumeState = null; $("resume").hidden = true; start();
    announce(summaryCleared ? "도시 기록을 삭제했습니다." : "도시 기록은 삭제했지만 갤러리 완료 표시를 삭제할 수 없습니다.");
  }
});
tool("start_city", "새 도시 시작 · 진행 중 판 초기화", {
  type: "object", properties: { seed: { type: "string", maxLength: 40 }, scenario: { type: "string", enum: Object.keys(SCENARIOS) } }, required: ["seed"], additionalProperties: false,
}, input => {
  const seed = cleanSeed(input?.seed), scenario = input?.scenario ?? "foundations";
  if (!Object.hasOwn(SCENARIOS, scenario)) throw Error("Invalid scenario");
  return editCity(() => {
    record.current = null; resumeState = null; $("resume").hidden = true; start(seed, scenario); save(); records();
    return { seed: state.seed, scenario: state.scenario, version: RULE_VERSION, turn: state.turn, budget: state.budget };
  });
});
if (resumeState) showSavedCity();
else start();
if (storageBlocked) $("storage-mode").textContent = "저장 불가 · 이 탭에서만 유지";
if (storageMessage) announce(storageMessage);
