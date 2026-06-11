// 기본 화이트리스트 (manifest의 host_permissions와 일치 → 설치 즉시 동작)
const DEFAULTS = ["*://slack-files.com/*", "*://*.slack-files.com/*"];
const SCRIPT_ID = "html-renderer-auto";

// 화이트리스트 중 "실제로 권한이 있는" 패턴만 골라서 콘텐츠 스크립트를 등록한다.
async function syncContentScripts() {
  const { whitelist = [] } = await chrome.storage.sync.get("whitelist");

  // 기존에 등록한 동적 스크립트 제거
  try {
    const existing = await chrome.scripting.getRegisteredContentScripts();
    const ids = existing.filter((s) => s.id === SCRIPT_ID).map((s) => s.id);
    if (ids.length) await chrome.scripting.unregisterContentScripts({ ids });
  } catch (e) {
    /* noop */
  }

  // 권한이 부여된 패턴만 추림 (권한 없는 패턴으로 등록하면 에러)
  const allowed = [];
  for (const pattern of whitelist) {
    try {
      if (await chrome.permissions.contains({ origins: [pattern] })) {
        allowed.push(pattern);
      }
    } catch (e) {
      /* 잘못된 패턴 무시 */
    }
  }
  if (!allowed.length) return;

  try {
    await chrome.scripting.registerContentScripts([
      {
        id: SCRIPT_ID,
        matches: allowed,
        js: ["content.js"],
        runAt: "document_idle"
      }
    ]);
  } catch (e) {
    console.warn("[HTML Renderer] 콘텐츠 스크립트 등록 실패:", e);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const { whitelist } = await chrome.storage.sync.get("whitelist");
  if (!whitelist) await chrome.storage.sync.set({ whitelist: DEFAULTS });
  syncContentScripts();
});

chrome.runtime.onStartup.addListener(syncContentScripts);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.whitelist) syncContentScripts();
});

chrome.permissions.onAdded.addListener(syncContentScripts);
chrome.permissions.onRemoved.addListener(syncContentScripts);
