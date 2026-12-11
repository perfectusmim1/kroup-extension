(function () {
  // Prevent duplicate injection
  if (window.__geminiTranslatorInjected) return;
  window.__geminiTranslatorInjected = true;

  // PiP Google penceresinin ICI: content.js tum cercevelere enjekte oldugu icin
  // bu dal iframe'in icinde calisir.
  // 1) Sonuc linklerini yeni sekmeye kir: siteler iframe'i engelledigi icin
  //    ayni pencerede acmak "icerik engellendi" veriyordu.
  // 2) O anki adresi ust cerceveye bildir: pop-out kaldigin yeri acsin.
  if (window.self !== window.top
      && /(^|\.)google\./.test(window.location.hostname)
      && window.location.pathname.indexOf("/search") === 0) {
    const pipRetarget = () => {
      document.querySelectorAll("a h3").forEach((h) => {
        const a = h.closest("a");
        if (a && a.target !== "_blank") {
          a.target = "_blank";
          a.rel = "noopener";
        }
      });
    };
    pipRetarget();
    if (document.documentElement) {
      new MutationObserver(pipRetarget).observe(document.documentElement, { childList: true, subtree: true });
    }
    let lastUrl = "";
    const report = () => {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        try { window.parent.postMessage({ __geminiPip: true, url: lastUrl }, "*"); } catch (e) { void e; }
      }
    };
    ["pushState", "replaceState"].forEach((fn) => {
      try {
        const orig = history[fn];
        history[fn] = function () { const r = orig.apply(this, arguments); report(); return r; };
      } catch (e) { void e; }
    });
    window.addEventListener("popstate", report);
    window.addEventListener("hashchange", report);
    report();
    setInterval(report, 10000);
    return;
  }

  // Helper to handle Extension context invalidated error safely
  function safeSendMessage(message, callback) {
    try {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
        throw new Error("Extension context invalidated.");
      }
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          console.warn("safeSendMessage: connection error:", chrome.runtime.lastError.message);
          if (callback) callback({ success: false, error: chrome.runtime.lastError.message });
          return;
        }
        if (callback) callback(response);
      });
    } catch (e) {
      console.error("safeSendMessage error caught:", e);
      if (e.message.includes("Extension context invalidated")) {
        console.warn("Eklenti güncellendiği için sayfanın yenilenmesi gerekiyor.");
        if (message && (message.action === "translate" || message.action === "open-search-tab")) {
          alert("Eklenti güncellendi veya yeniden yüklendi. Lütfen bu sayfayı yenileyip tekrar deneyin.");
        }
      }
      if (callback) callback({ success: false, error: e.message });
    }
  }

  let selectionTranslationEnabled = true;
  let selectionSearchEnabled = true;
  let searchMode = "tab";
  let selectionTranslateMode = "bubble";
  let inlineTargetLang = "tr";
  let xTranslationEnabled = true;
  let xVideoTranslateEnabled = true;
  let xAutoTranslateEnabled = false;
  let xCacheEnabled = true;
  let xAdBlockEnabled = true;
  let xMediaDownloadEnabled = true;
  let xTargetLang = "tr";
  let xUiTheme = "light";
  let piDisablerEnabled = true;
  let geminiSpeedupEnabled = true;
  let geminiHideNotebooksEnabled = true;
  let geminiHideUpgradeEnabled = true;
  let savedTranslatorTargetLang = "tr";
  let imageTranslateBtnPos = "right"; // "right" | "left" | "hidden"
  let imageTranslateTargetLang = "tr";
  const isX = window.location.hostname.includes("x.com") || window.location.hostname.includes("twitter.com");
  const isGemini = window.location.hostname.includes("gemini.google.com");

  // Load settings from local storage
  chrome.storage.local.get(["selectionTranslationEnabled", "selectionSearchEnabled", "searchMode", "selectionTranslateMode", "inlineTargetLang", "xTranslationEnabled", "xVideoTranslateEnabled", "xAutoTranslateEnabled", "xCacheEnabled", "xAdBlockEnabled", "xMediaDownloadEnabled", "xTargetLang", "piDisablerEnabled", "geminiSpeedupEnabled", "geminiHideNotebooksEnabled", "geminiHideUpgradeEnabled", "translatorTargetLang", "popupTheme", "imageTranslateBtnPos", "imageTranslateTargetLang"], (result) => {
    selectionTranslationEnabled = result.selectionTranslationEnabled !== false;
    selectionSearchEnabled = result.selectionSearchEnabled !== false;
    searchMode = result.searchMode || "tab";
    selectionTranslateMode = result.selectionTranslateMode || "bubble";
    inlineTargetLang = result.inlineTargetLang || "tr";
    xTranslationEnabled = result.xTranslationEnabled !== false;
    xVideoTranslateEnabled = result.xVideoTranslateEnabled !== false;
    xAutoTranslateEnabled = !!result.xAutoTranslateEnabled;
    xCacheEnabled = result.xCacheEnabled !== false;
    xAdBlockEnabled = result.xAdBlockEnabled !== false;
    xMediaDownloadEnabled = result.xMediaDownloadEnabled !== false;
    xTargetLang = result.xTargetLang || "tr";
    piDisablerEnabled = result.piDisablerEnabled !== false;
    geminiSpeedupEnabled = result.geminiSpeedupEnabled !== false;
    geminiHideNotebooksEnabled = result.geminiHideNotebooksEnabled !== false;
    geminiHideUpgradeEnabled = result.geminiHideUpgradeEnabled !== false;
    savedTranslatorTargetLang = result.translatorTargetLang || "tr";
    imageTranslateBtnPos = (result.imageTranslateBtnPos === "left" || result.imageTranslateBtnPos === "hidden") ? result.imageTranslateBtnPos : "right";
    imageTranslateTargetLang = result.imageTranslateTargetLang || "tr";
    const resolvedTheme = result.popupTheme === "dark" ? "dark" : (result.popupTheme === "fresh" ? "fresh" : "light");
    xUiTheme = resolvedTheme === "dark" ? "dark" : (result.popupTheme === "light" || result.popupTheme === "fresh" ? "light" : (detectXDark() ? "dark" : "light"));

    if (root) {
      root.setAttribute("data-theme", resolvedTheme);
    }
    if (typeof syncImageTranslateTheme === "function") {
      syncImageTranslateTheme(resolvedTheme);
    }

    if (targetSelect) {
      setSelectValue(targetSelect, savedTranslatorTargetLang);
    }

    if (isX) {
      syncXAdBlockConfig(xAdBlockEnabled);
      if (xAdBlockEnabled) initXAdBlock();
    }
    if (isX && xTranslationEnabled) {
      loadPersistentXCache(() => {
        initXTranslation();
      });
    }
    if ((xVideoTranslateEnabled || xMediaDownloadEnabled) && isX && typeof initXVideoSubtitles === "function") {
      initXVideoSubtitles();
    }
    if (isX && xMediaDownloadEnabled && typeof initXImageDownloader === "function") {
      initXImageDownloader();
    }

    if (isGemini) {
      initGeminiOptimizations();
      if (piDisablerEnabled || geminiHideNotebooksEnabled || geminiHideUpgradeEnabled) {
        initGeminiObserver();
      }
    }
  });

  // Listen for settings toggles changes
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.selectionTranslationEnabled) {
      selectionTranslationEnabled = changes.selectionTranslationEnabled.newValue !== false;
      if (!selectionTranslationEnabled && !selectionSearchEnabled) {
        hideWidget();
      }
    }
    if (changes.selectionSearchEnabled) {
      selectionSearchEnabled = changes.selectionSearchEnabled.newValue !== false;
      if (!selectionTranslationEnabled && !selectionSearchEnabled) {
        hideWidget();
      }
    }
    if (changes.xVideoTranslateEnabled || changes.xMediaDownloadEnabled || changes.xTargetLang) {
      chrome.storage.local.get(["xVideoTranslateEnabled", "xMediaDownloadEnabled", "xTargetLang"], (res) => {
        xVideoTranslateEnabled = res.xVideoTranslateEnabled !== false;
        xMediaDownloadEnabled = res.xMediaDownloadEnabled !== false;
        xTargetLang = res.xTargetLang || "tr";
        if (isX && typeof stopXVideoSubtitles === "function") {
          stopXVideoSubtitles();
          if ((xVideoTranslateEnabled || xMediaDownloadEnabled) && typeof initXVideoSubtitles === "function") {
            initXVideoSubtitles();
          }
        }
        if (isX && typeof stopXImageDownloader === "function") {
          stopXImageDownloader();
          if (xMediaDownloadEnabled && typeof initXImageDownloader === "function") {
            initXImageDownloader();
          }
        }
        if (typeof refreshImageTranslatePositions === "function") {
          refreshImageTranslatePositions();
        }
      });
    }
    if (changes.xTranslationEnabled || changes.xAutoTranslateEnabled || changes.xTargetLang) {
      chrome.storage.local.get(["xTranslationEnabled", "xAutoTranslateEnabled", "xCacheEnabled", "xTargetLang"], (res) => {
        xTranslationEnabled = res.xTranslationEnabled !== false;
        xAutoTranslateEnabled = !!res.xAutoTranslateEnabled;
        xCacheEnabled = res.xCacheEnabled !== false;
        xTargetLang = res.xTargetLang || "tr";
        if (isX) {
          stopXTranslation();
          if (xTranslationEnabled) {
            loadPersistentXCache(() => {
              initXTranslation();
            });
          }
        }
      });
    }
    if (changes.popupTheme) {
      const t = changes.popupTheme.newValue;
      const resolvedTheme = t === "dark" ? "dark" : (t === "fresh" ? "fresh" : "light");
      xUiTheme = resolvedTheme === "dark" ? "dark" : "light";
      if (root) root.setAttribute("data-theme", resolvedTheme);
      if (typeof syncImageTranslateTheme === "function") syncImageTranslateTheme(resolvedTheme);
    }
    if (changes.imageTranslateBtnPos) {
      const p = changes.imageTranslateBtnPos.newValue;
      imageTranslateBtnPos = (p === "left" || p === "hidden") ? p : "right";
      if (typeof refreshImageTranslatePositions === "function") refreshImageTranslatePositions();
    }
    if (changes.imageTranslateTargetLang) {
      imageTranslateTargetLang = changes.imageTranslateTargetLang.newValue || "tr";
    }
    if (changes.searchMode) {
      searchMode = changes.searchMode.newValue || "tab";
    }
    if (changes.selectionTranslateMode) {
      selectionTranslateMode = changes.selectionTranslateMode.newValue || "bubble";
    }
    if (changes.inlineTargetLang) {
      inlineTargetLang = changes.inlineTargetLang.newValue || "tr";
    }
    if (changes.xCacheEnabled) {
      xCacheEnabled = changes.xCacheEnabled.newValue !== false;
    }
    if (changes.xAdBlockEnabled) {
      xAdBlockEnabled = changes.xAdBlockEnabled.newValue !== false;
      if (isX) {
        syncXAdBlockConfig(xAdBlockEnabled);
        if (xAdBlockEnabled) initXAdBlock();
        else stopXAdBlock();
      }
    }
    if (changes.xTranslationPersistentCache) {
      syncMemoryCacheFromStorage(changes.xTranslationPersistentCache.newValue);
    }
    if (changes.piDisablerEnabled) {
      piDisablerEnabled = changes.piDisablerEnabled.newValue !== false;
      if (isGemini) {
        if (piDisablerEnabled) {
          initGeminiObserver();
        } else {
          stopGeminiObserver();
        }
      }
    }
    if (changes.geminiSpeedupEnabled) {
      geminiSpeedupEnabled = changes.geminiSpeedupEnabled.newValue !== false;
      if (isGemini) {
        initGeminiOptimizations();
        if (!geminiSpeedupEnabled) {
          restoreChatItems();
          stopGeminiObserver();
        } else {
          initGeminiObserver();
        }
      }
    }
    if (changes.geminiHideNotebooksEnabled) {
      geminiHideNotebooksEnabled = changes.geminiHideNotebooksEnabled.newValue !== false;
      if (isGemini) {
        initGeminiOptimizations();
        if (geminiHideNotebooksEnabled) {
          initGeminiObserver();
        } else {
          stopGeminiObserver();
          // Restore Notebooks UI dynamically if toggle is turned off
          const elements = document.querySelectorAll('h2, h3, div, span');
          for (const el of elements) {
            const text = el.textContent.trim();
            if (el.childNodes.length === 1 && (text === 'Notebooks' || text === 'Notebooklar')) {
              el.style.display = '';
              let sibling = el.nextElementSibling;
              while (sibling) {
                const sibText = sibling.textContent.trim().toLowerCase();
                if (sibText === 'recents' || sibText === 'recent' || sibText === 'son yazışmalar' || sibText === 'geçmiş' || sibling.querySelector('[href*="/app/"]')) {
                  break;
                }
                sibling.style.display = '';
                sibling = sibling.nextElementSibling;
              }
            }
          }
        }
      }
    }
    if (changes.geminiHideUpgradeEnabled) {
      geminiHideUpgradeEnabled = changes.geminiHideUpgradeEnabled.newValue !== false;
      if (isGemini) {
        initGeminiOptimizations();
        if (geminiHideUpgradeEnabled) {
          initGeminiObserver();
        } else {
          stopGeminiObserver();
          // Restore Upgrade button UI dynamically if toggle is turned off
          const links = document.querySelectorAll('a, button');
          for (const el of links) {
            const text = el.textContent.trim().toLowerCase();
            if (text.includes('upgrade') || text.includes('yükselt') || text.includes('try gemini advanced') || text.includes("gemini advanced'i deneyin")) {
              const parent = el.closest('div, li, mat-button, [class*="upgrade"]') || el;
              parent.style.display = '';
            }
          }
        }
      }
    }
  });

  // CSS and HTML inside Shadow DOM for style isolation
  const SHADOW_STYLES = `
    :host {
      --bg-primary: #ffffff;
      --bg-secondary: #f9f9f9;
      --bg-tertiary: #ececec;
      --bg-hover: rgba(0, 0, 0, 0.045);
      --bg-active: #ececec;
      --card-bg: rgba(255, 255, 255, 0.96);

      --text-primary: #0d0d0d;
      --text-secondary: #5d5d5d;
      --text-tertiary: #909090;

      --border-color: #e6e6e6;
      --border-strong: #d5d5d5;
      --focus-ring: rgba(13, 13, 13, 0.08);

      --accent-cyan: #06b6d4;
      --gradient-accent: linear-gradient(135deg, #06b6d4 0%, #3b82f6 55%, #8b5cf6 100%);

      --success-text: #059669;
      --error-text: #dc2626;
      --error-bg: rgba(220, 38, 38, 0.07);

      --shimmer-a: #ececec;
      --shimmer-b: #f7f7f7;

      --scrollbar-thumb: #d5d5d5;
      --backdrop-tint: rgba(0, 0, 0, 0.32);

      --radius-sm: 8px;
      --radius-md: 12px;
      --radius-lg: 16px;

      --shadow-lg: 0 24px 48px -16px rgba(0, 0, 0, 0.22), 0 2px 10px rgba(0, 0, 0, 0.07);
      --shadow-sm: 0 8px 24px -8px rgba(0, 0, 0, 0.2), 0 1px 4px rgba(0, 0, 0, 0.08);

      --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
      --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
      --t-fast: 140ms cubic-bezier(0.16, 1, 0.3, 1);
      --t-smooth: 220ms cubic-bezier(0.16, 1, 0.3, 1);

      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      pointer-events: auto;
      user-select: none;
    }

    :host([data-theme="dark"]) {
      --bg-primary: #212121;
      --bg-secondary: #171717;
      --bg-tertiary: #2f2f2f;
      --bg-hover: rgba(255, 255, 255, 0.06);
      --bg-active: #383838;
      --card-bg: rgba(28, 28, 28, 0.97);

      --text-primary: #ececec;
      --text-secondary: #b4b4b4;
      --text-tertiary: #828282;

      --border-color: rgba(255, 255, 255, 0.09);
      --border-strong: rgba(255, 255, 255, 0.18);
      --focus-ring: rgba(255, 255, 255, 0.09);

      --success-text: #4ade80;
      --error-text: #f87171;
      --error-bg: rgba(248, 113, 113, 0.1);

      --shimmer-a: #242424;
      --shimmer-b: #333333;

      --scrollbar-thumb: rgba(255, 255, 255, 0.18);
      --backdrop-tint: rgba(0, 0, 0, 0.55);

      --shadow-lg: 0 28px 56px -16px rgba(0, 0, 0, 0.75), 0 2px 12px rgba(0, 0, 0, 0.5);
      --shadow-sm: 0 10px 28px -8px rgba(0, 0, 0, 0.65), 0 1px 5px rgba(0, 0, 0, 0.45);
    }

    :host([data-theme="fresh"]) {
      --bg-primary: #f6fbfa;
      --bg-secondary: #edf7f5;
      --bg-tertiary: #dff0ec;
      --bg-hover: rgba(13, 148, 136, 0.08);
      --bg-active: rgba(13, 148, 136, 0.14);
      --card-bg: rgba(255, 255, 255, 0.97);

      --text-primary: #0f2422;
      --text-secondary: #3f5c59;
      --text-tertiary: #6e8b88;

      --border-color: #d4e8e4;
      --border-strong: #b4d8d1;
      --focus-ring: rgba(13, 148, 136, 0.16);

      --accent-cyan: #0d9488;
      --gradient-accent: linear-gradient(135deg, #10b981 0%, #06b6d4 55%, #0284c7 100%);

      --shimmer-a: #e3f2ef;
      --shimmer-b: #f3faf8;
      --scrollbar-thumb: #b4d8d1;
      --shadow-lg: 0 24px 48px -16px rgba(13, 148, 136, 0.2), 0 2px 10px rgba(15, 36, 34, 0.06);
      --shadow-sm: 0 10px 24px -8px rgba(13, 148, 136, 0.18), 0 1px 4px rgba(15, 36, 34, 0.06);
    }

    /* Floating action bar container */
    #gemini-floating-bar {
      position: absolute;
      background: var(--card-bg);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--border-color);
      box-shadow: var(--shadow-sm);
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      border-radius: 999px;
      z-index: 2147483647;
      transform: scale(0.72);
      opacity: 0;
      /* Hidden bar must NEVER swallow clicks meant for the page (sidebar toggles etc.) */
      pointer-events: none;
      transition: transform 240ms var(--ease-spring), opacity 150ms ease, background-color 220ms ease, border-color var(--t-fast), box-shadow var(--t-fast);
    }

    #gemini-floating-bar.visible {
      transform: scale(1);
      opacity: 1;
      pointer-events: auto;
    }

    #gemini-floating-bar:hover {
      border-color: var(--border-strong);
      box-shadow: var(--shadow-lg);
    }

    .floating-bar-btn {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: transparent;
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: var(--text-secondary);
      transition: background-color var(--t-fast), color var(--t-fast), transform var(--t-fast);
    }

    .floating-bar-btn:hover {
      background-color: var(--bg-hover);
      color: var(--text-primary);
    }

    .floating-bar-btn:active {
      transform: scale(0.88);
    }

    .floating-bar-btn.btn-translate svg {
      width: 18px;
      height: 18px;
      transition: transform 260ms var(--ease-spring);
    }

    .btn-translate:hover svg {
      transform: rotate(90deg) scale(1.08);
    }

    .floating-bar-btn.btn-search svg {
      width: 18px;
      height: 18px;
      transition: transform 240ms var(--ease-spring);
    }

    .btn-search:hover svg {
      transform: scale(1.1);
    }

    /* In-page Translation Card */
    #gemini-translation-card {
      position: absolute;
      width: 362px;
      background: var(--card-bg);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
      display: flex;
      flex-direction: column;
      z-index: 2147483646;
      transform: scale(0.94) translateY(8px);
      opacity: 0;
      pointer-events: none;
      transition: transform 220ms var(--ease-out), opacity 160ms ease, background-color 220ms ease;
      overflow: hidden;
    }

    #gemini-translation-card.visible {
      transform: scale(1) translateY(0);
      opacity: 1;
      pointer-events: auto;
    }

    /* Card Header */
    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 9px 10px;
      border-bottom: 1px solid var(--border-color);
      background: transparent;
    }

    .lang-selector-container {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-grow: 1;
      min-width: 0;
    }

    /* CUSTOM SELECT COMPONENTS */
    .custom-select {
      position: relative;
      flex-grow: 1;
      min-width: 0;
      max-width: 122px;
    }

    .custom-select-trigger {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      background-color: var(--bg-primary);
      border: 1px solid var(--border-color);
      color: var(--text-primary);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      padding: 6px 9px;
      border-radius: var(--radius-sm);
      outline: none;
      cursor: pointer;
      text-align: left;
      height: 30px;
      box-sizing: border-box;
      transition: border-color var(--t-fast), box-shadow var(--t-fast), background-color var(--t-fast);
    }

    .custom-select-trigger span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-right: 4px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .custom-select-trigger:hover {
      border-color: var(--border-strong);
    }

    .custom-select-trigger:focus,
    .custom-select.open .custom-select-trigger {
      border-color: var(--text-primary);
      box-shadow: 0 0 0 3px var(--focus-ring);
    }

    .custom-select-trigger svg {
      width: 12px;
      height: 12px;
      color: var(--text-tertiary);
      transition: transform 180ms var(--ease-out), color var(--t-fast);
      flex-shrink: 0;
    }

    .custom-select.open .custom-select-trigger svg {
      transform: rotate(180deg);
      color: var(--text-primary);
    }

    .custom-select-options {
      position: absolute;
      top: calc(100% + 5px);
      left: 0;
      right: 0;
      max-width: 180px;
      background-color: var(--card-bg);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-lg);
      z-index: 1000;
      max-height: 216px;
      overflow-y: auto;
      opacity: 0;
      transform: translateY(-5px) scale(0.97);
      transform-origin: top center;
      pointer-events: none;
      transition: opacity 140ms var(--ease-out), transform 160ms var(--ease-out);
    }

    .custom-select.open .custom-select-options {
      opacity: 1;
      transform: translateY(0) scale(1);
      pointer-events: auto;
    }

    .custom-select-options::-webkit-scrollbar {
      width: 4px;
    }

    .custom-select-options::-webkit-scrollbar-thumb {
      background: var(--scrollbar-thumb);
      border-radius: 4px;
    }

    .custom-option {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 6px 10px;
      font-size: 12px;
      color: var(--text-secondary);
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: background-color 110ms ease, color 110ms ease;
      text-align: left;
    }

    .custom-option:hover {
      background-color: var(--bg-hover);
      color: var(--text-primary);
    }

    .custom-option.active {
      background-color: var(--bg-active);
      color: var(--text-primary);
      font-weight: 600;
    }

    .flag-img {
      width: 16px;
      height: 11.5px;
      border-radius: 2px;
      object-fit: cover;
      flex-shrink: 0;
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.1);
    }

    :host([data-theme="dark"]) .flag-img {
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.14);
    }

    .flag-globe {
      width: 16px;
      font-size: 11px;
      line-height: 1;
      text-align: center;
      flex-shrink: 0;
    }

    .option-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .custom-select-trigger .flag-img {
      width: 15px;
      height: 11px;
    }

    .custom-select-trigger .flag-globe {
      width: 15px;
      font-size: 10px;
    }

    .btn-icon {
      background: transparent;
      border: none;
      color: var(--text-tertiary);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 6px;
      border-radius: 50%;
      transition: all var(--t-fast);
    }

    .btn-icon:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    .btn-icon:active {
      transform: scale(0.88);
    }

    .btn-swap {
      flex-shrink: 0;
    }

    .btn-swap:hover {
      transform: rotate(180deg);
    }

    .btn-close:hover {
      color: var(--error-text);
      background-color: var(--error-bg);
    }

    /* Card Body */
    .card-body {
      padding: 13px;
      display: flex;
      flex-direction: column;
      gap: 11px;
      max-height: 320px;
      overflow-y: auto;
    }

    .card-body::-webkit-scrollbar {
      width: 5px;
    }

    .card-body::-webkit-scrollbar-thumb {
      background: var(--scrollbar-thumb);
      border-radius: 4px;
    }

    .text-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      position: relative;
    }

    .text-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .text-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      color: var(--text-tertiary);
    }

    .source-label {
      color: var(--text-tertiary);
    }

    .target-label {
      color: var(--text-primary);
    }

    .text-content {
      font-size: 13.5px;
      line-height: 1.62;
      color: var(--text-primary);
      white-space: pre-wrap;
      user-select: text;
      background: var(--bg-secondary);
      border-radius: var(--radius-md);
      padding: 11px 12px;
      border: 1px solid var(--border-color);
      transition: background-color 220ms ease;
    }

    .source-content {
      color: var(--text-secondary);
      font-size: 12.5px;
      max-height: 84px;
      overflow-y: auto;
    }

    .source-content::-webkit-scrollbar,
    .text-content::-webkit-scrollbar {
      width: 4px;
    }

    .source-content::-webkit-scrollbar-thumb,
    .text-content::-webkit-scrollbar-thumb {
      background: var(--scrollbar-thumb);
      border-radius: 4px;
    }

    .divider {
      height: 1px;
      background: var(--border-color);
      margin: 2px 0;
    }

    /* Shimmer Loader animation */
    .shimmer-container {
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding: 13px;
      border-radius: var(--radius-md);
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
    }

    .shimmer-container[hidden] {
      display: none !important;
    }

    .shimmer-line {
      height: 12px;
      border-radius: 6px;
      background: linear-gradient(90deg, var(--shimmer-a) 25%, var(--shimmer-b) 50%, var(--shimmer-a) 75%);
      background-size: 200% 100%;
      animation: loadingShimmer 1.15s infinite linear;
    }

    .shimmer-line.w-90 { width: 90%; }
    .shimmer-line.w-80 { width: 80%; }
    .shimmer-line.w-60 { width: 60%; }

    /* Card Footer */
    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 13px;
      border-top: 1px solid var(--border-color);
      background: transparent;
      font-size: 11px;
    }

    .footer-left {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .footer-logo {
      width: 14px;
      height: 14px;
    }

    .footer-brand {
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -0.2px;
    }

    .footer-brand span {
      background: var(--gradient-accent);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .footer-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-action-text {
      background: transparent;
      border: none;
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 999px;
      transition: all var(--t-fast);
      font-family: inherit;
    }

    .btn-action-text:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    .btn-action-text:active {
      transform: scale(0.95);
    }

    .btn-action-text.success {
      color: var(--success-text);
    }

    /* Error Message styling */
    .error-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 11px 12px;
      color: var(--error-text);
      font-size: 12px;
      background: var(--error-bg);
      border-radius: var(--radius-md);
    }

    .error-title {
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .error-desc {
      color: var(--text-secondary);
    }

    /* Search Backdrop */
    #gemini-search-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: var(--backdrop-tint);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      z-index: 2147483640;
      opacity: 0;
      pointer-events: none;
      transition: opacity 220ms var(--ease-out);
    }

    #gemini-search-backdrop.visible {
      opacity: 1;
      pointer-events: auto;
    }

    /* Search Window Card */
    #gemini-search-window {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -46%) scale(0.96);
      width: min(850px, 90vw);
      height: min(650px, 80vh);
      min-width: 380px;
      min-height: 280px;
      max-width: 96vw;
      max-height: 92vh;
      resize: both;
      background: var(--card-bg);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
      display: flex;
      flex-direction: column;
      z-index: 2147483641;
      opacity: 0;
      pointer-events: none;
      transition: transform 260ms var(--ease-out), opacity 190ms ease;
      overflow: hidden;
    }

    #gemini-search-window.visible {
      transform: translate(-50%, -50%) scale(1);
      opacity: 1;
      pointer-events: auto;
    }

    .search-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 11px 16px;
      border-bottom: 1px solid var(--border-color);
      background: transparent;
    }

    .search-header-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .search-header-actions {
      display: flex;
      align-items: center;
      gap: 2px;
    }

    .search-logo {
      width: 16px;
      height: 16px;
      color: var(--text-secondary);
    }

    .search-title-label {
      font-weight: 600;
      font-size: 13.5px;
      color: var(--text-primary);
      letter-spacing: -0.2px;
    }

    .search-body {
      flex-grow: 1;
      position: relative;
      background: #ffffff;
      display: flex;
    }

    :host([data-theme="dark"]) .search-body {
      background: #131313;
    }

    #gemini-search-iframe {
      width: 100%;
      height: 100%;
      border: none;
      background: #ffffff;
    }

    /* Keyframes */
    @keyframes loadingShimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
      }
    }
`;

  const LANGUAGE_LIST = [
  { code: "tr", name: "Türkçe", flag: "tr" },
  { code: "en", name: "İngilizce", flag: "gb" },
  { code: "de", name: "Almanca", flag: "de" },
  { code: "fr", name: "Fransızca", flag: "fr" },
  { code: "es", name: "İspanyolca", flag: "es" },
  { code: "it", name: "İtalyanca", flag: "it" },
  { code: "pt", name: "Portekizce", flag: "pt" },
  { code: "ru", name: "Rusça", flag: "ru" },
  { code: "ar", name: "Arapça", flag: "sa" },
  { code: "zh", name: "Çince (Basit)", flag: "cn" },
  { code: "zh-TW", name: "Çince (Geleneksel)", flag: "tw" },
  { code: "ja", name: "Japonca", flag: "jp" },
  { code: "ko", name: "Korece", flag: "kr" },
  { code: "hi", name: "Hintçe", flag: "in" },
  { code: "id", name: "Endonezce", flag: "id" },
  { code: "nl", name: "Hollandaca", flag: "nl" },
  { code: "pl", name: "Lehçe", flag: "pl" },
  { code: "sv", name: "İsveççe", flag: "se" },
  { code: "no", name: "Norveççe", flag: "no" },
  { code: "da", name: "Danca", flag: "dk" },
  { code: "fi", name: "Fince", flag: "fi" },
  { code: "el", name: "Yunanca", flag: "gr" },
  { code: "he", name: "İbranice", flag: "il" },
  { code: "hu", name: "Macarca", flag: "hu" },
  { code: "cs", name: "Çekçe", flag: "cz" },
  { code: "sk", name: "Slovakça", flag: "sk" },
  { code: "sl", name: "Slovence", flag: "si" },
  { code: "hr", name: "Hırvatça", flag: "hr" },
  { code: "sr", name: "Sırpça", flag: "rs" },
  { code: "bs", name: "Boşnakça", flag: "ba" },
  { code: "mk", name: "Makedonca", flag: "mk" },
  { code: "sq", name: "Arnavutça", flag: "al" },
  { code: "bg", name: "Bulgarca", flag: "bg" },
  { code: "ro", name: "Romence", flag: "ro" },
  { code: "uk", name: "Ukraynaca", flag: "ua" },
  { code: "be", name: "Beyaz Rusça", flag: "by" },
  { code: "et", name: "Estonca", flag: "ee" },
  { code: "lv", name: "Letonca", flag: "lv" },
  { code: "lt", name: "Litvanca", flag: "lt" },
  { code: "is", name: "İzlandaca", flag: "is" },
  { code: "ga", name: "İrlandaca", flag: "ie" },
  { code: "cy", name: "Galce", flag: "gb-wls" },
  { code: "ca", name: "Katalanca", flag: null },
  { code: "eu", name: "Baskça", flag: null },
  { code: "gl", name: "Galiçyaca", flag: null },
  { code: "mt", name: "Maltaca", flag: "mt" },
  { code: "lb", name: "Lüksemburgca", flag: "lu" },
  { code: "fy", name: "Frizce", flag: null },
  { code: "co", name: "Korsikaca", flag: null },
  { code: "fa", name: "Farsça", flag: "ir" },
  { code: "ur", name: "Urduca", flag: "pk" },
  { code: "ps", name: "Peştuca", flag: "af" },
  { code: "ku", name: "Kürtçe", flag: null },
  { code: "sd", name: "Sindhi Dili", flag: "pk" },
  { code: "bn", name: "Bengalce", flag: "bd" },
  { code: "pa", name: "Pencapça", flag: "in" },
  { code: "gu", name: "Güceratça", flag: "in" },
  { code: "mr", name: "Marathice", flag: "in" },
  { code: "ta", name: "Tamilce", flag: "in" },
  { code: "te", name: "Teluguca", flag: "in" },
  { code: "kn", name: "Kannadaca", flag: "in" },
  { code: "ml", name: "Malayalamca", flag: "in" },
  { code: "si", name: "Sinhala Dili", flag: "lk" },
  { code: "ne", name: "Nepalce", flag: "np" },
  { code: "as", name: "Asamca", flag: "in" },
  { code: "or", name: "Odiyaca", flag: "in" },
  { code: "th", name: "Tayca", flag: "th" },
  { code: "vi", name: "Vietnamca", flag: "vn" },
  { code: "km", name: "Kmerce", flag: "kh" },
  { code: "lo", name: "Laoca", flag: "la" },
  { code: "my", name: "Birmanca", flag: "mm" },
  { code: "ms", name: "Malayca", flag: "my" },
  { code: "tl", name: "Filipince (Tagalog)", flag: "ph" },
  { code: "ceb", name: "Sebuano Dili", flag: "ph" },
  { code: "jv", name: "Cava Dili", flag: "id" },
  { code: "su", name: "Sundanca", flag: "id" },
  { code: "sw", name: "Svahilice", flag: "ke" },
  { code: "am", name: "Amharca", flag: "et" },
  { code: "ha", name: "Hausaca", flag: "ng" },
  { code: "yo", name: "Yorubaca", flag: "ng" },
  { code: "ig", name: "İgboca", flag: "ng" },
  { code: "zu", name: "Zuluca", flag: "za" },
  { code: "xh", name: "Xhosaca", flag: "za" },
  { code: "st", name: "Güney Sothoca", flag: "ls" },
  { code: "sn", name: "Şonaca", flag: "zw" },
  { code: "ny", name: "Nyanjaca", flag: "mw" },
  { code: "mg", name: "Malgaşça", flag: "mg" },
  { code: "so", name: "Somalice", flag: "so" },
  { code: "af", name: "Afrikanca", flag: "za" },
  { code: "az", name: "Azerbaycan Türkçesi", flag: "az" },
  { code: "kk", name: "Kazakça", flag: "kz" },
  { code: "ky", name: "Kırgızca", flag: "kg" },
  { code: "uz", name: "Özbekçe", flag: "uz" },
  { code: "tk", name: "Türkmence", flag: "tm" },
  { code: "tt", name: "Tatarca", flag: null },
  { code: "mn", name: "Moğolca", flag: "mn" },
  { code: "ka", name: "Gürcüce", flag: "ge" },
  { code: "hy", name: "Ermenice", flag: "am" },
  { code: "yi", name: "Yidiş", flag: null },
  { code: "ht", name: "Haiti Kreyolu", flag: "ht" },
  { code: "haw", name: "Hawaiice", flag: "us" },
  { code: "mi", name: "Maori Dili", flag: "nz" },
  { code: "sm", name: "Samoaca", flag: "ws" },
  { code: "eo", name: "Esperanto", flag: null },
  { code: "la", name: "Latince", flag: null },
  { code: "hmn", name: "Hmong", flag: null },
  { code: "tg", name: "Tacikçe", flag: "tj" },
  { code: "jw", name: "Cava Dili", flag: "id" }
];


  function buildLangFlagHtml(flag) {
    if (flag) {
      return `<img class="flag-img" loading="lazy" decoding="async" src="https://flagcdn.com/w20/${flag}.png" srcset="https://flagcdn.com/w40/${flag}.png 2x" alt="" draggable="false">`;
    }
    return `<span class="flag-globe">🌐</span>`;
  }

  function buildLangOptionsHtml(includeAuto) {
    let html = "";
    if (includeAuto) {
      html += `<div class="custom-option" data-value="auto">${buildLangFlagHtml(null)}<span class="option-label">Dili Algıla</span></div>`;
    }
    LANGUAGE_LIST.forEach(lang => {
      html += `<div class="custom-option" data-value="${lang.code}">${buildLangFlagHtml(lang.flag)}<span class="option-label">${lang.name}</span></div>`;
    });
    return html;
  }

  function wireFlagFallbacks(scopeEl) {
    if (!scopeEl) return;
    scopeEl.querySelectorAll("img.flag-img").forEach(img => {
      img.addEventListener("error", () => {
        const globe = document.createElement("span");
        globe.className = "flag-globe";
        globe.textContent = "🌐";
        img.replaceWith(globe);
      }, { once: true });
    });
  }

  // Dil secenekleri agir (~117 bayrak gorseli); sayfa acilisinda degil,
  // dropdown ilk kez acilirken kurulur.
  function ensureContentLangOptions(selectEl) {
    if (!selectEl) return;
    const box = selectEl.querySelector(".custom-select-options");
    if (!box || box.dataset.langBuilt) return;
    box.dataset.langBuilt = "1";
    box.innerHTML = buildLangOptionsHtml(box.dataset.langOpts === "auto");
    wireFlagFallbacks(box);
    const input = selectEl.querySelector("input[type='hidden']");
    if (input) {
      const cur = box.querySelector(`.custom-option[data-value='${input.value}']`);
      if (cur) cur.classList.add("active");
    }
  }

  // HTML Structure inside Shadow DOM
  const SHADOW_HTML = `
    <div id="gemini-floating-bar">
      <button id="gemini-floating-btn" class="floating-bar-btn btn-translate" title="Gemini ile Çevir">
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2L14.85 9.15L22 12L14.85 14.85L12 22L9.15 14.85L2 12L9.15 9.15L12 2Z" fill="url(#overlay-logo-grad)" stroke="none"/>
          <defs>
            <linearGradient id="overlay-logo-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#06b6d4" />
              <stop offset="50%" stop-color="#3b82f6" />
              <stop offset="100%" stop-color="#6366f1" />
            </linearGradient>
          </defs>
        </svg>
      </button>
      <button id="gemini-search-btn" class="floating-bar-btn btn-search" title="Google'da Ara">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="fill: none; stroke: var(--text-secondary);">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      </button>
    </div>

    <!-- Beautiful Google Search Window Backdrop -->
    <div id="gemini-search-backdrop"></div>

    <!-- Beautiful Google Search Window Card -->
    <div id="gemini-search-window">
      <div class="search-header">
        <div class="search-header-left">
          <svg class="search-logo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <span class="search-title-label">Google Arama</span>
        </div>
        <div class="search-header-actions">
          <button id="gemini-search-reload-btn" class="btn-icon" title="Yenile">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="23 4 23 10 17 10"></polyline>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
          </button>
          <button id="gemini-search-popout-btn" class="btn-icon" title="Yeni Sekmede Aç">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
              <polyline points="15 3 21 3 21 9"></polyline>
              <line x1="10" y1="14" x2="21" y2="3"></line>
            </svg>
          </button>
          <button id="gemini-search-close-btn" class="btn-icon btn-close" title="Kapat">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>
      <div class="search-body">
        <iframe id="gemini-search-iframe" src="about:blank" referrerpolicy="no-referrer"></iframe>
      </div>
    </div>

    <div id="gemini-translation-card">
      <div class="card-header">
        <div class="lang-selector-container">
          
          <!-- Beautiful Custom Select for Source -->
          <div class="custom-select select-lang" id="gemini-source-select-container">
            <button type="button" class="custom-select-trigger">
              <span>Dili Algıla</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </button>
            <div class="custom-select-options" data-lang-opts="auto"></div>
            <input type="hidden" id="gemini-source-lang" value="auto">
          </div>

          <button id="gemini-swap-btn" class="btn-icon btn-swap" title="Dilleri Değiştir">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="17 1 21 5 17 9"></polyline>
              <path d="M3 11V9a4 4 0 0 1 4-4h14"></path>
              <polyline points="7 23 3 19 7 15"></polyline>
              <path d="M21 13v2a4 4 0 0 1-4 4H3"></path>
            </svg>
          </button>
          
          <!-- Beautiful Custom Select for Target -->
          <div class="custom-select select-lang" id="gemini-target-select-container">
            <button type="button" class="custom-select-trigger">
              <span>Türkçe</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </button>
            <div class="custom-select-options" data-lang-opts="plain"></div>
            <input type="hidden" id="gemini-target-lang" value="tr">
          </div>

        </div>
        <button id="gemini-close-btn" class="btn-icon btn-close" title="Kapat">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="card-body">
        <!-- Source Text -->
        <div class="text-container">
          <div class="text-title-row">
            <span class="text-label source-label">Seçili Metin</span>
            <button id="gemini-speech-source" class="btn-icon" title="Sesli Oku">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              </svg>
            </button>
          </div>
          <div id="gemini-source-content" class="text-content source-content"></div>
        </div>

        <div class="divider"></div>

        <!-- Target (Translation) Text / Loader -->
        <div class="text-container">
          <div class="text-title-row">
            <span class="text-label target-label">Yapay Zeka Çevirisi</span>
            <button id="gemini-speech-target" class="btn-icon" title="Sesli Oku">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              </svg>
            </button>
          </div>
          
          <!-- Shimmer skeleton loader -->
          <div id="gemini-loader" class="shimmer-container" hidden>
            <div class="shimmer-line w-90"></div>
            <div class="shimmer-line w-80"></div>
            <div class="shimmer-line w-60"></div>
          </div>

          <!-- Translation result -->
          <div id="gemini-target-content" class="text-content"></div>
        </div>
      </div>

      <div class="card-footer">
        <div class="footer-left">
          <svg class="footer-logo" viewBox="0 0 24 24">
            <path d="M12 2L14.85 9.15L22 12L14.85 14.85L12 22L9.15 14.85L2 12L9.15 9.15L12 2Z"/>
          </svg>
          <span class="footer-brand">Gemini <span>Toolkit</span></span>
        </div>
        <div class="footer-actions">
          <button id="gemini-copy-btn" class="btn-action-text">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            <span>Kopyala</span>
          </button>
        </div>
      </div>
    </div>
  `;

  // Create widget host element in host page DOM
  const root = document.createElement("div");
  root.id = "gemini-translator-root";
  root.style.cssText = "position: absolute; top: 0; left: 0; z-index: 2147483647; width: 0; height: 0; pointer-events: none;";
  
  // Attach Shadow DOM for encapsulation
  const shadow = root.attachShadow({ mode: "open" });

  // Inject Styles and HTML
  const styleEl = document.createElement("style");
  styleEl.textContent = SHADOW_STYLES;
  shadow.appendChild(styleEl);

  const container = document.createElement("div");
  container.innerHTML = SHADOW_HTML;
  shadow.appendChild(container);
  wireFlagFallbacks(container);

  // Inline translation wait-cursor style (page level)
  if (!document.getElementById("gemini-inline-style")) {
    const inlineStyle = document.createElement("style");
    inlineStyle.id = "gemini-inline-style";
    inlineStyle.textContent = ".gemini-inline-translating, .gemini-inline-translating * { cursor: wait !important; }";
    document.head.appendChild(inlineStyle);
  }

  document.body.appendChild(root);

  // Skip sidebar assistant initialization (feature removed)

  // Core UI Element references
  const floatingBar = shadow.getElementById("gemini-floating-bar");
  const btn = shadow.getElementById("gemini-floating-btn");
  const searchBtn = shadow.getElementById("gemini-search-btn");
  const card = shadow.getElementById("gemini-translation-card");
  
  // Google Search Window References
  const searchWindow = shadow.getElementById("gemini-search-window");
  const searchBackdrop = shadow.getElementById("gemini-search-backdrop");
  const searchCloseBtn = shadow.getElementById("gemini-search-close-btn");
  const searchReloadBtn = shadow.getElementById("gemini-search-reload-btn");
  const searchPopoutBtn = shadow.getElementById("gemini-search-popout-btn");
  const searchIframe = shadow.getElementById("gemini-search-iframe");
  
  // Custom Select Wrapper References
  const sourceSelect = shadow.getElementById("gemini-source-select-container");
  const targetSelect = shadow.getElementById("gemini-target-select-container");
  
  // Hidden inputs containing values
  const sourceInput = shadow.getElementById("gemini-source-lang");
  const targetInput = shadow.getElementById("gemini-target-lang");

  const swapBtn = shadow.getElementById("gemini-swap-btn");
  const closeBtn = shadow.getElementById("gemini-close-btn");
  const sourceContent = shadow.getElementById("gemini-source-content");
  const targetContent = shadow.getElementById("gemini-target-content");
  const loader = shadow.getElementById("gemini-loader");
  const copyBtn = shadow.getElementById("gemini-copy-btn");
  const speechSource = shadow.getElementById("gemini-speech-source");
  const speechTarget = shadow.getElementById("gemini-speech-target");

  // State Management
  let selectedText = "";
  let btnX = 0;
  let btnY = 0;
  let currentUtterance = null;

  // Programmatic Value Setter for Custom Dropdowns
  function setSelectValue(selectEl, value) {
    const input = selectEl.querySelector("input[type='hidden']");
    const triggerSpan = selectEl.querySelector(".custom-select-trigger span");
    if (!input || !triggerSpan) return;
    input.value = value;
    const option = selectEl.querySelector(`.custom-option[data-value='${value}']`);

    if (input && option && triggerSpan) {
      triggerSpan.innerHTML = option.innerHTML;
      wireFlagFallbacks(triggerSpan);

      // Manage active option classes
      selectEl.querySelectorAll(".custom-option").forEach(opt => opt.classList.remove("active"));
      option.classList.add("active");
      return;
    }

    // Liste henuz kurulmadiysa etiketi katalogdan ciz (kurulum ilk acilista)
    const lang = LANGUAGE_LIST.find(l => l.code === value);
    const name = value === "auto" ? "Dili Algıla" : (lang ? lang.name : value);
    triggerSpan.innerHTML = `${buildLangFlagHtml(lang ? lang.flag : null)}<span class="option-label">${name}</span>`;
    wireFlagFallbacks(triggerSpan);
  }

  // Initialize custom dropdown triggers and click listeners
  function initCustomSelect(selectEl) {
    const trigger = selectEl.querySelector(".custom-select-trigger");
    const box = selectEl.querySelector(".custom-select-options");

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      
      // Close other open select
      const otherSelect = selectEl === sourceSelect ? targetSelect : sourceSelect;
      otherSelect.classList.remove("open");

      if (!selectEl.classList.contains("open")) ensureContentLangOptions(selectEl);
      selectEl.classList.toggle("open");
    });

    // Delegated: lazy kurulan secenekleri de yakalar
    box.addEventListener("click", (e) => {
      const option = e.target.closest(".custom-option");
      if (!option || !box.contains(option)) return;
      e.stopPropagation();
      
      const val = option.getAttribute("data-value");
      setSelectValue(selectEl, val);
      selectEl.classList.remove("open");
      
      if (selectEl === targetSelect) {
        savedTranslatorTargetLang = val;
        chrome.storage.local.set({ translatorTargetLang: val });
      }
      
      // Re-translate immediately
      performTranslation();
    });
  }

  // Initialize Custom Selects
  initCustomSelect(sourceSelect);
  initCustomSelect(targetSelect);

  // Close dropdowns on card clicks that are not on dropdowns
  shadow.addEventListener("click", () => {
    sourceSelect.classList.remove("open");
    targetSelect.classList.remove("open");
  });

  // Auto-language defaults logic based on selections
  function smartDefaultLanguages(text) {
    // Basic regex checks for Turkish chars
    const hasTrChars = /[ıİğĞüÜşŞöÖçÇ]/.test(text);
    if (hasTrChars) {
      setSelectValue(sourceSelect, "tr");
      if (savedTranslatorTargetLang === "tr") {
        setSelectValue(targetSelect, "en");
      } else {
        setSelectValue(targetSelect, savedTranslatorTargetLang);
      }
    } else {
      setSelectValue(sourceSelect, "auto");
      setSelectValue(targetSelect, savedTranslatorTargetLang);
    }
  }
  // Position and display floating bar
  function showFloatingButton(x, y) {
    btnX = x;
    btnY = y;
    
    // Check which buttons are enabled and show them
    const showTrans = selectionTranslationEnabled;
    const showSearch = selectionSearchEnabled;

    if (!showTrans && !showSearch) {
      hideWidget();
      return;
    }

    // Toggle button visibilities inside the bar
    btn.style.display = showTrans ? "flex" : "none";
    searchBtn.style.display = showSearch ? "flex" : "none";

    // Add scroll offsets to position absolutely in the document
    const pageX = x + window.scrollX;
    const pageY = y + window.scrollY;

    // Small offset so it doesn't overlap exactly with the cursor
    floatingBar.style.left = `${pageX + 10}px`;
    floatingBar.style.top = `${pageY + 10}px`;
    
    floatingBar.classList.add("visible");
    card.classList.remove("visible"); // make sure card is hidden when bar pops
  }

  // Position and display translation card
  function showTranslationCard() {
    floatingBar.classList.remove("visible");

    // Position the card near the button click coordinates
    let cardLeft = btnX + window.scrollX;
    
    // Avoid card overflow on screen boundaries (Horizontal)
    const cardWidth = 360;
    if (btnX + cardWidth > window.innerWidth) {
      cardLeft = window.innerWidth - cardWidth - 20 + window.scrollX;
    }
    if (cardLeft < 10) cardLeft = 10;

    // Avoid card overflow on screen boundaries (Vertical)
    const cardHeight = 400; // safe estimate of translation card height
    let cardTop = btnY + window.scrollY + 20;

    if (btnY + cardHeight + 20 > window.innerHeight) {
      // Position above the mouse if it overflows the bottom
      cardTop = btnY + window.scrollY - cardHeight - 15;
      
      // Ensure it doesn't overflow the top of the viewport
      if (cardTop < window.scrollY + 10) {
        cardTop = window.scrollY + 10;
      }
    }

    card.style.left = `${cardLeft}px`;
    card.style.top = `${cardTop}px`;

    sourceContent.textContent = selectedText;
    targetContent.textContent = "";
    loader.hidden = false;
    
    card.classList.add("visible");
    
    // Trigger the translation API
    performTranslation();
  }

  function hideWidget() {
    floatingBar.classList.remove("visible");
    card.classList.remove("visible");
    sourceSelect.classList.remove("open");
    targetSelect.classList.remove("open");
    stopSpeech();
  }

  // Show Search Window
  function showSearchWindow() {
    if (searchMode === "pip") {
      openPipSearch();
    } else {
      floatingBar.classList.remove("visible");
      // Open search query in a new browser tab via background script
      safeSendMessage({ action: "open-search-tab", query: selectedText });
    }
  }

  // In-page (PiP) Google search with real browser session (cookies) via iframe
  let pipResizeTimer = null;
  let pipResizeObserver = null;
  let lastPipQuery = "";
  let pipCurrentUrl = "";

  // PiP iframe'inden gelen adres bildirimleri (kaldigin yer pop-out icin)
  window.addEventListener("message", (e) => {
    if (e && e.data && e.data.__geminiPip === true
        && typeof e.data.url === "string" && /^https?:\/\//.test(e.data.url)) {
      pipCurrentUrl = e.data.url;
    }
  });

  function buildPipSearchUrl(query) {
    return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  }

  function openPipSearch() {
    floatingBar.classList.remove("visible");
    searchBackdrop.classList.add("visible");
    searchWindow.classList.add("visible");

    chrome.storage.local.get(["searchPipW", "searchPipH"], (res) => {
      if (res.searchPipW && res.searchPipH) {
        searchWindow.style.width = res.searchPipW + "px";
        searchWindow.style.height = res.searchPipH + "px";
      }
    });

    if (!pipResizeObserver) {
      pipResizeObserver = new ResizeObserver(() => {
        if (pipResizeTimer) clearTimeout(pipResizeTimer);
        pipResizeTimer = setTimeout(() => {
          chrome.storage.local.set({
            searchPipW: Math.round(searchWindow.offsetWidth),
            searchPipH: Math.round(searchWindow.offsetHeight)
          });
        }, 500);
      });
      pipResizeObserver.observe(searchWindow);
    }

    lastPipQuery = selectedText;
    pipCurrentUrl = buildPipSearchUrl(lastPipQuery);
    // Always start from a fresh frame so stale/AFK sessions never break the search
    searchIframe.src = "about:blank";
    setTimeout(() => {
      searchIframe.src = buildPipSearchUrl(lastPipQuery);
    }, 80);
  }

  function reloadPipSearch() {
    if (!lastPipQuery) return;
    searchIframe.src = "about:blank";
    setTimeout(() => {
      searchIframe.src = buildPipSearchUrl(lastPipQuery);
    }, 80);
  }

  // Translate the selected text directly in the page, preserving fonts/emojis/styles
  function inlineTranslateSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    floatingBar.classList.remove("visible");

    const applyCursor = () => document.documentElement.classList.add("gemini-inline-translating");
    const clearCursor = () => document.documentElement.classList.remove("gemini-inline-translating");

    if (range.startContainer === range.endContainer && range.startContainer.nodeType === Node.TEXT_NODE) {
      const node = range.startContainer;
      const start = Math.min(range.startOffset, range.endOffset);
      const end = Math.max(range.startOffset, range.endOffset);
      const original = node.textContent;
      const part = original.slice(start, end);
      if (!part.trim()) return;

      applyCursor();
      safeSendMessage({ action: "translate", text: part, sourceLang: "auto", targetLang: inlineTargetLang }, (response) => {
        clearCursor();
        if (response && response.success) {
          node.textContent = original.slice(0, start) + response.translation + original.slice(end);
          selection.removeAllRanges();
        }
      });
      return;
    }

    const nodes = [];
    const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent && n.textContent.trim() && range.intersectsNode(n)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    });
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    if (nodes.length === 0) return;

    const originals = nodes.map(nd => nd.textContent);
    applyCursor();
    safeSendMessage({ action: "translate-batch", texts: originals, targetLang: inlineTargetLang }, (response) => {
      clearCursor();
      if (response && response.success && Array.isArray(response.translations)) {
        nodes.forEach((nd, i) => {
          if (response.translations[i]) nd.textContent = response.translations[i];
        });
        selection.removeAllRanges();
      }
    });
  }

  function hideSearchWindow() {
    searchBackdrop.classList.remove("visible");
    searchWindow.classList.remove("visible");
    searchIframe.src = "about:blank"; // clear iframe src to stop page processes
  }
  // Speech Synthesizer wrapper
  function stopSpeech() {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  function speakText(text, langCode) {
    stopSpeech();
    
    if (!window.speechSynthesis || !text) return;

    // Map extension short codes to speech locales
    const localeRefinements = {
      ar: "ar-SA",
      ceb: "fil-PH",
      cy: "cy-GB",
      en: "en-US",
      fil: "fil-PH",
      ga: "ga-IE",
      ha: "ha-NG",
      haw: "haw-US",
      he: "he-IL",
      ig: "ig-NG",
      iw: "he-IL",
      jv: "jv-ID",
      km: "km-KH",
      ku: "tr-TR",
      lo: "lo-LA",
      ms: "ms-MY",
      no: "nb-NO",
      ny: "ny-MW",
      pt: "pt-BR",
      sd: "sd-PK",
      st: "st-ZA",
      sv: "sv-SE",
      sw: "sw-KE",
      ta: "ta-IN",
      tl: "fil-PH",
      tt: "tt-RU",
      yo: "yo-NG",
      zh: "zh-CN",
      "zh-TW": "zh-TW"
    };

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = localeRefinements[langCode] || langCode;
    utterance.rate = 1.0;
    
    currentUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  }

  // Handle Gemini Translation over extension messaging channel
  function performTranslation() {
    loader.hidden = false;
    targetContent.textContent = "";
    
    const sourceLang = sourceInput.value;
    const targetLang = targetInput.value;

    safeSendMessage(
      {
        action: "translate",
        text: selectedText,
        sourceLang: sourceLang,
        targetLang: targetLang
      },
      (response) => {
        loader.hidden = true;

        if (chrome.runtime.lastError) {
          showError("Bağlantı Hatası", "Uzantı arka plan servis çalıştırıcısı ile bağlantı kurulamadı. Lütfen uzantıyı yenileyin.");
          return;
        }

        if (response && response.success) {
          targetContent.textContent = response.translation;
        } else {
          const errMsg = response ? response.error : "Bilinmeyen bir hata oluştu.";
          showError("Çeviri Hatası", errMsg);
        }
      }
    );
  }

  function showError(title, desc) {
    targetContent.innerHTML = 
      '<div class="error-container">' +
        '<div class="error-title">' +
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5">' +
            '<circle cx="12" cy="12" r="10"></circle>' +
            '<line x1="12" y1="8" x2="12" y2="12"></line>' +
            '<line x1="12" y1="16" x2="12.01" y2="16"></line>' +
          '</svg>' +
          title +
        '</div>' +
        '<div class="error-desc">' + desc + '</div>' +
      '</div>';
  }

  // LISTENERS

  // Text selection detection
  let geminiMouseGesture = { x: 0, y: 0, selection: "", hasSelection: false };

  // Interactive controls must never be hijacked by the floating widget.
  // Sites like Gemini/ChatGPT keep a stale text selection alive when their
  // sidebar toggle / buttons are clicked, which used to pop the bar right on
  // top of the control and swallow the click.
  const INTERACTIVE_SELECTOR = [
    "button", "a", "input", "textarea", "select", "option", "label", "summary",
    '[role="button"]', '[role="link"]', '[role="tab"]', '[role="menuitem"]',
    '[role="menuitemcheckbox"]', '[role="menuitemradio"]', '[role="option"]',
    '[role="checkbox"]', '[role="radio"]', '[role="switch"]',
    '[aria-haspopup]', '[contenteditable="true"]', '[contenteditable=""]',
    "[onclick]"
  ].join(",");

  function isInteractiveTarget(node) {
    let el = node;
    if (el && el.nodeType === Node.TEXT_NODE) el = el.parentElement;
    if (!el || el.nodeType !== Node.ELEMENT_NODE || !el.closest) return false;
    return !!el.closest(INTERACTIVE_SELECTOR);
  }

  document.addEventListener("mousedown", (e) => {
    const path = e.composedPath();
    if (path.includes(root)) return;
    const sel = window.getSelection();
    const selText = sel ? sel.toString() : "";
    geminiMouseGesture = {
      x: e.clientX,
      y: e.clientY,
      selection: selText,
      hasSelection: selText.trim().length > 1
    };
  }, true);

  document.addEventListener("mouseup", (e) => {
    if (!selectionTranslationEnabled && !selectionSearchEnabled) return;
    // Ignore mouseup clicks that happen inside our Shadow DOM
    const path = e.composedPath();
    if (path.includes(root)) return;

    const dragged = Math.hypot(e.clientX - geminiMouseGesture.x, e.clientY - geminiMouseGesture.y) >= 5;

    // A plain click on an interactive control (sidebar toggle, button, link...)
    // belongs to the page - never pop the widget on top of it, even if a stale
    // text selection is still alive on the page.
    if (!dragged && isInteractiveTarget(e.target)) {
      hideWidget();
      return;
    }

    // Small delay to let the browser finalize the selection bounds
    setTimeout(() => {
      const selection = window.getSelection();
      const text = selection.toString().trim();

      if (text.length > 1) {
        const selectionChanged = text !== geminiMouseGesture.selection.trim();
        const isFreshSelection = dragged || selectionChanged || !geminiMouseGesture.hasSelection;

        // Only react to genuine selection gestures (drag / double-click / triple-click).
        // Plain clicks on elements that keep a stale selection (e.g. the Gemini logo)
        // must NOT re-open the widget.
        if (!isFreshSelection) {
          hideWidget();
          return;
        }

        selectedText = text;
        smartDefaultLanguages(text);
        
        // Show button at mouse coordinates
        showFloatingButton(e.clientX, e.clientY);
      } else {
        // If selection is cleared and we click outside, hide
        // But only if we didn't click the button or card itself
        if (!path.includes(root)) {
          hideWidget();
        }
      }
    }, 20);
  });

  // Floating Translate button trigger
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (selectionTranslateMode === "inline") {
      inlineTranslateSelection();
    } else {
      showTranslationCard();
    }
  });

  // Floating Search button trigger
  searchBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    showSearchWindow();
  });

  // Google Search Close Button
  searchCloseBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    hideSearchWindow();
  });

  // Google Search Reload Button
  searchReloadBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    reloadPipSearch();
  });

  // Google Search Pop-out Button (iframe'de kaldigin yeri yeni sekmede ac)
  searchPopoutBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const url = pipCurrentUrl || buildPipSearchUrl(lastPipQuery || selectedText);
    safeSendMessage({ action: "open-search-tab-url", url });
    hideSearchWindow();
  });

  // Google Search Backdrop Click
  searchBackdrop.addEventListener("click", (e) => {
    e.stopPropagation();
    hideSearchWindow();
  });

  // Swap Languages logic
  swapBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const src = sourceInput.value;
    const target = targetInput.value;

    if (src !== "auto") {
      setSelectValue(sourceSelect, target);
      setSelectValue(targetSelect, src);
      savedTranslatorTargetLang = src;
      chrome.storage.local.set({ translatorTargetLang: src });
      performTranslation();
    } else {
      // If auto-detect, set source to current target and default target to tr/en fallback
      setSelectValue(sourceSelect, target);
      const fallbackTarget = target === "tr" ? "en" : "tr";
      setSelectValue(targetSelect, fallbackTarget);
      savedTranslatorTargetLang = fallbackTarget;
      chrome.storage.local.set({ translatorTargetLang: fallbackTarget });
      performTranslation();
    }
  });

  // Close widget
  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    hideWidget();
  });

  // Text-To-Speech triggers
  speechSource.addEventListener("click", (e) => {
    e.stopPropagation();
    // If source selection is 'auto', read using detected language rules or target fallback
    const srcLang = sourceInput.value === "auto" ? "en" : sourceInput.value;
    speakText(selectedText, srcLang);
  });

  speechTarget.addEventListener("click", (e) => {
    e.stopPropagation();
    speakText(targetContent.textContent, targetInput.value);
  });

  // Clipboard copy implementation with visual feedback
  copyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const textToCopy = targetContent.textContent;
    if (!textToCopy) return;

    // Use textarea + execCommand as primary (more reliable in extension contexts)
    let copied = false;
    const textarea = document.createElement("textarea");
    textarea.value = textToCopy;
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      copied = document.execCommand("copy");
    } catch (ex) {
      copied = false;
    }
    document.body.removeChild(textarea);

    const doCopyFeedback = () => {
      const originalHTML = copyBtn.innerHTML;
      
      copyBtn.classList.add("success");
      copyBtn.innerHTML = 
        '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
          '<polyline points="20 6 9 17 4 12"></polyline>' +
        '</svg>' +
        '<span>Kopyalandı!</span>';

      setTimeout(() => {
        copyBtn.classList.remove("success");
        copyBtn.innerHTML = originalHTML;
      }, 1500);
    };

    if (copied) {
      doCopyFeedback();
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(textToCopy).then(() => {
        doCopyFeedback();
      }).catch(err => {
        console.error("Metin kopyalanamadı: ", err);
      });
    }
  });

  // Close on clicks outside the widget container (capture phase so sites that
  // stopPropagation on their own buttons cannot keep our widget alive on top)
  document.addEventListener("mousedown", (e) => {
    const path = e.composedPath();
    if (!path.includes(root)) {
      hideWidget();
    }
  }, true);

  // Close on Escape key press
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      hideWidget();
      hideSearchWindow();
    }
  });

  // ==========================================
  // WHOLE PAGE TRANSLATION & RESTORATION LOGIC
  // ==========================================
  let isPageTranslating = false;
  let currentTranslationPercent = 0;
  let hasPageBeenTranslated = false;
  let lastTargetLang = "tr";

  // Sekme mikseri: oynatici elemanlarinin sesini dogrudan kis (yakalama
  // gerekmez, arka sekmede de calisir, kayit simgesi cikarmaz).
  let mixerElementVolume = null;
  let mixerElementObserver = null;
  function mixerApplyElementVolume(vol) {
    mixerElementVolume = vol;
    const v = Math.max(0, Math.min(100, vol)) / 100;
    document.querySelectorAll("audio, video").forEach((el) => {
      try { el.volume = v; } catch (e) { void e; }
    });
    if (!mixerElementObserver) {
      mixerElementObserver = new MutationObserver((muts) => {
        if (mixerElementVolume === null || mixerElementVolume === 100) return;
        const vv = mixerElementVolume / 100;
        for (const m of muts) {
          for (const n of m.addedNodes) {
            if (!n || n.nodeType !== 1) continue;
            if (n.tagName === "AUDIO" || n.tagName === "VIDEO") {
              try { n.volume = vv; } catch (e) { void e; }
            } else if (n.querySelectorAll) {
              n.querySelectorAll("audio, video").forEach((el) => {
                try { el.volume = vv; } catch (e) { void e; }
              });
            }
          }
        }
      });
      mixerElementObserver.observe(document.documentElement || document.body, { childList: true, subtree: true });
    }
  }

  // Listen for messages from popup.js
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "mixer-set-element-volume") {
      try {
        mixerApplyElementVolume(message.volume);
        sendResponse({ success: true });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
      return false;
    }
    if (message.action === "translate-page-start") {
      translateWholePage(message.targetLang);
    } else if (message.action === "visual-translate-start") {
      startVisualTranslate();
    } else if (message.action === "image-translate-context") {
      handleImageContextTranslate(message.srcUrl, message.targetLang);
    } else if (message.action === "translate-page-restore") {
      restoreWholePageOriginals();
    } else if (message.action === "query-page-translation-status") {
      sendResponse({
        isPageTranslating: isPageTranslating,
        percent: currentTranslationPercent,
        hasPageBeenTranslated: hasPageBeenTranslated,
        targetLang: lastTargetLang
      });
    }
  });

  // Recursively collect text nodes that should be translated
  function collectTextNodes() {
    const textNodes = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function (node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;

          const tagName = parent.tagName.toLowerCase();
          const rejectTags = ['script', 'style', 'code', 'pre', 'noscript', 'textarea', 'input', 'select'];
          
          if (rejectTags.includes(tagName) || parent.closest('#gemini-translator-root')) {
            return NodeFilter.FILTER_REJECT;
          }

          const text = node.textContent.trim();
          if (text.length <= 1) {
            return NodeFilter.FILTER_REJECT;
          }

          // Avoid translating numeric values or pure punctuation/symbols
          if (/^[0-9\s\p{P}]+$/u.test(text)) {
            return NodeFilter.FILTER_REJECT;
          }

          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let node;
    while (node = walker.nextNode()) {
      textNodes.push(node);
    }
    return textNodes;
  }

  // Restore page to its original state
  function restoreWholePageOriginals() {
    const textNodes = collectTextNodes();
    textNodes.forEach(node => {
      if (node.__originalText !== undefined) {
        node.textContent = node.__originalText;
      }
    });
    hasPageBeenTranslated = false;
    currentTranslationPercent = 0;
  }

  // Perform recursive batch page translation using Gemini batch API
  async function translateWholePage(targetLang) {
    if (isPageTranslating) return;
    isPageTranslating = true;
    currentTranslationPercent = 0;
    lastTargetLang = targetLang;
    hasPageBeenTranslated = false;

    try {
      const textNodes = collectTextNodes();
      const totalNodes = textNodes.length;

      if (totalNodes === 0) {
        hasPageBeenTranslated = true;
        safeSendMessage({ action: "translation-page-success" });
        isPageTranslating = false;
        return;
      }

      // Store original text values
      textNodes.forEach(node => {
        if (node.__originalText === undefined) {
          node.__originalText = node.textContent;
        }
      });

      const BATCH_SIZE = 250; // Increased to 250 to translate the page in a single request and avoid rate limits (20 RPM)
      let completedCount = 0;

      for (let i = 0; i < totalNodes; i += BATCH_SIZE) {
        const batch = textNodes.slice(i, i + BATCH_SIZE);
        const textsToTranslate = batch.map(node => node.__originalText.trim());

        // Perform translation via background service worker
        const result = await new Promise((resolve, reject) => {
          safeSendMessage(
            {
              action: "translate-batch",
              texts: textsToTranslate,
              targetLang: targetLang
            },
            (response) => {
              if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
                return;
              }
              if (response && response.success) {
                resolve(response.translations);
              } else {
                reject(new Error(response ? response.error : "Batch translation failed."));
              }
            }
          );
        });

        // Apply translations back to DOM, preserving leading and trailing spacing
        batch.forEach((node, idx) => {
          const original = node.__originalText;
          const translated = result[idx];
          
          if (translated) {
            const leadingSpaces = original.match(/^\s*/)[0];
            const trailingSpaces = original.match(/\s*$/)[0];
            node.textContent = leadingSpaces + translated + trailingSpaces;
          }
        });

        completedCount += batch.length;
        currentTranslationPercent = Math.round((completedCount / totalNodes) * 100);
        
        // Report progress back to popup
        safeSendMessage({ action: "translation-page-progress", percent: currentTranslationPercent });
      }

      hasPageBeenTranslated = true;
      safeSendMessage({ action: "translation-page-success" });

    } catch (error) {
      console.error("Page translation error: ", error);
      safeSendMessage({ action: "translation-page-error", error: error.message });
    } finally {
      isPageTranslating = false;
    }
  }

  // ==========================================
  // X (TWITTER) AI-TRANSLATION OVERLAYS
  // ==========================================
  let xObserver = null;
  // Scroll-stability guards: our own DOM writes must never fight X's
  // virtual-list / scroll-restoration (tweet -> back stays in place).
  let xIsInjecting = false;
  let xSuspendUntil = 0;
  let xCacheObserver = null;
  const xPendingCacheApply = new Map(); // tweetEl -> { btn, statusId }

  function isOwnXMutationNode(n) {
    return !!(n && n.nodeType === Node.ELEMENT_NODE &&
      n.matches(".gemini-x-wrapper,.gemini-x-translate-btn,.gemini-x-reply-btn,.gemini-x-sep,.gemini-x-result-card,.gemini-x-loader,.gemini-x-reply-overlay,.gemini-x-reply-dialog"));
  }

  function isTweetNearViewport(el, marginPx) {
    if (!el || !el.isConnected) return false;
    try {
      const r = el.getBoundingClientRect();
      const m = marginPx == null ? 900 : marginPx;
      return r.bottom > -m && r.top < (window.innerHeight + m);
    } catch (e) { return true; }
  }

  function applyCachedWhenVisible(tweetElement, buttonElement, statusId) {
    // During SPA scroll-restoration never touch text heights immediately,
    // even for on-screen tweets: defer until restoration settles.
    const suspended = Date.now() < xSuspendUntil;
    if (!suspended && isTweetNearViewport(tweetElement, 600)) {
      applyCachedTranslation(tweetElement, statusId, buttonElement);
      return;
    }
    // Defer off-screen height changes until the tweet is actually visible.
    // Applying cached translations to tweets above the viewport is what
    // shifts content and breaks X's scroll restoration.
    xPendingCacheApply.set(tweetElement, { btn: buttonElement, statusId });
    if (!xCacheObserver) {
      xCacheObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const t = entry.target;
          const p = xPendingCacheApply.get(t);
          if (p && t.isConnected) {
            xPendingCacheApply.delete(t);
            try {
              // DOM node may have been recycled for another tweet while waiting
              const curId = getXStatusIdFromTweet(t);
              if (curId === p.statusId) applyCachedTranslation(t, p.statusId, p.btn);
            } catch (e) {}
          } else {
            xPendingCacheApply.delete(t);
          }
          xCacheObserver.unobserve(t);
        });
      }, { rootMargin: "600px 0px" });
    }
    try { xCacheObserver.observe(tweetElement); } catch (e) {}
  }

  function suspendXForNavigation(ms) {
    xSuspendUntil = Date.now() + (ms || 900);
  }

  // Translation cache: statusId -> { translatedNodes: [{original, translated}], fullTranslatedHTML, originalHTML }
  const xTranslationCache = new Map();

  const X_CACHE_STORAGE_KEY = "xTranslationPersistentCache";
  const X_CACHE_MAX_ENTRIES = 250;
  let xCachePersistTimer = null;
  let xCacheLoadedForLang = null;

  function cacheKey(statusId) {
    return `${statusId}|${xTargetLang}`;
  }

  function loadPersistentXCache(done) {
    if (!isX) {
      if (done) done();
      return;
    }
    try {
      chrome.storage.local.get([X_CACHE_STORAGE_KEY], (res) => {
        const store = res[X_CACHE_STORAGE_KEY] || {};
        syncMemoryCacheFromStorage(store);
        if (done) done();
      });
    } catch (e) {
      if (done) done();
    }
  }

  function syncMemoryCacheFromStorage(store) {
    if (!store) {
      xTranslationCache.clear();
      return;
    }
    xTranslationCache.clear();
    Object.keys(store).forEach(key => {
      const entry = store[key];
      if (entry && entry.n && Array.isArray(entry.n) && key.endsWith("|" + xTargetLang)) {
        xTranslationCache.set(key, { translatedNodes: entry.n, ts: entry.ts || 0 });
      }
    });
    if (isX && xTranslationEnabled) {
      injectXTranslateButtons();
    }
  }

  function persistXCache() {
    if (!xCacheEnabled) return;
    if (xCachePersistTimer) clearTimeout(xCachePersistTimer);
    xCachePersistTimer = setTimeout(() => {
      xCachePersistTimer = null;
      try {
        chrome.storage.local.get([X_CACHE_STORAGE_KEY], (res) => {
          const store = res[X_CACHE_STORAGE_KEY] || {};
          xTranslationCache.forEach((value, key) => {
            if (value && value.translatedNodes) {
              store[key] = { n: value.translatedNodes, ts: Date.now() };
            }
          });
          const keys = Object.keys(store);
          if (keys.length > X_CACHE_MAX_ENTRIES) {
            keys.sort((a, b) => (store[a].ts || 0) - (store[b].ts || 0));
            keys.slice(0, keys.length - X_CACHE_MAX_ENTRIES).forEach(k => delete store[k]);
          }
          chrome.storage.local.set({ [X_CACHE_STORAGE_KEY]: store });
        });
      } catch (e) {}
    }, 1200);
  }

  function setXTranslationCache(statusId, payload) {
    xTranslationCache.set(cacheKey(statusId), payload);
    persistXCache();
  }

  function getXTranslationCache(statusId) {
    return xTranslationCache.get(cacheKey(statusId));
  }

  function hasXTranslationCache(statusId) {
    return xTranslationCache.has(cacheKey(statusId));
  }

  // Helper to normalize X status URLs to avoid cache misses
  function normalizeStatusId(href) {
    if (!href) return null;
    const match = href.match(/(\/[^\/]+\/status\/\d+)/);
    return match ? match[1] : href.split('?')[0];
  }

  function isEmbeddedXTweetNode(el) {
    return !!(el && el.closest && el.closest('[data-slot="embedded-tweet-frame"], .embedded-tweet'));
  }

  function isXTweetTextElement(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE || el.tagName !== "DIV") return false;
    if (isEmbeddedXTweetNode(el)) return false;
    if (el.matches('div[data-testid="tweetText"]')) return true;
    return el.hasAttribute("lang") && el.getAttribute("dir") === "auto" &&
      (el.classList.contains("letterforms-chirp") || el.classList.contains("whitespace-pre-wrap"));
  }

  function findXTweetTextEl(tweetElement) {
    if (!tweetElement || !tweetElement.querySelectorAll) return null;
    const legacy = tweetElement.querySelectorAll('div[data-testid="tweetText"]');
    for (const el of legacy) {
      if (!isEmbeddedXTweetNode(el) && el.closest('article[data-testid="tweet"]') === tweetElement) {
        return el;
      }
    }
    const candidates = tweetElement.querySelectorAll('div[lang][dir="auto"]');
    for (const el of candidates) {
      if (isEmbeddedXTweetNode(el)) continue;
      if (el.closest('article[data-testid="tweet"]') !== tweetElement) continue;
      if (el.classList.contains("letterforms-chirp") || el.classList.contains("whitespace-pre-wrap")) {
        return el;
      }
    }
    for (const el of candidates) {
      if (isEmbeddedXTweetNode(el)) continue;
      if (el.closest('article[data-testid="tweet"]') !== tweetElement) continue;
      if (el.closest('[data-testid="card.wrapper"]')) continue;
      return el;
    }
    const chirpFallback = tweetElement.querySelectorAll('div.letterforms-chirp[dir="auto"]');
    for (const el of chirpFallback) {
      if (!isEmbeddedXTweetNode(el) && el.closest('article[data-testid="tweet"]') === tweetElement) {
        return el;
      }
    }
    return null;
  }

  function containsXTweetTextElement(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    if (isXTweetTextElement(node)) return true;
    if (!node.querySelectorAll) return false;
    if (node.querySelector('div[data-testid="tweetText"]')) return true;
    const divs = node.querySelectorAll('div[lang][dir="auto"], div.letterforms-chirp[dir="auto"]');
    for (const d of divs) {
      if (isXTweetTextElement(d)) return true;
    }
    return false;
  }

  function findXStatusLink(tweetElement) {
    if (!tweetElement || !tweetElement.querySelectorAll) return null;
    const links = tweetElement.querySelectorAll('a[href*="/status/"]');
    let fallback = null;
    for (const a of links) {
      if (isEmbeddedXTweetNode(a)) continue;
      if (a.closest('article[data-testid="tweet"]') !== tweetElement) continue;
      if (a.getAttribute("aria-hidden") === "true") continue;
      const href = a.getAttribute("href") || "";
      if (/\/status\/\d+\/?(?:$|\?)/.test(href)) return a;
      if (!fallback) fallback = a;
    }
    return fallback;
  }

  function getXStatusIdFromTweet(tweetElement) {
    const link = findXStatusLink(tweetElement);
    if (link) return normalizeStatusId(link.getAttribute("href"));
    const holder = tweetElement && tweetElement.closest ? tweetElement.closest('[data-href*="/status/"]') : null;
    return holder ? normalizeStatusId(holder.getAttribute("data-href")) : null;
  }

  function findXHeaderTimeLink(tweetElement) {
    if (!tweetElement || !tweetElement.querySelectorAll) return null;
    // 1) Legacy <a href=".../status/..."><time>...</time></a>
    const times = tweetElement.querySelectorAll('a[href*="/status/"] time');
    for (const t of times) {
      if (isEmbeddedXTweetNode(t)) continue;
      if (t.closest && t.closest('article[data-testid="tweet"]') === tweetElement) {
        return t.closest("a");
      }
    }
    // 2) New X timeline/reply header (.x-middot-group or [data-testid="User-Name"])
    const headerScope = tweetElement.querySelector('.x-middot-group') || tweetElement.querySelector('[data-testid="User-Name"]');
    if (headerScope) {
      const links = headerScope.querySelectorAll('a[href*="/status/"]');
      for (const a of links) {
        if (isEmbeddedXTweetNode(a)) continue;
        if (a.closest('article[data-testid="tweet"]') !== tweetElement) continue;
        if (a.getAttribute("aria-hidden") === "true") continue;
        const href = a.getAttribute("href") || "";
        if (/\/status\/\d+\/?(?:$|\?)/.test(href) && (a.textContent || "").trim()) {
          return a;
        }
      }
    }
    // 3) New X focal/detail post timestamp ("19:19 · 9 Ara 2026")
    const allLinks = tweetElement.querySelectorAll('a[href*="/status/"]');
    for (const a of allLinks) {
      if (isEmbeddedXTweetNode(a)) continue;
      if (a.closest('article[data-testid="tweet"]') !== tweetElement) continue;
      if (a.getAttribute("aria-hidden") === "true") continue;
      const href = a.getAttribute("href") || "";
      const txt = (a.textContent || "").trim();
      if (/\/status\/\d+\/?(?:$|\?)/.test(href) && txt && txt.length <= 45) {
        return a;
      }
    }
    return null;
  }

  function getCleanXTweetText(textEl) {
    if (!textEl) return "";
    try {
      const clone = textEl.cloneNode(true);
      clone.querySelectorAll('button, script, style, [data-testid="tweet-text-show-more-link"]').forEach(n => n.remove());
      return (clone.textContent || "").trim();
    } catch (e) {
      return (textEl.innerText || "").trim();
    }
  }

  function initXTranslation() {
    if (!xTranslationEnabled || !isX) return;

    // Inject custom CSS directly to X head
    if (!document.getElementById("gemini-x-injected-styles")) {
      const style = document.createElement("style");
      style.id = "gemini-x-injected-styles";
      style.textContent = `
        .gemini-x-translate-btn {
          background: none;
          border: none;
          /* Büyük tıklama alanı ama aynı görsel boyut: padding'i negatif
             margin ile dengeliyoruz, düzen kayması olmaz. */
          padding: 8px 10px;
          margin: -8px -10px -8px 2px;
          color: #06b6d4;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          transition: opacity 0.15s cubic-bezier(0.16, 1, 0.3, 1);
          margin-left: 2px;
        }
        .gemini-x-translate-btn:hover {
          text-decoration: underline;
          opacity: 0.85;
        }
        .gemini-x-reply-btn {
          background: none;
          border: none;
          padding: 8px 10px;
          margin: -8px -10px -8px 0;
          color: #8b5cf6;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          transition: opacity 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .gemini-x-reply-btn:hover {
          text-decoration: underline;
          opacity: 0.85;
        }
        .gemini-x-reply-btn-header {
          margin: -4px -6px -4px 1px;
          padding: 4px 6px;
          font-size: 12.5px;
          flex-shrink: 0;
        }
        .gemini-x-sep-header {
          margin-left: 5px;
          flex-shrink: 0;
        }
        .gemini-x-sep {
          color: rgba(127, 127, 127, 0.5);
          font-size: 13px;
          user-select: none;
        }
        .gemini-x-reply-overlay {
          position: fixed;
          inset: 0;
          z-index: 2147483647;
          background: rgba(0, 0, 0, 0.45);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        }
        .gemini-x-reply-overlay[data-theme="dark"] {
          background: rgba(0, 0, 0, 0.6);
        }
        .gemini-x-reply-dialog {
          width: min(480px, 94vw);
          max-height: 88vh;
          overflow-y: auto;
          box-sizing: border-box;
          margin: 0;
          background: #ffffff;
          color: #0d0d0d;
          border: 1px solid #e6e6e6;
          border-radius: 12px;
          padding: 16px;
          box-shadow: 0 24px 48px -16px rgba(0, 0, 0, 0.22), 0 2px 10px rgba(0, 0, 0, 0.07);
          color-scheme: light;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-dialog {
          background: #212121;
          color: #ececec;
          border: 1px solid rgba(255, 255, 255, 0.09);
          box-shadow: 0 28px 56px -16px rgba(0, 0, 0, 0.75), 0 2px 12px rgba(0, 0, 0, 0.5);
          color-scheme: dark;
        }
        .gemini-x-reply-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin: 0 0 10px 0;
        }
        .gemini-x-reply-title {
          display: flex;
          align-items: center;
          gap: 7px;
          margin: 0;
          font-size: 15px;
          font-weight: 700;
          letter-spacing: -0.2px;
        }
        .gemini-x-reply-title svg {
          flex-shrink: 0;
        }
        .gemini-x-reply-close {
          margin: 0;
          border: none;
          background: rgba(0, 0, 0, 0.045);
          width: 28px;
          height: 28px;
          border-radius: 50%;
          cursor: pointer;
          font-size: 14px;
          line-height: 1;
          color: #5d5d5d;
          font-family: inherit;
        }
        .gemini-x-reply-close:hover {
          background: rgba(0, 0, 0, 0.09);
          color: #0d0d0d;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-close {
          background: rgba(255, 255, 255, 0.06);
          color: #b4b4b4;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-close:hover {
          background: rgba(255, 255, 255, 0.12);
          color: #ececec;
        }
        .gemini-x-reply-target {
          margin: 0 0 12px 0;
          font-size: 12.5px;
          line-height: 1.6;
          color: #5d5d5d;
          background: #f9f9f9;
          border: 1px solid #e6e6e6;
          border-radius: 8px;
          padding: 10px 12px;
          max-height: 110px;
          overflow-y: auto;
          white-space: pre-wrap;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-target {
          color: #b4b4b4;
          background: #171717;
          border: 1px solid rgba(255, 255, 255, 0.09);
        }
        .gemini-x-reply-label {
          margin: 0 0 6px 0;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.6px;
          color: #909090;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-label {
          color: #828282;
        }
        .gemini-x-reply-ta {
          width: 100%;
          box-sizing: border-box;
          margin: 0;
          min-height: 72px;
          resize: vertical;
          background: #ffffff;
          border: 1px solid #e6e6e6;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 13.5px;
          line-height: 1.6;
          font-family: inherit;
          outline: none;
          color: #0d0d0d;
        }
        .gemini-x-reply-ta::placeholder {
          color: #909090;
        }
        .gemini-x-reply-ta:focus {
          border-color: #0d0d0d;
          box-shadow: 0 0 0 3px rgba(13, 13, 13, 0.08);
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-ta {
          background: #262626;
          border: 1px solid rgba(255, 255, 255, 0.09);
          color: #ececec;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-ta::placeholder {
          color: #828282;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-ta:focus {
          border-color: #ececec;
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.09);
        }
        .gemini-x-reply-actions {
          display: flex;
          gap: 8px;
          justify-content: flex-end;
          margin-top: 12px;
        }
        .gemini-x-reply-cancel {
          margin: 0;
          border: 1px solid #e6e6e6;
          background: transparent;
          color: #5d5d5d;
          border-radius: 999px;
          padding: 7px 14px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
        }
        .gemini-x-reply-cancel:hover {
          background: rgba(0, 0, 0, 0.045);
          color: #0d0d0d;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-cancel {
          border: 1px solid rgba(255, 255, 255, 0.18);
          color: #b4b4b4;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-cancel:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #ececec;
        }
        .gemini-x-reply-gen {
          margin: 0;
          border: none;
          background: #0d0d0d;
          color: #ffffff;
          border-radius: 999px;
          padding: 7px 16px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
        }
        .gemini-x-reply-gen:hover:not(:disabled) {
          background: #2f2f2f;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-gen {
          background: #f3f3f3;
          color: #0d0d0d;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-gen:hover:not(:disabled) {
          background: #ffffff;
        }
        .gemini-x-reply-gen:disabled {
          opacity: 0.45;
          cursor: wait;
        }
        .gemini-x-reply-copy {
          margin: 0;
          border: 1px solid #e6e6e6;
          background: transparent;
          color: #5d5d5d;
          border-radius: 999px;
          padding: 7px 14px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
        }
        .gemini-x-reply-copy:hover {
          background: rgba(0, 0, 0, 0.045);
          color: #0d0d0d;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-copy {
          border: 1px solid rgba(255, 255, 255, 0.18);
          color: #b4b4b4;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-copy:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #ececec;
        }
        .gemini-x-reply-result {
          margin: 10px 0 0 0;
          font-size: 13.5px;
          line-height: 1.6;
          color: #0d0d0d;
          background: #f9f9f9;
          border: 1px solid #e6e6e6;
          border-radius: 8px;
          padding: 10px 12px;
          white-space: pre-wrap;
          user-select: text;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-result {
          color: #ececec;
          background: #171717;
          border: 1px solid rgba(255, 255, 255, 0.09);
        }
        .gemini-x-reply-err {
          margin: 10px 0 0 0;
          font-size: 12.5px;
          color: #dc2626;
          display: none;
        }
        .gemini-x-reply-overlay[data-theme="dark"] .gemini-x-reply-err {
          color: #f87171;
        }
        .gemini-x-result-card {
          margin-top: 8px;
          background: rgba(127, 127, 127, 0.07);
          border: 1px solid rgba(127, 127, 127, 0.22);
          border-radius: 14px;
          padding: 10px 12px;
          font-size: 14px;
          line-height: 1.5;
          color: inherit;
          animation: geminiSlideDown 0.18s cubic-bezier(0.16, 1, 0.3, 1) both;
          user-select: text;
        }
        @keyframes geminiSlideDown {
          from { opacity: 0; transform: translateY(-5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .gemini-x-loader {
          display: inline-block;
          width: 10px;
          height: 10px;
          border: 2px solid rgba(6, 182, 212, 0.3);
          border-radius: 50%;
          border-top-color: #06b6d4;
          animation: geminiSpin 0.6s linear infinite;
          margin-right: 4px;
        }
        @keyframes geminiSpin {
          to { transform: rotate(360deg); }
        }
      `;
      document.head.appendChild(style);
    }

    // Run once initially
    injectXTranslateButtons();

    // Global "Show more" click delegation: after X expands the truncated text,
    // seamlessly re-apply / re-translate the now-visible full content.
    if (!window.__geminiShowMoreListener) {
      window.__geminiShowMoreListener = true;
      document.addEventListener("click", (e) => {
        if (!xTranslationEnabled || !isX) return;
        const target = e.target;
        if (!target || !target.closest) return;

        const showMoreEl = target.closest('[data-testid="tweet-text-show-more-link"]') ||
          (target.closest("a, span, button") && /daha fazla göster|show more/i.test((target.closest("a, span, button").textContent || "").trim().slice(0, 30)) ? target.closest("a, span, button") : null);
        if (!showMoreEl) return;

        const tweet = showMoreEl.closest('article[data-testid="tweet"]');
        if (!tweet) return;

        setTimeout(() => {
          const statusId = getXStatusIdFromTweet(tweet);
          if (!statusId || !hasXTranslationCache(statusId)) return;

          const wrapper = tweet.querySelector(`.gemini-x-wrapper[data-status-id="${CSS.escape(statusId)}"]`);
          const geminiBtn = wrapper ? wrapper.querySelector(".gemini-x-translate-btn") : null;
          const textEl = findXTweetTextEl(tweet);
          if (!textEl) return;

          if (geminiBtn) {
            delete textEl.__geminiCacheApplied;
            textEl.__originalHTML = textEl.__originalHTML || textEl.innerHTML;
            applyCachedTranslation(tweet, statusId, geminiBtn);
          } else {
            injectXTranslateButtons();
          }
        }, 350);
      }, true);
    }

    // Pause height-changing work while X restores scroll after SPA navigation
    // (tweet detail -> back). Button injection itself is zero-height and stays
    // instant; only cached-text application defers (see applyCachedWhenVisible).
    if (!window.__geminiXNavHook) {
      window.__geminiXNavHook = true;
      ["pushState", "replaceState"].forEach((fn) => {
        try {
          const orig = history[fn];
          history[fn] = function () { const r = orig.apply(this, arguments); suspendXForNavigation(600); return r; };
        } catch (e) { void e; }
      });
      window.addEventListener("popstate", () => suspendXForNavigation(600), true);
    }

    // Tweet'ler ekrana çizilmeden ÖNCE butonları ekle: MutationObserver
    // geriçağrıları boyamadan önce çalışan bir mikrogörevdir, senkron yazarsak
    // butonlar tweet ile aynı karede belirir. setTimeout ile ertelenirse tweet
    // önce butonsuz çizilir, bir kare sonra büyür -> yüklenirken sürekli
    // aşağı kayma hissi. O yüzden burada zamanlayıcı YOK.
    if (!xObserver) {
      xObserver = new MutationObserver((mutations) => {
        if (xIsInjecting) return;
        // Ignore mutations caused by our own buttons/wrappers/text swaps,
        // otherwise every injection schedules another injection (feedback loop
        // -> constant layout thrash -> continuous scroll jitter).
        const useful = [];
        for (const m of mutations) {
          if (m.type !== "childList") continue;
          // Our wrapper internal moves (wrapping the native button) target
          // the wrapper itself -> ignore, otherwise every injection
          // re-triggers another injection (async observer sees our write
          // after xIsInjecting was already cleared).
          if (m.target && m.target.closest && m.target.closest(".gemini-x-wrapper")) continue;
          let hasOwn = false, hasForeign = false;
          const checkNode = (n) => {
            if (!n || n.nodeType !== Node.ELEMENT_NODE) return;
            if (isOwnXMutationNode(n)) hasOwn = true;
            else hasForeign = true;
          };
          m.addedNodes.forEach(checkNode);
          m.removedNodes.forEach(checkNode);
          if (!hasForeign) continue; // only our own nodes changed
          useful.push(m);
        }
        if (useful.length === 0) return;

        // Check if any mutation affects tweetText elements ("Show more" click detection)
        let hasTweetTextChange = false;
        for (const mutation of useful) {
          if (mutation.type === 'childList') {
            const target = mutation.target;
            // Detect changes within tweetText containers or their parents
            if (isXTweetTextElement(target) || containsXTweetTextElement(target)) {
              // Our own wrapper sits next to tweetText inside the same parent;
              // the parent trivially "contains tweetText" even when only our
              // button was added -> verify a real tweetText node changed.
              let realChange = false;
              mutation.addedNodes.forEach((n) => {
                if (n.nodeType !== Node.ELEMENT_NODE) return;
                if (containsXTweetTextElement(n)) realChange = true;
              });
              mutation.removedNodes.forEach((n) => {
                if (n.nodeType !== Node.ELEMENT_NODE) return;
                if (containsXTweetTextElement(n)) realChange = true;
              });
              if (realChange || isXTweetTextElement(target)) {
                hasTweetTextChange = true;
                break;
              }
              continue;
            }
            // Also check added nodes for tweetText
            for (const node of mutation.addedNodes) {
              if (node.nodeType === Node.ELEMENT_NODE) {
                if (isXTweetTextElement(node)) {
                  hasTweetTextChange = true;
                  break;
                }
                if (containsXTweetTextElement(node) && !isOwnXMutationNode(node)) {
                  // An added article containing tweetText counts; a bare
                  // wrapper containing no tweetText does not (filtered above).
                  if (node.matches('article[data-testid="tweet"]') || node.querySelector('article[data-testid="tweet"]')) {
                    hasTweetTextChange = true;
                    break;
                  }
                }
              }
            }
            if (hasTweetTextChange) break;
          }
        }

        if (hasTweetTextChange) {
          // Immediate re-check for tweetText changes ("Show more", navigation)
          // Reset __geminiCacheApplied flags on affected tweets so cache can re-apply
          const allTweets = document.querySelectorAll('article[data-testid="tweet"]');
          allTweets.forEach(tweet => {
            const textEl = findXTweetTextEl(tweet);
            if (textEl && textEl.__geminiCacheApplied) {
              // Check if the text content has changed from what we applied
              // If so, the DOM was rebuilt and we need to re-apply
              const sid = getXStatusIdFromTweet(tweet);
              if (sid && hasXTranslationCache(sid)) {
                const cached = getXTranslationCache(sid);
                const currentText = collectTweetTextNodes(textEl).map(n => n.textContent).join("");
                const cachedTranslated = cached.translatedNodes.map(c => c.translated).join("");

                // If current text differs from translated, DOM was rebuilt
                if (currentText.trim() !== cachedTranslated.trim()) {
                  delete textEl.__geminiCacheApplied;
                }
              }
            }
          });
        }

        // Sadece gerçekten değişen tweet'leri tara ve HEMEN (senkron) işle:
        // aynı karede boyanırlar, sonradan itme olmaz. Tam tarama yalnızca
        // devasa toplu eklemelerde yapılır.
        let needFullScan = false;
        let sawTweetContent = false;
        const candidates = [];
        for (const m of useful) {
          const t = m.target && m.target.closest ? m.target.closest('article[data-testid="tweet"]') : null;
          if (t) { candidates.push(t); sawTweetContent = true; }
          m.addedNodes.forEach((n) => {
            if (!n || n.nodeType !== Node.ELEMENT_NODE) return;
            if (n.matches && n.matches('article[data-testid="tweet"]')) { candidates.push(n); sawTweetContent = true; }
            if (n.querySelectorAll) {
              const found = n.querySelectorAll('article[data-testid="tweet"]');
              if (found.length) sawTweetContent = true;
              if (found.length <= 12) found.forEach(a => candidates.push(a));
              else needFullScan = true;
            }
          });
        }

        // Tweet ile alakasız mutasyonlarda (trendler, sayaçlar) hiç çalışma:
        // hem CPU hem de gereksiz dokunuş sıfır.
        if (!sawTweetContent && !needFullScan) return;

        if (needFullScan || candidates.length === 0) {
          injectXTranslateButtons();
        } else {
          injectXTranslateButtons(candidates);
        }
      });
      xObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  let xIntersectionObserver = null;
  const tweetTimers = new Map();

  const isDifferentLang = (langA, langB) => {
    if (!langA || !langB) return false;
    const baseA = langA.split("-")[0].toLowerCase();
    const baseB = langB.split("-")[0].toLowerCase();
    return baseA !== baseB;
  };

  function stopXTranslation() {
    if (xObserver) {
      xObserver.disconnect();
      xObserver = null;
    }

    if (xIntersectionObserver) {
      xIntersectionObserver.disconnect();
      xIntersectionObserver = null;
    }

    if (xCacheObserver) {
      xCacheObserver.disconnect();
      xCacheObserver = null;
    }
    xPendingCacheApply.clear();

    tweetTimers.forEach((timer) => clearTimeout(timer));
    tweetTimers.clear();
    
    // Sarmalayıcıları kaldır (safeRemove: X'e ait düğüm iade edilir, silinmez)
    document.querySelectorAll(".gemini-x-wrapper").forEach(wrapper => {
      safeRemoveXWrapper(wrapper);
    });

    document.querySelectorAll(".gemini-x-translate-btn, .gemini-x-reply-btn, .gemini-x-sep, .gemini-x-result-card, .gemini-x-reply-overlay").forEach(el => el.remove());
    document.querySelectorAll('article[data-testid="tweet"]').forEach(tweet => {
      delete tweet.dataset.geminiInjected;
      delete tweet.dataset.geminiStatusId;
      delete tweet.dataset.geminiSkipped;
      delete tweet.dataset.geminiNativeHidden;
      delete tweet.__geminiBtn;
      // Gizlediğimiz native (Grok) çevir butonlarını geri aç
      try {
        const nb = findNativeTranslateButton(tweet);
        if (nb && nb.style.display === "none") nb.style.display = "";
      } catch (e) {}
      const textEl = findXTweetTextEl(tweet);
      if (textEl) {
        delete textEl.__geminiCacheApplied;
      }
    });
    // Clear the translation cache when stopping
    xTranslationCache.clear();
  }

  function findNativeTranslateButton(tweetElement) {
    const matchPhrases = [
      "translate post",
      "translate tweet",
      "translate translation",
      "show translation",
      "show original",
      "view original",
      "çeviriyi göster",
      "çeviriyi goster",
      "gönderiyi çevir",
      "gonderiyi cevir",
      "gönderiyi göster",
      "orijinali göster",
      "orijinali goster"
    ];
    const querySelectors = ['button', '[role="button"]', 'span'];
    for (const sel of querySelectors) {
      const elements = tweetElement.querySelectorAll(sel);
      for (const el of elements) {
        if (el.closest(".gemini-x-wrapper") || isEmbeddedXTweetNode(el)) continue;
        if (el.closest('article[data-testid="tweet"]') !== tweetElement) continue;
        const text = (el.textContent || "").trim().toLowerCase();
        if (!text || text.length > 45) continue;
        if (matchPhrases.some(phrase => text === phrase || text.startsWith(phrase))) {
          if (el.tagName === "SPAN") {
            const parentBtn = el.closest('button, [role="button"]');
            if (parentBtn && !parentBtn.closest(".gemini-x-wrapper") && (parentBtn.textContent || "").trim().length <= 50) {
              return parentBtn;
            }
          }
          return el;
        }
      }
    }
    return null;
  }

  function observeTweetForAutoTranslate(tweetElement, buttonElement) {
    if (!xIntersectionObserver) {
      xIntersectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          const tweet = entry.target;
          const btn = tweet.__geminiBtn;
          if (!btn) return;
          
          if (entry.isIntersecting) {
            // Start a timer to translate if it remains visible for 250ms
            if (!tweetTimers.has(tweet)) {
              const timer = setTimeout(() => {
                if (btn.dataset.translated !== "true" && !btn.disabled) {
                  handleXTranslateClick(tweet, btn);
                }
                xIntersectionObserver.unobserve(tweet);
                tweetTimers.delete(tweet);
              }, 250);
              tweetTimers.set(tweet, timer);
            }
          } else {
            // Cancel timer if leaves viewport
            if (tweetTimers.has(tweet)) {
              clearTimeout(tweetTimers.get(tweet));
              tweetTimers.delete(tweet);
            }
          }
        });
      }, { threshold: 0.1 });
    }
    
    tweetElement.__geminiBtn = buttonElement;
    xIntersectionObserver.observe(tweetElement);
  }

  // Re-apply a cached translation to a tweet's tweetText element
  function applyCachedTranslation(tweetElement, statusId, geminiBtn) {
    const cached = getXTranslationCache(statusId);
    if (!cached) return false;

    const textEl = findXTweetTextEl(tweetElement);
    if (!textEl) return false;

    // CRITICAL: never start/stack work while a translation is already
    // running on this element - prevents mutation-triggered request storms
    if (textEl.__geminiRetranslating) return true;

    // Save current (possibly new/expanded) original HTML before applying cache
    if (!textEl.__originalHTML) {
      textEl.__originalHTML = textEl.innerHTML;
    }

    // Re-apply translations by matching text nodes
    const currentTextNodes = collectTweetTextNodes(textEl);
    if (currentTextNodes.length === 0) return false;

    const cachedNodes = cached.translatedNodes;

    // Check if the translation is ALREADY applied to the DOM
    const currentFullText = currentTextNodes.map(n => n.textContent).join("");
    const cachedTranslatedFullText = cachedNodes.map(c => c.translated).join("");
    const originalFullText = cachedNodes.map(c => c.original).join("");

    if (currentFullText.trim() === cachedTranslatedFullText.trim()) {
      // Already translated, just set button states and cache flag
      geminiBtn.dataset.translated = "true";
      const btnSpan = geminiBtn.querySelector("span");
      if (btnSpan) btnSpan.textContent = "Orijinali Göster (Gemini)";
      textEl.__geminiCacheApplied = true;
      return true;
    }

    // Only auto-retranslate when the current text is a genuine EXPANSION of the
    // cached original (e.g. "Show more" revealed the rest of the SAME tweet).
    // Foreign content (Grok/X translations, partial renders) must be left alone.
    const clean = (s) => s.replace(/[….]+$/, "").trim();
    const currClean = clean(currentFullText);
    const origClean = clean(originalFullText);
    const isExpansion = currClean !== origClean &&
      currClean.length > origClean.length &&
      currClean.includes(origClean.slice(0, Math.min(origClean.length, 80)));

    if (currClean !== origClean && currClean !== clean(cachedTranslatedFullText)) {
      if (isExpansion) {
        // Debounced: wait for X to finish rendering the expanded content,
        // then seamlessly re-translate the new content once.
        if (textEl.__geminiRetranslateTimer) clearTimeout(textEl.__geminiRetranslateTimer);
        textEl.__geminiRetranslateTimer = setTimeout(() => {
          delete textEl.__geminiRetranslateTimer;
          retranslateExpanded(tweetElement, geminiBtn, statusId);
        }, 450);
        return true;
      }
      // Foreign content (e.g. Grok replaced the text) -> leave DOM untouched and
      // signal the caller that nothing was applied (fresh translation may proceed)
      geminiBtn.dataset.translated = "false";
      return false;
    }

    if (cachedNodes.length === 1) {
      const firstOriginal = currentTextNodes[0].textContent;
      const firstLeading = firstOriginal.match(/^\s*/)[0];
      const firstTrailing = firstOriginal.match(/\s*$/)[0];
      currentTextNodes[0].textContent = firstLeading + cachedNodes[0].translated.trim() + firstTrailing;
      for (let i = 1; i < currentTextNodes.length; i++) {
        currentTextNodes[i].textContent = "";
      }
    } else if (cachedNodes.length === currentTextNodes.length) {
      for (let i = 0; i < currentTextNodes.length; i++) {
        const original = currentTextNodes[i].textContent;
        const leadingSpaces = original.match(/^\s*/)[0];
        const trailingSpaces = original.match(/\s*$/)[0];
        currentTextNodes[i].textContent = leadingSpaces + cachedNodes[i].translated.trim() + trailingSpaces;
      }
    } else {
      const fullTranslated = cachedNodes.map(c => c.translated).join("");
      const firstOriginal = currentTextNodes[0].textContent;
      const firstLeading = firstOriginal.match(/^\s*/)[0];
      const firstTrailing = firstOriginal.match(/\s*$/)[0];
      currentTextNodes[0].textContent = firstLeading + fullTranslated.trim() + firstTrailing;
      for (let i = 1; i < currentTextNodes.length; i++) {
        currentTextNodes[i].textContent = "";
      }
    }

    // Update button state
    geminiBtn.dataset.translated = "true";
    const btnSpan = geminiBtn.querySelector("span");
    if (btnSpan) btnSpan.textContent = "Orijinali Göster (Gemini)";

    textEl.__geminiCacheApplied = true;

    return true;
  }

  // Re-translate when text has expanded (e.g. "Show more" was clicked)
  function retranslateExpanded(tweetElement, buttonElement, statusId) {
    const textEl = findXTweetTextEl(tweetElement);
    if (!textEl) return;
    if (textEl.__geminiRetranslating) return;

    const textNodes = collectTweetTextNodes(textEl);
    if (textNodes.length === 0) return;

    const textsToTranslate = textNodes.map(n => n.textContent);
    const fullText = textsToTranslate.join("");
    if (!fullText.trim()) return;

    // Mark in-flight so observer-driven re-injections cannot stack more requests
    textEl.__geminiRetranslating = true;

    // Show loading
    const btnSpan = buttonElement.querySelector("span");
    if (btnSpan) btnSpan.innerHTML = '<span class="gemini-x-loader"></span>Çeviriliyor...';
    buttonElement.disabled = true;

    // Save the new expanded original HTML + pristine original texts
    // BEFORE applying any placeholder translations
    textEl.__originalHTML = textEl.innerHTML;
    const pristineOriginals = textNodes.map(n => n.textContent);

    // Immediately apply existing translations as placeholders to prevent flashing original text
    const cached = getXTranslationCache(statusId);
    if (cached && cached.translatedNodes) {
      const applyCount = Math.min(textNodes.length, cached.translatedNodes.length);
      for (let i = 0; i < applyCount; i++) {
        const originalText = pristineOriginals[i];
        const cachedOrigClean = cached.translatedNodes[i].original.replace(/[….]+$/, '').trim();
        const cachedTransClean = cached.translatedNodes[i].translated.replace(/[….]+$/, '').trim();
        
        if (cachedOrigClean && originalText.includes(cachedOrigClean)) {
           textNodes[i].textContent = originalText.replace(cachedOrigClean, cachedTransClean);
        } else if (i === 0 && textNodes.length > 1) {
           // Fallback for the first node to at least keep the start of the tweet translated
           textNodes[i].textContent = cachedTransClean;
        }
      }
    }

    const translateAndApply = (translations) => {
      buttonElement.disabled = false;
      delete textEl.__geminiRetranslating;
      if (!Array.isArray(translations) || translations.length !== textNodes.length) {
        const joined = Array.isArray(translations) ? translations.join("") : "";
        const useFull = joined.trim().length > 0 ? joined : pristineOriginals.join("");
        setXTranslationCache(statusId, {
          translatedNodes: [{ original: pristineOriginals.join(""), translated: useFull }],
          originalHTML: textEl.__originalHTML
        });
        const firstOriginal = textNodes[0].textContent;
        const firstLeading = firstOriginal.match(/^\s*/)[0];
        const firstTrailing = firstOriginal.match(/\s*$/)[0];
        textNodes[0].textContent = firstLeading + useFull.trim() + firstTrailing;
        for (let i = 1; i < textNodes.length; i++) {
          textNodes[i].textContent = "";
        }
      } else {
        const newCachedNodes = pristineOriginals.map((originalText, idx) => ({
          original: originalText,
          translated: translations[idx] || originalText
        }));
        setXTranslationCache(statusId, {
          translatedNodes: newCachedNodes,
          originalHTML: textEl.__originalHTML
        });
        textNodes.forEach((node, idx) => {
          if (translations[idx]) {
            const original = node.textContent;
            const leadingSpaces = original.match(/^\s*/)[0];
            const trailingSpaces = original.match(/\s*$/)[0];
            node.textContent = leadingSpaces + translations[idx].trim() + trailingSpaces;
          }
        });
      }
      buttonElement.dataset.translated = "true";
      if (btnSpan) btnSpan.textContent = "Orijinali Göster (Gemini)";
      textEl.__geminiCacheApplied = true;
    };

    if (textNodes.length === 1) {
      safeSendMessage({
        action: "translate",
        text: fullText.trim(),
        sourceLang: "auto",
        targetLang: xTargetLang
      }, (response) => {
        if (response && response.success) {
          translateAndApply([response.translation]);
        } else {
          buttonElement.disabled = false;
          buttonElement.dataset.translated = "false";
          delete textEl.__geminiRetranslating;
          if (btnSpan) btnSpan.textContent = "Gemini ile Çevir";
          textEl.innerHTML = textEl.__originalHTML;
        }
      });
    } else {
      safeSendMessage({
        action: "translate-batch",
        texts: textsToTranslate,
        targetLang: xTargetLang
      }, (response) => {
        if (response && response.success && Array.isArray(response.translations) && response.translations.length === textNodes.length) {
          translateAndApply(response.translations);
        } else {
          textEl.__geminiRetranslating = true;
          safeSendMessage({
            action: "translate",
            text: fullText.trim(),
            sourceLang: "auto",
            targetLang: xTargetLang
          }, (singleResponse) => {
            if (singleResponse && singleResponse.success) {
              translateAndApply([singleResponse.translation]);
            } else {
              buttonElement.disabled = false;
              buttonElement.dataset.translated = "false";
              delete textEl.__geminiRetranslating;
              if (btnSpan) btnSpan.textContent = "Gemini ile Çevir";
              textEl.innerHTML = textEl.__originalHTML;
            }
          });
        }
      });
    }
  }

  // X'in düğümünü ASLA yerinden oynatma/silme: React, yönettiği bir düğüm
  // kaybolur veya ebeveyni değişirse bir sonraki güncellemede tüm alt ağacı
  // sökebiliyor (boş sayfa / en alta atlama). Bu yardımcı, sarmalayıcıyı
  // kaldırırken içindeki yabancı (X'e ait) düğümleri önce yerine iade eder.
  function safeRemoveXWrapper(wrapper) {
    if (!wrapper || !wrapper.parentNode) { try { wrapper.remove(); } catch (e) {} return; }
    try {
      Array.from(wrapper.children).forEach(child => {
        const isOurs = child.matches && (child.matches(".gemini-x-translate-btn,.gemini-x-reply-btn,.gemini-x-sep") || child.querySelector(".gemini-x-translate-btn,.gemini-x-reply-btn,.gemini-x-sep"));
        if (!isOurs) {
          try { wrapper.parentNode.insertBefore(child, wrapper); } catch (e) {}
        }
      });
    } catch (e) {}
    try { wrapper.remove(); } catch (e) {}
  }

  function buildGeminiXButton() {
    const geminiBtn = document.createElement("button");
    geminiBtn.type = "button";
    geminiBtn.className = "gemini-x-translate-btn";
    geminiBtn.style.cssText = "overflow-anchor: none;";
    geminiBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="15" height="15" style="vertical-align: middle; fill: #06b6d4; margin-right: 2px; display: inline-block;">
        <path d="M12 2L14.85 9.15L22 12L14.85 14.85L12 22L9.15 14.85L2 12L9.15 9.15L12 2Z"/>
      </svg>
      <span style="vertical-align: middle;">Gemini ile Çevir</span>
    `;
    return geminiBtn;
  }

  function buildGeminiXReplyButton() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "gemini-x-reply-btn";
    b.style.cssText = "overflow-anchor: none;";
    b.innerHTML = `
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; display: inline-block;">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <span style="vertical-align: middle;">Akıllı Yanıt</span>
    `;
    return b;
  }

  function buildGeminiXSep() {
    const s = document.createElement("span");
    s.className = "gemini-x-sep";
    s.textContent = "·";
    return s;
  }

  function ensureHeaderReplyButton(tweet, statusId) {
    let cur = null;
    try {
      cur = tweet.querySelector('.gemini-x-reply-btn-header[data-status-id="' + CSS.escape(statusId) + '"]');
    } catch (e) { cur = null; }
    if (cur && cur.isConnected) return true;
    const timeLink = findXHeaderTimeLink(tweet);
    if (!timeLink || !timeLink.parentNode) return false;
    const sep = buildGeminiXSep();
    sep.classList.add("gemini-x-sep-header");
    sep.dataset.statusId = statusId;
    const rb = buildGeminiXReplyButton();
    rb.classList.add("gemini-x-reply-btn-header");
    rb.dataset.statusId = statusId;
    rb.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openXReplyModal(tweet, rb);
    });
    try {
      timeLink.after(sep, rb);
    } catch (e) { return false; }
    return true;
  }

  function detectXDark() {
    try {
      const bg = getComputedStyle(document.body).backgroundColor || "";
      const m = bg.match(/(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
      if (!m) return false;
      const lum = (0.2126 * (+m[1]) + 0.7152 * (+m[2]) + 0.0722 * (+m[3])) / 255;
      return lum < 0.5;
    } catch (e) { return false; }
  }

  function getXArticleAuthor(article) {
    try {
      const box = article.querySelector('.x-middot-group') || article.querySelector('div[data-testid="User-Name"]') || article;
      const clone = box.cloneNode(true);
      clone.querySelectorAll('script, style').forEach(n => n.remove());
      const txt = clone.textContent || "";
      const m = txt.match(/@[\w_]+/);
      if (m) return m[0];
      return txt.trim().split("\n")[0].slice(0, 60);
    } catch (e) { return ""; }
  }

  function getXArticleText(article) {
    try {
      const t = findXTweetTextEl(article);
      if (t) return getCleanXTweetText(t);
      const q = article.querySelector('[data-slot="embedded-tweet-frame"] div[lang][dir="auto"], .embedded-tweet div[lang][dir="auto"]');
      return q ? getCleanXTweetText(q) : "";
    } catch (e) { return ""; }
  }

  function collectXThread(clickedTweet) {
    const articles = Array.from(document.querySelectorAll('article[data-testid="tweet"]')).filter(a => a.isConnected);
    const idx = articles.indexOf(clickedTweet);
    const list = idx >= 0 ? articles.slice(Math.max(0, idx - 15), idx + 1) : [clickedTweet];
    const lines = [];
    let total = 0;
    list.forEach((a, i) => {
      const text = getXArticleText(a).slice(0, 1000);
      if (!text) return;
      const author = getXArticleAuthor(a);
      const head = (i === list.length - 1) ? "HEDEF TWEET" : ("TWEET " + (i + 1));
      const line = head + (author ? " (" + author + ")" : "") + ": " + text;
      if (total + line.length > 8000) return;
      total += line.length;
      lines.push(line);
    });
    return lines.join("\n\n");
  }

  function closeXReplyModal() {
    try {
      document.querySelectorAll(".gemini-x-reply-overlay").forEach(el => el.remove());
      if (window.__geminiXReplyEsc) {
        document.removeEventListener("keydown", window.__geminiXReplyEsc, true);
        window.__geminiXReplyEsc = null;
      }
    } catch (e) {}
  }

  function copyXReplyText(text, btn) {
    const done = () => {
      if (!btn) return;
      const old = btn.textContent;
      btn.textContent = "Kopyalandı!";
      setTimeout(() => { btn.textContent = old; }, 1500);
    };
    const fallback = () => {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        ta.remove();
        done();
      } catch (e) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function openXReplyModal(tweet, btn) {
    if (!xTranslationEnabled || !isX) return;
    closeXReplyModal();
    const thread = collectXThread(tweet);
    if (!thread) return;
    const target = getXArticleText(tweet).slice(0, 500);
    const overlay = document.createElement("div");
    overlay.className = "gemini-x-reply-overlay";
    overlay.dataset.theme = xUiTheme;
    overlay.innerHTML = `
      <div class="gemini-x-reply-dialog">
        <div class="gemini-x-reply-head">
          <div class="gemini-x-reply-title">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L14.85 9.15L22 12L14.85 14.85L12 22L9.15 14.85L2 12L9.15 9.15L12 2Z" fill="#8b5cf6" stroke="none"/>
            </svg>
            <span>Akıllı Yanıt</span>
          </div>
          <button class="gemini-x-reply-close" type="button">✕</button>
        </div>
        <div class="gemini-x-reply-target"></div>
        <div class="gemini-x-reply-label">Görüşün (opsiyonel)</div>
        <textarea class="gemini-x-reply-ta" placeholder="Neyi haklı buluyorsun, neyi savunmak istiyorsun?"></textarea>
        <div class="gemini-x-reply-err"></div>
        <div class="gemini-x-reply-result" style="display:none;"></div>
        <div class="gemini-x-reply-actions">
          <button class="gemini-x-reply-copy" type="button" style="display:none;">Kopyala</button>
          <button class="gemini-x-reply-cancel" type="button">Vazgeç</button>
          <button class="gemini-x-reply-gen" type="button">Yanıt Oluştur</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const dialog = overlay.querySelector(".gemini-x-reply-dialog");
    dialog.querySelector(".gemini-x-reply-target").textContent = target;
    const ta = dialog.querySelector(".gemini-x-reply-ta");
    const err = dialog.querySelector(".gemini-x-reply-err");
    const result = dialog.querySelector(".gemini-x-reply-result");
    const genBtn = dialog.querySelector(".gemini-x-reply-gen");
    const cancelBtn = dialog.querySelector(".gemini-x-reply-cancel");
    const copyBtn = dialog.querySelector(".gemini-x-reply-copy");
    const closeBtn = dialog.querySelector(".gemini-x-reply-close");
    const close = () => closeXReplyModal();
    closeBtn.onclick = (e) => { e.stopPropagation(); close(); };
    cancelBtn.onclick = (e) => { e.stopPropagation(); close(); };
    overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) close(); });
    window.__geminiXReplyEsc = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", window.__geminiXReplyEsc, true);
    copyBtn.onclick = (e) => {
      e.stopPropagation();
      copyXReplyText(result.textContent || "", copyBtn);
    };
    genBtn.onclick = (e) => {
      e.stopPropagation();
      const stance = (ta.value || "").trim();
      genBtn.disabled = true;
      genBtn.textContent = "Oluşturuluyor...";
      err.style.display = "none";
      safeSendMessage({ action: "smart-reply", thread: thread, stance: stance, targetLang: xTargetLang }, (res) => {
        genBtn.disabled = false;
        genBtn.textContent = "Yanıt Oluştur";
        if (res && res.success) {
          result.style.display = "block";
          result.textContent = res.reply;
          copyBtn.style.display = "inline-block";
        } else {
          err.style.display = "block";
          err.textContent = "Hata: " + ((res && res.error) || "bilinmiyor");
        }
      });
    };
    setTimeout(() => { try { ta.focus(); } catch (e) {} }, 50);
  }

  function injectXTranslateButtons(onlyTweets) {
    if (!xTranslationEnabled || !isX) return;
    if (xIsInjecting) return;
    // NOTE: no suspend gate here on purpose. Butonlar tweet'lerle aynı karede
    // boyandığı için (senkron enjeksiyon) sonradan itme yapmaz; geciktirmek
    // tam tersine kaymaya yol açıyordu. Yalnızca metin-yüksekliği değişimleri
    // ertelenir (applyCachedWhenVisible).

    xIsInjecting = true;
    try {
    // NOTE: no manual scroll compensation here. The browser's native scroll
    // anchoring already keeps the viewport stable when heights change above
    // it; adding our own scrollBy on top double-compensated and drifted the
    // page downward batch after batch until it pinned to the bottom.
    const tweets = (Array.isArray(onlyTweets) && onlyTweets.length)
      ? onlyTweets.filter(t => t && t.isConnected)
      : document.querySelectorAll('article[data-testid="tweet"]');
    tweets.forEach(tweet => {
      // Skip sponsored/ad tweets when X AdBlock is active
      if (xAdBlockEnabled) {
        const adCell = tweet.closest('[data-testid="cellInnerDiv"]') || tweet;
        if (isSponsoredXCell(adCell)) {
          hideSponsoredXCell(adCell);
          return;
        }
      }

      // Find status link for unique identifier to handle virtual scroll recycling
      const statusId = getXStatusIdFromTweet(tweet);
      if (!statusId) return;

      // Cleanup recycled wrappers/cards if this DOM node is reused for a different tweet
      // (safeRemove: X'e ait düğüm varsa önce yerine iade edilir, asla silinmez)
      tweet.querySelectorAll(".gemini-x-wrapper").forEach(wrapper => {
        if (wrapper.dataset.statusId !== statusId) {
          safeRemoveXWrapper(wrapper);
        }
      });
      tweet.querySelectorAll(".gemini-x-result-card").forEach(card => {
        if (card.dataset.statusId !== statusId) {
          card.remove();
        }
      });
      tweet.querySelectorAll(".gemini-x-reply-btn-header, .gemini-x-sep-header").forEach(el => {
        if (el.dataset.statusId !== statusId) {
          try { el.remove(); } catch (e) {}
        }
      });

      // Check if wrapper already exists for this statusId
      const existingWrapper = tweet.querySelector(`.gemini-x-wrapper[data-status-id="${CSS.escape(statusId)}"]`);
      if (existingWrapper) {
        if (ensureHeaderReplyButton(tweet, statusId)) {
          existingWrapper.querySelectorAll(".gemini-x-reply-btn:not(.gemini-x-reply-btn-header)").forEach(b => {
            try { b.remove(); } catch (e) {}
          });
          const hasTrans = !!existingWrapper.querySelector(".gemini-x-translate-btn");
          existingWrapper.querySelectorAll(".gemini-x-sep:not(.gemini-x-sep-header)").forEach(s => {
            if (!hasTrans) { try { s.remove(); } catch (e) {} }
          });
          if (!hasTrans && !existingWrapper.querySelector(".gemini-x-reply-btn")) {
            try { existingWrapper.remove(); } catch (e) {}
          }
        }
        // X alt ağacı yeniden çizip gizlediğimiz native butonu geri getirmiş
        // olabilir -> kopya çıkmasın diye tekrar gizle (tweet başına 1 kez).
        if (tweet.dataset.geminiNativeHidden !== statusId) {
          try {
            const renative = findNativeTranslateButton(tweet);
            if (renative) {
              renative.style.display = "none";
              tweet.dataset.geminiNativeHidden = statusId;
            } else {
              tweet.dataset.geminiNativeHidden = statusId;
            }
          } catch (e) {}
        }
        // Wrapper exists - but check if a cached translation needs to be re-applied
        // (this handles "Show more" which rebuilds tweetText DOM but keeps the wrapper)
        const geminiBtn = existingWrapper.querySelector(".gemini-x-translate-btn");
        if (geminiBtn && hasXTranslationCache(statusId)) {
          const textEl = findXTweetTextEl(tweet);
          if (textEl && !textEl.__geminiCacheApplied) {
            // Respect an explicit "show original" restore by the user, but auto-apply
            // on fresh buttons or when a translation is expected to be visible.
            // Never touch off-screen tweets: height changes above the viewport
            // are what yank the page during scroll / back-navigation.
            if (geminiBtn.dataset.translated !== "false") {
              if (!textEl.__originalHTML) textEl.__originalHTML = textEl.innerHTML;
              applyCachedWhenVisible(tweet, geminiBtn, statusId);
            }
          }
        }
        return;
      }
      const nativeBtn = findNativeTranslateButton(tweet);
      if (nativeBtn) {
        tweet.dataset.geminiStatusId = statusId;

        // Create an inline-flex wrapper for our button. It takes the native
        // row's place (native is hidden below), so the row keeps its height:
        // single line in, single line out -> zero per-tweet growth, zero shift.
        // overflow-anchor:none keeps the browser from picking our button as
        // the scroll anchor.
        const wrapper = document.createElement("div");
        wrapper.className = "gemini-x-wrapper";
        wrapper.dataset.statusId = statusId;
        wrapper.style.cssText = "display: inline-flex; align-items: center; flex-wrap: nowrap; vertical-align: middle; overflow-anchor: none;";

        const geminiBtn = buildGeminiXButton();
        wrapper.appendChild(geminiBtn);
        try {
          nativeBtn.style.display = "none";
          tweet.dataset.geminiNativeHidden = statusId;
          const nativeParent = nativeBtn.parentNode;
          if (nativeParent) nativeParent.insertBefore(wrapper, nativeBtn.nextSibling);
          else textElFallbackAppend();
        } catch (e) { textElFallbackAppend(); }

        function textElFallbackAppend() {
          const textEl = findXTweetTextEl(tweet);
          if (textEl && textEl.parentNode) textEl.parentNode.insertBefore(wrapper, textEl.nextSibling);
        }

        geminiBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          handleXTranslateClick(tweet, geminiBtn);
        });
        if (!ensureHeaderReplyButton(tweet, statusId)) {
          const replyBtn = buildGeminiXReplyButton();
          replyBtn.dataset.statusId = statusId;
          wrapper.appendChild(buildGeminiXSep());
          wrapper.appendChild(replyBtn);
          replyBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            openXReplyModal(tweet, replyBtn);
          });
        }

        // Check if we have a cached translation for this tweet and auto-apply it
        // (deferred when off-screen so back-navigation restoration stays put)
        if (hasXTranslationCache(statusId)) {
          applyCachedWhenVisible(tweet, geminiBtn, statusId);
        } else if (xAutoTranslateEnabled) {
          // Auto-translate if enabled and language differs
          const textEl = findXTweetTextEl(tweet);
          if (textEl) {
            const tweetLang = textEl.getAttribute("lang");
            if (tweetLang && isDifferentLang(tweetLang, xTargetLang)) {
              observeTweetForAutoTranslate(tweet, geminiBtn);
            }
          }
        }
      } else {
        const textEl = findXTweetTextEl(tweet);
        tweet.dataset.geminiStatusId = statusId;
        const headerOk = ensureHeaderReplyButton(tweet, statusId);
        if (textEl) {
          const tweetLang = textEl.getAttribute("lang");
          const hasCached = hasXTranslationCache(statusId);
          const needTranslate = hasCached || (tweetLang && isDifferentLang(tweetLang, xTargetLang));
          if (needTranslate) {
            const geminiBtn = buildGeminiXButton();
            const wrapper = document.createElement("div");
            wrapper.className = "gemini-x-wrapper standalone";
            wrapper.dataset.statusId = statusId;
            wrapper.style.cssText = "display: inline-flex; align-items: center; gap: 4px; margin-bottom: 6px; vertical-align: middle; width: 100%; overflow-anchor: none;";
            wrapper.appendChild(geminiBtn);
            if (!headerOk) {
              const replyBtn = buildGeminiXReplyButton();
              replyBtn.dataset.statusId = statusId;
              wrapper.appendChild(buildGeminiXSep());
              wrapper.appendChild(replyBtn);
              replyBtn.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                openXReplyModal(tweet, replyBtn);
              });
            }
            textEl.parentNode.insertBefore(wrapper, textEl);
            geminiBtn.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              handleXTranslateClick(tweet, geminiBtn);
            });
            if (hasCached) {
              applyCachedWhenVisible(tweet, geminiBtn, statusId);
            } else if (xAutoTranslateEnabled && tweetLang && isDifferentLang(tweetLang, xTargetLang)) {
              observeTweetForAutoTranslate(tweet, geminiBtn);
            }
          } else if (!headerOk) {
            const replyBtn = buildGeminiXReplyButton();
            replyBtn.dataset.statusId = statusId;
            const wrapper = document.createElement("div");
            wrapper.className = "gemini-x-wrapper standalone";
            wrapper.dataset.statusId = statusId;
            wrapper.style.cssText = "display: inline-flex; align-items: center; gap: 4px; margin-bottom: 6px; vertical-align: middle; width: 100%; overflow-anchor: none;";
            wrapper.appendChild(replyBtn);
            textEl.parentNode.insertBefore(wrapper, textEl);
            replyBtn.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              openXReplyModal(tweet, replyBtn);
            });
          }
        }
      }
    });
    } finally {
      xIsInjecting = false;
    }
  }

  // Collect translatable text nodes from a tweet element, skipping emojis/images/links
  function collectTweetTextNodes(el) {
    const textNodes = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName.toLowerCase();
        // Skip script/style/button
        if (tag === "script" || tag === "style" || tag === "button") return NodeFilter.FILTER_REJECT;
        // Skip the "Show more" / "Daha fazla göster" link or button itself
        if (parent.closest && parent.closest('button, [data-testid="tweet-text-show-more-link"]')) return NodeFilter.FILTER_REJECT;
        // Only include nodes with actual translatable text
        const text = node.textContent;
        if (!text || text.trim().length === 0) return NodeFilter.FILTER_REJECT;
        // Skip if purely an emoji unicode sequence, hashtag symbol, or @mention handle
        if (/^[@#]\S+$/.test(text.trim())) return NodeFilter.FILTER_REJECT;
        // Skip pure whitespace/punctuation only nodes
        if (/^[\s\p{P}\p{S}]*$/u.test(text.trim()) && text.trim().length <= 2) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let node;
    while (node = walker.nextNode()) {
      textNodes.push(node);
    }
    return textNodes;
  }

  function handleXTranslateClick(tweetElement, buttonElement) {
    const textEl = findXTweetTextEl(tweetElement);
    if (!textEl) return;

    // Ignore clicks while any translation is already running on this tweet
    if (buttonElement.disabled) return;
    if (textEl.__geminiRetranslating) return;

    // Find statusId for cache key
    const statusId = getXStatusIdFromTweet(tweetElement);

    // Check if we are in restore/toggle mode
    if (buttonElement.dataset.translated === "true") {
      if (textEl.__originalHTML) {
        textEl.innerHTML = textEl.__originalHTML;
        // Reset the cache-applied flag so re-toggling works
        delete textEl.__geminiCacheApplied;
      }
      buttonElement.dataset.translated = "false";
      buttonElement.querySelector("span").textContent = "Gemini ile Çevir";
      return;
    }

    // Check if we have a cached translation for this tweet
    if (statusId && hasXTranslationCache(statusId)) {
      // Save original HTML before applying cache
      if (!textEl.__originalHTML) {
        textEl.__originalHTML = textEl.innerHTML;
      }
      const applied = applyCachedTranslation(tweetElement, statusId, buttonElement);
      // If the DOM holds foreign content (e.g. Grok's translation), fall through
      // and translate the currently visible text fresh
      if (applied) return;
    }

    // Collect only the text nodes - emojis (<img>), links (<a>), bold (<strong>) etc. stay untouched
    const textNodes = collectTweetTextNodes(textEl);
    if (textNodes.length === 0) return;

    // Build a simple text to translate: join all text node contents with a separator
    // so the AI can translate them as a whole coherent sentence
    const textsToTranslate = textNodes.map(n => n.textContent);
    const fullText = textsToTranslate.join("");

    if (!fullText.trim()) return;

    // Show loading spinner
    const btnSpan = buttonElement.querySelector("span");
    const originalTextSpan = btnSpan.textContent;
    btnSpan.innerHTML = '<span class="gemini-x-loader"></span>Çeviriliyor...';
    buttonElement.disabled = true;

    // Save original HTML structure before any modification
    if (!textEl.__originalHTML) {
      textEl.__originalHTML = textEl.innerHTML;
    }

    // Mark in-flight to block observer-driven parallel translations
    textEl.__geminiRetranslating = true;

    // If there's only one text node, use simple translation
    if (textNodes.length === 1) {
      safeSendMessage({
        action: "translate",
        text: fullText.trim(),
        sourceLang: "auto",
        targetLang: xTargetLang
      }, (response) => {
        buttonElement.disabled = false;
        delete textEl.__geminiRetranslating;

        if (response && response.success) {
          // Preserve leading/trailing whitespace from the original node
          const original = textNodes[0].textContent;
          const leadingSpaces = original.match(/^\s*/)[0];
          const trailingSpaces = original.match(/\s*$/)[0];
          textNodes[0].textContent = leadingSpaces + response.translation.trim() + trailingSpaces;

          buttonElement.dataset.translated = "true";
          btnSpan.textContent = "Orijinali Göster (Gemini)";

          // Cache the translation
          if (statusId) {
            setXTranslationCache(statusId, {
              translatedNodes: [{ original: original, translated: response.translation }],
              originalHTML: textEl.__originalHTML
            });
          }
          textEl.__geminiCacheApplied = true;
        } else {
          btnSpan.textContent = "Hata oluştu";
          setTimeout(() => {
            btnSpan.textContent = originalTextSpan;
          }, 3000);
          const errorMsg = response ? response.error : "Bilinmeyen bir hata oluştu.";
          console.error("Çeviri hatası: " + errorMsg);
        }
      });
    } else {
      safeSendMessage({
        action: "translate-batch",
        texts: textsToTranslate,
        targetLang: xTargetLang
      }, (response) => {
        const translations = response && response.success && Array.isArray(response.translations) ? response.translations : null;
        if (translations && translations.length === textNodes.length) {
          buttonElement.disabled = false;
          delete textEl.__geminiRetranslating;
          const cachedNodes = [];
          textNodes.forEach((node, idx) => {
            const t = translations[idx];
            const fallback = node.textContent;
            const useText = (typeof t === "string" && t.trim().length > 0) ? t : fallback;
            const original = node.textContent;
            const leadingSpaces = original.match(/^\s*/)[0];
            const trailingSpaces = original.match(/\s*$/)[0];
            cachedNodes.push({ original: original, translated: useText });
            node.textContent = leadingSpaces + useText.trim() + trailingSpaces;
          });
          buttonElement.dataset.translated = "true";
          btnSpan.textContent = "Orijinali Göster (Gemini)";
          if (statusId) {
            setXTranslationCache(statusId, {
              translatedNodes: cachedNodes,
              originalHTML: textEl.__originalHTML
            });
          }
          textEl.__geminiCacheApplied = true;
          return;
        }
        safeSendMessage({
          action: "translate",
          text: fullText.trim(),
          sourceLang: "auto",
          targetLang: xTargetLang
        }, (singleResponse) => {
          buttonElement.disabled = false;
          delete textEl.__geminiRetranslating;
          if (singleResponse && singleResponse.success) {
            const firstOriginal = textNodes[0].textContent;
            const firstLeading = firstOriginal.match(/^\s*/)[0];
            const firstTrailing = firstOriginal.match(/\s*$/)[0];
            textNodes[0].textContent = firstLeading + singleResponse.translation.trim() + firstTrailing;
            for (let i = 1; i < textNodes.length; i++) {
              textNodes[i].textContent = "";
            }
            buttonElement.dataset.translated = "true";
            btnSpan.textContent = "Orijinali Göster (Gemini)";
            if (statusId) {
              setXTranslationCache(statusId, {
                translatedNodes: [{ original: fullText, translated: singleResponse.translation }],
                originalHTML: textEl.__originalHTML
              });
            }
            textEl.__geminiCacheApplied = true;
          } else {
            btnSpan.textContent = "Hata oluştu";
            setTimeout(() => {
              btnSpan.textContent = originalTextSpan;
            }, 3000);
            const errorMsg = (singleResponse || response) ? ((singleResponse && singleResponse.error) || (response && response.error)) : "Bilinmeyen bir hata oluştu.";
            console.error("Çeviri hatası: " + errorMsg);
          }
        });
      });
    }
  }

  // ==========================================
  // X (TWITTER) SPONSORED / AD BLOCKER
  // ==========================================
  let xAdObserver = null;
  let xAdTokenSeq = 0;

  function syncXAdBlockConfig(enabled) {
    if (!isX) return;
    try { localStorage.setItem("__geminiXAdBlock", enabled ? "1" : "0"); } catch (e) {}
    try { window.postMessage({ type: "GEMINI_X_ADBLOCK_CONFIG", enabled: !!enabled }, "*"); } catch (e) {}
  }

  function isSponsoredXCell(cell) {
    if (!cell || !cell.isConnected) return false;
    if (cell.querySelector('[data-testid="placementTracking"]')) return true;
    const article = cell.matches && cell.matches('article[data-testid="tweet"]')
      ? cell
      : (cell.querySelector ? cell.querySelector('article[data-testid="tweet"]') : null);
    const scope = article || cell;

    // Paid ad links carry twclid tracking parameter outside embedded/quoted tweets
    const twclidLinks = scope.querySelectorAll('a[href*="twclid="]');
    for (const a of twclidLinks) {
      if (!isEmbeddedXTweetNode(a)) return true;
    }

    // Explicit ad/promoted badges outside tweet text, quoted tweets, and author handle/name links
    const tweetTextEl = article ? findXTweetTextEl(article) : null;
    const candidates = scope.querySelectorAll("a, span, div");
    for (const el of candidates) {
      if (isEmbeddedXTweetNode(el)) continue;
      if (tweetTextEl && tweetTextEl.contains(el)) continue;
      if (el.closest("script, style, .gemini-x-wrapper")) continue;
      if (el.tagName !== "A" && el.children.length > 0) continue;
      if (el.tagName === "A") {
        const href = el.getAttribute("href") || "";
        // Author profile links (/username) are not ad badges
        if (href.startsWith("/") && !href.includes("twclid=")) continue;
      }
      const txt = (el.textContent || "").trim();
      if (!txt || txt.length > 80) continue;
      if (/^(Ad|Reklam|Promoted|Sponsorlu|Tanıtım|Gesponsert|Sponsorisé|Publicidad|Patrocinado|Sponsorizzato|Реклама|広告|プロモーション|إعلان)$/i.test(txt)) {
        return true;
      }
      if (/adresinden reklam$|^promoted by |^sponsored by |^reklam:\s/i.test(txt)) {
        return true;
      }
    }
    return false;
  }

  function hideSponsoredXCell(cell) {
    if (!cell || !cell.isConnected) return;
    const target = cell.closest('[data-testid="cellInnerDiv"]') || cell;
    if (!target.dataset.geminiAdToken) {
      target.dataset.geminiAdToken = "xad_" + (++xAdTokenSeq);
    }
    if (target.dataset.geminiAdHidden !== "1") {
      target.dataset.geminiAdHidden = "1";
      target.style.setProperty("display", "none", "important");
      try {
        window.postMessage({
          type: "GEMINI_X_VIRTUALIZER_RESIZE",
          token: target.dataset.geminiAdToken,
          height: 0
        }, "*");
      } catch (e) {}
    }
  }

  function restoreSponsoredXCell(cell) {
    if (!cell) return;
    if (cell.dataset.geminiAdHidden === "1") {
      delete cell.dataset.geminiAdHidden;
      cell.style.removeProperty("display");
      if (cell.dataset.geminiAdToken) {
        try {
          window.postMessage({
            type: "GEMINI_X_VIRTUALIZER_RESIZE",
            token: cell.dataset.geminiAdToken,
            remeasure: true
          }, "*");
        } catch (e) {}
      }
    }
  }

  function scanXAds(onlyCells) {
    if (!isX) return;
    if (!xAdBlockEnabled) {
      document.querySelectorAll('[data-gemini-ad-hidden="1"]').forEach(restoreSponsoredXCell);
      return;
    }
    const cells = (Array.isArray(onlyCells) && onlyCells.length)
      ? onlyCells.filter(c => c && c.isConnected)
      : document.querySelectorAll('[data-testid="cellInnerDiv"]');
    cells.forEach((cell) => {
      if (isSponsoredXCell(cell)) {
        hideSponsoredXCell(cell);
      } else if (cell.dataset.geminiAdHidden === "1") {
        restoreSponsoredXCell(cell);
      }
    });
  }

  function initXAdBlock() {
    if (!isX || !xAdBlockEnabled) return;
    scanXAds();
    if (!xAdObserver && document.body) {
      xAdObserver = new MutationObserver((mutations) => {
        if (!xAdBlockEnabled) return;
        const candidates = [];
        let needFull = false;
        for (const m of mutations) {
          if (m.type !== "childList") continue;
          const t = m.target && m.target.closest ? m.target.closest('[data-testid="cellInnerDiv"]') : null;
          if (t) candidates.push(t);
          for (const n of m.addedNodes) {
            if (!n || n.nodeType !== Node.ELEMENT_NODE) continue;
            if (n.matches && n.matches('[data-testid="cellInnerDiv"]')) {
              candidates.push(n);
            } else if (n.querySelectorAll) {
              const found = n.querySelectorAll('[data-testid="cellInnerDiv"]');
              if (found.length > 0 && found.length <= 15) found.forEach(c => candidates.push(c));
              else if (found.length > 15) needFull = true;
            }
          }
        }
        if (needFull) scanXAds();
        else if (candidates.length > 0) scanXAds(Array.from(new Set(candidates)));
      });
      xAdObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  function stopXAdBlock() {
    if (xAdObserver) {
      xAdObserver.disconnect();
      xAdObserver = null;
    }
    document.querySelectorAll('[data-gemini-ad-hidden="1"]').forEach(restoreSponsoredXCell);
  }

  // ==========================================
  // PERSONAL INTELLIGENCE AUTO-DISABLER (gemini.google.com)
  // ==========================================
  function tryDisablePI() {
    // Look for the Personal Intelligence toggle - it's a Material Design toggle/switch
    // The toggle is inside a menu that contains "Personal Intelligence" text
    const allButtons = document.querySelectorAll('button, [role="switch"], [role="menuitemcheckbox"], mat-slide-toggle, [aria-label*="Personal Intelligence"]');
    
    for (const el of allButtons) {
      const ariaLabel = (el.getAttribute('aria-label') || '').toLowerCase();
      const ariaChecked = el.getAttribute('aria-checked');
      
      if (ariaLabel.includes('personal intelligence')) {
        if (ariaChecked === 'true') {
          el.click();
          console.log('[Gemini Toolkit] Personal Intelligence toggle disabled automatically.');
          return true;
        }
        return false; // already off
      }
    }

    // Alternative approach: search by text content near toggle elements
    const allElements = document.querySelectorAll('span, div, label');
    for (const el of allElements) {
      if (el.textContent.trim() === 'Personal Intelligence') {
        // Find the closest toggle/switch element
        const parent = el.closest('[role="menuitem"], [role="option"], .mdc-switch, [class*="toggle"], [class*="switch"]') 
          || el.parentElement?.parentElement;
        if (parent) {
          const toggle = parent.querySelector('[role="switch"], [role="menuitemcheckbox"], button[aria-checked], input[type="checkbox"], .mdc-switch');
          if (toggle) {
            const isChecked = toggle.getAttribute('aria-checked') === 'true' 
              || toggle.checked === true 
              || toggle.classList.contains('mdc-switch--checked')
              || toggle.classList.contains('mdc-switch--selected');
            if (isChecked) {
              toggle.click();
              console.log('[Gemini Toolkit] Personal Intelligence toggle disabled via text match.');
              return true;
            }
            return false; // already off
          }
        }
      }
    }
    return false; // not found
  }

  // ==========================================
  // GEMINI SITE SPEEDUP AND CUSTOMIZATION
  // ==========================================
  let geminiCustomStyleEl = null;
  let geminiDOMObserver = null;

  function initGeminiOptimizations() {
    if (!isGemini) return;

    // Inject customization styles if not already injected
    if (!geminiCustomStyleEl) {
      geminiCustomStyleEl = document.createElement("style");
      geminiCustomStyleEl.id = "gemini-toolkit-custom-styles";
      geminiCustomStyleEl.textContent = `
        /* Gemini Speedup styles - disables heavy transitions/animations on layout */
        body.gemini-speedup *,
        body.gemini-speedup *::before,
        body.gemini-speedup *::after {
          transition: none !important;
          transition-duration: 0s !important;
          transition-delay: 0s !important;
          animation-duration: 0s !important;
          animation-delay: 0s !important;
        }

        /* Eliminate expensive real-time background blurring and layer thrashing */
        body.gemini-speedup,
        body.gemini-speedup * {
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
          will-change: auto !important;
        }

        /* Modern CSS rendering optimizations for recent chat history list elements */
        body.gemini-speedup a[href*="/app/"],
        body.gemini-speedup a[href*="/chat/"] {
          content-visibility: auto !important;
          contain-intrinsic-size: 0 44px !important;
          contain: layout paint style !important;
        }

        /* Gemini Hide Notebooks styles */
        body.gemini-hide-notebooks a[href*="/notebooks"],
        body.gemini-hide-notebooks a[href*="/notebook/"],
        body.gemini-hide-notebooks a[aria-label*="notebook"],
        body.gemini-hide-notebooks a[aria-label*="Notebook"],
        body.gemini-hide-notebooks button[aria-label*="notebook"],
        body.gemini-hide-notebooks button[aria-label*="Notebook"],
        body.gemini-hide-notebooks [class*="notebook-list"],
        body.gemini-hide-notebooks [class*="notebooks-list"] {
          display: none !important;
        }

        /* Gemini Hide Upgrade Button styles */
        body.gemini-hide-upgrade a[href*="/upgrade"],
        body.gemini-hide-upgrade a[href*="upgrade"],
        body.gemini-hide-upgrade button[aria-label*="upgrade"],
        body.gemini-hide-upgrade button[aria-label*="Upgrade"],
        body.gemini-hide-upgrade [aria-label*="upgrade" i],
        body.gemini-hide-upgrade [aria-label*="yükselt" i] {
          display: none !important;
        }
      `;
      document.head.appendChild(geminiCustomStyleEl);
    }

    // Toggle classes on document.body dynamically
    if (geminiSpeedupEnabled) {
      document.body.classList.add("gemini-speedup");
    } else {
      document.body.classList.remove("gemini-speedup");
    }

    if (geminiHideNotebooksEnabled) {
      document.body.classList.add("gemini-hide-notebooks");
    } else {
      document.body.classList.remove("gemini-hide-notebooks");
    }

    if (geminiHideUpgradeEnabled) {
      document.body.classList.add("gemini-hide-upgrade");
    } else {
      document.body.classList.remove("gemini-hide-upgrade");
    }

    // Run active DOM-cleaning immediately
    cleanGeminiDOM();
  }

  // Active JS-based DOM cleaner for Notebooks, Upgrade button, and massive Chat lists
  function cleanGeminiDOM() {
    if (!isGemini) return;

    // 1. Hide Notebooks section header and siblings
    if (geminiHideNotebooksEnabled) {
      const elements = document.querySelectorAll('h2, h3, div, span');
      for (const el of elements) {
        const text = el.textContent.trim();
        if (el.childNodes.length === 1 && (text === 'Notebooks' || text === 'Notebooklar')) {
          el.style.display = 'none';
          
          let sibling = el.nextElementSibling;
          while (sibling) {
            const sibText = sibling.textContent.trim().toLowerCase();
            if (sibText === 'recents' || sibText === 'recent' || sibText === 'son yazışmalar' || sibText === 'geçmiş' || sibling.querySelector('[href*="/app/"]')) {
              break;
            }
            sibling.style.display = 'none';
            sibling = sibling.nextElementSibling;
          }
        }
      }
    }

    // 2. Hide Upgrade buttons and their parent containers
    if (geminiHideUpgradeEnabled) {
      const links = document.querySelectorAll('a, button');
      for (const el of links) {
        const text = el.textContent.trim().toLowerCase();
        if (text.includes('upgrade') || text.includes('yükselt') || text.includes('try gemini advanced') || text.includes("gemini advanced'i deneyin")) {
          const parent = el.closest('div, li, mat-button, [class*="upgrade"]') || el;
          parent.style.display = 'none';
        }
      }
    }

    // 3. Limit dynamic sidebar recent chat items (to completely resolve rendering lag of 500+ chats)
    if (geminiSpeedupEnabled) {
      limitChatItems();
    }
  }

  // Hide recent chats after the 20th item to prevent sidebar rendering and layout thrashing
  function limitChatItems() {
    if (!isGemini || !geminiSpeedupEnabled) return;
    
    const chatLinks = document.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]');
    if (chatLinks.length > 20) {
      for (let i = 20; i < chatLinks.length; i++) {
        const link = chatLinks[i];
        
        // Find the safe item wrapper that contains only this link
        let wrapper = link;
        let parent = link.parentElement;
        const currentHref = link.getAttribute('href');
        
        while (parent) {
          const otherLinks = parent.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]');
          let hasOthers = false;
          for (const other of otherLinks) {
            if (other.getAttribute('href') !== currentHref) {
              hasOthers = true;
              break;
            }
          }
          if (hasOthers) break;
          
          wrapper = parent;
          parent = parent.parentElement;
          if (parent && (parent.tagName === 'NAV' || parent.tagName === 'UL' || parent.tagName === 'OL' || parent.id === 'sidebar')) {
            break;
          }
        }
        
        wrapper.style.display = 'none';
      }
    }
  }

  // Restore all chat items to normal visibility if Speedup is disabled
  function restoreChatItems() {
    if (!isGemini) return;
    const chatLinks = document.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]');
    chatLinks.forEach(link => {
      // Find the safe item wrapper that contains only this link
      let wrapper = link;
      let parent = link.parentElement;
      const currentHref = link.getAttribute('href');
      
      while (parent) {
        const otherLinks = parent.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]');
        let hasOthers = false;
        for (const other of otherLinks) {
          if (other.getAttribute('href') !== currentHref) {
            hasOthers = true;
            break;
          }
        }
        if (hasOthers) break;
        
        wrapper = parent;
        parent = parent.parentElement;
        if (parent && (parent.tagName === 'NAV' || parent.tagName === 'UL' || parent.tagName === 'OL' || parent.id === 'sidebar')) {
          break;
        }
      }
      
      wrapper.style.display = '';
    });
  }

  // Unified high-performance observer for dynamic changes
  function initGeminiObserver() {
    if (!isGemini) return;
    if (geminiDOMObserver) return; // already running

    function processGeminiDOM() {
      if (piDisablerEnabled) {
        tryDisablePI();
      }
      if (geminiHideNotebooksEnabled || geminiHideUpgradeEnabled) {
        cleanGeminiDOM();
      }
      if (geminiSpeedupEnabled) {
        limitChatItems();
      }
    }

    // Run once immediately
    processGeminiDOM();

    // Hizli art arda mutasyonlari (sohbet akisi) tek geciste birlestir:
    // her tus vurusunda tam DOM taramasi yapma
    let geminiDOMQueued = false;
    geminiDOMObserver = new MutationObserver(() => {
      if (geminiDOMQueued) return;
      geminiDOMQueued = true;
      setTimeout(() => {
        geminiDOMQueued = false;
        processGeminiDOM();
      }, 300);
    });
    geminiDOMObserver.observe(document.body, { childList: true, subtree: true });
  }

  function stopGeminiObserver() {
    // Only stop if none of the features are active
    if (!piDisablerEnabled && !geminiHideNotebooksEnabled && !geminiHideUpgradeEnabled && !geminiSpeedupEnabled) {
      if (geminiDOMObserver) {
        geminiDOMObserver.disconnect();
        geminiDOMObserver = null;
      }
    }
  }

  // ==========================================
  // GÖRSEL ÇEVİRİ (alan seç → Gemini vision çevir → overlay, kapatınca gider)
  // ==========================================
  let visualActive = false;
  function startVisualTranslate() {
    if (visualActive) return;
    visualActive = true;
    hideWidget();
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483645;background:rgba(0,0,0,.35);cursor:crosshair;user-select:none;";
    const sel = document.createElement("div");
    sel.style.cssText = "position:fixed;display:none;border:2px solid #06b6d4;background:rgba(6,182,212,.15);z-index:2147483646;pointer-events:none;";
    const hint = document.createElement("div");
    hint.textContent = "Çevrilecek alanı seç (ESC: iptal)";
    hint.style.cssText = "position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#111;color:#fff;font:13px sans-serif;padding:8px 14px;border-radius:8px;z-index:2147483646;pointer-events:none;";
    overlay.appendChild(sel);
    document.body.appendChild(overlay);
    document.body.appendChild(hint);
    let x0 = 0, y0 = 0, x1 = 0, y1 = 0, dragging = false;

    const cleanup = () => { overlay.remove(); hint.remove(); box?.remove(); visualActive = false; document.removeEventListener("keydown", onKey, true); };
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;display:none;z-index:2147483646;max-width:min(420px,90vw);max-height:60vh;overflow:auto;background:#fff;color:#111;font:14px/1.6 sans-serif;padding:14px 16px;border-radius:12px;box-shadow:0 24px 48px rgba(0,0,0,.3);white-space:pre-wrap;";
    const closeBtn = document.createElement("button");
    closeBtn.textContent = "✕";
    closeBtn.title = "Kapat";
    closeBtn.style.cssText = "position:sticky;float:right;top:0;border:none;background:#eee;border-radius:50%;width:26px;height:26px;cursor:pointer;font-size:13px;";
    closeBtn.onclick = (e) => { e.stopPropagation(); cleanup(); };
    box.appendChild(closeBtn);
    const body = document.createElement("div");
    box.appendChild(body);
    document.body.appendChild(box);

    function onKey(e) {
      if (e.key === "Escape") { e.stopPropagation(); cleanup(); }
    }
    document.addEventListener("keydown", onKey, true);

    overlay.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      x0 = x1 = e.clientX; y0 = y1 = e.clientY;
      Object.assign(sel.style, { display: "block", left: x0 + "px", top: y0 + "px", width: "0px", height: "0px" });
    });
    overlay.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      x1 = e.clientX; y1 = e.clientY;
      Object.assign(sel.style, {
        left: Math.min(x0, x1) + "px", top: Math.min(y0, y1) + "px",
        width: Math.abs(x1 - x0) + "px", height: Math.abs(y1 - y0) + "px"
      });
    });
    overlay.addEventListener("mouseup", (e) => {
      if (!dragging) return;
      dragging = false;
      const rect = { left: Math.min(x0, e.clientX), top: Math.min(y0, e.clientY), w: Math.abs(e.clientX - x0), h: Math.abs(e.clientY - y0) };
      if (rect.w < 8 || rect.h < 8) { cleanup(); return; }
      overlay.style.cursor = "wait";
      hint.textContent = "Çevriliyor...";
      // Seçim kutusunu sonuç kutusuna dönüştür
      overlay.style.background = "rgba(0,0,0,.15)";
      sel.style.display = "none";
      Object.assign(box.style, { display: "block", left: Math.min(rect.left, innerWidth - 440) + "px", top: Math.min(rect.top + rect.h + 8, innerHeight - 200) + "px" });
      body.textContent = "Çevriliyor...";
      const targetLang = (targetInput && targetInput.value) || savedTranslatorTargetLang || "tr";
      safeSendMessage({ action: "visual-capture" }, (cap) => {
        if (!cap || !cap.success) { body.textContent = "Ekran görüntüsü alınamadı: " + ((cap && cap.error) || "bilinmiyor"); return; }
        const img = new Image();
        img.onload = () => {
          try {
            const s = img.naturalWidth / window.innerWidth;
            const c = document.createElement("canvas");
            c.width = Math.round(rect.w * s); c.height = Math.round(rect.h * s);
            c.getContext("2d").drawImage(img, Math.round(rect.left * s), Math.round(rect.top * s), c.width, c.height, 0, 0, c.width, c.height);
            safeSendMessage({ action: "visual-translate-image", imageData: c.toDataURL("image/png"), targetLang }, (res) => {
              overlay.style.cursor = "crosshair";
              hint.textContent = "Çevrilecek alanı seç (ESC: iptal)";
              if (res && res.success) { body.textContent = res.translation; }
              else { body.textContent = "Çeviri hatası: " + ((res && res.error) || "bilinmiyor"); }
            });
          } catch (err) { body.textContent = "Kırpma hatası: " + err.message; }
        };
        img.onerror = () => { body.textContent = "Görüntü işlenemedi."; };
        img.src = cap.dataUrl;
      });
      // Overlay'e tıklayınca kapat (kapatınca çeviri gider, saklanmaz)
      overlay.addEventListener("mousedown", () => cleanup(), { once: true });
    }, { once: false });
  }

  // ==========================================
  // TOONPARROT GÖRSEL ÇEVİRİ (Gömülü Katman + Blueprint Kutu Sığdırma)
  // Sağ tık menüsü + görselin kendi kapsayıcısına gömülü buton (sağ / sol / gizli)
  // ==========================================
  let lastContextImg = null;
  let imgTheme = "light";
  let hoverState = null; // { img, container, anchor, ro }
  let hoverHideTimer = null;
  const imgStates = new Map(); // HTMLImageElement -> { status, blocks, shown, container, anchor, shadow, overlayEl, ctrlEl, ro, toastTimer, targetLang, error }

  const IMG_TRANSLATE_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>';
  const IMG_EYE_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const IMG_EYEOFF_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
  const IMG_REFRESH_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>';
  const IMG_CLOSE_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  const EMBED_SHADOW_CSS = `
    :host {
      --pill-bg: rgba(18, 22, 26, 0.82);
      --pill-border: rgba(255, 255, 255, 0.16);
      --pill-text: #f8fafc;
      --pill-accent: #14b8a6;
      --pill-hover: rgba(18, 22, 26, 0.95);
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;
    }
    :host([data-theme="fresh"]) {
      --pill-bg: rgba(15, 36, 34, 0.85);
      --pill-border: rgba(20, 184, 166, 0.42);
      --pill-accent: #2dd4bf;
      --pill-hover: rgba(13, 148, 136, 0.95);
    }
    * { box-sizing: border-box; }
    .img-overlay-wrap {
      position: absolute;
      inset: 0;
      pointer-events: none;
      user-select: none;
      overflow: hidden;
      container-type: inline-size;
    }
    .img-patch {
      position: absolute;
      display: block;
      max-width: none;
      pointer-events: none;
      user-select: none;
    }
    .img-text-block {
      position: absolute;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      pointer-events: none;
      user-select: none;
    }
    .img-text-block.single-stat,
    .img-text-block.align-left {
      align-items: flex-start;
    }
    .img-text-line {
      display: block;
      width: 100%;
      white-space: nowrap;
      text-align: center;
    }
    .img-text-block.single-stat .img-text-line,
    .img-text-block.align-left .img-text-line {
      text-align: left;
    }
    .img-hover-btn,
    .img-ctrl-bar {
      position: absolute;
      top: 10px;
      right: 10px;
      left: auto;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 29px;
      border-radius: 999px;
      border: 1px solid var(--pill-border);
      background: var(--pill-bg);
      color: var(--pill-text);
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.1px;
      pointer-events: auto;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
      z-index: 3;
      transition: background 140ms ease, border-color 140ms ease, opacity 140ms ease, transform 140ms ease;
    }
    :host(.pos-left) .img-hover-btn,
    :host(.pos-left) .img-ctrl-bar {
      left: 10px;
      right: auto;
    }
    :host(.pos-left.has-x-dl) .img-hover-btn,
    :host(.pos-left.has-x-dl) .img-ctrl-bar {
      top: 44px;
    }
    .img-hover-btn {
      padding: 0 11px;
      cursor: pointer;
    }
    .img-hover-btn:hover {
      background: var(--pill-hover);
      border-color: var(--pill-accent);
    }
    .img-hover-btn:active { transform: scale(0.95); }
    .img-hover-btn svg { color: var(--pill-accent); flex-shrink: 0; }
    .img-ctrl-bar {
      padding: 0 5px;
      gap: 3px;
    }
    .img-ctrl-bar.is-error {
      border-color: rgba(248, 113, 113, 0.55);
      color: #fecaca;
    }
    .img-ctrl-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-width: 23px;
      height: 23px;
      padding: 0 5px;
      border: none;
      border-radius: 999px;
      background: transparent;
      color: inherit;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: background 130ms ease, color 130ms ease;
    }
    .img-ctrl-btn:hover { background: rgba(255, 255, 255, 0.14); }
    .img-ctrl-btn.active { color: var(--pill-accent); }
    .img-spinner {
      width: 13px;
      height: 13px;
      border: 2px solid rgba(255, 255, 255, 0.25);
      border-top-color: var(--pill-accent);
      border-radius: 50%;
      animation: imgSpin 650ms linear infinite;
      flex-shrink: 0;
      margin-left: 4px;
    }
    .img-status-text {
      padding: 0 6px 0 3px;
      white-space: nowrap;
      max-width: 210px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @keyframes imgSpin { to { transform: rotate(360deg); } }
  `;

  function swallowInteractive(el) {
    ["pointerdown", "mousedown"].forEach((evt) => {
      el.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    });
  }

  function syncImageTranslateTheme(theme) {
    imgTheme = theme || "light";
    try {
      document.querySelectorAll("[data-gemini-xv-embed], [data-gemini-ximg-embed]").forEach((el) => {
        el.setAttribute("data-theme", imgTheme);
      });
    } catch (e) { void e; }
    if (hoverState && hoverState.anchor) hoverState.anchor.setAttribute("data-theme", imgTheme);
    for (const st of imgStates.values()) {
      if (st.anchor) st.anchor.setAttribute("data-theme", imgTheme);
    }
  }

  function refreshImageTranslatePositions() {
    const isLeft = imageTranslateBtnPos === "left";
    const hasXDl = isX && xMediaDownloadEnabled;
    if (imageTranslateBtnPos === "hidden") removeHoverAnchor();
    else if (hoverState && hoverState.anchor) {
      hoverState.anchor.classList.toggle("pos-left", isLeft);
      hoverState.anchor.classList.toggle("has-x-dl", hasXDl);
    }
    for (const st of imgStates.values()) {
      if (st.anchor) {
        st.anchor.classList.toggle("pos-left", isLeft);
        st.anchor.classList.toggle("has-x-dl", hasXDl);
      }
    }
  }

  // object-fit: contain kullanan lightbox/galeri görsellerinde gerçek resim alanını hesapla
  function getRenderedImageBox(img) {
    const r = img.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const nw = img.naturalWidth || r.width;
    const nh = img.naturalHeight || r.height;
    let left = r.left, top = r.top, width = r.width, height = r.height;
    try {
      const fit = window.getComputedStyle(img).objectFit;
      if (fit === "contain" && nw > 0 && nh > 0) {
        const imgRatio = nw / nh;
        const boxRatio = r.width / r.height;
        if (imgRatio > boxRatio) {
          height = r.width / imgRatio;
          top = r.top + (r.height - height) * 0.5;
        } else {
          width = r.height * imgRatio;
          left = r.left + (r.width - width) * 0.5;
        }
      }
    } catch (e) { void e; }
    return { left, top, width, height, right: left + width, bottom: top + height };
  }

  function findImageEmbedContainer(img) {
    let el = img.parentElement;
    let hops = 0;
    while (el && el !== document.body && el !== document.documentElement && hops < 3) {
      const tag = el.tagName;
      if (tag === "PICTURE") {
        el = el.parentElement;
        hops++;
        continue;
      }
      try {
        const cs = window.getComputedStyle(el);
        if (cs.display === "inline") {
          el = el.parentElement;
          hops++;
          continue;
        }
      } catch (e) { void e; }
      break;
    }
    if (!el || el === document.documentElement) el = img.parentElement || document.body;
    try {
      const cs = window.getComputedStyle(el);
      if (cs.position === "static") {
        el.style.position = "relative";
      }
    } catch (e) { void e; }
    return el;
  }

  function syncEmbeddedAnchorBounds(img, container, anchor) {
    if (!img.isConnected || !container.isConnected || !anchor.isConnected) return;
    const box = getRenderedImageBox(img);
    if (!box || box.width < 16 || box.height < 16) {
      anchor.style.display = "none";
      return;
    }
    const cr = container.getBoundingClientRect();
    let bl = 0, bt = 0;
    try {
      const cs = window.getComputedStyle(container);
      bl = parseFloat(cs.borderLeftWidth) || 0;
      bt = parseFloat(cs.borderTopWidth) || 0;
    } catch (e) { void e; }
    const relLeft = Math.round((box.left - cr.left - bl) * 10) / 10;
    const relTop = Math.round((box.top - cr.top - bt) * 10) / 10;
    anchor.style.display = "block";
    anchor.style.left = relLeft + "px";
    anchor.style.top = relTop + "px";
    anchor.style.width = (Math.round(box.width * 10) / 10) + "px";
    anchor.style.height = (Math.round(box.height * 10) / 10) + "px";
  }

  function createEmbeddedAnchor(img) {
    const container = findImageEmbedContainer(img);
    const anchor = document.createElement("span");
    anchor.setAttribute("data-gemini-img-embed", "1");
    anchor.setAttribute("data-theme", imgTheme);
    if (imageTranslateBtnPos === "left") anchor.classList.add("pos-left");
    if (isX && xMediaDownloadEnabled) anchor.classList.add("has-x-dl");
    anchor.style.cssText = "position:absolute;display:block;pointer-events:none;z-index:4;overflow:hidden;margin:0;padding:0;border:0;";
    const shadow = anchor.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = EMBED_SHADOW_CSS;
    shadow.appendChild(style);
    container.appendChild(anchor);
    syncEmbeddedAnchorBounds(img, container, anchor);

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => syncEmbeddedAnchorBounds(img, container, anchor));
      ro.observe(img);
      if (container !== document.body) ro.observe(container);
    }
    return { container, anchor, shadow, ro };
  }

  function isEligibleImage(img) {
    if (!img || img.tagName !== "IMG" || !img.isConnected) return false;
    if (img.closest("#gemini-translator-root, [data-gemini-img-embed], [data-gemini-ximg-embed]")) return false;
    const src = img.currentSrc || img.src || "";
    if (!src || src.startsWith("data:image/svg")) return false;
    const r = img.getBoundingClientRect();
    if (r.width < 140 || r.height < 140) return false;
    if (img.complete && (img.naturalWidth < 110 || img.naturalHeight < 110)) return false;
    return true;
  }

  function findImageAtPoint(clientX, clientY, target) {
    if (target && target.tagName === "IMG") return target;
    try {
      const els = document.elementsFromPoint(clientX, clientY);
      for (const el of els) {
        if (el.tagName === "IMG") return el;
      }
    } catch (e) { void e; }
    return null;
  }

  function removeHoverAnchor() {
    if (hoverHideTimer) { clearTimeout(hoverHideTimer); hoverHideTimer = null; }
    if (!hoverState) return;
    try { if (hoverState.ro) hoverState.ro.disconnect(); } catch (e) { void e; }
    try { hoverState.anchor.remove(); } catch (e) { void e; }
    hoverState = null;
  }

  function scheduleHideHoverAnchor() {
    if (hoverHideTimer) clearTimeout(hoverHideTimer);
    hoverHideTimer = setTimeout(() => {
      removeHoverAnchor();
    }, 180);
  }

  function showHoverAnchorForImage(img) {
    if (hoverHideTimer) { clearTimeout(hoverHideTimer); hoverHideTimer = null; }
    if (hoverState && hoverState.img === img) {
      syncEmbeddedAnchorBounds(img, hoverState.container, hoverState.anchor);
      return;
    }
    removeHoverAnchor();
    const { container, anchor, shadow, ro } = createEmbeddedAnchor(img);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "img-hover-btn";
    btn.innerHTML = IMG_TRANSLATE_ICON + "<span>Görseli Çevir</span>";
    swallowInteractive(btn);
    btn.addEventListener("mouseenter", () => {
      if (hoverHideTimer) { clearTimeout(hoverHideTimer); hoverHideTimer = null; }
    });
    btn.addEventListener("mouseleave", () => {
      scheduleHideHoverAnchor();
    });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      removeHoverAnchor();
      if (img.isConnected) {
        translateImageElement(img, imageTranslateTargetLang, false);
      }
    });
    shadow.appendChild(btn);
    hoverState = { img, container, anchor, ro };
  }

  function removeImageState(img) {
    const st = imgStates.get(img);
    if (!st) return;
    if (st.toastTimer) clearTimeout(st.toastTimer);
    try { if (st.ro) st.ro.disconnect(); } catch (e) { void e; }
    try { if (st.anchor) st.anchor.remove(); } catch (e) { void e; }
    imgStates.delete(img);
  }

  function renderBlocksIntoOverlay(overlayEl, blocks) {
    overlayEl.innerHTML = "";
    // 1. Katman: Piksel-inpaint yamaları
    for (const block of blocks) {
      if (!block.patchDataUrl || !block.patchBox) continue;
      const [pYmin, pXmin, pYmax, pXmax] = block.patchBox;
      const patch = document.createElement("img");
      patch.className = "img-patch";
      patch.src = block.patchDataUrl;
      patch.alt = "";
      patch.draggable = false;
      patch.style.top = (pYmin / 10) + "%";
      patch.style.left = (pXmin / 10) + "%";
      patch.style.width = ((pXmax - pXmin) / 10) + "%";
      patch.style.height = ((pYmax - pYmin) / 10) + "%";
      overlayEl.appendChild(patch);
    }

    // 2. Katman: Blueprint kutu-sığdırmalı vektör metinler
    for (const block of blocks) {
      const displayText = block.displayText || block.text || "";
      if (!displayText) continue;
      const [ymin, xmin, ymax, xmax] = block.box;
      const textColor = block.textColor || (block.isDark ? "#fafafa" : "#0c0c0c");
      const fontSizeCqw = block.fontSizeCqw ?? 2.4;
      const fontFamilyCss = block.fontFamilyCss || '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif';
      const fontWeight = block.fontWeight ?? 700;
      const lineHeightRatio = block.lineHeightRatio ?? 1.09;
      const strokeColor = block.strokeColor || "#ffffff";
      const strokeWidthEm = block.strokeWidthEm ?? 0.12;
      const letterSpacing = (block.letterSpacingEm ?? 0.01) + "em";
      const textShadow = block.shadowColor
        ? "0 0 3px " + block.shadowColor + ", 0 0 7px " + block.shadowColor
        : "";

      const boxEl = document.createElement("div");
      const boxClasses = ["img-text-block"];
      if (block.isSingleLineStat) boxClasses.push("single-stat");
      if (block.textAlign === "left") boxClasses.push("align-left");
      boxEl.className = boxClasses.join(" ");
      boxEl.style.top = (ymin / 10) + "%";
      boxEl.style.left = (xmin / 10) + "%";
      boxEl.style.width = ((xmax - xmin) / 10) + "%";
      boxEl.style.height = ((ymax - ymin) / 10) + "%";
      const tf = [];
      if (block.rotationDeg) tf.push("rotate(" + block.rotationDeg + "deg)");
      if (block.skewDeg) tf.push("skewX(" + block.skewDeg + "deg)");
      if (tf.length) boxEl.style.transform = tf.join(" ");

      const lines = Array.isArray(block.wrappedLines) && block.wrappedLines.length > 0
        ? block.wrappedLines
        : [{ text: displayText, scale: 1 }];

      lines.forEach((line, lineIdx) => {
        const lineCqw = Number((fontSizeCqw * (line.scale || 1)).toFixed(3));
        const ls = block.lineStyles && block.lineStyles[lineIdx];
        const lineColor = (ls && ls.textColor) || textColor;
        const lineHasStroke = ls && ls.hasTextStroke !== undefined ? ls.hasTextStroke : block.hasTextStroke;
        const lineStrokeColor = (ls && ls.strokeColor) || strokeColor;
        const lineStrokeWidthEm = (ls && ls.strokeWidthEm) || strokeWidthEm;
        const lineShadow = (ls && ls.shadowColor)
          ? "0 0 3px " + ls.shadowColor + ", 0 0 7px " + ls.shadowColor
          : (ls && ls.hasTextStroke === false ? "" : textShadow);

        const span = document.createElement("span");
        span.className = "img-text-line";
        span.textContent = line.text;
        span.style.color = lineColor;
        span.style.fontFamily = fontFamilyCss;
        span.style.fontWeight = String(fontWeight);
        span.style.fontStyle = block.fontStyle || "normal";
        span.style.fontSize = lineCqw + "cqw";
        span.style.lineHeight = String(lineHeightRatio);
        span.style.letterSpacing = letterSpacing;
        if (lineShadow) span.style.textShadow = lineShadow;
        if (lineHasStroke) {
          span.style.webkitTextStroke = lineStrokeWidthEm + "em " + lineStrokeColor;
          span.style.paintOrder = "stroke fill";
        }
        if ((!ls || !ls.textColor) && Array.isArray(block.gradientStops) && block.gradientStops.length === 2) {
          span.style.backgroundImage = "linear-gradient(180deg, " + block.gradientStops[0] + ", " + block.gradientStops[1] + ")";
          span.style.webkitBackgroundClip = "text";
          span.style.webkitTextFillColor = "transparent";
        }
        boxEl.appendChild(span);
      });

      overlayEl.appendChild(boxEl);
    }
  }

  function renderImgCtrlBar(img) {
    const st = imgStates.get(img);
    if (!st || !st.ctrlEl) return;
    const bar = st.ctrlEl;
    bar.innerHTML = "";
    bar.classList.toggle("is-error", st.status === "error");

    if (st.status === "loading") {
      bar.innerHTML = '<span class="img-spinner"></span><span class="img-status-text">Görsel çevriliyor...</span>';
      return;
    }

    if (st.status === "empty") {
      const msg = document.createElement("span");
      msg.className = "img-status-text";
      msg.textContent = st.emptyMessage || "Çevrilecek metin bulunamadı";
      bar.appendChild(msg);
      const cls = document.createElement("button");
      cls.type = "button";
      cls.className = "img-ctrl-btn";
      cls.title = "Kapat";
      cls.innerHTML = IMG_CLOSE_ICON;
      swallowInteractive(cls);
      cls.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); removeImageState(img); });
      bar.appendChild(cls);
      return;
    }

    if (st.status === "error") {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "img-ctrl-btn";
      retry.title = st.error || "Tekrar dene";
      retry.innerHTML = IMG_REFRESH_ICON + "<span>Tekrar Dene</span>";
      swallowInteractive(retry);
      retry.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        translateImageElement(img, st.targetLang || imageTranslateTargetLang, true);
      });
      bar.appendChild(retry);

      const cls = document.createElement("button");
      cls.type = "button";
      cls.className = "img-ctrl-btn";
      cls.title = "Kapat";
      cls.innerHTML = IMG_CLOSE_ICON;
      swallowInteractive(cls);
      cls.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); removeImageState(img); });
      bar.appendChild(cls);
      return;
    }

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "img-ctrl-btn" + (st.shown ? " active" : "");
    toggleBtn.title = st.shown ? "Çeviriyi gizle (Orijinali gör)" : "Çeviriyi göster";
    toggleBtn.innerHTML = st.shown ? IMG_EYEOFF_ICON : IMG_EYE_ICON;
    swallowInteractive(toggleBtn);
    toggleBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      st.shown = !st.shown;
      if (st.overlayEl) st.overlayEl.style.display = st.shown ? "block" : "none";
      renderImgCtrlBar(img);
    });
    bar.appendChild(toggleBtn);

    const reBtn = document.createElement("button");
    reBtn.type = "button";
    reBtn.className = "img-ctrl-btn";
    reBtn.title = "Yeniden çevir";
    reBtn.innerHTML = IMG_REFRESH_ICON;
    swallowInteractive(reBtn);
    reBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      translateImageElement(img, st.targetLang || imageTranslateTargetLang, true);
    });
    bar.appendChild(reBtn);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "img-ctrl-btn";
    closeBtn.title = "Çeviriyi kaldır";
    closeBtn.innerHTML = IMG_CLOSE_ICON;
    swallowInteractive(closeBtn);
    closeBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      removeImageState(img);
    });
    bar.appendChild(closeBtn);
  }

  async function readLocalBlobAsDataUrl(url) {
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Görsel okunamadı."));
      reader.readAsDataURL(blob);
    });
  }

  async function translateImageElement(img, targetLang, forceRefresh) {
    if (!img || !img.isConnected) return;
    removeHoverAnchor();

    const prev = imgStates.get(img);
    if (prev && prev.status === "loading") return;
    if (prev) removeImageState(img);

    const { container, anchor, shadow, ro } = createEmbeddedAnchor(img);
    const overlayEl = document.createElement("div");
    overlayEl.className = "img-overlay-wrap";
    overlayEl.style.display = "none";
    shadow.appendChild(overlayEl);

    const ctrlEl = document.createElement("div");
    ctrlEl.className = "img-ctrl-bar";
    swallowInteractive(ctrlEl);
    shadow.appendChild(ctrlEl);

    const st = {
      status: "loading",
      blocks: [],
      shown: true,
      container,
      anchor,
      shadow,
      overlayEl,
      ctrlEl,
      ro,
      toastTimer: null,
      targetLang: targetLang || imageTranslateTargetLang || "tr",
      error: ""
    };
    imgStates.set(img, st);
    renderImgCtrlBar(img);

    const rawSrc = img.currentSrc || img.src || "";
    let imageDataUrl = "";
    let imageSrc = rawSrc;

    try {
      if (rawSrc.startsWith("data:")) {
        imageDataUrl = rawSrc;
        imageSrc = "";
      } else if (rawSrc.startsWith("blob:")) {
        imageDataUrl = await readLocalBlobAsDataUrl(rawSrc);
        imageSrc = "";
      }
    } catch (e) {
      st.status = "error";
      st.error = "Görsel okunamadı: " + e.message;
      renderImgCtrlBar(img);
      return;
    }

    safeSendMessage({
      action: "image-translate-run",
      imageSrc,
      imageDataUrl,
      targetLang: st.targetLang,
      forceRefresh: !!forceRefresh
    }, (res) => {
      if (!imgStates.has(img) || !img.isConnected) {
        removeImageState(img);
        return;
      }
      if (!res || !res.success) {
        st.status = "error";
        st.error = (res && res.error) || "Görsel çevrilemedi.";
        renderImgCtrlBar(img);
        return;
      }

      const blocks = Array.isArray(res.blocks) ? res.blocks : [];
      if (blocks.length === 0) {
        st.status = "empty";
        st.emptyMessage = res.emptyReason === "already-target"
          ? "Görsel zaten hedef dilde"
          : "Görselde çevrilecek metin yok";
        renderImgCtrlBar(img);
        st.toastTimer = setTimeout(() => removeImageState(img), 3200);
        return;
      }

      st.status = "done";
      st.blocks = blocks;
      st.shown = true;
      renderBlocksIntoOverlay(overlayEl, blocks);
      overlayEl.style.display = "block";
      renderImgCtrlBar(img);
      syncEmbeddedAnchorBounds(img, container, anchor);
    });
  }

  function handleImageContextTranslate(srcUrl, targetLang) {
    let target = (lastContextImg && lastContextImg.isConnected) ? lastContextImg : null;
    if (!target && srcUrl) {
      const imgs = document.querySelectorAll("img");
      for (const im of imgs) {
        if (im.currentSrc === srcUrl || im.src === srcUrl) {
          target = im;
          break;
        }
      }
    }
    if (!target) return;
    translateImageElement(target, targetLang || imageTranslateTargetLang || "tr", false);
  }

  // Sağ tık yapılan görseli hatırla
  document.addEventListener("contextmenu", (e) => {
    const found = findImageAtPoint(e.clientX, e.clientY, e.target);
    lastContextImg = found || null;
  }, true);

  // Görsel üstü gömülü hover butonu (kaydırmada sıfır hareket, sıfır taşma)
  let hoverCheckRaf = 0;
  let lastMouseEvt = null;
  document.addEventListener("mousemove", (e) => {
    if (imageTranslateBtnPos === "hidden") return;
    lastMouseEvt = e;
    if (hoverCheckRaf) return;
    hoverCheckRaf = requestAnimationFrame(() => {
      hoverCheckRaf = 0;
      const ev = lastMouseEvt;
      if (!ev || imageTranslateBtnPos === "hidden") return;
      if (hoverState && hoverState.anchor && (ev.target === hoverState.anchor || hoverState.anchor.contains(ev.target))) {
        return;
      }
      const img = findImageAtPoint(ev.clientX, ev.clientY, ev.target);
      if (img && isEligibleImage(img) && !imgStates.has(img)) {
        showHoverAnchorForImage(img);
      } else if (hoverState) {
        scheduleHideHoverAnchor();
      }
    });
  }, { passive: true });

  window.addEventListener("scroll", () => {
    if (hoverState) removeHoverAnchor();
  }, { passive: true, capture: true });

  window.addEventListener("resize", () => {
    if (hoverState && hoverState.img.isConnected) {
      syncEmbeddedAnchorBounds(hoverState.img, hoverState.container, hoverState.anchor);
    }
    for (const [img, st] of imgStates.entries()) {
      if (!img.isConnected) removeImageState(img);
      else syncEmbeddedAnchorBounds(img, st.container, st.anchor);
    }
  }, { passive: true });


  // ==========================================
  // X (TWITTER) VİDEO ALTYAZI ÇEVİRİCİ
  // ==========================================
  const X_VID_STORAGE_KEY = "xVideoSubtitleCache";
  const X_VID_CACHE_MAX = 30;
  const xVidMetaByMediaId = new Map();
  const xVidStates = new WeakMap();
  const xVidActiveVideos = new Set();
  const xVidPendingQueries = new Map();
  let xVidQuerySeq = 0;
  let xVidTokenSeq = 0;
  let xVidMutationObserver = null;
  let xVidScanTimer = null;
  let xVidMemCache = {};
  let xVidMemLoaded = false;

  const X_VID_SHADOW_CSS = `
    :host {
      --xv-bg: rgba(15, 20, 25, 0.80);
      --xv-border: rgba(255, 255, 255, 0.18);
      --xv-text: #f8fafc;
      --xv-accent: #14b8a6;
      --xv-hover: rgba(15, 20, 25, 0.94);
      position: absolute;
      inset: 0;
      display: block;
      pointer-events: none;
      user-select: none;
      overflow: hidden;
      z-index: 4;
      container-type: inline-size;
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;
    }
    :host([data-theme="fresh"]) {
      --xv-bg: rgba(13, 36, 34, 0.84);
      --xv-border: rgba(20, 184, 166, 0.44);
      --xv-accent: #2dd4bf;
      --xv-hover: rgba(13, 148, 136, 0.94);
    }
    * { box-sizing: border-box; }
    .xv-top-left {
      position: absolute;
      top: 10px;
      left: 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      max-width: calc(100% - 20px);
      pointer-events: none;
      z-index: 4;
    }
    .xv-pill,
    .xv-ctrl-bar {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      border-radius: 999px;
      border: 1px solid var(--xv-border);
      background: var(--xv-bg);
      color: var(--xv-text);
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.1px;
      pointer-events: auto;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      box-shadow: 0 3px 12px rgba(0, 0, 0, 0.34);
      transition: background 140ms ease, border-color 140ms ease, opacity 140ms ease, transform 140ms ease;
    }
    .xv-pill {
      padding: 0 10px;
      cursor: pointer;
      opacity: 0.86;
      font-family: inherit;
    }
    .xv-pill:disabled {
      cursor: wait;
      opacity: 0.92;
    }
    .xv-pill.is-done {
      border-color: rgba(45, 212, 191, 0.7);
      opacity: 1;
    }
    .xv-pill.is-error {
      border-color: rgba(248, 113, 113, 0.65);
      color: #fecaca;
    }
    .xv-pill:hover {
      opacity: 1;
      background: var(--xv-hover);
      border-color: var(--xv-accent);
    }
    .xv-pill:active { transform: scale(0.96); }
    .xv-pill svg { color: var(--xv-accent); flex-shrink: 0; }
    .xv-ctrl-bar {
      padding: 0 5px;
      gap: 3px;
    }
    .xv-ctrl-bar.is-error {
      border-color: rgba(248, 113, 113, 0.6);
      color: #fecaca;
    }
    .xv-ctrl-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-width: 22px;
      height: 22px;
      padding: 0 5px;
      border: none;
      border-radius: 999px;
      background: transparent;
      color: inherit;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: background 120ms ease, color 120ms ease;
    }
    .xv-ctrl-btn:hover { background: rgba(255, 255, 255, 0.15); }
    .xv-ctrl-btn.active { color: var(--xv-accent); }
    .xv-spinner {
      width: 12px;
      height: 12px;
      border: 2px solid rgba(255, 255, 255, 0.25);
      border-top-color: var(--xv-accent);
      border-radius: 50%;
      animation: xvSpin 650ms linear infinite;
      flex-shrink: 0;
      margin-left: 4px;
    }
    .xv-status {
      padding: 0 6px 0 3px;
      white-space: nowrap;
      max-width: 230px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .xv-sub-wrap {
      position: absolute;
      left: 5%;
      right: 5%;
      bottom: 13%;
      display: flex;
      justify-content: center;
      align-items: flex-end;
      pointer-events: none;
      text-align: center;
    }
    .xv-sub-text {
      display: inline-block;
      max-width: 100%;
      padding: 5px 12px;
      border-radius: 7px;
      background: rgba(10, 12, 16, 0.78);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      color: #ffffff;
      font-size: clamp(13px, 3.1cqw, 22px);
      font-weight: 700;
      line-height: 1.32;
      text-align: center;
      white-space: pre-wrap;
      word-break: break-word;
      text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95);
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
    }
    .xv-sub-text:empty { display: none; }
    @keyframes xvSpin { to { transform: rotate(360deg); } }
  `;

  const XV_CC_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M10 10a2.5 2.5 0 1 0 0 4"/><path d="M17 10a2.5 2.5 0 1 0 0 4"/></svg>';
  const XV_DL_ICON = '<svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 20h14"/></svg>';
  const XV_CHECK_ICON = '<svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  // WebVTT zaman damgasi -> milisaniye
  function parseVttTimestampMs(str) {
    const m = /^(\d{1,2}:)?(\d{1,2}):(\d{2})[.,](\d{3})$/.exec(String(str || "").trim());
    if (!m) return NaN;
    const h = m[1] ? parseInt(m[1].slice(0, -1), 10) : 0;
    const min = parseInt(m[2], 10);
    const sec = parseInt(m[3], 10);
    const ms = parseInt(m[4], 10);
    return ((h * 60 + min) * 60 + sec) * 1000 + ms;
  }

  function cleanVttCueText(raw) {
    return String(raw || "")
      .replace(/<X-word-ms[^>]*>/gi, "")
      .replace(/<\/X-word-ms>/gi, "")
      .replace(/<[^>]{1,120}>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  // X'in <X-word-ms> VTT parcalarindaki tekrarlayan ortusmeleri ("as a" + "as a storyteller")
  // ve kisa kirpintilari temizleyip cumle/obek duzeyinde zamanli altyaziya donusturur.
  function parseAndMergeXWebVtt(vttTexts) {
    const rawCues = [];
    const list = Array.isArray(vttTexts) ? vttTexts : [vttTexts];

    for (const vtt of list) {
      const blocks = String(vtt || "").replace(/\r/g, "").split(/\n{2,}/);
      for (const blk of blocks) {
        const lines = blk.split("\n").map((l) => l.trimEnd());
        const arrowIdx = lines.findIndex((l) => l.includes("-->"));
        if (arrowIdx < 0) continue;
        const times = lines[arrowIdx].split("-->");
        if (times.length < 2) continue;
        const startMs = parseVttTimestampMs(times[0].trim().split(/\s+/)[0]);
        const endMs = parseVttTimestampMs(times[1].trim().split(/\s+/)[0]);
        if (!isFinite(startMs) || !isFinite(endMs) || endMs <= startMs) continue;
        const text = cleanVttCueText(lines.slice(arrowIdx + 1).join(" "));
        if (!text) continue;
        rawCues.push({ startMs, endMs, text });
      }
    }

    if (rawCues.length === 0) return [];
    rawCues.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);

    // 1. Kayan ASR on-ek tekrarlarini ("as a" -> "as a storyteller") temizle
    const deduped = [];
    for (let i = 0; i < rawCues.length; i++) {
      let cur = rawCues[i];
      if (deduped.length === 0) {
        deduped.push({ ...cur });
        continue;
      }
      const prev = deduped[deduped.length - 1];
      const prevWords = prev.text.split(/\s+/).filter(Boolean);
      const curWords = cur.text.split(/\s+/).filter(Boolean);
      const closeInTime = cur.startMs <= prev.endMs + 700;

      if (closeInTime) {
        // Birebir ayni veya alt-kume ("as a" -> "as a storyteller")
        if (cur.text.toLowerCase() === prev.text.toLowerCase()) {
          if (cur.endMs > prev.endMs) prev.endMs = cur.endMs;
          continue;
        }
        if (
          prevWords.length <= 4 &&
          curWords.length > prevWords.length &&
          cur.text.toLowerCase().startsWith(prev.text.toLowerCase() + " ")
        ) {
          prev.text = cur.text;
          if (cur.endMs > prev.endMs) prev.endMs = cur.endMs;
          continue;
        }
        // Kuyruk-bas kelime ortusmesi ("... job as a" + "as a storyteller" -> "storyteller")
        const maxOv = Math.min(4, prevWords.length, curWords.length);
        let ovLen = 0;
        for (let k = maxOv; k >= 1; k--) {
          const tail = prevWords.slice(-k).join(" ").toLowerCase();
          const head = curWords.slice(0, k).join(" ").toLowerCase();
          if (tail === head) {
            ovLen = k;
            break;
          }
        }
        if (ovLen > 0) {
          const rem = curWords.slice(ovLen).join(" ").trim();
          if (!rem) {
            if (cur.endMs > prev.endMs) prev.endMs = cur.endMs;
            continue;
          }
          cur = { startMs: cur.startMs, endMs: cur.endMs, text: rem };
        }
      }
      deduped.push({ ...cur });
    }

    // 2. Kisa kirpintilari okunabilir 1-2 obeklik altyazi satirlarina birlestir
    const merged = [];
    let cur = null;
    const flush = () => {
      if (cur && cur.text.trim()) {
        merged.push({ id: merged.length, startMs: cur.startMs, endMs: cur.endMs, text: cur.text.trim() });
      }
      cur = null;
    };

    for (let i = 0; i < deduped.length; i++) {
      const c = deduped[i];
      if (!cur) {
        cur = { startMs: c.startMs, endMs: c.endMs, text: c.text };
      } else {
        const gap = c.startMs - cur.endMs;
        const win = c.endMs - cur.startMs;
        const candidate = (cur.text + " " + c.text).replace(/\s+/g, " ").trim();
        const prevEnds = /[.?!…]["'”’)\]]?$/.test(cur.text);
        if (gap >= 700 || win > 4600 || candidate.length > 96 || (prevEnds && cur.text.length >= 26)) {
          flush();
          cur = { startMs: c.startMs, endMs: c.endMs, text: c.text };
        } else {
          cur.text = candidate;
          if (c.endMs > cur.endMs) cur.endMs = c.endMs;
        }
      }
    }
    flush();

    // 3. Zaman sinirlarini temizle (yapisik sonraki satir gelince eskisi ust uste binmesin)
    for (let i = 0; i < merged.length; i++) {
      const m = merged[i];
      const next = merged[i + 1];
      if (next && m.endMs > next.startMs - 40) {
        m.endMs = Math.max(m.startMs + 450, next.startMs - 40);
      }
      if (m.endMs - m.startMs < 900) {
        m.endMs = next ? Math.min(next.startMs - 40, m.startMs + 1600) : m.startMs + 1800;
      }
      if (m.endMs <= m.startMs) m.endMs = m.startMs + 600;
    }
    return merged;
  }

  function loadXVideoCacheFromStorage() {
    if (xVidMemLoaded) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get([X_VID_STORAGE_KEY], (res) => {
          xVidMemCache = (res && res[X_VID_STORAGE_KEY] && typeof res[X_VID_STORAGE_KEY] === "object")
            ? res[X_VID_STORAGE_KEY]
            : {};
          xVidMemLoaded = true;
          resolve();
        });
      } catch (e) {
        xVidMemLoaded = true;
        resolve();
      }
    });
  }

  function saveXVideoCacheEntry(key, cues, trackLang) {
    if (!key || !Array.isArray(cues) || cues.length === 0) return;
    xVidMemCache[key] = { cues, trackLang: trackLang || "", ts: Date.now() };
    const keys = Object.keys(xVidMemCache);
    if (keys.length > X_VID_CACHE_MAX) {
      keys.sort((a, b) => (xVidMemCache[a].ts || 0) - (xVidMemCache[b].ts || 0));
      while (keys.length > X_VID_CACHE_MAX) {
        delete xVidMemCache[keys.shift()];
      }
    }
    try {
      chrome.storage.local.set({ [X_VID_STORAGE_KEY]: xVidMemCache }, () => {
        void chrome.runtime.lastError;
      });
    } catch (e) { void e; }
  }

  function queryXVideoMeta(video) {
    return new Promise((resolve) => {
      if (!video.dataset.geminiXvToken) {
        video.dataset.geminiXvToken = "xv_" + (++xVidTokenSeq);
      }
      const reqId = "xvq_" + (++xVidQuerySeq);
      const timer = setTimeout(() => {
        xVidPendingQueries.delete(reqId);
        resolve(null);
      }, 1500);
      xVidPendingQueries.set(reqId, (info) => {
        clearTimeout(timer);
        resolve(info || null);
      });
      window.postMessage({
        type: "GEMINI_X_VIDEO_QUERY",
        reqId,
        token: video.dataset.geminiXvToken
      }, "*");
    });
  }

  // MAIN dunyadaki x-inject.js ile köprü
  if (isX) {
    window.addEventListener("message", (event) => {
      if (event.source !== window || !event.data) return;
      if (event.data.type === "GEMINI_X_VIDEO_CAPTURED" && event.data.info && event.data.info.mediaId) {
        xVidMetaByMediaId.set(event.data.info.mediaId, event.data.info);
      } else if (event.data.type === "GEMINI_X_VIDEO_INFO" && event.data.reqId) {
        const cb = xVidPendingQueries.get(event.data.reqId);
        if (cb) {
          xVidPendingQueries.delete(event.data.reqId);
          cb(event.data.info);
        }
      }
    });
  }

  function findXVideoHostContainer(video) {
    const vc = video.closest('[data-testid="videoComponent"], [data-testid="videoPlayer"], .aspect-video');
    if (vc) {
      // overflow:hidden katmanina yakin tut ki tam ekran/kart koseleriyle hizalansin
      let p = video.parentElement;
      while (p && p !== vc) {
        try {
          const cs = window.getComputedStyle(p);
          if (cs.position !== "static" && (cs.overflow === "hidden" || cs.overflowX === "hidden")) {
            return p;
          }
        } catch (e) { void e; }
        p = p.parentElement;
      }
      try {
        if (window.getComputedStyle(vc).position === "static") vc.style.position = "relative";
      } catch (e) { void e; }
      return vc;
    }
    const parent = video.parentElement;
    if (parent) {
      try {
        if (window.getComputedStyle(parent).position === "static") parent.style.position = "relative";
      } catch (e) { void e; }
    }
    return parent;
  }

  function isXVideoGif(video) {
    const poster = video.getAttribute("poster") || "";
    const aria = (video.getAttribute("aria-label") || "").toLowerCase();
    const src = video.currentSrc || video.getAttribute("src") || "";
    return /tweet_video_thumb\/|\.gif(?:\?|$)/i.test(poster) || /\/tweet_video\//i.test(src) || /\bgif\b/.test(aria);
  }

  function isEligibleXVideo(video) {
    if (!video || video.tagName !== "VIDEO" || !video.isConnected) return false;
    if (video.closest("#gemini-translator-root, [data-gemini-img-embed], [data-gemini-xv-embed], [data-gemini-ximg-embed]")) return false;
    const isGif = isXVideoGif(video);
    if (isGif && !xMediaDownloadEnabled) return false;
    const inPlayer = !!video.closest('[data-testid="videoComponent"], [data-testid="videoPlayer"], article[data-testid="tweet"], [role="dialog"]');
    if (!inPlayer) return false;
    const r = video.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && (r.width < 150 || r.height < 110)) return false;
    return true;
  }

  function buildXMediaFilename(el, kind, mediaId, indexSuffix) {
    let author = "x";
    let statusCode = "";
    try {
      const tweet = el && el.closest ? el.closest('article[data-testid="tweet"]') : null;
      if (tweet) {
        const rawAuthor = getXArticleAuthor(tweet);
        if (rawAuthor) author = rawAuthor.replace(/^@/, "");
        const sid = getXStatusIdFromTweet(tweet);
        if (sid) {
          const m = sid.match(/\/([^/]+)\/status\/(\d+)/);
          if (m) {
            if (!rawAuthor) author = m[1];
            statusCode = m[2];
          }
        }
      } else {
        const m = (window.location.pathname || "").match(/\/([^/]+)\/status\/(\d+)/);
        if (m) {
          author = m[1];
          statusCode = m[2];
        }
      }
    } catch (e) { void e; }
    const parts = ["X", author, statusCode || mediaId || Date.now()];
    if (indexSuffix) parts.push(indexSuffix);
    if (kind === "gif") parts.push("gif");
    return parts.filter(Boolean).join("_");
  }

  async function downloadXVideo(video, btn) {
    if (!btn || btn.disabled) return;
    const setBtnState = (html, stateCls, disabled) => {
      btn.disabled = !!disabled;
      btn.classList.remove("is-done", "is-error");
      if (stateCls) btn.classList.add(stateCls);
      btn.innerHTML = html;
    };
    const resetBtn = () => setBtnState(XV_DL_ICON + "<span>İndir</span>", "", false);

    setBtnState('<span class="xv-spinner"></span><span>Alınıyor...</span>', "", true);
    try {
      let meta = await queryXVideoMeta(video);
      if (!meta || (!meta.bestMp4Url && !meta.mp4Url)) {
        const pm = /\/(?:amplify_video_thumb|ext_tw_video_thumb)\/(\d+)\//.exec(video.getAttribute("poster") || "");
        const cachedMeta = pm ? xVidMetaByMediaId.get(pm[1]) : null;
        if (cachedMeta) meta = Object.assign({}, meta || {}, cachedMeta);
      }
      const directSrc = video.currentSrc || video.getAttribute("src") || "";
      const directMp4 = (directSrc && !directSrc.startsWith("blob:") && /\.mp4(?:\?|$)/i.test(directSrc)) ? directSrc : "";
      const dlUrl = (meta && (meta.bestMp4Url || meta.mp4Url)) || directMp4 || "";
      if (!dlUrl) {
        setBtnState(XV_DL_ICON + "<span>Bulunamadı</span>", "is-error", false);
        setTimeout(resetBtn, 2000);
        return;
      }
      const mediaId = (meta && meta.mediaId) || "";
      const isGif = isXVideoGif(video);
      const filename = buildXMediaFilename(video, isGif ? "gif" : "video", mediaId, "") + ".mp4";
      setBtnState('<span class="xv-spinner"></span><span>İndiriliyor...</span>', "", true);
      const res = await new Promise((resolve) => {
        safeSendMessage({
          action: "x-download-media",
          url: dlUrl,
          filename
        }, (r) => resolve(r || { success: false, error: "İndirme başarısız." }));
      });
      if (res && res.success) {
        setBtnState(XV_CHECK_ICON + "<span>İndirildi</span>", "is-done", false);
        setTimeout(resetBtn, 1800);
      } else {
        setBtnState(XV_DL_ICON + "<span>Hata</span>", "is-error", false);
        btn.title = (res && res.error) || "İndirilemedi";
        setTimeout(() => {
          btn.title = "Videoyu indir";
          resetBtn();
        }, 2200);
      }
    } catch (err) {
      setBtnState(XV_DL_ICON + "<span>Hata</span>", "is-error", false);
      setTimeout(resetBtn, 2000);
    }
  }

  function updateXVideoSubtitleDisplay(video) {
    const st = xVidStates.get(video);
    if (!st || !st.subTextEl) return;
    if (!st.shown || st.status !== "done" || !Array.isArray(st.cues) || st.cues.length === 0) {
      st.subTextEl.textContent = "";
      return;
    }
    const curMs = Math.round((video.currentTime || 0) * 1000);
    // Arama veya playback icin uygun altyaziyi bul
    let activeText = "";
    for (let i = 0; i < st.cues.length; i++) {
      const c = st.cues[i];
      if (curMs >= c.startMs && curMs <= c.endMs) {
        activeText = c.text;
        break;
      }
      if (c.startMs > curMs) break;
    }
    if (st.subTextEl.textContent !== activeText) {
      st.subTextEl.textContent = activeText;
    }
    // Yerli X VTT <track> altyazisinin ust uste binmesini engelle
    try {
      if (video.textTracks) {
        for (let i = 0; i < video.textTracks.length; i++) {
          if (video.textTracks[i].mode === "showing") {
            video.textTracks[i].mode = "hidden";
          }
        }
      }
    } catch (e) { void e; }
  }

  function stopXVideoRafLoop(st) {
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
  }

  function startXVideoRafLoop(video) {
    const st = xVidStates.get(video);
    if (!st || st.rafId || video.paused || video.ended) return;
    const tick = () => {
      if (!video.isConnected || !xVidStates.has(video) || video.paused || video.ended || !st.shown) {
        st.rafId = 0;
        return;
      }
      updateXVideoSubtitleDisplay(video);
      st.rafId = requestAnimationFrame(tick);
    };
    st.rafId = requestAnimationFrame(tick);
  }

  function renderXVideoControls(video) {
    const st = xVidStates.get(video);
    if (!st || !st.uiWrap) return;
    const wrap = st.uiWrap;
    wrap.innerHTML = "";
    if (!xVideoTranslateEnabled || st.isGif) return;

    if (st.status === "idle") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "xv-pill";
      btn.title = "Videonun altyazısını hedef dile çevir";
      btn.innerHTML = XV_CC_ICON + "<span>Altyazıyı Çevir</span>";
      ["pointerdown", "mousedown"].forEach((ev) => btn.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); }));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        runXVideoSubtitleTranslation(video, false);
      });
      wrap.appendChild(btn);
      return;
    }

    const bar = document.createElement("div");
    bar.className = "xv-ctrl-bar" + (st.status === "error" ? " is-error" : "");
    ["pointerdown", "mousedown"].forEach((ev) => bar.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); }));

    if (st.status === "loading") {
      bar.innerHTML = '<span class="xv-spinner"></span><span class="xv-status">' + (st.statusMsg || "Altyazı alınıyor...") + '</span>';
      wrap.appendChild(bar);
      return;
    }

    if (st.status === "empty" || st.status === "error") {
      if (st.status === "error") {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "xv-ctrl-btn";
        retry.title = st.error || "Tekrar dene";
        retry.innerHTML = IMG_REFRESH_ICON + "<span>" + (st.shortErr || "Tekrar Dene") + "</span>";
        retry.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          runXVideoSubtitleTranslation(video, true);
        });
        bar.appendChild(retry);
      } else {
        const msg = document.createElement("span");
        msg.className = "xv-status";
        msg.textContent = st.error || "Altyazı bulunamadı";
        bar.appendChild(msg);
      }
      const rst = document.createElement("button");
      rst.type = "button";
      rst.className = "xv-ctrl-btn";
      rst.title = "Kapat";
      rst.innerHTML = IMG_CLOSE_ICON;
      rst.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        st.status = "idle";
        st.cues = [];
        updateXVideoSubtitleDisplay(video);
        renderXVideoControls(video);
      });
      bar.appendChild(rst);
      wrap.appendChild(bar);
      return;
    }

    // status === "done"
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "xv-ctrl-btn" + (st.shown ? " active" : "");
    toggleBtn.title = st.shown ? "Altyazıyı gizle" : "Altyazıyı göster";
    toggleBtn.innerHTML = st.shown ? IMG_EYE_ICON : IMG_EYEOFF_ICON;
    toggleBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      st.shown = !st.shown;
      updateXVideoSubtitleDisplay(video);
      if (st.shown && !video.paused) startXVideoRafLoop(video);
      else if (!st.shown) stopXVideoRafLoop(st);
      renderXVideoControls(video);
    });
    bar.appendChild(toggleBtn);

    const reBtn = document.createElement("button");
    reBtn.type = "button";
    reBtn.className = "xv-ctrl-btn";
    reBtn.title = "Yeniden çevir";
    reBtn.innerHTML = IMG_REFRESH_ICON;
    reBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      runXVideoSubtitleTranslation(video, true);
    });
    bar.appendChild(reBtn);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "xv-ctrl-btn";
    closeBtn.title = "Altyazıyı kaldır";
    closeBtn.innerHTML = IMG_CLOSE_ICON;
    closeBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      st.status = "idle";
      st.cues = [];
      st.shown = false;
      stopXVideoRafLoop(st);
      updateXVideoSubtitleDisplay(video);
      renderXVideoControls(video);
    });
    bar.appendChild(closeBtn);
    wrap.appendChild(bar);
  }

  function readDomTextTrackCues(video) {
    const out = [];
    try {
      const tracks = video.textTracks;
      if (!tracks) return out;
      for (let i = 0; i < tracks.length; i++) {
        const t = tracks[i];
        if (!t.cues || t.cues.length === 0) continue;
        for (let j = 0; j < t.cues.length; j++) {
          const c = t.cues[j];
          const txt = cleanVttCueText(c.text || "");
          if (!txt) continue;
          out.push({
            id: out.length,
            startMs: Math.round((c.startTime || 0) * 1000),
            endMs: Math.round((c.endTime || c.startTime + 2) * 1000),
            text: txt
          });
        }
        if (out.length > 0) break;
      }
    } catch (e) { void e; }
    return out;
  }

  async function runXVideoSubtitleTranslation(video, forceRefresh) {
    const st = xVidStates.get(video);
    if (!st || st.status === "loading") return;

    st.status = "loading";
    st.statusMsg = "Video bilgisi alınıyor...";
    renderXVideoControls(video);

    try {
      await loadXVideoCacheFromStorage();
      let meta = await queryXVideoMeta(video);
      if (!meta || (!meta.m3u8Url && !meta.mp4Url)) {
        const pm = /\/(?:amplify_video_thumb|ext_tw_video_thumb)\/(\d+)\//.exec(video.getAttribute("poster") || "");
        const cachedMeta = pm ? xVidMetaByMediaId.get(pm[1]) : null;
        if (cachedMeta) meta = Object.assign({}, meta || {}, cachedMeta);
      }

      const videoKeyBase = (meta && (meta.mediaId || meta.tweetId)) || "";
      const cacheKey = videoKeyBase ? (videoKeyBase + "|" + xTargetLang) : "";

      if (!forceRefresh && cacheKey && xVidMemCache[cacheKey] && Array.isArray(xVidMemCache[cacheKey].cues) && xVidMemCache[cacheKey].cues.length > 0) {
        st.cues = xVidMemCache[cacheKey].cues;
        st.status = "done";
        st.shown = true;
        updateXVideoSubtitleDisplay(video);
        if (!video.paused) startXVideoRafLoop(video);
        renderXVideoControls(video);
        return;
      }

      let rawCues = [];
      let trackLang = (meta && meta.language) || "auto";

      if (meta && meta.m3u8Url) {
        st.statusMsg = "Altyazı akışı okunuyor...";
        renderXVideoControls(video);
        const vttRes = await new Promise((resolve, reject) => {
          safeSendMessage({
            action: "x-video-load-vtt",
            m3u8Url: meta.m3u8Url,
            preferredLang: trackLang
          }, (res) => {
            if (res && res.success) resolve(res);
            else reject(new Error((res && res.error) || "Altyazı yüklenemedi."));
          });
        });
        if (vttRes.activeTrack && vttRes.activeTrack.language) {
          trackLang = vttRes.activeTrack.language;
        }
        if (Array.isArray(vttRes.vttTexts) && vttRes.vttTexts.length > 0) {
          rawCues = parseAndMergeXWebVtt(vttRes.vttTexts);
        }
      }

      // Yedek 1: sayfadaki textTracks
      if (rawCues.length === 0) {
        rawCues = readDomTextTrackCues(video);
      }

      // Yedek 2: Yerlesik VTT yoksa kucuk MP4 sesinden Gemini ile altyazi uret
      if (rawCues.length === 0 && meta && meta.mp4Url) {
        st.statusMsg = "Sesten altyazı üretiliyor...";
        renderXVideoControls(video);
        const fallbackCues = await new Promise((resolve, reject) => {
          safeSendMessage({
            action: "x-video-transcribe-translate",
            mp4Url: meta.mp4Url,
            targetLang: xTargetLang
          }, (res) => {
            if (res && res.success && Array.isArray(res.cues)) resolve(res.cues);
            else reject(new Error((res && res.error) || "Bu videoda altyazı bulunamadı."));
          });
        });
        st.cues = fallbackCues;
        st.status = "done";
        st.shown = true;
        if (cacheKey) saveXVideoCacheEntry(cacheKey, st.cues, "ai-audio");
        updateXVideoSubtitleDisplay(video);
        if (!video.paused) startXVideoRafLoop(video);
        renderXVideoControls(video);
        return;
      }

      if (rawCues.length === 0) {
        st.status = "empty";
        st.error = "Bu videoda altyazı yok";
        renderXVideoControls(video);
        setTimeout(() => {
          const cur = xVidStates.get(video);
          if (cur && cur.status === "empty") {
            cur.status = "idle";
            renderXVideoControls(video);
          }
        }, 3200);
        return;
      }

      // Zaten hedef dildeyse dogrudan goster
      const srcBase = String(trackLang || "").split("-")[0].toLowerCase();
      const tgtBase = String(xTargetLang || "tr").split("-")[0].toLowerCase();
      if (srcBase && srcBase === tgtBase && !forceRefresh) {
        st.cues = rawCues;
        st.status = "done";
        st.shown = true;
        updateXVideoSubtitleDisplay(video);
        if (!video.paused) startXVideoRafLoop(video);
        renderXVideoControls(video);
        return;
      }

      // Altyazi satirlarini 50'serlik parcalarla secili motora (Google / DeepL / Gemini) cevir
      const CHUNK = 50;
      const totalChunks = Math.ceil(rawCues.length / CHUNK);
      const translatedCues = rawCues.map((c) => ({ ...c }));

      for (let ci = 0; ci < totalChunks; ci++) {
        if (!video.isConnected || !xVidStates.has(video)) return;
        const start = ci * CHUNK;
        const slice = rawCues.slice(start, start + CHUNK);
        st.statusMsg = totalChunks > 1
          ? `Çevriliyor (${ci + 1}/${totalChunks})...`
          : `Altyazı çevriliyor (${rawCues.length} satır)...`;
        renderXVideoControls(video);

        const batchOut = await new Promise((resolve, reject) => {
          safeSendMessage({
            action: "translate-batch",
            texts: slice.map((c) => c.text),
            sourceLang: srcBase || "auto",
            targetLang: xTargetLang
          }, (res) => {
            if (res && res.success && Array.isArray(res.translations)) resolve(res.translations);
            else reject(new Error((res && res.error) || "Altyazı çevirisi başarısız."));
          });
        });

        for (let k = 0; k < slice.length; k++) {
          const tr = String(batchOut[k] ?? "").trim();
          if (tr) translatedCues[start + k].text = tr;
        }
      }

      st.cues = translatedCues;
      st.status = "done";
      st.shown = true;
      if (cacheKey) saveXVideoCacheEntry(cacheKey, st.cues, trackLang);
      updateXVideoSubtitleDisplay(video);
      if (!video.paused) startXVideoRafLoop(video);
      renderXVideoControls(video);
    } catch (err) {
      st.status = "error";
      st.error = (err && err.message) || "Altyazı çevrilemedi.";
      st.shortErr = /anahtar/i.test(st.error) ? "API Anahtarı Yok" : "Tekrar Dene";
      renderXVideoControls(video);
    }
  }

  function attachXVideoOverlay(video) {
    if ((!xVideoTranslateEnabled && !xMediaDownloadEnabled) || !isEligibleXVideo(video)) return;
    if (xVidStates.has(video)) {
      const prevSt = xVidStates.get(video);
      if (prevSt.host && prevSt.host.isConnected) return;
      detachXVideoOverlay(video);
    }

    const container = findXVideoHostContainer(video);
    if (!container) return;

    const isGif = isXVideoGif(video);
    const host = document.createElement("span");
    host.setAttribute("data-gemini-xv-embed", "1");
    host.setAttribute("data-theme", imgTheme);
    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = X_VID_SHADOW_CSS;
    shadow.appendChild(style);

    const topLeft = document.createElement("div");
    topLeft.className = "xv-top-left";

    if (xMediaDownloadEnabled) {
      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = "xv-pill xv-dl-btn";
      dlBtn.title = isGif ? "GIF indir" : "Videoyu indir";
      dlBtn.innerHTML = XV_DL_ICON + "<span>İndir</span>";
      ["pointerdown", "mousedown"].forEach((ev) => dlBtn.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); }));
      dlBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        downloadXVideo(video, dlBtn);
      });
      topLeft.appendChild(dlBtn);
    }

    const uiWrap = document.createElement("div");
    uiWrap.style.cssText = "display:inline-flex;align-items:center;";
    topLeft.appendChild(uiWrap);

    const subWrap = document.createElement("div");
    subWrap.className = "xv-sub-wrap";
    const subTextEl = document.createElement("div");
    subTextEl.className = "xv-sub-text";
    subWrap.appendChild(subTextEl);
    shadow.appendChild(topLeft);
    shadow.appendChild(subWrap);
    container.appendChild(host);

    const onTimeUpdate = () => updateXVideoSubtitleDisplay(video);
    const onPlay = () => startXVideoRafLoop(video);
    const onPause = () => {
      const st = xVidStates.get(video);
      if (st) stopXVideoRafLoop(st);
      updateXVideoSubtitleDisplay(video);
    };
    const onEmptied = () => {
      const curPoster = video.getAttribute("poster") || "";
      const st = xVidStates.get(video);
      if (st && st.posterUrl && curPoster && st.posterUrl !== curPoster) {
        st.posterUrl = curPoster;
        st.status = "idle";
        st.cues = [];
        st.shown = false;
        stopXVideoRafLoop(st);
        updateXVideoSubtitleDisplay(video);
        renderXVideoControls(video);
      }
    };

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("seeked", onTimeUpdate);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onPause);
    video.addEventListener("emptied", onEmptied);

    xVidStates.set(video, {
      host,
      shadow,
      uiWrap,
      subTextEl,
      isGif,
      status: "idle",
      cues: [],
      shown: false,
      rafId: 0,
      posterUrl: video.getAttribute("poster") || "",
      error: "",
      listeners: { onTimeUpdate, onPlay, onPause, onEmptied }
    });
    xVidActiveVideos.add(video);
    renderXVideoControls(video);
  }

  function detachXVideoOverlay(video) {
    const st = xVidStates.get(video);
    if (st) {
      stopXVideoRafLoop(st);
      if (st.listeners) {
        video.removeEventListener("timeupdate", st.listeners.onTimeUpdate);
        video.removeEventListener("seeked", st.listeners.onTimeUpdate);
        video.removeEventListener("play", st.listeners.onPlay);
        video.removeEventListener("pause", st.listeners.onPause);
        video.removeEventListener("ended", st.listeners.onPause);
        video.removeEventListener("emptied", st.listeners.onEmptied);
      }
      try { if (st.host) st.host.remove(); } catch (e) { void e; }
      xVidStates.delete(video);
    }
    xVidActiveVideos.delete(video);
  }

  function scanXVideos() {
    if (!isX || (!xVideoTranslateEnabled && !xMediaDownloadEnabled)) return;
    xVidActiveVideos.forEach((v) => {
      if (!v.isConnected) detachXVideoOverlay(v);
    });
    document.querySelectorAll("video").forEach((v) => {
      attachXVideoOverlay(v);
    });
  }

  function initXVideoSubtitles() {
    if (!isX || (!xVideoTranslateEnabled && !xMediaDownloadEnabled)) return;
    loadXVideoCacheFromStorage();
    scanXVideos();
    if (!xVidMutationObserver && document.body) {
      xVidMutationObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          for (const n of m.addedNodes) {
            if (n.nodeType !== 1) continue;
            if (n.tagName === "VIDEO" || n.querySelector?.("video")) {
              if (!xVidScanTimer) {
                xVidScanTimer = setTimeout(() => {
                  xVidScanTimer = null;
                  scanXVideos();
                }, 120);
              }
              return;
            }
          }
        }
      });
      xVidMutationObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  function stopXVideoSubtitles() {
    if (xVidMutationObserver) {
      xVidMutationObserver.disconnect();
      xVidMutationObserver = null;
    }
    if (xVidScanTimer) {
      clearTimeout(xVidScanTimer);
      xVidScanTimer = null;
    }
    Array.from(xVidActiveVideos).forEach((v) => detachXVideoOverlay(v));
    document.querySelectorAll("[data-gemini-xv-embed]").forEach((el) => el.remove());
  }

  // ==========================================
  // X (TWITTER) GÖRSEL İNDİRME BUTONU (SOL ÜST)
  // ==========================================
  const X_IMG_DL_SHADOW_CSS = `
    :host {
      --xid-bg: rgba(15, 20, 25, 0.80);
      --xid-border: rgba(255, 255, 255, 0.18);
      --xid-text: #f8fafc;
      --xid-accent: #14b8a6;
      --xid-hover: rgba(15, 20, 25, 0.94);
      position: absolute;
      display: block;
      pointer-events: none;
      user-select: none;
      overflow: hidden;
      z-index: 3;
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;
    }
    :host([data-theme="fresh"]) {
      --xid-bg: rgba(13, 36, 34, 0.84);
      --xid-border: rgba(20, 184, 166, 0.44);
      --xid-accent: #2dd4bf;
      --xid-hover: rgba(13, 148, 136, 0.94);
    }
    * { box-sizing: border-box; }
    .ximg-dl-btn {
      position: absolute;
      top: 10px;
      left: 10px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid var(--xid-border);
      background: var(--xid-bg);
      color: var(--xid-text);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.1px;
      cursor: pointer;
      opacity: 0.84;
      pointer-events: auto;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      box-shadow: 0 3px 12px rgba(0, 0, 0, 0.34);
      transition: background 140ms ease, border-color 140ms ease, opacity 140ms ease, transform 140ms ease;
    }
    :host(.is-compact) .ximg-dl-btn {
      padding: 0 8px;
      gap: 0;
    }
    :host(.is-compact) .ximg-dl-btn span.ximg-label {
      display: none;
    }
    .ximg-dl-btn:hover {
      opacity: 1;
      background: var(--xid-hover);
      border-color: var(--xid-accent);
    }
    .ximg-dl-btn:active { transform: scale(0.96); }
    .ximg-dl-btn:disabled { cursor: wait; opacity: 0.92; }
    .ximg-dl-btn.is-done {
      border-color: rgba(45, 212, 191, 0.72);
      opacity: 1;
    }
    .ximg-dl-btn.is-error {
      border-color: rgba(248, 113, 113, 0.65);
      color: #fecaca;
    }
    .ximg-dl-btn svg { flex-shrink: 0; }
    .ximg-spinner {
      width: 12px;
      height: 12px;
      border: 2px solid rgba(255, 255, 255, 0.25);
      border-top-color: var(--xid-accent);
      border-radius: 50%;
      animation: ximgSpin 650ms linear infinite;
      flex-shrink: 0;
    }
    @keyframes ximgSpin { to { transform: rotate(360deg); } }
  `;

  const xImgStates = new WeakMap();
  const xImgActiveImages = new Set();
  let xImgMutationObserver = null;
  let xImgScanTimer = null;
  let xImgListenersBound = false;

  function isEligibleXDownloadImage(img) {
    if (!isX || !xMediaDownloadEnabled) return false;
    if (!img || img.tagName !== "IMG" || !img.isConnected) return false;
    if (img.closest("#gemini-translator-root, [data-gemini-img-embed], [data-gemini-xv-embed], [data-gemini-ximg-embed]")) return false;
    if (img.closest('[data-testid="Tweet-User-Avatar"], .x-avatar')) return false;
    const vidWrap = img.closest('.aspect-video, [data-testid="videoPlayer"], [data-testid="videoComponent"]');
    if (vidWrap && vidWrap.querySelector("video")) return false;
    if (!img.closest('article[data-testid="tweet"], [role="dialog"]')) return false;
    const src = img.currentSrc || img.src || "";
    if (!/^https:\/\/pbs\.twimg\.com\/media\//i.test(src)) return false;
    const r = img.getBoundingClientRect();
    if (r.width < 110 || r.height < 110) return false;
    if (img.complete && (img.naturalWidth < 100 || img.naturalHeight < 100)) return false;
    return true;
  }

  function buildXImageDownloadUrl(src) {
    try {
      const orig = new URL(src);
      orig.searchParams.set("name", "orig");
      return { url: orig.toString(), fallbackUrl: src };
    } catch (e) {
      return { url: src, fallbackUrl: "" };
    }
  }

  function getXImageIndexInTweet(img) {
    try {
      const tweet = img.closest('article[data-testid="tweet"]');
      if (!tweet) {
        const m = (window.location.pathname || "").match(/\/photo\/(\d+)/);
        return m ? m[1] : "";
      }
      const imgs = Array.from(tweet.querySelectorAll("img")).filter((im) => {
        const s = im.currentSrc || im.src || "";
        return /^https:\/\/pbs\.twimg\.com\/media\//i.test(s);
      });
      if (imgs.length <= 1) return "";
      const idx = imgs.indexOf(img);
      return idx >= 0 ? String(idx + 1) : "";
    } catch (e) { return ""; }
  }

  function downloadXImage(img, btn) {
    if (!btn || btn.disabled) return;
    const src = img.currentSrc || img.src || "";
    if (!src) return;
    const setBtnState = (html, cls, disabled) => {
      btn.disabled = !!disabled;
      btn.classList.remove("is-done", "is-error");
      if (cls) btn.classList.add(cls);
      btn.innerHTML = html;
    };
    const resetBtn = () => setBtnState(XV_DL_ICON + '<span class="ximg-label">İndir</span>', "", false);

    setBtnState('<span class="ximg-spinner"></span><span class="ximg-label">İndiriliyor...</span>', "", true);
    const { url, fallbackUrl } = buildXImageDownloadUrl(src);
    let ext = "jpg";
    try {
      const fmt = new URL(src).searchParams.get("format");
      if (fmt && /^[a-z0-9]+$/i.test(fmt)) ext = fmt.toLowerCase();
    } catch (e) { void e; }
    const mediaMatch = src.match(/\/media\/([A-Za-z0-9_-]+)/);
    const mediaId = mediaMatch ? mediaMatch[1] : "";
    const idxSuffix = getXImageIndexInTweet(img);
    const filename = buildXMediaFilename(img, "image", mediaId, idxSuffix) + "." + ext;

    safeSendMessage({
      action: "x-download-media",
      url,
      fallbackUrl,
      filename
    }, (res) => {
      if (res && res.success) {
        setBtnState(XV_CHECK_ICON + '<span class="ximg-label">İndirildi</span>', "is-done", false);
        setTimeout(resetBtn, 1800);
      } else {
        setBtnState(XV_DL_ICON + '<span class="ximg-label">Hata</span>', "is-error", false);
        btn.title = (res && res.error) || "Görsel indirilemedi";
        setTimeout(() => {
          btn.title = "Görseli indir";
          resetBtn();
        }, 2200);
      }
    });
  }

  function syncXImageOverlayBounds(img, container, anchor) {
    syncEmbeddedAnchorBounds(img, container, anchor);
    try {
      const w = parseFloat(anchor.style.width) || img.getBoundingClientRect().width || 0;
      anchor.classList.toggle("is-compact", w > 0 && w < 210);
    } catch (e) { void e; }
  }

  function attachXImageDownloadOverlay(img) {
    if (!isEligibleXDownloadImage(img)) return;
    if (xImgStates.has(img)) {
      const prev = xImgStates.get(img);
      if (prev.anchor && prev.anchor.isConnected) {
        syncXImageOverlayBounds(img, prev.container, prev.anchor);
        return;
      }
      detachXImageDownloadOverlay(img);
    }

    const container = findImageEmbedContainer(img);
    if (!container) return;

    const anchor = document.createElement("span");
    anchor.setAttribute("data-gemini-ximg-embed", "1");
    anchor.setAttribute("data-theme", imgTheme);
    anchor.style.cssText = "position:absolute;display:block;pointer-events:none;z-index:3;overflow:hidden;margin:0;padding:0;border:0;";
    const shadow = anchor.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = X_IMG_DL_SHADOW_CSS;
    shadow.appendChild(style);

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "ximg-dl-btn";
    dlBtn.title = "Görseli indir";
    dlBtn.innerHTML = XV_DL_ICON + '<span class="ximg-label">İndir</span>';
    swallowInteractive(dlBtn);
    dlBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      downloadXImage(img, dlBtn);
    });
    shadow.appendChild(dlBtn);
    container.appendChild(anchor);
    syncXImageOverlayBounds(img, container, anchor);

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        if (!img.isConnected || !isEligibleXDownloadImage(img)) {
          detachXImageDownloadOverlay(img);
          return;
        }
        syncXImageOverlayBounds(img, container, anchor);
      });
      ro.observe(img);
      if (container !== document.body) ro.observe(container);
    }

    xImgStates.set(img, { anchor, container, shadow, ro });
    xImgActiveImages.add(img);
  }

  function detachXImageDownloadOverlay(img) {
    const st = xImgStates.get(img);
    if (st) {
      try { if (st.ro) st.ro.disconnect(); } catch (e) { void e; }
      try { if (st.anchor) st.anchor.remove(); } catch (e) { void e; }
      xImgStates.delete(img);
    }
    xImgActiveImages.delete(img);
  }

  function scanXImages() {
    if (!isX || !xMediaDownloadEnabled) return;
    xImgActiveImages.forEach((im) => {
      if (!im.isConnected || !isEligibleXDownloadImage(im)) detachXImageDownloadOverlay(im);
    });
    document.querySelectorAll('article[data-testid="tweet"] img, [role="dialog"] img').forEach((im) => {
      attachXImageDownloadOverlay(im);
    });
  }

  function scheduleXImageScan() {
    if (xImgScanTimer) return;
    xImgScanTimer = setTimeout(() => {
      xImgScanTimer = null;
      scanXImages();
    }, 100);
  }

  function onXImageLoadCapture(e) {
    if (!isX || !xMediaDownloadEnabled) return;
    const t = e && e.target;
    if (t && t.tagName === "IMG") attachXImageDownloadOverlay(t);
  }

  function onXImageResize() {
    if (!isX || !xMediaDownloadEnabled) return;
    xImgActiveImages.forEach((im) => {
      const st = xImgStates.get(im);
      if (!im.isConnected || !st) detachXImageDownloadOverlay(im);
      else syncXImageOverlayBounds(im, st.container, st.anchor);
    });
  }

  function initXImageDownloader() {
    if (!isX || !xMediaDownloadEnabled) return;
    scanXImages();
    if (!xImgListenersBound) {
      xImgListenersBound = true;
      document.addEventListener("load", onXImageLoadCapture, true);
      window.addEventListener("resize", onXImageResize, { passive: true });
    }
    if (!xImgMutationObserver && document.body) {
      xImgMutationObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          for (const n of m.addedNodes) {
            if (n.nodeType !== 1) continue;
            if (n.matches && n.matches("[data-gemini-ximg-embed]")) continue;
            if (n.tagName === "IMG" || (n.querySelector && n.querySelector("img"))) {
              scheduleXImageScan();
              return;
            }
          }
        }
      });
      xImgMutationObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  function stopXImageDownloader() {
    if (xImgMutationObserver) {
      xImgMutationObserver.disconnect();
      xImgMutationObserver = null;
    }
    if (xImgScanTimer) {
      clearTimeout(xImgScanTimer);
      xImgScanTimer = null;
    }
    if (xImgListenersBound) {
      xImgListenersBound = false;
      document.removeEventListener("load", onXImageLoadCapture, true);
      window.removeEventListener("resize", onXImageResize);
    }
    Array.from(xImgActiveImages).forEach((im) => detachXImageDownloadOverlay(im));
    document.querySelectorAll("[data-gemini-ximg-embed]").forEach((el) => el.remove());
  }

})();
