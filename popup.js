const $ = (id) => document.getElementById(id);

function originPattern(urlStr) {
  try {
    const u = new URL(urlStr);
    return `${u.protocol}//${u.host}/*`;
  } catch (e) {
    return null;
  }
}

// 현재 탭에 주입되어 실행되는 함수 (page context).
// 텍스트로 보이는 HTML 소스를 긁어 blob 새 탭으로 렌더링.
function renderInTab() {
  const pre = document.querySelector("body > pre");
  const html = ((pre ? pre.textContent : document.body && document.body.textContent) || "").trim();
  if (!/^\s*<(!doctype\s+html|html|head|body|svg|\?xml)[\s>]/i.test(html)) {
    return { ok: false, reason: "not_html" };
  }
  try {
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    window.open(url, "_blank");
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e) };
  }
}

let currentTab = null;

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;
  $("url").textContent = tab.url || "(URL 없음)";

  const pattern = originPattern(tab.url);
  const { whitelist = [] } = await chrome.storage.sync.get("whitelist");

  // 현재 URL이 화이트리스트 패턴에 매칭되는지 간단 표시
  const matched = whitelist.some((p) => {
    try {
      return matchPattern(p, tab.url);
    } catch (e) {
      return false;
    }
  });

  if (matched) {
    $("status").textContent = "✓ 이 사이트는 자동 렌더링 대상입니다";
    $("status").className = "status on";
    $("addBtn").textContent = "이미 화이트리스트에 있음";
    $("addBtn").disabled = true;
  } else {
    $("status").textContent = "이 사이트는 자동 렌더링 대상이 아닙니다";
    $("status").className = "status off";
  }
}

// 매우 단순한 match-pattern 매칭 (scheme/host/path)
function matchPattern(pattern, url) {
  const m = /^(\*|https?|file|ftp):\/\/([^/]*)(\/.*)$/.exec(pattern);
  if (!m) return false;
  const [, scheme, host, path] = m;
  const u = new URL(url);
  if (scheme !== "*" && scheme !== u.protocol.replace(":", "")) return false;
  // host
  if (host !== "*") {
    if (host.startsWith("*.")) {
      const base = host.slice(2);
      if (u.hostname !== base && !u.hostname.endsWith("." + base)) return false;
    } else if (host !== u.hostname) {
      return false;
    }
  }
  // path
  const re = new RegExp("^" + path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
  return re.test(u.pathname + u.search);
}

$("renderBtn").addEventListener("click", async () => {
  if (!currentTab) return;
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: renderInTab
    });
    const r = res && res.result;
    if (r && r.ok) {
      $("msg").textContent = "새 탭에서 렌더링했습니다.";
    } else if (r && r.reason === "not_html") {
      $("msg").textContent = "이 페이지는 HTML 소스가 아닙니다.";
    } else {
      $("msg").textContent = "렌더링 실패: " + (r ? r.reason : "unknown");
    }
  } catch (e) {
    $("msg").textContent = "권한 또는 페이지 접근 오류: " + e.message;
  }
});

$("addBtn").addEventListener("click", async () => {
  const pattern = originPattern(currentTab && currentTab.url);
  if (!pattern) {
    $("msg").textContent = "이 URL에서는 패턴을 만들 수 없습니다.";
    return;
  }
  let granted = false;
  try {
    granted = await chrome.permissions.request({ origins: [pattern] });
  } catch (e) {
    $("msg").textContent = "권한 요청 실패: " + e.message;
    return;
  }
  if (!granted) {
    $("msg").textContent = "권한이 거부되었습니다.";
    return;
  }
  const { whitelist = [] } = await chrome.storage.sync.get("whitelist");
  if (!whitelist.includes(pattern)) whitelist.push(pattern);
  await chrome.storage.sync.set({ whitelist });
  $("msg").textContent = "추가됨: " + pattern;
  init();
});

$("optionsBtn").addEventListener("click", () => chrome.runtime.openOptionsPage());

init();
