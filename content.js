// 화이트리스트 페이지에서 자동 실행된다.
// 페이지가 "HTML 소스를 텍스트로" 보여주는 상태일 때만 동작한다.
(function () {
  if (window.__htmlRendererRan) return;

  const src = grabSource();
  if (!isHtml(src)) return; // JSON, 일반 텍스트 등은 건드리지 않음

  window.__htmlRendererRan = true;
  renderInPlace(src);

  // ----- helpers -----

  // Chrome의 text/plain 뷰어는 <body><pre>...</pre></body> 구조다.
  function grabSource() {
    const pre = document.querySelector("body > pre");
    const raw = (pre ? pre.textContent : document.body && document.body.textContent) || "";
    return raw.trim();
  }

  function isHtml(s) {
    return /^\s*<(!doctype\s+html|html|head|body|svg|\?xml)[\s>]/i.test(s);
  }

  // blob 문서로 현재 탭을 다시 그린다.
  // → 슬랙 원본 응답의 CSP/sandbox 헤더를 물려받지 않으므로
  //    인라인 스타일/외부 CSS/스크립트가 정상 적용된다.
  function renderInPlace(html) {
    try {
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      window.location.href = url;
    } catch (e) {
      // blob 내비게이션이 막힌 환경 대비 폴백 (CSP에 따라 일부 깨질 수 있음)
      try {
        document.open();
        document.write(html);
        document.close();
      } catch (_) {
        /* noop */
      }
    }
  }
})();
