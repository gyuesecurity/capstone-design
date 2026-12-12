const actionNames = {
  EVIDENCE_REGISTERED: "증거 등록",
  EVIDENCE_DOWNLOADED: "파일 다운로드",
  EVIDENCE_REMOVED: "증거 목록에서 삭제",
  INTEGRITY_VERIFIED: "무결성 검증",
  PERMISSION_GRANTED: "공유 권한 부여",
  PERMISSION_REVOKED: "공유 권한 회수",
  REPORT_INCLUDED: "보고서 포함",
  PACKAGE_EXPORTED: "패키지 반출",
  PACKAGE_DOWNLOADED: "패키지 다운로드",
  ACCESS_DENIED: "접근 거부",
};

const time = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "medium",
});

function formatTime(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? time.format(date) + " (KST)" : "시간 기록 없음";
}

async function load(evidenceId, route = "") {
  const endpoint = "/api/evidence/" + encodeURIComponent(evidenceId) + "/custody" + route;
  return (await window.EvidenceApi.request(endpoint)).json();
}

function addEvent(list, event, subject) {
  const row = document.createElement("li");
  const action = actionNames[event.eventType] || event.eventType;
  row.textContent = [action, subject, formatTime(event.eventTime), event.actor?.name || "이름 미기록",
    event.result === "FAILURE" ? "실패" : ""].filter(Boolean).join(" · ");
  list.append(row);
}

export async function showPreviewCustody(id, list, status) {
  const { events } = await load(id);
  for (const event of events) addEvent(list, event);
  status.hidden = events.length > 0;
  status.textContent = events.length ? "" : "기록된 관리 이력이 없습니다.";
}

export async function showEvidenceCustody(layer, evidenceId) {
  const list = layer.querySelector("[data-custody-events]");
  const status = layer.querySelector("[data-custody-status]");
  const verification = layer.querySelector("[data-custody-verification]");
  const button = layer.querySelector("[data-custody-verify]");
  button.addEventListener("click", async () => {
    button.disabled = true;
    verification.textContent = "이력 무결성을 확인하는 중…";
    try {
      const result = await load(evidenceId, "/verify");
      verification.textContent = result.valid && result.eventCount > 0
        ? `이력 무결성 확인 · 이벤트 ${result.eventCount}건`
        : (result.failures || []).map(entry => entry.message).join(" · ") || "검사할 수 있는 이력이 없습니다.";
    } catch (error) {
      verification.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  try {
    const { events } = await load(evidenceId);
    for (const event of events) addEvent(list, event);
    status.textContent = events.length ? "" : "등록된 관리 이력이 없습니다.";
    button.disabled = events.length === 0;
  } catch (error) {
    status.textContent = error.message;
  }
}

export async function showReportCustody(data, list, status) {
  status.hidden = false;
  status.textContent = "보고서 생성 당시의 이력을 불러오는 중…";
  const selected = data.evidenceSnapshot.filter(item => data.selected.includes(item.id) &&
    Number.isInteger(item.custodySnapshot?.sequenceNo));
  const results = await Promise.allSettled(selected.map(async item => {
    const { events } = await load(item.id);
    const anchor = item.custodySnapshot;
    if (!events.some(event => event.sequenceNo === anchor.sequenceNo && event.eventHash === anchor.eventHash)) {
      throw new Error("보고서 이력 기준점을 확인할 수 없습니다.");
    }
    return events.filter(event => event.sequenceNo <= anchor.sequenceNo)
      .map(event => ({ event, subject: item.name || item.id }));
  }));
  const entries = results.flatMap(result => result.status === "fulfilled" ? result.value : []);
  entries.sort((a, b) => String(b.event.eventTime).localeCompare(String(a.event.eventTime)));
  list.replaceChildren();
  if (data.createdAt) {
    addEvent(list, { eventType: "보고서 생성", eventTime: data.createdAt, actor: { name: data.author } });
  }
  for (const { event, subject } of entries) addEvent(list, event, subject);
  const partial = selected.length < data.selected.length || results.some(result => result.status === "rejected");
  status.hidden = entries.length > 0 && !partial;
  status.textContent = partial ? "일부 증거의 관리 이력은 조회 권한 또는 기준점을 확인해 주세요." : "이 보고서에 연결된 관리 이력이 없습니다.";
}
