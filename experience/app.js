// 마음걸음 체험용 (교사 연수·소개용)
// - 반·번호·이름 입력 없이 '체험하기' 버튼만 누르면 시작
// - 16개 마음길이 날짜와 상관없이 모두 열림
// - '걸음 채우기'로 바로 2,000걸음
// - 서버(Firebase)와 연결하지 않고 이 기기에만 저장 → 학생 기록과 섞이지 않음
import { readings, readingHtml } from "/readings.js";

const $ = (s) => document.querySelector(s);
const GOAL = 2000;
const STORE_KEY = "mindwalk-experience";
const lessons = [
  ["나를 만나는 섬", "오늘 나를 기분 좋게 만든 작은 일은 무엇인가요?"],
  ["용기의 언덕", "최근 용기를 냈던 순간을 떠올려 보세요."],
  ["경청의 숲", "친구의 말을 잘 들었을 때 무엇을 알게 되었나요?"],
  ["감사의 연못", "오늘 고마웠던 사람과 그 이유를 적어 보세요."],
  ["협동의 다리", "함께해서 혼자보다 잘할 수 있었던 일은?"],
  ["감정의 바다", "지금 내 마음을 날씨로 표현한다면 어떤가요?"],
  ["선택의 갈림길", "좋은 선택을 위해 내가 중요하게 생각하는 것은?"],
  ["도전의 산", "포기하고 싶었지만 조금 더 해본 경험은?"],
  ["배려의 마을", "누군가를 편안하게 해 준 행동을 떠올려 보세요."],
  ["꿈의 정원", "내가 좋아하고 더 잘하고 싶은 일은 무엇인가요?"],
  ["회복의 동굴", "실수한 뒤 다시 시작하는 나만의 방법은?"],
  ["약속의 광장", "나와 친구를 위해 지키고 싶은 약속은?"],
  ["관점의 전망대", "다른 사람의 입장에서 보니 달라진 생각은?"],
  ["성장의 들판", "처음보다 달라진 나의 모습을 찾아보세요."],
  ["응원의 쉼터", "친구나 나에게 힘이 되었던 응원의 말을 떠올려 보세요."],
  ["새출발 등대", "앞으로 이어가고 싶은 마음 습관 하나는?"],
];
const points = [
  [10, 87.6], [24, 88.4], [40.8, 84.5], [58.7, 90.3], [83.7, 83.8], [79.1, 71.3], [65.6, 54.8], [50.8, 60.4],
  [13.8, 69.3], [22.7, 56.6], [18.9, 39.7], [25.6, 22.6], [46.4, 28.4], [66.7, 38.8], [82.8, 31.2], [87.2, 19.8],
];

const freshState = () => ({ started: false, progress: 0, steps: 0, seen: -1, entries: [], sent: [] });
let state = load();
let walking = false, lastMotion = 0;

function load() {
  try {
    return { ...freshState(), ...(JSON.parse(localStorage.getItem(STORE_KEY) || "null") || {}) };
  } catch {
    return freshState();
  }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
}
function toast(text) {
  $("#toast").textContent = text;
  $("#toast").classList.remove("hide");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("#toast").classList.add("hide"), 2800);
}
const isDone = (i) => Boolean(state.entries[i]);
const doneCount = () => state.entries.filter(Boolean).length;
const unsent = () => state.entries.map((e, i) => (e && !state.sent[i] ? i : null)).filter((i) => i !== null);
const firstOpen = () => lessons.findIndex((_, i) => !isDone(i));

// ---------- 화면 준비 ----------
$("#onboard").remove();
document.body.insertAdjacentHTML(
  "beforeend",
  `<div class="modal hide" id="expStart"><div class="dialog" style="width:min(480px,100%);text-align:center">
    <div class="eyebrow" style="color:var(--green)">EXPERIENCE</div>
    <h2>마음걸음 체험하기</h2>
    <p style="line-height:1.75;color:#555d56">학생들이 사용하는 마음걸음을 미리 경험해 보는 체험용 화면입니다.<br>반·번호·이름을 입력하지 않아도 돼요.</p>
    <ul style="text-align:left;line-height:1.8;color:#555d56;padding-left:20px;margin:14px 0 4px">
      <li>16개 마음길이 날짜와 상관없이 모두 열려 있어요.</li>
      <li><b>걸음 채우기</b>로 바로 2,000걸음을 채울 수 있어요.</li>
      <li>체험 기록은 이 기기에만 저장되고 학생 기록과 섞이지 않아요.</li>
    </ul>
    <button class="btn" id="startExperience" style="width:100%;margin-top:18px;padding:16px;font-size:18px">체험하기</button>
  </div></div>`,
);
$(".profile").insertAdjacentHTML("beforeend", '<button class="reset-entry" id="resetExperience" type="button">처음부터 다시</button>');
$("#journal .dialog").insertAdjacentHTML("afterbegin", '<button class="journal-close" id="closeJournal" type="button" aria-label="성찰일지 닫기">×</button>');
$("#journalBtn").insertAdjacentHTML(
  "afterend",
  '<button class="btn secondary send-teacher hide" id="sendTeacher" type="button"></button><div class="hint hide" id="sendTeacherHint" style="color:var(--orange)">학생용에서는 기록이 먼저 학생 폰에 저장되고, 이 버튼을 눌러야 선생님께 전달돼요.</div>',
);
$("#submitJournal").insertAdjacentHTML("afterend", '<div class="exp-note hide" id="aiNote">체험용에서는 예시 공감댓글이 나와요. 학생용에서는 AI 마음친구가 학생이 쓴 글에 맞춰 댓글을 달아 줘요.</div>');

