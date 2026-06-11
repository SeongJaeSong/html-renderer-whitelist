const DEFAULTS = ["*://slack-files.com/*", "*://*.slack-files.com/*"];
const $ = (id) => document.getElementById(id);

// 입력값 → match pattern 변환
function toPattern(input) {
  input = (input || "").trim();
  if (!input) return null;

  // 이미 scheme이 있으면
  if (input.includes("://")) {
    // 전체 URL이면 origin으로 변환
    if (!/\*$/.test(input) && !/\/$/.test(input)) {
      try {
        const u = new URL(input);
        return `${u.protocol}//${u.host}/*`;
      } catch (e) {
        return input;
      }
    }
    return input;
  }
  // 맨 호스트만 입력
  return `*://${input.replace(/\/+$/, "")}/*`;
}

function msg(text, ok = true) {
  const el = $("msg");
  el.textContent = text;
  el.style.color = ok ? "#0f766e" : "#b91c1c";
}

async function render() {
  const { whitelist = [] } = await chrome.storage.sync.get("whitelist");
  const list = $("list");
  list.innerHTML = "";

  if (!whitelist.length) {
    const p = document.createElement("div");
    p.className = "empty";
    p.textContent = "등록된 패턴이 없습니다.";
    list.appendChild(p);
    return;
  }

  for (const pattern of whitelist) {
    const row = document.createElement("div");
    row.className = "row";

    const code = document.createElement("code");
    code.textContent = pattern;
    row.appendChild(code);

    if (DEFAULTS.includes(pattern)) {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = "기본";
      row.appendChild(tag);
    }

    const del = document.createElement("button");
    del.className = "del";
    del.textContent = "삭제";
    del.addEventListener("click", () => remove(pattern));
    row.appendChild(del);

    list.appendChild(row);
  }
}

async function add() {
  const pattern = toPattern($("input").value);
  if (!pattern) {
    msg("값을 입력하세요.", false);
    return;
  }

  let granted = false;
  try {
    granted = await chrome.permissions.request({ origins: [pattern] });
  } catch (e) {
    msg("잘못된 패턴입니다: " + pattern, false);
    return;
  }
  if (!granted) {
    msg("권한이 거부되어 추가하지 않았습니다.", false);
    return;
  }

  const { whitelist = [] } = await chrome.storage.sync.get("whitelist");
  if (whitelist.includes(pattern)) {
    msg("이미 등록된 패턴입니다.", false);
    return;
  }
  whitelist.push(pattern);
  await chrome.storage.sync.set({ whitelist });
  $("input").value = "";
  msg("추가됨: " + pattern);
  render();
}

async function remove(pattern) {
  const { whitelist = [] } = await chrome.storage.sync.get("whitelist");
  await chrome.storage.sync.set({ whitelist: whitelist.filter((p) => p !== pattern) });

  // 기본 패턴이 아니면 권한도 회수 (manifest host_permissions는 회수되지 않음)
  if (!DEFAULTS.includes(pattern)) {
    try {
      await chrome.permissions.remove({ origins: [pattern] });
    } catch (e) {
      /* noop */
    }
  }
  msg("삭제됨: " + pattern);
  render();
}

$("addBtn").addEventListener("click", add);
$("input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") add();
});

render();
