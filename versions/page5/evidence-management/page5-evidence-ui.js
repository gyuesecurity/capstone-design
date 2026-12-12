(() => {
  "use strict";

  const iconDirectory = "assets/brand/";
  const fileDirectory = "assets/evidence/";

  function icon(name, size) {
    const image = document.createElement("img");
    image.src = iconDirectory + name + ".svg";
    image.alt = "";
    image.width = size;
    image.height = size;
    return image;
  }

  function evidenceType(record) {
    return /^(url|웹\s*페이지)$/i.test(String(record.kind || "").trim()) ? "URL" : record.type;
  }

  function fileIcon(record) {
    const kind = [record.kind, record.type, record.fileType].filter(Boolean).join(" ").toLowerCase();
    const format = String(record.mime || "").toLowerCase();
    const fileName = String(record.filename || "").toLowerCase();
    if (/\burl\b|웹\s*페이지/.test(kind) || record.url) return fileDirectory + "url.svg";
    if (/^image\//.test(format) || /이미지/.test(kind) || /\.(png|jpe?g|webp|gif)$/.test(fileName)) {
      return fileDirectory + "image.svg";
    }
    if (/^(audio|video)\//.test(format) || /영상|음성|미디어/.test(kind) || /\.(mp4|mov|webm|mp3|wav|m4a)$/.test(fileName)) {
      return fileDirectory + "media.svg";
    }
    return fileDirectory + "file.svg";
  }

  function bindCopy(button, value, target, feedback, success, beforeManualCopy) {
    button.addEventListener("click", async () => {
      if (button.getAttribute("aria-disabled") === "true") return;
      button.setAttribute("aria-disabled", "true");
      feedback.hidden = true;
      try {
        await navigator.clipboard.writeText(value);
        feedback.textContent = success;
      } catch {
        if (!target.isConnected) return;
        beforeManualCopy?.();
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(target);
        selection.removeAllRanges();
        selection.addRange(range);
        feedback.textContent = "선택한 값을 직접 복사해 주세요.";
      } finally {
        feedback.hidden = false;
        button.removeAttribute("aria-disabled");
      }
    });
  }

  function renderId(cell, value, shortId, index) {
    const full = value === shortId;
    const content = document.createElement("div");
    content.className = "page5-compact-id";
    const valueHolder = document.createElement(full ? "span" : "button");
    valueHolder.className = "page5-id-value";
    const code = document.createElement("code");
    code.className = "evidence-id-value";
    code.id = "evidence-id-" + index;
    valueHolder.append(code);
    const feedback = document.createElement("p");
    feedback.className = "evidence-id-feedback";
    feedback.setAttribute("role", "status");
    feedback.hidden = true;
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "page5-icon-copy";
    copy.dataset.copyEvidenceId = "";
    copy.setAttribute("aria-label", "전체 ID 복사");
    copy.setAttribute("aria-describedby", code.id);
    copy.append(icon("p5-library-copy", 13));
    cell.classList.add("evidence-id-cell");
    content.append(valueHolder, copy, feedback);
    cell.replaceChildren(content);

    function showFullId(expanded) {
      code.textContent = expanded ? value : shortId;
      content.classList.toggle("page5-id-expanded", expanded && !full);
      if (!full) {
        valueHolder.setAttribute("aria-expanded", String(expanded));
        valueHolder.setAttribute("aria-label", expanded ? "증거 ID 접기" : "전체 증거 ID 보기");
        valueHolder.title = expanded ? "증거 ID 접기" : "전체 증거 ID 보기";
      }
    }

    if (!full) {
      valueHolder.type = "button";
      valueHolder.addEventListener("click", () => {
        feedback.hidden = true;
        showFullId(valueHolder.getAttribute("aria-expanded") !== "true");
      });
    }
    showFullId(full);
    bindCopy(copy, value, code, feedback, "전체 ID를 복사했습니다.", () => showFullId(true));
  }

  function fillDetail(layer, record, options) {
    const get = name => layer.querySelector("[data-record-" + name + "]");
    const shared = record.access?.isOwner === false;
    const viewOnly = shared && !options.canDownload && !options.canVerify;
    const subtitle = options.server
      ? shared ? "원본 파일은 서버에 보관됩니다." : "서버에 보관된 원본 파일입니다."
      : "이 브라우저에 저장된 파일입니다.";
    get("icon").src = fileIcon(record);
    get("name").textContent = record.name || record.filename || record.id;
    get("subtitle").textContent = [record.filename, subtitle].filter(Boolean).join(" · ");
    const badge = get("status");
    badge.textContent = record.status || "미검증";
    badge.dataset.status = record.verificationStatus || "NOT_VERIFIED";

    if (shared) {
      const owner = record.access.owner?.name || record.registeredBy;
      get("shared").hidden = false;
      get("owner").textContent = owner ? owner + "님이 공유한 증거" : "공유받은 증거";
      get("permission").textContent = viewOnly
        ? "조회 권한만 있어 다운로드와 검증은 할 수 없습니다."
        : [options.canDownload && "원본 다운로드", options.canVerify && "무결성 검증"].filter(Boolean).join(" · ") + " 가능";
    }

    const values = {
      id: record.id, registered: options.registrationText,
      type: evidenceType(record), size: Number.isFinite(record.size) ? record.size.toLocaleString("ko-KR") + " bytes" : "—",
      source: record.source, selected: options.selectionTime,
      description: record.description || "없음", memo: record.memo || "없음",
      sha256: record.sha256 || "기록 안 함",
    };
    for (const [field, value] of Object.entries(values)) {
      layer.querySelector('[data-record-field="' + field + '"]').textContent = value || "—";
    }
    get("read-only").hidden = !viewOnly;
    layer.querySelector('[role="dialog"]').classList.toggle("page5-read-only-dialog", viewOnly);
    layer.querySelector('[data-dialog-action="share"]').hidden = !(options.server && record.access?.isOwner);
    layer.querySelector('[data-dialog-action="custody"]').hidden = !options.server;
    layer.querySelector('[data-dialog-action="download"]').hidden = !options.canDownload;

    const feedback = layer.querySelector("[data-detail-copy-feedback]");
    const idButton = layer.querySelector("[data-detail-id-copy]");
    const hashButton = layer.querySelector("[data-detail-hash-copy]");
    bindCopy(idButton, record.id, layer.querySelector("#page5-detail-evidence-id"), feedback, "증거 ID를 복사했습니다.");
    if (record.sha256) {
      bindCopy(hashButton, record.sha256, layer.querySelector("#page5-detail-sha256"), feedback, "SHA-256을 복사했습니다.");
    } else {
      hashButton.disabled = true;
    }
  }

  function fillShare(layer, record) {
    layer.querySelector("[data-record-icon]").src = fileIcon(record);
    layer.querySelector("[data-share-record]").textContent = [record.name, record.filename].filter(Boolean).join(" · ");
  }

  function shareAccount(item, share, grants) {
    const avatar = document.createElement("span");
    avatar.className = "page5-share-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = Array.from(share.name || share.email || "")[0] || "—";
    const recipient = document.createElement("div");
    recipient.className = "page5-share-recipient";
    const address = document.createElement("strong");
    address.textContent = share.email;
    const permissions = document.createElement("div");
    permissions.className = "page5-share-grants";
    for (const grant of grants) {
      const label = document.createElement("span");
      label.textContent = grant;
      permissions.append(label);
    }
    recipient.append(address, permissions);
    const actions = document.createElement("div");
    actions.className = "page5-share-account-actions";
    item.append(avatar, recipient, actions);
    return actions;
  }

  window.Page5EvidenceUI = { evidenceType, fileIcon, renderId, fillDetail, fillShare, shareAccount };
})();