// ---------- 그리기 ----------
function render() {
  const total = lessons.length,
    done = doneCount(),
    allDone = done >= total,
    ready = state.seen === state.progress,
    walkDone = state.steps >= GOAL;
  $("#topAvatar").textContent = "🧭";
  $("#topName").textContent = "체험 선생님";
  $("#heroName").textContent = "체험 선생님";
  $("#topProgress").textContent = $("#islandCount").textContent = done;
  $("#steps").textContent = state.steps.toLocaleString("ko-KR");
  $("#walkFill").style.width = Math.min(100, (state.steps / GOAL) * 100) + "%";
  $("#walkBtn").disabled = allDone || !ready || walkDone;
  $("#addBtn").disabled = allDone || !ready || walkDone;
  $("#walkBtn").textContent = walking ? "걷는 중 · 멈추기" : "걷기 시작";
  $("#journalBtn").classList.toggle("hide", allDone || !walkDone);

  if (allDone) {
    $("#phaseTitle").textContent = "16개의 마음길 완주!";
    $("#phaseCopy").textContent = "모든 성찰일지를 완성했어요. '처음부터 다시'로 새로 체험할 수 있어요.";
  } else if (!ready) {
    $("#phaseTitle").textContent = `${state.progress + 1}차시 · 먼저 읽기 자료를 확인하세요`;
    $("#phaseCopy").textContent = "지도에서 캐릭터가 있는 지점(또는 원하는 지점)을 눌러 짧은 글과 오늘의 질문을 읽어 보세요.";
  } else if (!walkDone) {
    $("#phaseTitle").textContent = `${state.progress + 1}차시 · 2,000걸음 도전`;
    $("#phaseCopy").textContent = "체험용에서는 '걸음 채우기'를 누르면 바로 다음 단계로 넘어가요.";
  } else {
    $("#phaseTitle").textContent = "걸음 완료 · 기록할 시간";
    $("#phaseCopy").textContent = "걸으며 떠오른 생각을 성찰일지에 남겨 보세요.";
  }

  $("#route").innerHTML = lessons
    .map((l, i) => {
      const done = isDone(i),
        active = !allDone && i === state.progress;
      return `<button aria-label="${i + 1}차시 ${l[0]}" style="--x:${points[i][0]}%;--y:${points[i][1]}%" title="${i + 1}차시 ${l[0]}" class="stop ${done ? "done" : active ? "active" : "open"}" data-i="${i}">${i + 1}<div class="marker">${active ? "🧭" : ""}</div><div class="stop-name">${l[0]}</div></button>`;
    })
    .join("");
  document.querySelectorAll(".stop").forEach((b) => (b.onclick = () => showCheckpoint(Number(b.dataset.i))));

  const count = unsent().length;
  $("#sendTeacher").textContent = `선생님께 보내기 · ${count}개`;
  $("#sendTeacher").classList.toggle("hide", !count);
  $("#sendTeacherHint").classList.toggle("hide", !count);
}

// ---------- 읽기 자료 → 질문 ----------
function showCheckpoint(i) {
  if (isDone(i)) return openJournal(i);
  if (i !== state.progress) {
    state.progress = i;
    state.steps = 0;
    state.seen = -1;
    walking = false;
    save();
    render();
  }
  $("#checkNo").textContent = i + 1;
  $("#checkTitle").textContent = lessons[i][0];
  $("#checkReading").innerHTML = readingHtml(i);
  $("#checkPrompt").textContent = lessons[i][1];
  $("#questionStep").classList.add("hide");
  $("#showQuestion").classList.remove("hide");
  $("#checkpoint").classList.remove("hide");
  $("#checkpoint .dialog").scrollTop = 0;
}
$("#showQuestion").onclick = () => {
  $("#showQuestion").classList.add("hide");
  $("#questionStep").classList.remove("hide");
};
$("#confirmCheckpoint").onclick = () => {
  state.seen = state.progress;
  save();
  $("#checkpoint").classList.add("hide");
  render();
  toast("문구 확인 완료. 이제 걸어볼까요?");
};

// ---------- 걷기 ----------
$("#addBtn").onclick = () => {
  state.steps = GOAL;
  walking = false;
  save();
  render();
  toast("2,000걸음 완료! 성찰일지를 작성해 보세요 🎉");
};
$("#walkBtn").onclick = async () => {
  walking = !walking;
  if (walking && typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
    try { await DeviceMotionEvent.requestPermission(); } catch {}
  }
  render();
};
window.addEventListener("devicemotion", (e) => {
  if (!walking || state.steps >= GOAL) return;
  const a = e.accelerationIncludingGravity;
  if (!a) return;
  const mag = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
  const now = Date.now();
  if (mag > 12 && now - lastMotion > 350) {
    lastMotion = now;
    state.steps++;
    if (state.steps >= GOAL) {
      walking = false;
      toast("2,000걸음 완료! 성찰일지를 작성해 보세요 🎉");
    }
    if (state.steps % 10 === 0 || state.steps >= GOAL) {
      save();
      render();
    }
  }
});

// ---------- 성찰일지 ----------
function sampleReply(text) {
  const key = text.includes("친구")
    ? "친구를 떠올리며 쓴 마음이 참 따뜻해요."
    : text.includes("힘") || text.includes("어려")
      ? "어려운 마음도 솔직하게 바라본 점이 정말 용기 있어요."
      : "오늘의 마음을 이렇게 자세히 들여다본 것이 참 멋져요.";
  return `🤖 마음친구의 공감댓글 (체험용 예시)\n${key} 기록 속에서 한 뼘 자란 마음이 느껴져요. 다음 걸음도 서두르지 말고, 지금처럼 나답게 이어가 봐요!`;
}
function openJournal(i) {
  const e = state.entries[i];
  $("#lessonNo").textContent = i + 1;
  $("#journalTitle").textContent = lessons[i][0];
  $("#journalReadingBody").innerHTML = readingHtml(i);
  $("#journalReading").open = false;
  $("#prompt").textContent = lessons[i][1];
  $("#entry").value = e?.text || "";
  $("#entry").readOnly = Boolean(e);
  $("#aiReply").textContent = e?.reply || "";
  $("#aiReply").classList.toggle("hide", !e);
  $("#aiNote").classList.toggle("hide", !e);
  $("#submitJournal").dataset.mode = e ? "confirm" : "write";
  $("#submitJournal").dataset.index = i;
  $("#submitJournal").textContent = e ? "확인" : "기록하기";
  $("#journal").classList.remove("hide");
}
$("#journalBtn").onclick = () => openJournal(state.progress);
$("#closeJournal").onclick = () => $("#journal").classList.add("hide");
$("#submitJournal").onclick = () => {
  const button = $("#submitJournal");
  if (button.dataset.mode === "confirm") {
    $("#journal").classList.add("hide");
    return render();
  }
  const text = $("#entry").value.trim();
  if (text.length < 15) return toast("생각을 조금 더 자세히, 15자 이상 적어주세요");
  const i = Number(button.dataset.index);
  const reply = sampleReply(text);
  state.entries[i] = { text, reply, date: new Date().toISOString() };
  state.sent[i] = false;
  const next = firstOpen();
  state.progress = next >= 0 ? next : i;
  state.steps = 0;
  state.seen = -1;
  walking = false;
  save();
  $("#entry").readOnly = true;
  $("#aiReply").textContent = reply;
  $("#aiReply").classList.remove("hide");
  $("#aiNote").classList.remove("hide");
  button.dataset.mode = "confirm";
  button.textContent = "확인";
  render();
  toast("기록을 저장했어요. 다음 마음섬이 열렸어요");
};
$("#sendTeacher").onclick = () => {
  const list = unsent();
  list.forEach((i) => (state.sent[i] = true));
  save();
  render();
  toast(`${list.length}개 기록 보내기 체험 완료! (체험용이라 실제로 전송되지는 않아요)`);
};

// ---------- 시작과 초기화 ----------
$("#startExperience").onclick = () => {
  state.started = true;
  save();
  $("#expStart").classList.add("hide");
  render();
  showCheckpoint(state.progress);
};
$("#resetExperience").onclick = () => {
  if (!confirm("체험 기록을 모두 지우고 처음부터 다시 시작할까요?")) return;
  state = { ...freshState(), started: true };
  walking = false;
  save();
  render();
  toast("처음부터 다시 시작해요");
};

if (state.progress >= lessons.length || isDone(state.progress)) state.progress = Math.max(0, firstOpen());
render();
if (!state.started) $("#expStart").classList.remove("hide");
