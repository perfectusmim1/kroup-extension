// CONSTANTS & DEFAULT CONFIG
// NOT: API anahtarı koda gömülmez. Her kullanıcı kendi anahtarını Ayarlar'dan girer.
const DEFAULT_API_KEY = "";
const DEFAULT_MODEL = "gemini-4-hydrogen";
const PRESET_MODELS = ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];
const LEGACY_MODELS = ["gemini-3.6-flash"];
function normalizeModelName(m) {
  const s = String(m || "").trim();
  if (!s || LEGACY_MODELS.includes(s)) return DEFAULT_MODEL;
  return s;
}
function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return "";
  const nonThought = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
  const raw = nonThought || (typeof parts[0]?.text === "string" ? parts[0].text : "");
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

// LANGUAGE CATALOG
const LANGUAGES = [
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


const LANG_NAME_BY_CODE = Object.fromEntries(LANGUAGES.map(l => [l.code, l.name]));

const AUTO_LANG_OPTION = { code: "auto", name: "Dili Algıla (Otomatik)", flag: null };

function buildFlagNode(flag) {
  if (flag) {
    const img = document.createElement("img");
    img.className = "flag-img";
    img.src = `https://flagcdn.com/w20/${flag}.png`;
    img.srcset = `https://flagcdn.com/w40/${flag}.png 2x`;
    img.alt = "";
    img.draggable = false;
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      const globe = document.createElement("span");
      globe.className = "flag-globe";
      globe.textContent = "🌐";
      img.replaceWith(globe);
    }, { once: true });
    return img;
  }
  const globe = document.createElement("span");
  globe.className = "flag-globe";
  globe.textContent = "🌐";
  return globe;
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

function buildLangOptionElement(lang) {
  const div = document.createElement("div");
  div.className = "custom-option";
  div.setAttribute("data-value", lang.code);
  div.appendChild(buildFlagNode(lang.flag));
  const text = document.createElement("span");
  text.className = "option-label";
  text.textContent = lang.name;
  div.appendChild(text);
  return div;
}

// Dil listeleri agir (~117 secenek + bayrak gorseli); popup acilisinda degil,
// ilgili dropdown ilk kez acilirken kurulur.
const LANG_SELECT_IDS = {
  "trans-source": 1, "trans-target": 1, "page-trans-target": 1, "reply-lang": 1,
  "settings-x-target-lang": 1, "settings-inline-target-lang": 1, "settings-img-target-lang": 1,
  "yt-target-lang": 1, "yt-preferred-source": 1
};
const LANG_AUTO_IDS = { "trans-source": 1, "yt-preferred-source": 1 };

function ensureLangOptions(inputId) {
  if (!LANG_SELECT_IDS[inputId]) return;
  const hiddenInput = document.getElementById(inputId);
  const container = hiddenInput?.closest(".custom-select")?.querySelector(".custom-select-options");
  if (!container || container.dataset.langBuilt) return;
  container.dataset.langBuilt = "1";
  if (LANG_AUTO_IDS[inputId]) container.appendChild(buildLangOptionElement(AUTO_LANG_OPTION));
  LANGUAGES.forEach(lang => container.appendChild(buildLangOptionElement(lang)));
  syncCustomSelectActive(hiddenInput.closest(".custom-select"));
}

function syncCustomSelectActive(select) {
  const hiddenInput = select?.querySelector("input[type='hidden']");
  if (!hiddenInput) return;
  select.querySelectorAll(".custom-option").forEach(opt => {
    opt.classList.toggle("active", opt.getAttribute("data-value") === hiddenInput.value);
  });
}

// THEME CONTROLLER (Ayarlar > Tema; seçenekler: light / dark / fresh)
const THEMES = ["light", "dark", "fresh"];
function normalizeTheme(t) { return THEMES.includes(t) ? t : "light"; }
function applyTheme(name) {
  const theme = normalizeTheme(name);
  document.documentElement.setAttribute("data-theme", theme);
  try { localStorage.setItem("popupTheme", theme); } catch (e) {}
  chrome.storage.local.set({ popupTheme: theme });
}

// TAB METADATA
const TAB_INFO = {
  corrector: { title: "Yazım Düzeltici" },
  summarizer: { title: "Özetleyici" },
  reply: { title: "Akıllı Yanıt" },
  translator: { title: "Dil Çevirmeni" },
  youtube: { title: "YouTube" },
  authenticator: { title: "Doğrulayıcı" },
  mail: { title: "Mail" },
  music: { title: "Müzik Bul" },
  sound: { title: "Ses Mikseri" },
  settings: { title: "Ayarlar" }
};

// THEME RESTORE (runs immediately, before DOMContentLoaded)
(function restoreThemeImmediately() {
  try {
    const cached = localStorage.getItem("popupTheme");
    if (THEMES.includes(cached)) {
      document.documentElement.setAttribute("data-theme", cached);
    }
  } catch (e) {}

  try {
    chrome.storage.local.get(["popupTheme"], (res) => {
      const theme = normalizeTheme(res.popupTheme);
      document.documentElement.setAttribute("data-theme", theme);
      try { localStorage.setItem("popupTheme", theme); } catch (e) {}
    });
  } catch (e) {}
})();

// INITIALIZATION (acilis hizi: yalnizca hafif baglamalar burada;
// agir paneller ilk kez acildiklarinda ensurePanelInit ile kurulur)
document.addEventListener("DOMContentLoaded", async () => {
  // Initialize Custom Selects (dil listeleri ilk acilista kurulur)
  initCustomSelects();

  // Load settings & active states
  const settings = await getSettings();
  initSettingsUI(settings);
  restoreActiveTab();
  restoreSidebarState();

  // Restore Translator Languages
  const transSourceInput = document.getElementById("trans-source");
  const transTargetInput = document.getElementById("trans-target");
  if (transSourceInput) {
    transSourceInput.value = settings.transSource;
    updateCustomSelectUI("trans-source");
    transSourceInput.addEventListener("change", (e) => {
      chrome.storage.local.set({ transSource: e.target.value });
    });
  }
  if (transTargetInput) {
    transTargetInput.value = settings.transTarget;
    updateCustomSelectUI("trans-target");
    transTargetInput.addEventListener("change", (e) => {
      chrome.storage.local.set({ transTarget: e.target.value });
    });
  }

  // Restore Page Translator Target Language (sağ tık menüsü de bunu kullanır)
  const pageTransTargetInput = document.getElementById("page-trans-target");
  if (pageTransTargetInput) {
    chrome.storage.local.get(["pageTransTarget"], (res) => {
      if (res.pageTransTarget) {
        pageTransTargetInput.value = res.pageTransTarget;
        updateCustomSelectUI("page-trans-target");
      }
    });
    pageTransTargetInput.addEventListener("change", (e) => {
      chrome.storage.local.set({ pageTransTarget: e.target.value });
    });
  }

  // Bind Sidebar Events
  document.getElementById("sidebar-toggle").addEventListener("click", toggleSidebar);

  const navItems = document.querySelectorAll(".nav-item");
  navItems.forEach(item => {
    item.addEventListener("click", () => {
      switchTab(item.getAttribute("data-tab"));
    });
  });

  // Bind Character Counters
  setupCharCounters();

  // Bind Clear Button Handlers
  setupClearHandlers();

  // Bind Copy Handlers
  setupCopyHandlers();

  // Bind Features Action Handlers
  setupFeatureActions();

  // Bind Settings Form Actions
  setupSettingsActions();

  // Bind Backup Actions
  setupBackupActions();
});

// Agir paneller tembel kurulur: sekmeye ilk giriste bir kez calisir
const PANEL_INITTED = {};
function ensurePanelInit(tabId) {
  if (PANEL_INITTED[tabId]) {
    if (tabId === "sound" && typeof renderSoundList === "function") renderSoundList();
    if (tabId === "authenticator" && typeof refreshTotpActiveSite === "function") refreshTotpActiveSite();
    if (tabId === "mail" && typeof refreshMailPanel === "function") refreshMailPanel(false);
    return;
  }
  PANEL_INITTED[tabId] = true;
  if (tabId === "translator") setupPageTranslatorActions();
  else if (tabId === "youtube") setupYouTubePanel();
  else if (tabId === "authenticator") setupAuthenticator();
  else if (tabId === "mail") setupMailPanel();
  else if (tabId === "music") setupMusicPanel();
  else if (tabId === "sound") {
    setupSoundPanel();
    if (typeof renderSoundList === "function") renderSoundList();
  }
}

// STORAGE UTILITIES
function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["apiKey", "modelName", "modelMode", "popupTheme", "selectionTranslationEnabled", "selectionSearchEnabled", "visualMenuEnabled", "imageTranslateBtnPos", "imageTranslateTargetLang", "searchMode", "selectionTranslateMode", "inlineTargetLang", "xTranslationEnabled", "xVideoTranslateEnabled", "xAutoTranslateEnabled", "xCacheEnabled", "xAdBlockEnabled", "xMediaDownloadEnabled", "xTargetLang", "piDisablerEnabled", "thinkingLevel", "geminiSpeedupEnabled", "geminiHideNotebooksEnabled", "geminiHideUpgradeEnabled", "useMultiKeys", "geminiApiKeys", "transSource", "transTarget", "separateTranslationEngine", "translationProvider", "deeplApiKey"], (result) => {
      resolve({
        separateTranslationEngine: !!result.separateTranslationEngine,
        translationProvider: (result.translationProvider === "deepl" || result.translationProvider === "google") ? result.translationProvider : "google",
        deeplApiKey: String(result.deeplApiKey || ""),
        apiKey: result.apiKey || DEFAULT_API_KEY,
        modelName: normalizeModelName(result.modelName),
        modelMode: result.modelMode || "",
        popupTheme: normalizeTheme(result.popupTheme),
        selectionTranslationEnabled: result.selectionTranslationEnabled !== false,
        selectionSearchEnabled: result.selectionSearchEnabled !== false,
        visualMenuEnabled: !!result.visualMenuEnabled,
        imageTranslateBtnPos: (result.imageTranslateBtnPos === "left" || result.imageTranslateBtnPos === "hidden") ? result.imageTranslateBtnPos : "right",
        imageTranslateTargetLang: result.imageTranslateTargetLang || "tr",
        searchMode: result.searchMode || "tab",
        selectionTranslateMode: result.selectionTranslateMode || "bubble",
        inlineTargetLang: result.inlineTargetLang || "tr",
        xTranslationEnabled: result.xTranslationEnabled !== false,
        xVideoTranslateEnabled: result.xVideoTranslateEnabled !== false,
        xAutoTranslateEnabled: !!result.xAutoTranslateEnabled,
        xCacheEnabled: result.xCacheEnabled !== false,
        xAdBlockEnabled: result.xAdBlockEnabled !== false,
        xMediaDownloadEnabled: result.xMediaDownloadEnabled !== false,
        xTargetLang: result.xTargetLang || "tr",
        piDisablerEnabled: result.piDisablerEnabled !== false,
        thinkingLevel: result.thinkingLevel || "MINIMAL",
        geminiSpeedupEnabled: result.geminiSpeedupEnabled !== false,
        geminiHideNotebooksEnabled: result.geminiHideNotebooksEnabled !== false,
        geminiHideUpgradeEnabled: result.geminiHideUpgradeEnabled !== false,
        useMultiKeys: !!result.useMultiKeys,
        geminiApiKeys: result.geminiApiKeys || "",
        transSource: result.transSource || "auto",
        transTarget: result.transTarget || "tr"
      });
    });
  });
}

function saveSettings(patch) {
  return new Promise((resolve) => {
    chrome.storage.local.set(patch, () => {
      resolve();
    });
  });
}

// SIDEBAR COLLAPSE/EXPAND LOGIC
function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  sidebar.classList.toggle("collapsed");
  const isCollapsed = sidebar.classList.contains("collapsed");
  chrome.storage.local.set({ sidebarCollapsed: isCollapsed });
}

async function restoreSidebarState() {
  chrome.storage.local.get("sidebarCollapsed", (result) => {
    const sidebar = document.getElementById("sidebar");
    if (result.sidebarCollapsed) {
      sidebar.classList.add("collapsed");
    } else {
      sidebar.classList.remove("collapsed");
    }
  });
}

// TAB ROUTING LOGIC
function switchTab(tabId) {
  // Update nav buttons active classes
  document.querySelectorAll(".nav-item").forEach(item => {
    if (item.getAttribute("data-tab") === tabId) {
      item.classList.add("active");
    } else {
      item.classList.remove("active");
    }
  });

  // Update visible panels
  document.querySelectorAll(".panel").forEach(panel => {
    if (panel.id === `panel-${tabId}`) {
      panel.classList.add("active");
    } else {
      panel.classList.remove("active");
    }
  });

  // Update header content
  const tabMeta = TAB_INFO[tabId];
  if (tabMeta) {
    const titleEl = document.getElementById("active-tab-title");
    titleEl.style.opacity = 0;
    setTimeout(() => {
      titleEl.textContent = tabMeta.title;
      titleEl.style.opacity = 1;
    }, 120);
  }

  // Save current active tab
  chrome.storage.local.set({ activeTab: tabId });

  // Sekmeye girince paneli tembel kur (ilk acilista agir isler calisir)
  ensurePanelInit(tabId);
}

async function restoreActiveTab() {
  chrome.storage.local.get("activeTab", (result) => {
    let tab = result.activeTab || "corrector";
    // Kaldirilan sekmeye kayitli kalmissa varsayilana dus
    if (!document.querySelector(`.nav-item[data-tab="${tab}"]`)) tab = "corrector";
    switchTab(tab);
  });
}

// COUNTERS & INPUTS
function setupCharCounters() {
  const countPairs = [
    { inputId: "corrector-input", counterId: "corrector-counter" },
    { inputId: "summarizer-input", counterId: "summarizer-counter" },
    { inputId: "reply-input", counterId: "reply-counter" },
    { inputId: "reply-stance-input", counterId: "reply-stance-counter" },
    { inputId: "translator-input", counterId: "translator-counter" }
  ];

  countPairs.forEach(pair => {
    const input = document.getElementById(pair.inputId);
    const counter = document.getElementById(pair.counterId);
    if (input && counter) {
      const updateCounter = () => {
        counter.textContent = input.value.length;
      };
      input.addEventListener("input", updateCounter);
      updateCounter(); // init
    }
  });
}

function setupClearHandlers() {
  const clears = [
    { btnId: "corrector-clear", inputId: "corrector-input", cardId: "corrector-result-card", counterId: "corrector-counter" },
    { btnId: "summarizer-clear", inputId: "summarizer-input", cardId: "summarizer-result-card", counterId: "summarizer-counter" },
    { btnId: "reply-clear", inputId: "reply-input", cardId: "reply-result-card", counterId: "reply-counter", extraInputId: "reply-stance-input", extraCounterId: "reply-stance-counter" },
    { btnId: "translator-clear", inputId: "translator-input", cardId: "translator-result-card", counterId: "translator-counter" }
  ];

  clears.forEach(item => {
    const btn = document.getElementById(item.btnId);
    const input = document.getElementById(item.inputId);
    const card = document.getElementById(item.cardId);
    const counter = document.getElementById(item.counterId);

    if (btn && input) {
      btn.addEventListener("click", () => {
        input.value = "";
        if (counter) counter.textContent = "0";
        if (item.extraInputId) {
          const extra = document.getElementById(item.extraInputId);
          if (extra) extra.value = "";
          const extraCounter = item.extraCounterId ? document.getElementById(item.extraCounterId) : null;
          if (extraCounter) extraCounter.textContent = "0";
        }
        if (card) card.hidden = true;
        input.focus();
      });
    }
  });
}

// COPY CLIPBOARD IMPLEMENTATION
function copyToClipboard(text) {
  // Primary: use textarea + execCommand (most reliable in extension popups)
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    const success = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (success) return Promise.resolve();
  } catch (e) {
    document.body.removeChild(textarea);
  }
  // Fallback: try navigator.clipboard API
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text);
  }
  return Promise.reject(new Error("Kopyalama başarısız oldu."));
}

function setupCopyHandlers() {
  const copies = [
    { btnId: "corrector-copy", textId: "corrector-output" },
    { btnId: "summarizer-copy", textId: "summarizer-output" },
    { btnId: "reply-copy", textId: "reply-output" },
    { btnId: "translator-copy", textId: "translator-output" }
  ];

  copies.forEach(item => {
    const btn = document.getElementById(item.btnId);
    if (btn) {
      btn.addEventListener("click", () => {
        const textContent = document.getElementById(item.textId).innerText;
        if (!textContent) return;

        copyToClipboard(textContent).then(() => {
          // Swap button UI state
          const originalHTML = btn.innerHTML;
          btn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="copy-icon">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span style="color: #10b981;">Kopyalandı!</span>
          `;

          setTimeout(() => {
            btn.innerHTML = originalHTML;
          }, 1500);
        }).catch(err => {
          console.error("Clipboard copy failed:", err);
        });
      });
    }
  });
}

// GEMINI API UTILITIES
// Lite modeller thinkingConfig'i 400 ile reddedebilir; o durumda aynı key
// üzerinden thinking'siz varyantla bir kez daha dene.
function geminiRequestVariants(requestBody) {
  const variants = [requestBody];
  const tc = requestBody.generationConfig && requestBody.generationConfig.thinkingConfig;
  if (tc) {
    if (String(tc.thinkingLevel || "").toUpperCase() === "XHIGH") {
      const highCopy = JSON.parse(JSON.stringify(requestBody));
      highCopy.generationConfig.thinkingConfig.thinkingLevel = "HIGH";
      variants.push(highCopy);
    }
    const plain = JSON.parse(JSON.stringify(requestBody));
    delete plain.generationConfig.thinkingConfig;
    variants.push(plain);
  }
  return variants;
}

function geminiThinkingRejected(error) {
  if (!error) return false;
  if (error.status === 400) return true;
  return /thinking/i.test(error.message || "");
}

async function postGeminiBody(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const err = new Error(errData.error?.message || `HTTP Hata: ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return response.json();
}

async function callGeminiAPI(prompt, systemInstruction = null) {
  const settings = await getSettings();
  const modelName = settings.modelName;
  const thinkingLevel = settings.thinkingLevel || "MINIMAL";

  let apiKeys = [];
  if (settings.useMultiKeys) {
    apiKeys = settings.geminiApiKeys.split("\n").map(k => k.trim()).filter(k => k !== "");
  } else {
    apiKeys = settings.apiKey && settings.apiKey.trim() ? [settings.apiKey.trim()] : [];
  }

  if (apiKeys.length === 0) {
    throw new Error("Lütfen ayarlardan bir API anahtarı tanımlayın.");
  }

  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: prompt
          }
        ]
      }
    ]
  };

  if (systemInstruction) {
    requestBody.systemInstruction = {
      parts: [
        {
          text: systemInstruction
        }
      ]
    };
  }

  // Adjust temperature for more precise grammar corrections/translations
  requestBody.generationConfig = {
    temperature: 0.2,
    maxOutputTokens: 32768
  };

  if (thinkingLevel !== "NONE") {
    requestBody.generationConfig.thinkingConfig = {
      thinkingLevel: thinkingLevel
    };
  }

  let lastError = null;
  const bodies = geminiRequestVariants(requestBody);
  for (let i = 0; i < apiKeys.length; i++) {
    const apiKey = apiKeys[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${apiKey}`;

    let keyFailed = false;
    for (let v = 0; v < bodies.length; v++) {
      try {
        const data = await postGeminiBody(url, bodies[v]);
        const candidateText = extractGeminiText(data);

        if (!candidateText) {
          throw new Error("Yapay zekadan boş bir yanıt döndü.");
        }

        return candidateText;
      } catch (error) {
        if (v < bodies.length - 1 && geminiThinkingRejected(error)) {
          console.log("Model thinking desteklemiyor, thinking olmadan tekrar deneniyor...");
          continue;
        }
        lastError = error;
        keyFailed = true;
        break;
      }
    }
    if (keyFailed) {
      console.log("Anahtar " + (i + 1) + " hata aldı, sonraki deneniyor...");
    }
  }

  if (lastError && (lastError.message === "Failed to fetch" || lastError.message.includes("Failed to fetch"))) {
    throw new Error("Failed to fetch. Bu hata genellikle modelin yoğun/overloaded olması (503 Service Unavailable), rate-limit aşımı veya geçersiz API anahtarı sebebiyle Google sunucularının bağlantıyı kesmesinden kaynaklanır. Lütfen API anahtarlarınızı kontrol edin veya Ayarlar'dan gemini-3.5-flash-lite modelini seçin.");
  }

  throw lastError || new Error("Tüm API anahtarları başarısız oldu.");
}

// SKELETON LOADER CONTROLS
function showSkeletonLoader(cardId, outputId, btnId) {
  const card = document.getElementById(cardId);
  const output = document.getElementById(outputId);
  const btn = document.getElementById(btnId);
  const spinner = btn.querySelector(".loader-spinner");

  // Show card & render shimmer lines
  card.hidden = false;
  output.innerHTML = `
    <div class="shimmer-text">
      <div class="shimmer-line w-90"></div>
      <div class="shimmer-line w-80"></div>
      <div class="shimmer-line w-70"></div>
    </div>
  `;

  // Disable action button & show spinner
  btn.disabled = true;
  if (spinner) spinner.hidden = false;
}

function hideSkeletonLoader(btnId) {
  const btn = document.getElementById(btnId);
  const spinner = btn.querySelector(".loader-spinner");

  btn.disabled = false;
  if (spinner) spinner.hidden = true;
}

function displayError(outputId, errorMsg) {
  const output = document.getElementById(outputId);
  output.innerHTML = `
    <div style="color: #dc2626; font-weight: 500; display: flex; align-items: center; gap: 8px;">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
      Bir Hata Oluştu:
    </div>
    <div style="opacity: 0.75; font-size: 12px; margin-top: 4px;">${errorMsg}</div>
  `;
}

// FEATURE HANDLERS
function setupFeatureActions() {

  // 1. Yazım Düzeltici (TDK Corrector)
  const correctorBtn = document.getElementById("corrector-btn");
  correctorBtn.addEventListener("click", async () => {
    const input = document.getElementById("corrector-input").value.trim();
    if (!input) return;

    showSkeletonLoader("corrector-result-card", "corrector-output", "corrector-btn");

    const systemPrompt = "Sen hızlı bir Türkçe dil editörüsün. Metni TDK kurallarına göre düzelt. Özgün anlamı koru. Noktalı virgül (;) kullanma, gerekirse cümleleri nokta ile böl. Sadece düzeltilen metnin kendisini ver, açıklama/not ekleme.";

    try {
      const result = await callGeminiAPI(input, systemPrompt);
      document.getElementById("corrector-output").textContent = result;
    } catch (err) {
      displayError("corrector-output", err.message);
    } finally {
      hideSkeletonLoader("corrector-btn");
    }
  });

  // 2. Özetleyici
  const summarizerBtn = document.getElementById("summarizer-btn");
  summarizerBtn.addEventListener("click", async () => {
    const input = document.getElementById("summarizer-input").value.trim();
    if (!input) return;

    showSkeletonLoader("summarizer-result-card", "summarizer-output", "summarizer-btn");

    const length = document.getElementById("summarizer-length").value;
    const format = document.getElementById("summarizer-format").value;

    let lengthInstruction = "orta uzunlukta (yaklaşık 2-3 paragraf)";
    if (length === "short") lengthInstruction = "kısa ve öz (tek paragraf)";
    if (length === "long") lengthInstruction = "detaylı ve kapsamlı bir analiz sunarak";

    let formatInstruction = "maddeler halinde (bullet points)";
    if (format === "paragraph") formatInstruction = "düz metin paragrafları şeklinde";

    const systemPrompt = `Metni anlamını koruyarak özetle. Uzunluk: ${lengthInstruction}. Format: ${formatInstruction}. Sadece özet metnini döndür. Giriş, başlık veya açıklama/not ekleme.`;

    try {
      const result = await callGeminiAPI(input, systemPrompt);
      document.getElementById("summarizer-output").textContent = result;
    } catch (err) {
      displayError("summarizer-output", err.message);
    } finally {
      hideSkeletonLoader("summarizer-btn");
    }
  });

  // 3. Akıllı Yanıt (Smart Reply)
  const replyBtn = document.getElementById("reply-btn");
  replyBtn.addEventListener("click", async () => {
    const input = document.getElementById("reply-input").value.trim();
    if (!input) return;

    showSkeletonLoader("reply-result-card", "reply-output", "reply-btn");

    const tone = document.getElementById("reply-tone").value;
    const lang = document.getElementById("reply-lang").value;
    const stanceEl = document.getElementById("reply-stance-input");
    const stance = stanceEl ? stanceEl.value.trim() : "";

    let toneText = "resmi, nazik ve profesyonel";
    if (tone === "casual") toneText = "samimi, arkadaşça ve içten";
    if (tone === "persuasive") toneText = "ikna edici, etkileyici ve iddialı";
    if (tone === "polite-short") toneText = "kibar, kısa, net ve öz";

    const langText = LANG_NAME_BY_CODE[lang] || "Türkçe";

    let systemPrompt = `İletiye uygun bir yanıt taslağı oluştur. Dil: ${langText}. Ton: ${toneText}. Asla kullanıcıya hitap etme, kullanıcının görüşünü değerlendirme; yanıt doğrudan karşı tarafa yazılmış olsun. Sadece yanıt metnini döndür. Giriş veya not ekleme.`;
    if (stance) {
      systemPrompt += ` Yanıt bu pozisyonu savunsun: "${stance}".`;
    }

    try {
      const result = await callGeminiAPI(input, systemPrompt);
      document.getElementById("reply-output").textContent = result;
    } catch (err) {
      displayError("reply-output", err.message);
    } finally {
      hideSkeletonLoader("reply-btn");
    }
  });

  // 4. Dil Çevirmeni (Translator)
  const translatorBtn = document.getElementById("translator-btn");
  translatorBtn.addEventListener("click", async () => {
    const input = document.getElementById("translator-input").value.trim();
    if (!input) return;

    showSkeletonLoader("translator-result-card", "translator-output", "translator-btn");

    const src = document.getElementById("trans-source").value;
    const target = document.getElementById("trans-target").value;

    const srcLabel = src === "auto" ? "Otomatik Algılanan" : (LANG_NAME_BY_CODE[src] || src);
    const targetLabel = LANG_NAME_BY_CODE[target] || target;

    const systemPrompt = `Sen uzman ve son derece doğal bir çevirmensin. Metni ${srcLabel} dilinden ${targetLabel} diline çevir.
ÇEVİRİ İLKELERİ:
- Tıpkı o dili anadili olarak konuşan bir insanın günlük yaşamda (mesajlaşırken veya konuşurken) kullanacağı gibi son derece doğal, rahat ve akıcı çevir.
- Yapay, kasıntı, aşırı resmi veya robotik bir dil KULLANMA.
- Doğallık katan genel kısaltmaları (örneğin "idk", "gonna", "wanna", "btw" vb.) yeri geldiğinde doğal bir şekilde rahatça kullan; fakat her kelimeyi zorla kısaltma.
- Orijinal cümlenin duygu, ima, bağlam ve ANLAMINI %100 koru.
- Sadece çeviri sonucunu döndür. Ek bilgi, açıklama, başlık veya not ekleme.`;

    try {
      const curSettings = await getSettings();
      let result;
      if (curSettings.separateTranslationEngine && (curSettings.translationProvider === "google" || curSettings.translationProvider === "deepl")) {
        result = await new Promise((resolve, reject) => {
          chrome.runtime.sendMessage({ action: "translate", text: input, sourceLang: src, targetLang: target }, (res) => {
            if (chrome.runtime.lastError) { reject(new Error(chrome.runtime.lastError.message)); return; }
            if (res && res.success) resolve(res.translation);
            else reject(new Error((res && res.error) || "Çeviri başarısız oldu."));
          });
        });
      } else {
        result = await callGeminiAPI(input, systemPrompt);
      }
      document.getElementById("translator-output").textContent = result;
    } catch (err) {
      displayError("translator-output", err.message);
    } finally {
      hideSkeletonLoader("translator-btn");
    }
  });

  // Swap language button logic
  const swapBtn = document.getElementById("trans-swap");
  swapBtn.addEventListener("click", () => {
    const srcInput = document.getElementById("trans-source");
    const targetInput = document.getElementById("trans-target");

    const srcVal = srcInput.value;
    const targetVal = targetInput.value;

    // We can only swap if the source language is not 'auto'
    if (srcVal !== "auto") {
      srcInput.value = targetVal;
      targetInput.value = srcVal;
    } else {
      // If auto is selected as source, swap auto to target language and make source target language
      srcInput.value = targetVal;
      targetInput.value = "en"; // default fallback for target
    }

    // Synchronize UI triggers
    updateCustomSelectUI("trans-source");
    updateCustomSelectUI("trans-target");

    // Save values to local storage
    chrome.storage.local.set({
      transSource: srcInput.value,
      transTarget: targetInput.value
    });
  });
}

// AYARLAR (SETTINGS) HANDLERS
function initSettingsUI(settings) {
  document.getElementById("settings-api-key").value = settings.apiKey;
  const themeInput = document.getElementById("settings-theme");
  if (themeInput) {
    themeInput.value = normalizeTheme(settings.popupTheme);
    updateCustomSelectUI("settings-theme");
    if (!themeInput.dataset.previewWired) {
      themeInput.dataset.previewWired = "1";
      themeInput.addEventListener("change", (e) => {
        document.documentElement.setAttribute("data-theme", normalizeTheme(e.target.value));
      });
    }
  }
  const modelSelectInput = document.getElementById("settings-model-name");
  const customModelGroup = document.getElementById("settings-custom-model-group");
  const customModelInput = document.getElementById("settings-custom-model");
  const isCustomModel = settings.modelMode === "custom" || !PRESET_MODELS.includes(settings.modelName);
  if (modelSelectInput) {
    modelSelectInput.value = isCustomModel ? "__custom__" : settings.modelName;
    updateCustomSelectUI("settings-model-name");
    if (customModelGroup) customModelGroup.hidden = !isCustomModel;
    if (customModelInput) customModelInput.value = isCustomModel ? settings.modelName : "";
    if (!modelSelectInput.dataset.customWired) {
      modelSelectInput.dataset.customWired = "1";
      modelSelectInput.addEventListener("change", (e) => {
        const show = e.target.value === "__custom__";
        if (customModelGroup) customModelGroup.hidden = !show;
        if (show && customModelInput) customModelInput.focus();
      });
    }
  }

  const thinkingLevelInput = document.getElementById("settings-thinking-level");
  if (thinkingLevelInput) {
    thinkingLevelInput.value = settings.thinkingLevel || "MINIMAL";
    updateCustomSelectUI("settings-thinking-level");
  }

  const imgBtnPosInput = document.getElementById("settings-img-btn-pos");
  if (imgBtnPosInput) {
    imgBtnPosInput.value = settings.imageTranslateBtnPos || "right";
    updateCustomSelectUI("settings-img-btn-pos");
  }
  const imgTargetLangInput = document.getElementById("settings-img-target-lang");
  if (imgTargetLangInput) {
    imgTargetLangInput.value = settings.imageTranslateTargetLang || "tr";
    updateCustomSelectUI("settings-img-target-lang");
  }

  // Çeviri Motoru (İşi İkiye Böl: Google Translate / DeepL vs Gemini AI)
  const sepTransChk = document.getElementById("settings-separate-translate");
  const transEngGroup = document.getElementById("settings-trans-engine-group");
  const transProvInput = document.getElementById("settings-translation-provider");
  const deeplKeyGroup = document.getElementById("settings-deepl-key-group");
  const deeplKeyInput = document.getElementById("settings-deepl-api-key");
  const syncTransEngineVisibility = () => {
    const isSep = !!(sepTransChk && sepTransChk.checked);
    if (transEngGroup) transEngGroup.hidden = !isSep;
    const prov = transProvInput ? transProvInput.value : "google";
    if (deeplKeyGroup) deeplKeyGroup.hidden = !(isSep && prov === "deepl");
  };
  if (sepTransChk) {
    sepTransChk.checked = !!settings.separateTranslationEngine;
    if (!sepTransChk.dataset.wired) {
      sepTransChk.dataset.wired = "1";
      sepTransChk.addEventListener("change", syncTransEngineVisibility);
    }
  }
  if (transProvInput) {
    transProvInput.value = settings.translationProvider || "google";
    updateCustomSelectUI("settings-translation-provider");
    if (!transProvInput.dataset.wired) {
      transProvInput.dataset.wired = "1";
      transProvInput.addEventListener("change", syncTransEngineVisibility);
    }
  }
  if (deeplKeyInput) {
    deeplKeyInput.value = settings.deeplApiKey || "";
  }
  const toggleDeeplBtn = document.getElementById("toggle-deepl-key-vis");
  if (toggleDeeplBtn && deeplKeyInput && !toggleDeeplBtn.dataset.wired) {
    toggleDeeplBtn.dataset.wired = "1";
    toggleDeeplBtn.addEventListener("click", () => {
      deeplKeyInput.type = deeplKeyInput.type === "password" ? "text" : "password";
    });
  }
  syncTransEngineVisibility();

  document.getElementById("settings-selection-translate").checked = settings.selectionTranslationEnabled;
  document.getElementById("settings-selection-search").checked = settings.selectionSearchEnabled;
  document.getElementById("settings-visual-menu").checked = !!settings.visualMenuEnabled;
  const visualShortcutDesc = document.getElementById("visual-shortcut-desc");
  if (visualShortcutDesc) {
    // Chrome, komut kisayollarinin ayarlardan degistirilmesine izin vermez;
    // sadece mevcut degeri gosterip yonlendiriyoruz.
    try {
      chrome.commands.getAll((cmds) => {
        const c = (cmds || []).find((x) => x.name === "visual-translate");
        visualShortcutDesc.textContent = "Mevcut: " + ((c && c.shortcut) ? c.shortcut : "atanmamış");
      });
    } catch (e) {
      visualShortcutDesc.textContent = "Mevcut kısayol okunamadı.";
    }
  }
  const visualShortcutBtn = document.getElementById("visual-shortcut-btn");
  if (visualShortcutBtn) {
    visualShortcutBtn.addEventListener("click", () => {
      chrome.tabs.create({ url: "chrome://extensions/shortcuts" }, () => {
        void chrome.runtime.lastError;
      });
    });
  }
  document.getElementById("settings-search-mode").value = settings.searchMode;
  updateCustomSelectUI("settings-search-mode");
  document.getElementById("settings-select-translate-mode").value = settings.selectionTranslateMode;
  updateCustomSelectUI("settings-select-translate-mode");

  const inlineLangGroup = document.getElementById("inline-target-lang-group");
  const inlineLangInput = document.getElementById("settings-inline-target-lang");
  inlineLangInput.value = settings.inlineTargetLang || "tr";
  updateCustomSelectUI("settings-inline-target-lang");
  inlineLangGroup.hidden = settings.selectionTranslateMode !== "inline";
  document.getElementById("settings-select-translate-mode").addEventListener("change", (e) => {
    inlineLangGroup.hidden = e.target.value !== "inline";
  });

  document.getElementById("settings-x-translate").checked = settings.xTranslationEnabled;
  const xAdBlockEl = document.getElementById("settings-x-adblock");
  if (xAdBlockEl) xAdBlockEl.checked = settings.xAdBlockEnabled !== false;
  const xMediaDlEl = document.getElementById("settings-x-media-download");
  if (xMediaDlEl) xMediaDlEl.checked = settings.xMediaDownloadEnabled !== false;
  const xVidEl = document.getElementById("settings-x-video-translate");
  if (xVidEl) xVidEl.checked = settings.xVideoTranslateEnabled !== false;
  document.getElementById("settings-x-auto-translate").checked = settings.xAutoTranslateEnabled;
  document.getElementById("settings-x-cache").checked = settings.xCacheEnabled;
  
  const xTargetLangInput = document.getElementById("settings-x-target-lang");
  if (xTargetLangInput) {
    xTargetLangInput.value = settings.xTargetLang || "tr";
    updateCustomSelectUI("settings-x-target-lang");
  }

  document.getElementById("settings-pi-disabler").checked = settings.piDisablerEnabled;
  document.getElementById("settings-gemini-speedup").checked = settings.geminiSpeedupEnabled;
  document.getElementById("settings-gemini-hide-notebooks").checked = settings.geminiHideNotebooksEnabled;
  document.getElementById("settings-gemini-hide-upgrade").checked = settings.geminiHideUpgradeEnabled;

  // Set multi-key settings
  const useMultiKeysInput = document.getElementById("settings-use-multi-keys");
  const multiKeyTextarea = document.getElementById("settings-multi-api-keys");
  
  useMultiKeysInput.checked = settings.useMultiKeys;
  multiKeyTextarea.value = settings.geminiApiKeys;

  const toggleMultiKeysView = (useMulti) => {
    const singleContainer = document.getElementById("single-key-container");
    const multiContainer = document.getElementById("multi-key-container");
    if (useMulti) {
      singleContainer.hidden = true;
      multiContainer.hidden = false;
    } else {
      singleContainer.hidden = false;
      multiContainer.hidden = true;
    }
  };

  useMultiKeysInput.addEventListener("change", (e) => {
    toggleMultiKeysView(e.target.checked);
  });

  // Run immediately to set initial visibility
  toggleMultiKeysView(settings.useMultiKeys);

  // Key counter function
  const updateKeysCount = () => {
    const text = multiKeyTextarea.value;
    const keys = text.split("\n").map(k => k.trim()).filter(k => k !== "");
    document.getElementById("multi-keys-count-label").textContent = `${keys.length} anahtar`;
  };
  multiKeyTextarea.addEventListener("input", updateKeysCount);
  updateKeysCount();

  // Toggle API key visibility
  const toggleBtn = document.getElementById("toggle-api-key-vis");
  const apiKeyInput = document.getElementById("settings-api-key");

  toggleBtn.addEventListener("click", () => {
    if (apiKeyInput.type === "password") {
      apiKeyInput.type = "text";
      toggleBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="eye-icon">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
          <line x1="1" y1="1" x2="23" y2="23"></line>
        </svg>
      `;
    } else {
      apiKeyInput.type = "password";
      toggleBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="eye-icon">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      `;
    }
  });

  // Toggle multi API keys visibility
  const toggleMultiKeyBtn = document.getElementById("toggle-multi-key-vis");
  toggleMultiKeyBtn.addEventListener("click", () => {
    if (multiKeyTextarea.style.webkitTextSecurity === "none") {
      multiKeyTextarea.style.webkitTextSecurity = "disc";
      toggleMultiKeyBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="eye-icon">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      `;
    } else {
      multiKeyTextarea.style.webkitTextSecurity = "none";
      toggleMultiKeyBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="eye-icon">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
          <line x1="1" y1="1" x2="23" y2="23"></line>
        </svg>
      `;
    }
  });
}

function setupBackupActions() {
  const exportBtn = document.getElementById("settings-backup-export");
  const importBtn = document.getElementById("settings-backup-import");
  const fileInput = document.getElementById("settings-backup-file");
  const statusBox = document.getElementById("settings-status");
  if (!exportBtn || !importBtn || !fileInput) return;
  const showStatus = (msg, ok) => {
    if (!statusBox) return;
    statusBox.textContent = msg;
    statusBox.className = "settings-status-box " + (ok ? "status-success" : "status-info");
    statusBox.hidden = false;
    setTimeout(() => { statusBox.hidden = true; }, 3000);
  };
  exportBtn.addEventListener("click", () => {
    chrome.storage.local.get(null, (data) => {
      const payload = { app: "gemini-smart-toolkit", version: 1, exportedAt: new Date().toISOString(), data: data || {} };
      const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const d = new Date();
      const stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      a.href = url;
      a.download = "gemini-toolkit-yedek-" + stamp + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showStatus("Yedek dosyası indirildi.", true);
    });
  });
  importBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const f = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const data = parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data) ? parsed.data : parsed)
          : null;
        if (!data || Object.keys(data).length === 0) throw new Error("empty");
        chrome.storage.local.set(data, () => {
          showStatus("Yedek yüklendi, yenileniyor...", true);
          setTimeout(() => location.reload(), 600);
        });
      } catch (e) {
        showStatus("Geçersiz yedek dosyası.", false);
      }
    };
    reader.readAsText(f);
  });
}

function setupSettingsActions() {
  const saveBtn = document.getElementById("settings-save");
  const resetBtn = document.getElementById("settings-reset");
  const statusBox = document.getElementById("settings-status");

  saveBtn.addEventListener("click", async () => {
    // Anında geri bildirim: kayıt bitmeden çubuğu hemen gizle
    try { lastSavedSnapshot = captureSnapshot(); } catch (e) {}
    const floatingBarEarly = document.getElementById("settings-floating-bar");
    if (floatingBarEarly) floatingBarEarly.hidden = true;

    const key = document.getElementById("settings-api-key").value.trim();
    const useMultiKeys = document.getElementById("settings-use-multi-keys").checked;
    const geminiApiKeys = document.getElementById("settings-multi-api-keys").value;
    const modelSelectVal = document.getElementById("settings-model-name").value.trim();
    const modelMode = modelSelectVal === "__custom__" ? "custom" : "preset";
    const model = modelMode === "custom"
      ? (document.getElementById("settings-custom-model")?.value || "").trim()
      : modelSelectVal;
    const theme = normalizeTheme(document.getElementById("settings-theme").value);
    const thinkingLevel = document.getElementById("settings-thinking-level").value;
    const imageTranslateBtnPos = document.getElementById("settings-img-btn-pos")?.value || "right";
    const imageTranslateTargetLang = document.getElementById("settings-img-target-lang")?.value || "tr";
    const separateTranslationEngine = !!document.getElementById("settings-separate-translate")?.checked;
    const translationProvider = document.getElementById("settings-translation-provider")?.value || "google";
    const deeplApiKey = (document.getElementById("settings-deepl-api-key")?.value || "").trim();
    const selectionTranslationEnabled = document.getElementById("settings-selection-translate").checked;
    const selectionSearchEnabled = document.getElementById("settings-selection-search").checked;
    const visualMenuEnabled = document.getElementById("settings-visual-menu").checked;
    const searchMode = document.getElementById("settings-search-mode").value;
    const selectionTranslateMode = document.getElementById("settings-select-translate-mode").value;
    const inlineTargetLang = document.getElementById("settings-inline-target-lang").value;
    const xTranslationEnabled = document.getElementById("settings-x-translate").checked;
    const xAdBlockEnabled = document.getElementById("settings-x-adblock") ? document.getElementById("settings-x-adblock").checked : true;
    const xMediaDownloadEnabled = document.getElementById("settings-x-media-download") ? document.getElementById("settings-x-media-download").checked : true;
    const xVideoTranslateEnabled = document.getElementById("settings-x-video-translate") ? document.getElementById("settings-x-video-translate").checked : true;
    const xAutoTranslateEnabled = document.getElementById("settings-x-auto-translate").checked;
    const xCacheEnabled = document.getElementById("settings-x-cache").checked;
    const xTargetLang = document.getElementById("settings-x-target-lang").value;
    const piDisablerEnabled = document.getElementById("settings-pi-disabler").checked;
    const geminiSpeedupEnabled = document.getElementById("settings-gemini-speedup").checked;
    const geminiHideNotebooksEnabled = document.getElementById("settings-gemini-hide-notebooks").checked;
    const geminiHideUpgradeEnabled = document.getElementById("settings-gemini-hide-upgrade").checked;

    if (!model) {
      alert("Lütfen model alanını boş bırakmayınız.");
      return;
    }

    if (separateTranslationEngine && translationProvider === "deepl" && !deeplApiKey) {
      alert("DeepL seçiliyken lütfen DeepL API anahtarını giriniz.");
      return;
    }

    if (!separateTranslationEngine) {
      if (useMultiKeys) {
        const keysList = geminiApiKeys.split("\n").map(k => k.trim()).filter(k => k !== "");
        if (keysList.length === 0) {
          alert("Lütfen en az bir adet API anahtarı giriniz.");
          return;
        }
      } else {
        if (!key) {
          alert("Lütfen API anahtarı alanını boş bırakmayınız.");
          return;
        }
      }
    }

    await saveSettings({
      apiKey: key,
      modelName: model,
      modelMode,
      popupTheme: theme,
      imageTranslateBtnPos,
      imageTranslateTargetLang,
      separateTranslationEngine,
      translationProvider,
      deeplApiKey,
      selectionTranslationEnabled,
      selectionSearchEnabled,
      visualMenuEnabled,
      searchMode,
      selectionTranslateMode,
      inlineTargetLang,
      xTranslationEnabled,
      xAdBlockEnabled,
      xMediaDownloadEnabled,
      xVideoTranslateEnabled,
      xAutoTranslateEnabled,
      xCacheEnabled,
      xTargetLang,
      piDisablerEnabled,
      thinkingLevel,
      geminiSpeedupEnabled,
      geminiHideNotebooksEnabled,
      geminiHideUpgradeEnabled,
      useMultiKeys,
      geminiApiKeys
    });

    applyTheme(theme);

    // Show success badge
    statusBox.textContent = "Ayarlar başarıyla kaydedildi.";
    statusBox.className = "settings-status-box status-success";
    statusBox.hidden = false;

    setTimeout(() => {
      statusBox.hidden = true;
    }, 2500);
  });

  resetBtn.addEventListener("click", async () => {
    document.getElementById("settings-api-key").value = DEFAULT_API_KEY;
    document.getElementById("settings-use-multi-keys").checked = false;
    document.getElementById("settings-multi-api-keys").value = "";
    document.getElementById("settings-model-name").value = DEFAULT_MODEL;
    updateCustomSelectUI("settings-model-name");
    const customGrpRst = document.getElementById("settings-custom-model-group");
    if (customGrpRst) customGrpRst.hidden = true;
    const customInpRst = document.getElementById("settings-custom-model");
    if (customInpRst) customInpRst.value = "";
    const imgPosRst = document.getElementById("settings-img-btn-pos");
    if (imgPosRst) { imgPosRst.value = "right"; updateCustomSelectUI("settings-img-btn-pos"); }
    const imgLangRst = document.getElementById("settings-img-target-lang");
    if (imgLangRst) { imgLangRst.value = "tr"; updateCustomSelectUI("settings-img-target-lang"); }
    const sepRst = document.getElementById("settings-separate-translate");
    if (sepRst) sepRst.checked = false;
    const provRst = document.getElementById("settings-translation-provider");
    if (provRst) { provRst.value = "google"; updateCustomSelectUI("settings-translation-provider"); }
    const deeplRst = document.getElementById("settings-deepl-api-key");
    if (deeplRst) deeplRst.value = "";
    const transGrpRst = document.getElementById("settings-trans-engine-group");
    if (transGrpRst) transGrpRst.hidden = true;
    const deeplGrpRst = document.getElementById("settings-deepl-key-group");
    if (deeplGrpRst) deeplGrpRst.hidden = true;
    document.getElementById("settings-theme").value = "light";
    updateCustomSelectUI("settings-theme");
    applyTheme("light");
    
    const thinkingLevelInput = document.getElementById("settings-thinking-level");
    if (thinkingLevelInput) {
      thinkingLevelInput.value = "MINIMAL";
      updateCustomSelectUI("settings-thinking-level");
    }

    document.getElementById("settings-selection-translate").checked = true;
    document.getElementById("settings-selection-search").checked = true;
    document.getElementById("settings-visual-menu").checked = false;
    document.getElementById("settings-search-mode").value = "tab";
    updateCustomSelectUI("settings-search-mode");
    document.getElementById("settings-select-translate-mode").value = "bubble";
    updateCustomSelectUI("settings-select-translate-mode");
    document.getElementById("inline-target-lang-group").hidden = true;
    const inlineLangInput = document.getElementById("settings-inline-target-lang");
    if (inlineLangInput) {
      inlineLangInput.value = "tr";
      updateCustomSelectUI("settings-inline-target-lang");
    }
    document.getElementById("settings-x-translate").checked = true;
    if (document.getElementById("settings-x-adblock")) document.getElementById("settings-x-adblock").checked = true;
    if (document.getElementById("settings-x-media-download")) document.getElementById("settings-x-media-download").checked = true;
    if (document.getElementById("settings-x-video-translate")) document.getElementById("settings-x-video-translate").checked = true;
    document.getElementById("settings-x-auto-translate").checked = false;
    document.getElementById("settings-x-cache").checked = true;
    const xTargetLangInput = document.getElementById("settings-x-target-lang");
    if (xTargetLangInput) {
      xTargetLangInput.value = "tr";
      updateCustomSelectUI("settings-x-target-lang");
    }
    document.getElementById("settings-pi-disabler").checked = true;
    document.getElementById("settings-gemini-speedup").checked = true;
    document.getElementById("settings-gemini-hide-notebooks").checked = true;
    document.getElementById("settings-gemini-hide-upgrade").checked = true;

    // Trigger UI toggle immediately
    document.getElementById("single-key-container").hidden = false;
    document.getElementById("multi-key-container").hidden = true;
    document.getElementById("multi-keys-count-label").textContent = "0 anahtar";

    await saveSettings({
      apiKey: DEFAULT_API_KEY,
      modelName: DEFAULT_MODEL,
      modelMode: "preset",
      popupTheme: "light",
      imageTranslateBtnPos: "right",
      imageTranslateTargetLang: "tr",
      separateTranslationEngine: false,
      translationProvider: "google",
      deeplApiKey: "",
      selectionTranslationEnabled: true,
      selectionSearchEnabled: true,
      visualMenuEnabled: false,
      searchMode: "tab",
      selectionTranslateMode: "bubble",
      inlineTargetLang: "tr",
      xTranslationEnabled: true,
      xAdBlockEnabled: true,
      xMediaDownloadEnabled: true,
      xVideoTranslateEnabled: true,
      xAutoTranslateEnabled: false,
      xCacheEnabled: true,
      xTargetLang: "tr",
      piDisablerEnabled: true,
      thinkingLevel: "MINIMAL",
      geminiSpeedupEnabled: true,
      geminiHideNotebooksEnabled: true,
      geminiHideUpgradeEnabled: true,
      useMultiKeys: false,
      geminiApiKeys: ""
    });

    statusBox.textContent = "Varsayılan ayarlara dönüldü.";
    statusBox.className = "settings-status-box status-info";
    statusBox.hidden = false;

    setTimeout(() => {
      statusBox.hidden = true;
    }, 2500);
  });

  const cacheClearBtn = document.getElementById("settings-x-cache-clear");
  if (cacheClearBtn) {
    cacheClearBtn.addEventListener("click", () => {
      chrome.storage.local.remove("xTranslationPersistentCache", () => {
        statusBox.textContent = "X çeviri önbelleği temizlendi.";
        statusBox.className = "settings-status-box status-info";
        statusBox.hidden = false;

        setTimeout(() => {
          statusBox.hidden = true;
        }, 2500);
      });
    });
  }

  // Yüzen kaydet çubuğu – dirty takibi
  const floatingBar = document.getElementById("settings-floating-bar");
  const cancelBtn = document.getElementById("settings-cancel");
  let lastSavedSnapshot = null;
  function captureSnapshot() {
    try {
      return JSON.stringify({
        apiKey: document.getElementById("settings-api-key").value.trim(),
        useMultiKeys: document.getElementById("settings-use-multi-keys").checked,
        geminiApiKeys: document.getElementById("settings-multi-api-keys").value,
        modelName: document.getElementById("settings-model-name").value,
        customModel: (document.getElementById("settings-custom-model")?.value || "").trim(),
        popupTheme: document.getElementById("settings-theme").value,
        thinkingLevel: document.getElementById("settings-thinking-level").value,
        imageTranslateBtnPos: document.getElementById("settings-img-btn-pos")?.value || "right",
        imageTranslateTargetLang: document.getElementById("settings-img-target-lang")?.value || "tr",
        separateTranslationEngine: !!document.getElementById("settings-separate-translate")?.checked,
        translationProvider: document.getElementById("settings-translation-provider")?.value || "google",
        deeplApiKey: (document.getElementById("settings-deepl-api-key")?.value || "").trim(),
        selectionTranslationEnabled: document.getElementById("settings-selection-translate").checked,
        selectionSearchEnabled: document.getElementById("settings-selection-search").checked,
        visualMenuEnabled: document.getElementById("settings-visual-menu").checked,
        searchMode: document.getElementById("settings-search-mode").value,
        selectionTranslateMode: document.getElementById("settings-select-translate-mode").value,
        inlineTargetLang: document.getElementById("settings-inline-target-lang").value,
        xTranslationEnabled: document.getElementById("settings-x-translate").checked,
        xAdBlockEnabled: document.getElementById("settings-x-adblock") ? document.getElementById("settings-x-adblock").checked : true,
        xMediaDownloadEnabled: document.getElementById("settings-x-media-download") ? document.getElementById("settings-x-media-download").checked : true,
        xVideoTranslateEnabled: document.getElementById("settings-x-video-translate") ? document.getElementById("settings-x-video-translate").checked : true,
        xAutoTranslateEnabled: document.getElementById("settings-x-auto-translate").checked,
        xCacheEnabled: document.getElementById("settings-x-cache").checked,
        xTargetLang: document.getElementById("settings-x-target-lang").value,
        piDisablerEnabled: document.getElementById("settings-pi-disabler").checked,
        geminiSpeedupEnabled: document.getElementById("settings-gemini-speedup").checked,
        geminiHideNotebooksEnabled: document.getElementById("settings-gemini-hide-notebooks").checked,
        geminiHideUpgradeEnabled: document.getElementById("settings-gemini-hide-upgrade").checked,
      });
    } catch (e) { return ""; }
  }
  function updateFloatingBar() {
    if (!floatingBar) return;
    const current = captureSnapshot();
    const isDirty = lastSavedSnapshot !== null && current !== lastSavedSnapshot;
    floatingBar.hidden = !isDirty;
  }
  setTimeout(() => {
    lastSavedSnapshot = captureSnapshot();
    updateFloatingBar();
  }, 350);
  const settingsPanelEl = document.getElementById("panel-settings");
  if (settingsPanelEl) {
    settingsPanelEl.addEventListener("change", updateFloatingBar);
    settingsPanelEl.addEventListener("input", updateFloatingBar);
    settingsPanelEl.addEventListener("click", () => setTimeout(updateFloatingBar, 80));
    // custom-select hidden input'ları bubbles: false ile dispatch ettiği için doğrudan dinle
    settingsPanelEl.querySelectorAll("input[type='hidden']").forEach(inp => {
      inp.addEventListener("change", updateFloatingBar);
    });
  }
  // Kaydet/Varsayılana Dön sonrası snapshot yenile
  saveBtn.addEventListener("click", () => {
    setTimeout(() => {
      lastSavedSnapshot = captureSnapshot();
      updateFloatingBar();
    }, 500);
  });
  resetBtn.addEventListener("click", () => {
    setTimeout(() => {
      lastSavedSnapshot = captureSnapshot();
      updateFloatingBar();
    }, 500);
  });
  if (cancelBtn) {
    cancelBtn.addEventListener("click", async () => {
      const settings = await getSettings();
      initSettingsUI(settings);
      applyTheme(settings.popupTheme);
      setTimeout(() => {
        lastSavedSnapshot = captureSnapshot();
        updateFloatingBar();
        statusBox.textContent = "Değişiklikler iptal edildi.";
        statusBox.className = "settings-status-box status-info";
        statusBox.hidden = false;
        setTimeout(() => statusBox.hidden = true, 2000);
      }, 100);
    });
  }
}

// CUSTOM DROPDOWNS CONTROLLER (secenek tiklamalari delegation ile;
// dil listeleri ilk acilista kurulur, her acilista yeniden kurulmaz)
function placeSelect(select) {
  const trigger = select.querySelector(".custom-select-trigger");
  const optionsContainer = select.querySelector(".custom-select-options");
  if (!trigger || !optionsContainer) return;
  const panel = select.closest(".panel");
  const limit = panel ? panel.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
  const r = trigger.getBoundingClientRect();
  const need = Math.min(optionsContainer.scrollHeight || 220, 220);
  const below = limit.bottom - r.bottom - 6;
  const above = r.top - limit.top - 6;
  select.classList.toggle("dropup", below < need && above > below);
}

function initCustomSelects() {
  const customSelects = document.querySelectorAll(".custom-select:not([data-id='yt-popup-source'])");

  customSelects.forEach(select => {
    const trigger = select.querySelector(".custom-select-trigger");
    const optionsContainer = select.querySelector(".custom-select-options");
    const hiddenInput = select.querySelector("input[type='hidden']");

    // Toggle dropdown
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();

      // Close other open custom selects
      document.querySelectorAll(".custom-select").forEach(otherSelect => {
        if (otherSelect !== select) {
          otherSelect.classList.remove("open");
        }
      });

      if (!select.classList.contains("open") && hiddenInput) {
        ensureLangOptions(hiddenInput.id);
        syncCustomSelectActive(select);
        placeSelect(select);
      }
      select.classList.toggle("open");
    });

    // Option Click (delegated: dinamik kurulan dil seceneklerini de yakalar)
    if (!optionsContainer.dataset.delegated) {
      optionsContainer.dataset.delegated = "1";
      optionsContainer.addEventListener("click", (e) => {
        const option = e.target.closest(".custom-option");
        if (!option || !optionsContainer.contains(option)) return;
        e.stopPropagation();

        const val = option.getAttribute("data-value");
        const optionHTML = option.innerHTML;

        hiddenInput.value = val;
        const triggerText = select.querySelector(".custom-select-trigger span");
        if (triggerText) {
          triggerText.innerHTML = optionHTML;
          wireFlagFallbacks(triggerText);
        }

        // Manage active option classes
        optionsContainer.querySelectorAll(".custom-option").forEach(opt => opt.classList.remove("active"));
        option.classList.add("active");

        select.classList.remove("open");

        // Dispatch event in case someone listens
        hiddenInput.dispatchEvent(new Event("change"));
      });
    }
  });

  // Click outside to close dropdowns
  document.addEventListener("click", () => {
    document.querySelectorAll(".custom-select").forEach(select => {
      select.classList.remove("open");
    });
  });
}

function updateCustomSelectUI(inputId) {
  const hiddenInput = document.getElementById(inputId);
  if (!hiddenInput) return;

  const select = hiddenInput.closest(".custom-select");
  if (!select) return;

  const value = hiddenInput.value;
  const option = select.querySelector(`.custom-option[data-value='${value}']`);

  if (option) {
    const triggerText = select.querySelector(".custom-select-trigger span");
    triggerText.innerHTML = option.innerHTML;
    wireFlagFallbacks(triggerText);

    select.querySelectorAll(".custom-option").forEach(opt => {
      if (opt === option) {
        opt.classList.add("active");
      } else {
        opt.classList.remove("active");
      }
    });
    return;
  }

  // Dil listesi henuz kurulmadiysa etiketi katalogdan ciz (liste ilk acilista kurulur)
  if (LANG_SELECT_IDS[inputId]) {
    const triggerText = select.querySelector(".custom-select-trigger span");
    if (triggerText) {
      const lang = LANGUAGES.find(l => l.code === value) || (value === "auto" ? AUTO_LANG_OPTION : null);
      triggerText.innerHTML = "";
      triggerText.appendChild(buildFlagNode(lang ? lang.flag : null));
      const label = document.createElement("span");
      label.className = "option-label";
      label.textContent = lang ? lang.name : (value || "");
      triggerText.appendChild(label);
    }
  }
}

// PAGE TRANSLATOR INTERACTIONS
async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ? tab.id : null;
}

function setupPageTranslatorActions() {
  const translateBtn = document.getElementById("page-translate-btn");
  const restoreBtn = document.getElementById("page-restore-btn");
  const progressSection = document.getElementById("page-progress-section");
  const progressPercent = document.getElementById("page-progress-percent");
  const progressFill = document.getElementById("page-progress-fill");

  if (!translateBtn || !restoreBtn) return;

  // Query page translation status when the settings panel loads
  queryTranslationStatus();

  async function queryTranslationStatus() {
    const tabId = await getActiveTabId();
    if (!tabId) return;

    chrome.tabs.sendMessage(tabId, { action: "query-page-translation-status" }, (response) => {
      if (chrome.runtime.lastError || !response) {
        // Content script is not ready or tab is not supportable (like chrome:// URLs)
        return;
      }

      if (response.isPageTranslating) {
        // Restore progress UI state
        progressPercent.textContent = `${response.percent}%`;
        progressFill.style.width = `${response.percent}%`;
        progressSection.hidden = false;

        translateBtn.disabled = true;
        translateBtn.querySelector(".loader-spinner").hidden = false;
        restoreBtn.disabled = true;

        const langSelect = document.getElementById("page-trans-target");
        if (langSelect) {
          langSelect.value = response.targetLang;
          updateCustomSelectUI("page-trans-target");
        }
      } else if (response.hasPageBeenTranslated) {
        // Restore translation success state
        progressPercent.textContent = "Tamamlandı!";
        progressFill.style.width = "100%";
        progressSection.hidden = false;

        translateBtn.disabled = false;
        translateBtn.querySelector(".loader-spinner").hidden = true;
        restoreBtn.disabled = false;

        const langSelect = document.getElementById("page-trans-target");
        if (langSelect) {
          langSelect.value = response.targetLang;
          updateCustomSelectUI("page-trans-target");
        }
      }
    });
  }

  translateBtn.addEventListener("click", async () => {
    const tabId = await getActiveTabId();
    if (!tabId) {
      alert("Aktif sekme bulunamadı.");
      return;
    }

    const targetLang = document.getElementById("page-trans-target").value;

    // Reset progress UI
    progressPercent.textContent = "0%";
    progressFill.style.width = "0%";
    progressSection.hidden = false;

    // Show loading state
    translateBtn.disabled = true;
    translateBtn.querySelector(".loader-spinner").hidden = false;

    // Send translation start command to content.js
    chrome.tabs.sendMessage(tabId, { action: "translate-page-start", targetLang });
  });

  restoreBtn.addEventListener("click", async () => {
    const tabId = await getActiveTabId();
    if (!tabId) return;

    // Send restore command
    chrome.tabs.sendMessage(tabId, { action: "translate-page-restore" });
    restoreBtn.disabled = true;
    
    // Hide progress bar
    progressSection.hidden = true;
  });

  // Listen for progress updates from content.js
  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "translation-page-progress") {
      const percent = message.percent;
      progressPercent.textContent = `${percent}%`;
      progressFill.style.width = `${percent}%`;
    } else if (message.action === "translation-page-success") {
      progressPercent.textContent = "Tamamlandı!";
      progressFill.style.width = "100%";

      // Reset button states
      translateBtn.disabled = false;
      translateBtn.querySelector(".loader-spinner").hidden = true;
      restoreBtn.disabled = false;
    } else if (message.action === "translation-page-error") {
      alert("Sayfa çevrilirken bir hata oluştu:\n" + message.error);
      
      // Reset button states
      translateBtn.disabled = false;
      translateBtn.querySelector(".loader-spinner").hidden = true;
      progressSection.hidden = true;
    }
  });
}

// ============================================================
// YOUTUBE PANEL (youtubetranslator eklentisinden eksiksiz port +
// ekstra yorum çevirisi ayarı. API anahtarları fallback ile
// genel ayarları da kullanır; altyazı önbelleği ortaktır.)
// ============================================================
let ytActiveTabId = null;
let ytCurrentFontColor = "#ffffff";
let ytCurrentBgColor = "#000000";
let ytPollTimer = null;
let ytLastSavedSnapshot = null;
let ytCacheShowAll = false;

const YT_LANG_SHORT_NAMES = {
  af: "AF", sq: "SQ", am: "AM", ar: "AR", hy: "HY",
  az: "AZ", eu: "EU", be: "BE", bn: "BN", bs: "BS",
  bg: "BG", my: "MY", ca: "CA", ceb: "CEB", zh: "ZH",
  hr: "HR", cs: "CS", da: "DA", nl: "NL", en: "EN",
  eo: "EO", et: "ET", fi: "FI", fr: "FR", gl: "GL",
  ka: "KA", de: "DE", el: "EL", gu: "GU", ha: "HA",
  he: "HE", hi: "HI", hmn: "HMN", hu: "HU", is: "IS",
  ig: "IG", id: "ID", ga: "GA", it: "IT", ja: "JA",
  jw: "JW", jv: "JV", kn: "KN", kk: "KK", km: "KM", ko: "KO",
  lo: "LO", la: "LA", lv: "LV", lt: "LT", lb: "LB",
  mk: "MK", mg: "MG", ms: "MS", ml: "ML", mt: "MT",
  mi: "MI", mr: "MR", mn: "MN", ne: "NE", no: "NO",
  fa: "FA", pl: "PL", pt: "PT", pa: "PA", ro: "RO",
  ru: "RU", sm: "SM", sr: "SR", st: "ST", sn: "SN",
  sd: "SD", si: "SI", sk: "SK", sl: "SL", so: "SO",
  es: "ES", su: "SU", sw: "SW", sv: "SV", tl: "TL",
  tg: "TG", ta: "TA", te: "TE", th: "TH", tr: "TR",
  uk: "UK", ur: "UR", uz: "UZ", vi: "VI", cy: "CY",
  xh: "XH", yi: "YI", yo: "YO", zu: "ZU"
};

function getYTSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get([
      "enabled", "targetLanguage", "preferredSourceLanguage",
      "geminiModel", "ytModelMode", "geminiThinkingLevel", "ytTranslationEngine", "separateTranslationEngine", "translationProvider",
      "fontSize", "styleShadow", "styleBox", "styleOutline",
      "subtitleBgOpacity", "subtitleBgColor", "subtitleFontColor", "subtitleFontWeight",
      "filterExtraExplanations", "translationParts",
      "autoTranslate", "autoSaveTranslation", "ytCommentsEnabled"
    ], (r) => {
      resolve({
        enabled: r.enabled !== false,
        targetLanguage: r.targetLanguage || "tr",
        preferredSourceLanguage: r.preferredSourceLanguage || "auto",
        geminiModel: normalizeModelName(r.geminiModel),
        ytModelMode: r.ytModelMode || "",
        geminiThinkingLevel: r.geminiThinkingLevel || "MEDIUM",
        ytTranslationEngine: r.ytTranslationEngine || "inherit",
        separateTranslationEngine: !!r.separateTranslationEngine,
        translationProvider: (r.translationProvider === "deepl" || r.translationProvider === "google") ? r.translationProvider : "google",
        fontSize: r.fontSize || 24,
        styleShadow: r.styleShadow !== false,
        styleBox: r.styleBox === true,
        styleOutline: r.styleOutline === true,
        subtitleBgOpacity: r.subtitleBgOpacity !== undefined ? r.subtitleBgOpacity : 75,
        subtitleBgColor: r.subtitleBgColor || "#000000",
        subtitleFontColor: r.subtitleFontColor || "#ffffff",
        subtitleFontWeight: r.subtitleFontWeight || "700",
        filterExtraExplanations: r.filterExtraExplanations !== false,
        translationParts: Math.min(6, Math.max(1, Number(r.translationParts) || 3)),
        autoTranslate: r.autoTranslate !== false,
        autoSaveTranslation: r.autoSaveTranslation !== false,
        ytCommentsEnabled: r.ytCommentsEnabled !== false
      });
    });
  });
}

function ytHexToRgba(hex, opacity) {
  hex = String(hex || "#000000").replace("#", "");
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity / 100})`;
}

function ytEscapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function ytFormatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function ytFormatDate(timestamp) {
  if (!timestamp) return "";
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hours}:${mins}`;
}

function ytUpdatePreview() {
  const sizeEl = document.getElementById("yt-font-size");
  const weightEl = document.getElementById("yt-font-weight");
  const opacityEl = document.getElementById("yt-bg-opacity");
  const preview = document.getElementById("yt-preview-subtitle");
  if (!sizeEl || !preview) return;

  const size = sizeEl.value;
  const weight = weightEl ? weightEl.value : "700";
  const opacity = opacityEl ? opacityEl.value : 75;
  const shadowOn = document.getElementById("yt-style-shadow")?.checked !== false;
  const boxOn = document.getElementById("yt-style-box")?.checked === true;
  const outlineOn = document.getElementById("yt-style-outline")?.checked === true;

  preview.className = "yt-preview-subtitle";
  preview.classList.toggle("yt-style-shadow", shadowOn);
  preview.classList.toggle("yt-style-box", boxOn);
  preview.classList.toggle("yt-style-outline", outlineOn);
  preview.style.fontSize = `${Math.min(parseInt(size, 10) || 24, 22)}px`;
  preview.style.fontWeight = weight;
  preview.style.color = ytCurrentFontColor;

  const sizeVal = document.getElementById("yt-font-size-val");
  if (sizeVal) sizeVal.textContent = `${size}px`;
  const opVal = document.getElementById("yt-bg-opacity-val");
  if (opVal) opVal.textContent = `${opacity}%`;

  const opacityRow = document.getElementById("yt-opacity-row");
  const bgColorRow = document.getElementById("yt-bgcolor-row");
  if (boxOn) {
    preview.style.backgroundColor = ytHexToRgba(ytCurrentBgColor, opacity);
    if (opacityRow) opacityRow.style.display = "";
    if (bgColorRow) bgColorRow.style.display = "";
  } else {
    preview.style.backgroundColor = "";
    if (opacityRow) opacityRow.style.display = "none";
    if (bgColorRow) bgColorRow.style.display = "none";
  }
}

function ytCaptureSnapshot() {
  try {
    return JSON.stringify({
      enabled: document.getElementById("yt-enabled")?.checked,
      targetLanguage: document.getElementById("yt-target-lang")?.value,
      preferredSourceLanguage: document.getElementById("yt-preferred-source")?.value,
      ytTranslationEngine: document.getElementById("yt-translation-engine")?.value || "inherit",
      geminiModel: document.getElementById("yt-gemini-model")?.value,
      ytCustomModel: (document.getElementById("yt-custom-model")?.value || "").trim(),
      geminiThinkingLevel: document.getElementById("yt-thinking-level")?.value,
      fontSize: document.getElementById("yt-font-size")?.value,
      styleShadow: document.getElementById("yt-style-shadow")?.checked,
      styleBox: document.getElementById("yt-style-box")?.checked,
      styleOutline: document.getElementById("yt-style-outline")?.checked,
      subtitleBgOpacity: document.getElementById("yt-bg-opacity")?.value,
      subtitleBgColor: ytCurrentBgColor,
      subtitleFontColor: ytCurrentFontColor,
      subtitleFontWeight: document.getElementById("yt-font-weight")?.value,
      filterExtraExplanations: document.getElementById("yt-filter-extra")?.checked,
      translationParts: document.getElementById("yt-trans-parts")?.value,
      autoTranslate: document.getElementById("yt-auto-translate")?.checked,
      autoSaveTranslation: document.getElementById("yt-auto-save")?.checked,
      ytCommentsEnabled: document.getElementById("yt-comments-enabled")?.checked
    });
  } catch (e) { return ""; }
}

function ytUpdateFloatingBar() {
  const bar = document.getElementById("yt-floating-bar");
  if (!bar) return;
  const current = ytCaptureSnapshot();
  bar.hidden = !(ytLastSavedSnapshot !== null && current !== ytLastSavedSnapshot);
}

function ytUpdateBadge(enabled) {
  const badge = document.getElementById("yt-status-badge");
  if (!badge) return;
  badge.textContent = enabled ? "Açık" : "Kapalı";
}

function ytApplySettingsToUI(s) {
  document.getElementById("yt-enabled").checked = s.enabled;
  ytUpdateBadge(s.enabled);
  document.getElementById("yt-target-lang").value = s.targetLanguage;
  updateCustomSelectUI("yt-target-lang");
  document.getElementById("yt-preferred-source").value = s.preferredSourceLanguage;
  updateCustomSelectUI("yt-preferred-source");

  const ytEngInp = document.getElementById("yt-translation-engine");
  const ytGemOnlyGrp = document.getElementById("yt-gemini-only-group");
  const syncYtEngineVisibility = () => {
    const val = ytEngInp ? ytEngInp.value : "inherit";
    const eff = (val === "inherit") ? (s.separateTranslationEngine ? s.translationProvider : "gemini") : val;
    if (ytGemOnlyGrp) ytGemOnlyGrp.hidden = eff !== "gemini";
  };
  if (ytEngInp) {
    ytEngInp.value = s.ytTranslationEngine || "inherit";
    updateCustomSelectUI("yt-translation-engine");
    if (!ytEngInp.dataset.wired) {
      ytEngInp.dataset.wired = "1";
      ytEngInp.addEventListener("change", syncYtEngineVisibility);
    }
  }
  syncYtEngineVisibility();

  const ytModelInp = document.getElementById("yt-gemini-model");
  const ytCustomGrp = document.getElementById("yt-custom-model-group");
  const ytCustomInp = document.getElementById("yt-custom-model");
  const ytIsCustom = s.ytModelMode === "custom" || !PRESET_MODELS.includes(s.geminiModel);
  if (ytModelInp) {
    ytModelInp.value = ytIsCustom ? "__custom__" : s.geminiModel;
    updateCustomSelectUI("yt-gemini-model");
    if (ytCustomGrp) ytCustomGrp.hidden = !ytIsCustom;
    if (ytCustomInp) ytCustomInp.value = ytIsCustom ? s.geminiModel : "";
    if (!ytModelInp.dataset.customWired) {
      ytModelInp.dataset.customWired = "1";
      ytModelInp.addEventListener("change", (e) => {
        const show = e.target.value === "__custom__";
        if (ytCustomGrp) ytCustomGrp.hidden = !show;
        if (show && ytCustomInp) ytCustomInp.focus();
      });
    }
  }
  document.getElementById("yt-thinking-level").value = s.geminiThinkingLevel;
  updateCustomSelectUI("yt-thinking-level");
  document.getElementById("yt-trans-parts").value = String(s.translationParts);
  updateCustomSelectUI("yt-trans-parts");

  document.getElementById("yt-filter-extra").checked = s.filterExtraExplanations;
  document.getElementById("yt-auto-translate").checked = s.autoTranslate;
  document.getElementById("yt-auto-save").checked = s.autoSaveTranslation;
  document.getElementById("yt-comments-enabled").checked = s.ytCommentsEnabled;

  document.getElementById("yt-font-size").value = s.fontSize;
  document.getElementById("yt-style-shadow").checked = s.styleShadow;
  document.getElementById("yt-style-box").checked = s.styleBox;
  document.getElementById("yt-style-outline").checked = s.styleOutline;
  document.getElementById("yt-bg-opacity").value = s.subtitleBgOpacity;
  document.getElementById("yt-font-weight").value = s.subtitleFontWeight;
  updateCustomSelectUI("yt-font-weight");

  ytCurrentBgColor = s.subtitleBgColor;
  ytCurrentFontColor = s.subtitleFontColor;
  document.querySelectorAll("#yt-bgcolor-presets .yt-color-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.color === ytCurrentBgColor);
  });
  document.querySelectorAll("#yt-fontcolor-presets .yt-color-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.color === ytCurrentFontColor);
  });
  ytUpdatePreview();
}

function ytRenderSourceTracks(tracks, activeIdx) {
  const optionsEl = document.getElementById("yt-popup-source-options");
  const hiddenEl = document.getElementById("yt-popup-source");
  const triggerSpan = document.querySelector(".custom-select[data-id='yt-popup-source'] .custom-select-trigger span");
  if (!optionsEl || !hiddenEl) return;

  if (!tracks || tracks.length === 0) {
    optionsEl.innerHTML = "";
    const opt = document.createElement("div");
    opt.className = "custom-option active";
    opt.setAttribute("data-value", "");
    opt.textContent = "Altyazı yok / Aranıyor...";
    optionsEl.appendChild(opt);
    hiddenEl.value = "";
    if (triggerSpan) triggerSpan.textContent = "Altyazı yok / Aranıyor...";
    return;
  }

  const sig = tracks.map(t => `${t.index}:${t.label}`).join("|");
  if (optionsEl.dataset.signature !== sig) {
    optionsEl.dataset.signature = sig;
    optionsEl.innerHTML = "";
    tracks.forEach(t => {
      const opt = document.createElement("div");
      opt.className = "custom-option";
      opt.setAttribute("data-value", String(t.index));
      opt.textContent = t.label;
      optionsEl.appendChild(opt);
    });
  }
  const val = String(activeIdx >= 0 ? activeIdx : 0);
  hiddenEl.value = val;
  optionsEl.querySelectorAll(".custom-option").forEach(o => {
    o.classList.toggle("active", o.getAttribute("data-value") === val);
  });
  const active = optionsEl.querySelector(`.custom-option[data-value='${val}']`);
  if (triggerSpan) triggerSpan.textContent = active ? active.textContent : tracks[0].label;
}

function ytShowNoVideo() {
  document.getElementById("yt-no-video")?.removeAttribute("hidden");
  const vc = document.getElementById("yt-video-controls");
  if (vc) vc.hidden = true;
}

function ytShowVideoControls(state) {
  const noVideo = document.getElementById("yt-no-video");
  const vc = document.getElementById("yt-video-controls");
  if (noVideo) noVideo.hidden = true;
  if (vc) vc.hidden = false;

  document.getElementById("yt-popup-status").textContent = state.statusText || "Hazırlanıyor...";
  ytRenderSourceTracks(state.availableTracks || [], state.activeTrackIndex);

  const progressBlock = document.getElementById("yt-popup-progress-block");
  if (state.isProgressShowing) {
    progressBlock.hidden = false;
    document.getElementById("yt-popup-progress-val").textContent = `${state.progressPercent}%`;
    document.getElementById("yt-popup-progress-fill").style.width = `${state.progressPercent}%`;
  } else {
    progressBlock.hidden = true;
  }

  const errBlock = document.getElementById("yt-popup-error");
  if (state.errorText) {
    errBlock.textContent = state.errorText;
    errBlock.hidden = false;
  } else {
    errBlock.hidden = true;
  }

  const manualBtn = document.getElementById("yt-manual-translate");
  const label = manualBtn?.querySelector("span");
  if (manualBtn && label) {
    if (!state.availableTracks || state.availableTracks.length === 0) {
      manualBtn.disabled = true;
      label.textContent = "Altyazı Yok";
    } else if (state.isProgressShowing) {
      manualBtn.disabled = true;
      label.textContent = "Çevriliyor...";
    } else if (state.hasTranslation && state.isCached) {
      manualBtn.disabled = false;
      label.textContent = "Yeniden Çevir (Önbellekten)";
    } else if (state.hasTranslation) {
      manualBtn.disabled = false;
      label.textContent = "Yeniden Çevir";
    } else {
      manualBtn.disabled = false;
      label.textContent = "Çeviriyi Başlat";
    }
  }
}

function ytSyncActiveVideoState() {
  if (!chrome.tabs || !chrome.tabs.query) return;
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (tab && tab.url && tab.url.includes("youtube.com/watch")) {
      ytActiveTabId = tab.id;
      chrome.tabs.sendMessage(tab.id, { type: "GET_TRANSLATION_STATE" }, (response) => {
        if (chrome.runtime.lastError || !response) {
          ytShowNoVideo();
          return;
        }
        ytShowVideoControls(response);
      });
    } else {
      ytActiveTabId = null;
      ytShowNoVideo();
    }
  });
}

function ytLoadCacheStats() {
  ytCacheShowAll = false;
  chrome.storage.local.get(["cacheIndex"], (result) => {
    const index = result.cacheIndex || {};
    const entries = Object.entries(index);
    const count = entries.length;
    const totalBytes = entries.reduce((sum, [, v]) => sum + (v.sizeBytes || 0), 0);
    const statsEl = document.getElementById("yt-cache-stats");
    if (statsEl) {
      statsEl.textContent = count === 0 ? "Önbellek boş" : `${count} çeviri · ${ytFormatBytes(totalBytes)}`;
    }
    const clearBtn = document.getElementById("yt-cache-clear-all");
    if (clearBtn) clearBtn.disabled = count === 0;
    ytRenderCacheList(index);
  });
}

function ytRenderCacheList(index) {
  const listEl = document.getElementById("yt-cache-list");
  const emptyEl = document.getElementById("yt-cache-empty");
  if (!listEl || !emptyEl) return;
  const entries = Object.entries(index);

  // Eski boş mesaj dışındaki öğeleri temizle
  listEl.querySelectorAll(".yt-cache-item").forEach(el => el.remove());

  if (entries.length === 0) {
    emptyEl.style.display = "block";
    return;
  }
  emptyEl.style.display = "none";
  entries.sort((a, b) => (b[1].savedAt || 0) - (a[1].savedAt || 0));

  // Cok sayida kayitta liste ilk acilista takilmasin: ilk 50, gerisi tikla-goster
  const shown = ytCacheShowAll ? entries : entries.slice(0, 50);

  shown.forEach(([key, entry]) => {
    const title = entry.videoTitle || entry.videoId || "Bilinmeyen Video";
    const langLabel = `${(entry.sourceTrackLang || "?").toUpperCase()} → ${(YT_LANG_SHORT_NAMES[entry.targetLang] || entry.targetLang || "?").toUpperCase()}`;
    const size = ytFormatBytes(entry.sizeBytes || 0);
    const date = ytFormatDate(entry.savedAt);
    const lineCount = entry.subtitleCount || "?";

    const item = document.createElement("div");
    item.className = "yt-cache-item";
    const info = document.createElement("div");
    info.className = "yt-cache-item-info";
    const titleEl = document.createElement("div");
    titleEl.className = "yt-cache-item-title";
    titleEl.title = title;
    titleEl.textContent = title;
    const meta = document.createElement("div");
    meta.className = "yt-cache-item-meta";
    meta.textContent = `${langLabel} · ${lineCount} satır · ${size} · ${date}`;
    info.appendChild(titleEl);
    info.appendChild(meta);

    const del = document.createElement("button");
    del.className = "yt-cache-item-delete";
    del.title = "Bu çeviriyi sil";
    del.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>`;
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      chrome.storage.local.get(["cacheIndex"], (res) => {
        const idx = res.cacheIndex || {};
        delete idx[key];
        chrome.storage.local.remove([key], () => {
          chrome.storage.local.set({ cacheIndex: idx }, () => ytLoadCacheStats());
        });
      });
    });

    item.appendChild(info);
    item.appendChild(del);
    listEl.appendChild(item);
  });

  if (!ytCacheShowAll && entries.length > shown.length) {
    const more = document.createElement("button");
    more.className = "btn btn-secondary btn-small";
    more.style.marginTop = "6px";
    more.textContent = `Tümünü Göster (${entries.length - shown.length} tane daha)`;
    more.addEventListener("click", () => {
      ytCacheShowAll = true;
      chrome.storage.local.get(["cacheIndex"], (res) => ytRenderCacheList(res.cacheIndex || {}));
    });
    listEl.appendChild(more);
  }
}

function setupYouTubePanel() {
  const panel = document.getElementById("panel-youtube");
  if (!panel) return;

  // --- Kaynak altyazı select: dinamik seçenekler için temsilci (delegation) ---
  const ytSourceSelect = panel.querySelector(".custom-select[data-id='yt-popup-source']");
  const ytSourceTrigger = ytSourceSelect?.querySelector(".custom-select-trigger");
  const ytSourceOptions = document.getElementById("yt-popup-source-options");
  const ytSourceHidden = document.getElementById("yt-popup-source");
  if (ytSourceSelect && ytSourceTrigger && ytSourceOptions && ytSourceHidden) {
    ytSourceTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      document.querySelectorAll(".custom-select").forEach(s => {
        if (s !== ytSourceSelect) s.classList.remove("open");
      });
      if (!ytSourceSelect.classList.contains("open")) placeSelect(ytSourceSelect);
      ytSourceSelect.classList.toggle("open");
    });
    ytSourceOptions.addEventListener("click", (e) => {
      const opt = e.target.closest(".custom-option");
      if (!opt) return;
      e.stopPropagation();
      const val = opt.getAttribute("data-value");
      ytSourceHidden.value = val;
      const span = ytSourceTrigger.querySelector("span");
      if (span) span.textContent = opt.textContent;
      ytSourceOptions.querySelectorAll(".custom-option").forEach(o => o.classList.remove("active"));
      opt.classList.add("active");
      ytSourceSelect.classList.remove("open");
      ytSourceHidden.dispatchEvent(new Event("change"));
    });
    ytSourceHidden.addEventListener("change", () => {
      if (ytActiveTabId !== null && ytSourceHidden.value !== "") {
        chrome.tabs.sendMessage(ytActiveTabId, { type: "SET_SOURCE_TRACK", index: ytSourceHidden.value });
      }
    });
  }

  // --- İlk değerleri doldur ---
  getYTSettings().then((s) => {
    ytApplySettingsToUI(s);
    ytLastSavedSnapshot = ytCaptureSnapshot();
    ytUpdateFloatingBar();
    ytLoadCacheStats();
    ytSyncActiveVideoState();
    if (!ytPollTimer) ytPollTimer = setInterval(() => {
    if (document.getElementById("panel-youtube")?.classList.contains("active")) ytSyncActiveVideoState();
  }, 2000);
  });

  // --- Anlık önizleme (kaydetmeden) ---
  ["yt-font-size", "yt-bg-opacity"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      ytUpdatePreview();
      ytUpdateFloatingBar();
    });
  });
  ["yt-style-shadow", "yt-style-box", "yt-style-outline"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      ytUpdatePreview();
      ytUpdateFloatingBar();
    });
  });
  document.getElementById("yt-font-weight")?.addEventListener("change", () => {
    ytUpdatePreview();
    ytUpdateFloatingBar();
  });
  document.querySelectorAll("#yt-fontcolor-presets .yt-color-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      ytCurrentFontColor = btn.dataset.color;
      document.querySelectorAll("#yt-fontcolor-presets .yt-color-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      ytUpdatePreview();
      ytUpdateFloatingBar();
    });
  });
  document.querySelectorAll("#yt-bgcolor-presets .yt-color-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      ytCurrentBgColor = btn.dataset.color;
      document.querySelectorAll("#yt-bgcolor-presets .yt-color-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      ytUpdatePreview();
      ytUpdateFloatingBar();
    });
  });

  // --- Dirty takibi (tüm panel) ---
  panel.addEventListener("input", () => setTimeout(ytUpdateFloatingBar, 30));
  panel.addEventListener("change", () => setTimeout(ytUpdateFloatingBar, 30));
  panel.addEventListener("click", () => setTimeout(ytUpdateFloatingBar, 80));
  panel.querySelectorAll("input[type='hidden']").forEach(inp => {
    inp.addEventListener("change", ytUpdateFloatingBar);
  });

  // --- Kaydet / İptal ---
  document.getElementById("yt-save")?.addEventListener("click", async () => {
    // Anında geri bildirim: kayıt bitmeden çubuğu hemen gizle
    try { ytLastSavedSnapshot = ytCaptureSnapshot(); } catch (e) {}
    const ytBarEarly = document.getElementById("yt-floating-bar");
    if (ytBarEarly) ytBarEarly.hidden = true;

    const parts = parseInt(document.getElementById("yt-trans-parts")?.value, 10) || 3;
    const payload = {
      enabled: document.getElementById("yt-enabled").checked,
      targetLanguage: document.getElementById("yt-target-lang").value || "tr",
      preferredSourceLanguage: document.getElementById("yt-preferred-source").value || "auto",
      ytTranslationEngine: document.getElementById("yt-translation-engine")?.value || "inherit",
      ytModelMode: document.getElementById("yt-gemini-model").value === "__custom__" ? "custom" : "preset",
      geminiModel: document.getElementById("yt-gemini-model").value === "__custom__"
        ? normalizeModelName(document.getElementById("yt-custom-model")?.value)
        : normalizeModelName(document.getElementById("yt-gemini-model").value),
      geminiThinkingLevel: document.getElementById("yt-thinking-level").value || "MEDIUM",
      fontSize: parseInt(document.getElementById("yt-font-size").value, 10) || 24,
      styleShadow: document.getElementById("yt-style-shadow").checked,
      styleBox: document.getElementById("yt-style-box").checked,
      styleOutline: document.getElementById("yt-style-outline").checked,
      subtitleBgOpacity: parseInt(document.getElementById("yt-bg-opacity").value, 10) || 0,
      subtitleBgColor: ytCurrentBgColor,
      subtitleFontColor: ytCurrentFontColor,
      subtitleFontWeight: document.getElementById("yt-font-weight").value || "700",
      filterExtraExplanations: document.getElementById("yt-filter-extra").checked,
      translationParts: Math.min(6, Math.max(1, parts)),
      autoTranslate: document.getElementById("yt-auto-translate").checked,
      autoSaveTranslation: document.getElementById("yt-auto-save").checked,
      ytCommentsEnabled: document.getElementById("yt-comments-enabled").checked
    };
    await saveSettings(payload);
    ytUpdateBadge(payload.enabled);
    ytLastSavedSnapshot = ytCaptureSnapshot();
    ytUpdateFloatingBar();
    const statusBox = document.getElementById("yt-settings-status");
    if (statusBox) {
      statusBox.textContent = "YouTube ayarları kaydedildi.";
      statusBox.className = "settings-status-box status-success";
      statusBox.hidden = false;
      setTimeout(() => { statusBox.hidden = true; }, 2500);
    }
  });

  document.getElementById("yt-cancel")?.addEventListener("click", async () => {
    const s = await getYTSettings();
    ytApplySettingsToUI(s);
    setTimeout(() => {
      ytLastSavedSnapshot = ytCaptureSnapshot();
      ytUpdateFloatingBar();
      const statusBox = document.getElementById("yt-settings-status");
      if (statusBox) {
        statusBox.textContent = "Değişiklikler iptal edildi.";
        statusBox.className = "settings-status-box status-info";
        statusBox.hidden = false;
        setTimeout(() => { statusBox.hidden = true; }, 2000);
      }
    }, 100);
  });

  // --- Aktif video: manuel çeviri ---
  document.getElementById("yt-manual-translate")?.addEventListener("click", () => {
    if (ytActiveTabId !== null) {
      chrome.tabs.sendMessage(ytActiveTabId, { type: "START_TRANSLATION" });
    }
  });

  // --- Önbellek: tümünü temizle + onay ---
  document.getElementById("yt-cache-clear-all")?.addEventListener("click", () => {
    document.getElementById("yt-cache-confirm").hidden = false;
  });
  document.getElementById("yt-cache-confirm-cancel")?.addEventListener("click", () => {
    document.getElementById("yt-cache-confirm").hidden = true;
  });
  document.getElementById("yt-cache-confirm-ok")?.addEventListener("click", () => {
    document.getElementById("yt-cache-confirm").hidden = true;
    chrome.storage.local.get(["cacheIndex"], (result) => {
      const index = result.cacheIndex || {};
      const keysToRemove = Object.keys(index);
      keysToRemove.push("cacheIndex");
      chrome.storage.local.remove(keysToRemove, () => ytLoadCacheStats());
    });
  });

  // Depolama dışarıdan değişirse rozet + önbellek istatistiğini tazele
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled && document.getElementById("yt-enabled")) {
      const v = changes.enabled.newValue !== false;
      if (document.getElementById("yt-enabled").checked !== v) {
        document.getElementById("yt-enabled").checked = v;
        ytUpdateBadge(v);
      }
    }
    if (changes.cacheIndex) ytLoadCacheStats();
  });
}

// ============================================================
// AKILLI DOĞRULAYICI (TOTP, RFC 6238 — simge, düzenleme, site eşleştirme)
// ============================================================
function totpBase32Decode(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  s = String(s || "").trim().replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
  let bits = 0, val = 0;
  const out = [];
  for (const ch of s) {
    const i = A.indexOf(ch);
    if (i < 0) throw new Error("Geçersiz gizli anahtar.");
    val = (val << 5) | i;
    bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}

async function totpCode(secret, nowMs) {
  const key = await crypto.subtle.importKey("raw", totpBase32Decode(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const c = Math.floor(nowMs / 30000);
  const msg = new Uint8Array(8);
  let t = c;
  for (let i = 7; i >= 0; i--) { msg[i] = t & 255; t = Math.floor(t / 256); }
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1000000).padStart(6, "0");
}

function totpParseOtpauth(uri) {
  const u = new URL(uri.trim());
  if (u.protocol !== "otpauth:" || u.hostname.indexOf("totp") !== 0) throw new Error("Desteklenmeyen URI.");
  const secret = u.searchParams.get("secret");
  if (!secret) throw new Error("URI içinde secret yok.");
  let issuer = (u.searchParams.get("issuer") || "").trim();
  let label = decodeURIComponent(u.pathname.replace(/^\//, "")).trim();
  if (!issuer && label.includes(":")) {
    const idx = label.indexOf(":");
    issuer = label.slice(0, idx).trim();
    label = label.slice(idx + 1).trim();
  } else if (issuer && label.toLowerCase().indexOf(issuer.toLowerCase() + ":") === 0) {
    label = label.slice(issuer.length + 1).trim();
  }
  label = label || "Hesap";
  totpBase32Decode(secret);
  const domain = totpInferDomain({ issuer, label, domain: "" });
  return {
    id: "totp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    label,
    issuer,
    domain,
    icon: "",
    secret: secret.replace(/[\s-]/g, "")
  };
}

const TOTP_KNOWN_DOMAINS = {
  github: "github.com",
  gitlab: "gitlab.com",
  google: "google.com",
  gmail: "google.com",
  youtube: "youtube.com",
  discord: "discord.com",
  twitter: "x.com",
  "x.com": "x.com",
  steam: "steampowered.com",
  cloudflare: "cloudflare.com",
  microsoft: "microsoft.com",
  outlook: "outlook.com",
  live: "live.com",
  azure: "azure.com",
  amazon: "amazon.com",
  aws: "aws.amazon.com",
  instagram: "instagram.com",
  facebook: "facebook.com",
  meta: "meta.com",
  twitch: "twitch.tv",
  npm: "npmjs.com",
  vercel: "vercel.com",
  supabase: "supabase.com",
  binance: "binance.com",
  coinbase: "coinbase.com",
  kraken: "kraken.com",
  bybit: "bybit.com",
  okx: "okx.com",
  epic: "epicgames.com",
  riot: "riotgames.com",
  valorant: "playvalorant.com",
  reddit: "reddit.com",
  linkedin: "linkedin.com",
  bitwarden: "bitwarden.com",
  proton: "proton.me",
  paypal: "paypal.com",
  openai: "openai.com",
  chatgpt: "chatgpt.com",
  anthropic: "claude.ai",
  claude: "claude.ai",
  apple: "apple.com",
  icloud: "icloud.com",
  dropbox: "dropbox.com",
  slack: "slack.com",
  notion: "notion.so",
  figma: "figma.com",
  stripe: "stripe.com",
  spotify: "spotify.com",
  netflix: "netflix.com",
  adobe: "adobe.com",
  digitalocean: "digitalocean.com",
  hetzner: "hetzner.com",
  namecheap: "namecheap.com",
  godaddy: "godaddy.com",
  heroku: "heroku.com",
  netlify: "netlify.com",
  railway: "railway.app",
  docker: "docker.com",
  roblox: "roblox.com",
  ea: "ea.com",
  ubisoft: "ubisoft.com",
  blizzard: "battle.net",
  battlenet: "battle.net",
  playstation: "playstation.com",
  xbox: "xbox.com",
  nintendo: "nintendo.com",
  edevlet: "turkiye.gov.tr",
  turkiye: "turkiye.gov.tr",
  sahibinden: "sahibinden.com",
  trendyol: "trendyol.com",
  hepsiburada: "hepsiburada.com",
  n11: "n11.com",
  papara: "papara.com",
  btcturk: "btcturk.com",
  paribu: "paribu.com"
};

const TOTP_MONOGRAM_COLORS = [
  "#0d9488", "#0284c7", "#059669", "#d97706",
  "#e11d48", "#0891b2", "#ea580c", "#475569"
];

function totpCleanDomain(raw) {
  let s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  try {
    if (s.includes("://")) s = new URL(s).hostname.toLowerCase();
  } catch (e) { void e; }
  s = s.replace(/^www\./, "").split("/")[0].split(":")[0].trim();
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s) ? s : "";
}

function totpRootDomain(host) {
  const h = totpCleanDomain(host);
  if (!h) return "";
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  const last2 = parts.slice(-2).join(".");
  if (/^(co|com|org|net|gov|edu|gen|bel|pol|tsk|k12|av|dr)\.[a-z]{2}$/.test(last2) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return last2;
}

function totpInferDomain(acc) {
  const explicit = totpCleanDomain(acc.domain);
  if (explicit) return explicit;
  const hay = ((acc.issuer || "") + " " + (acc.label || "")).toLowerCase();
  const domMatch = hay.match(/\b([a-z0-9-]+\.(?:com|net|org|io|gg|tv|me|ai|so|dev|app|gov\.tr|com\.tr|co\.uk))\b/);
  if (domMatch && !hay.includes("@" + domMatch[1])) return domMatch[1];
  for (const [kw, dom] of Object.entries(TOTP_KNOWN_DOMAINS)) {
    if (kw.length <= 2) {
      if (new RegExp("(^|[^a-z0-9])" + kw + "([^a-z0-9]|$)").test(hay)) return dom;
    } else if (hay.includes(kw)) {
      return dom;
    }
  }
  return "";
}

function totpMonogramColor(seed) {
  let h = 0;
  const s = String(seed || "A");
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return TOTP_MONOGRAM_COLORS[Math.abs(h) % TOTP_MONOGRAM_COLORS.length];
}

function totpPrimaryTitle(a) {
  const issuer = (a.issuer || "").trim();
  let label = (a.label || "").trim();
  if (issuer && label.toLowerCase().indexOf(issuer.toLowerCase() + ":") === 0) {
    label = label.slice(issuer.length + 1).trim();
  }
  return issuer || label || "Hesap";
}

function totpSubtitle(a) {
  const issuer = (a.issuer || "").trim();
  let label = (a.label || "").trim();
  if (issuer && label.toLowerCase().indexOf(issuer.toLowerCase() + ":") === 0) {
    label = label.slice(issuer.length + 1).trim();
  }
  const dom = totpCleanDomain(a.domain);
  if (issuer && label && label.toLowerCase() !== issuer.toLowerCase()) {
    return dom ? label + " · " + dom : label;
  }
  return dom || "";
}

let refreshTotpActiveSite = null;

function setupAuthenticator() {
  const listEl = document.getElementById("totp-list");
  const timerEl = document.getElementById("totp-timer");
  const ringEl = document.getElementById("totp-ring-fg");
  const searchEl = document.getElementById("totp-search");
  const siteBannerEl = document.getElementById("totp-site-banner");
  const siteFavEl = document.getElementById("totp-site-fav");
  const siteTextEl = document.getElementById("totp-site-text");
  const addCardEl = document.getElementById("totp-add-card");
  const toggleAddBtn = document.getElementById("totp-toggle-add");
  const issuerEl = document.getElementById("totp-issuer");
  const labelEl = document.getElementById("totp-label");
  const domainEl = document.getElementById("totp-domain");
  const iconEl = document.getElementById("totp-icon");
  const secretEl = document.getElementById("totp-secret");
  const useActiveSiteBtn = document.getElementById("totp-use-active-site");

  const editModal = document.getElementById("totp-edit-modal");
  const editIdEl = document.getElementById("totp-edit-id");
  const editIssuerEl = document.getElementById("totp-edit-issuer");
  const editLabelEl = document.getElementById("totp-edit-label");
  const editDomainEl = document.getElementById("totp-edit-domain");
  const editIconEl = document.getElementById("totp-edit-icon");
  const editUseSiteBtn = document.getElementById("totp-edit-use-site");

  if (!listEl) return;

  let accounts = [];
  let siteUsage = {};
  let activeHost = "";
  let activeRoot = "";
  let lastStep = -1;
  let searchQuery = "";
  const RING_CIRC = 97.39;

  const saveAccounts = () => chrome.storage.local.set({ totpAccounts: accounts });
  const saveUsage = () => chrome.storage.local.set({ totpSiteUsage: siteUsage });

  function queryActiveSite(cb) {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const t = tabs && tabs[0];
        const url = (t && t.url) || "";
        if (/^https?:\/\//i.test(url)) {
          activeHost = totpCleanDomain(url);
          activeRoot = totpRootDomain(activeHost);
        } else {
          activeHost = "";
          activeRoot = "";
        }
        if (cb) cb();
      });
    } catch (e) {
      activeHost = "";
      activeRoot = "";
      if (cb) cb();
    }
  }

  refreshTotpActiveSite = () => {
    queryActiveSite(() => render(true));
  };

  function getMatchScore(acc) {
    if (!activeRoot && !activeHost) return { score: 0, count: 0, lastUsed: 0 };
    const uRoot = (activeRoot && siteUsage[activeRoot] && siteUsage[activeRoot][acc.id]) || null;
    const uHost = (activeHost && siteUsage[activeHost] && siteUsage[activeHost][acc.id]) || null;
    const u = uHost || uRoot;
    if (u && u.count > 0) {
      return { score: 3, count: u.count || 0, lastUsed: u.lastUsed || 0 };
    }
    const accDom = totpCleanDomain(acc.domain);
    const accRoot = totpRootDomain(accDom);
    if (accDom && (accDom === activeHost || accRoot === activeRoot)) {
      return { score: 2, count: 0, lastUsed: 0 };
    }
    const infDom = totpInferDomain(acc);
    if (infDom && (infDom === activeHost || totpRootDomain(infDom) === activeRoot)) {
      return { score: 1, count: 0, lastUsed: 0 };
    }
    const siteBrand = (activeRoot || "").split(".")[0];
    if (siteBrand && siteBrand.length >= 3) {
      const hay = ((acc.issuer || "") + " " + (acc.label || "")).toLowerCase();
      if (hay.includes(siteBrand)) return { score: 1, count: 0, lastUsed: 0 };
    }
    return { score: 0, count: 0, lastUsed: 0 };
  }

  function recordCopyForActiveSite(acc) {
    if (!activeRoot) return;
    if (!siteUsage[activeRoot]) siteUsage[activeRoot] = {};
    const prev = siteUsage[activeRoot][acc.id] || { count: 0, lastUsed: 0 };
    siteUsage[activeRoot][acc.id] = {
      count: (prev.count || 0) + 1,
      lastUsed: Date.now()
    };
    saveUsage();
    if (!totpCleanDomain(acc.domain) && !totpInferDomain(acc)) {
      acc.domain = activeRoot;
      saveAccounts();
    }
  }

  function buildAccountIconEl(acc) {
    const wrap = document.createElement("div");
    wrap.className = "totp-icon-wrap";
    const title = totpPrimaryTitle(acc);
    const customIcon = (acc.icon || "").trim();
    if (customIcon) {
      wrap.textContent = customIcon;
      wrap.style.backgroundColor = "var(--bg-secondary)";
      wrap.style.color = "var(--text-primary)";
      wrap.style.fontSize = "19px";
      return wrap;
    }
    const setMonogram = () => {
      wrap.classList.remove("has-img");
      wrap.innerHTML = "";
      wrap.style.backgroundColor = totpMonogramColor(title);
      wrap.style.color = "#ffffff";
      wrap.textContent = title.charAt(0).toUpperCase() || "?";
    };
    const dom = totpInferDomain(acc);
    if (dom) {
      wrap.classList.add("has-img");
      const img = document.createElement("img");
      img.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(dom) + "&sz=64";
      img.alt = "";
      img.draggable = false;
      img.addEventListener("error", setMonogram, { once: true });
      img.addEventListener("load", () => {
        if (img.naturalWidth <= 16 && img.naturalHeight <= 16) setMonogram();
      }, { once: true });
      wrap.appendChild(img);
    } else {
      setMonogram();
    }
    return wrap;
  }

  function openEditModal(acc) {
    if (!editModal) return;
    editIdEl.value = acc.id;
    editIssuerEl.value = acc.issuer || "";
    editLabelEl.value = acc.label || "";
    editDomainEl.value = acc.domain || totpInferDomain(acc) || "";
    editIconEl.value = acc.icon || "";
    editModal.hidden = false;
    editIssuerEl.focus();
  }

  function closeEditModal() {
    if (editModal) editModal.hidden = true;
  }

  function render(force) {
    if (!accounts.length) {
      if (siteBannerEl) siteBannerEl.hidden = true;
      if (addCardEl) addCardEl.hidden = false;
      listEl.innerHTML = '<div class="yt-cache-empty">Henüz hesap yok. Yukarıdan yeni bir doğrulama anahtarı ekle.</div>';
      return;
    }

    const q = searchQuery.trim().toLowerCase();
    const ranked = accounts
      .map((acc, origIdx) => ({ acc, origIdx, m: getMatchScore(acc) }))
      .filter(({ acc }) => {
        if (!q) return true;
        const hay = [acc.issuer, acc.label, acc.domain, totpInferDomain(acc)].join(" ").toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (b.m.score !== a.m.score) return b.m.score - a.m.score;
        if (b.m.count !== a.m.count) return b.m.count - a.m.count;
        if (b.m.lastUsed !== a.m.lastUsed) return b.m.lastUsed - a.m.lastUsed;
        return a.origIdx - b.origIdx;
      });

    const matchCount = ranked.filter((x) => x.m.score > 0).length;
    if (siteBannerEl) {
      if (activeRoot && matchCount > 0) {
        siteBannerEl.hidden = false;
        if (siteFavEl) {
          siteFavEl.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(activeRoot) + "&sz=32";
          siteFavEl.style.display = "";
          siteFavEl.onerror = () => { siteFavEl.style.display = "none"; };
        }
        if (siteTextEl) {
          siteTextEl.textContent = activeRoot + " için eşleşen " + (matchCount > 1 ? matchCount + " kod" : "kod") + " en üstte";
        }
      } else {
        siteBannerEl.hidden = true;
      }
    }

    if (!ranked.length) {
      listEl.innerHTML = '<div class="yt-cache-empty">Aramayla eşleşen hesap bulunamadı.</div>';
      return;
    }

    if (force || listEl.querySelector(".yt-cache-empty")) {
      lastStep = -1;
      listEl.innerHTML = "";
      ranked.forEach(({ acc, m }) => {
        const isMatched = m.score > 0;
        const card = document.createElement("div");
        card.className = "totp-card" + (isMatched ? " is-matched" : "");
        card.dataset.id = acc.id;

        card.appendChild(buildAccountIconEl(acc));

        const info = document.createElement("div");
        info.className = "totp-card-info";
        const head = document.createElement("div");
        head.className = "totp-card-head";
        const titleEl = document.createElement("span");
        titleEl.className = "totp-card-title";
        titleEl.textContent = totpPrimaryTitle(acc);
        head.appendChild(titleEl);
        if (isMatched) {
          const tag = document.createElement("span");
          tag.className = "totp-match-tag";
          tag.textContent = "Bu site";
          head.appendChild(tag);
        }
        info.appendChild(head);

        const subStr = totpSubtitle(acc);
        if (subStr) {
          const subEl = document.createElement("span");
          subEl.className = "totp-card-sub";
          subEl.textContent = subStr;
          info.appendChild(subEl);
        }
        card.appendChild(info);

        const right = document.createElement("div");
        right.className = "totp-card-right";
        const codeEl = document.createElement("span");
        codeEl.className = "totp-code";
        codeEl.title = "Kopyalamak için tıkla";
        codeEl.textContent = "••• •••";
        right.appendChild(codeEl);

        const acts = document.createElement("div");
        acts.className = "totp-card-actions";
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "totp-icon-btn";
        editBtn.title = "Düzenle";
        editBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';
        editBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openEditModal(acc);
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "totp-icon-btn danger";
        delBtn.title = "Sil";
        delBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!confirm('"' + totpPrimaryTitle(acc) + '" hesabı silinsin mi?')) return;
          accounts = accounts.filter((x) => x.id !== acc.id);
          saveAccounts();
          render(true);
        });

        acts.appendChild(editBtn);
        acts.appendChild(delBtn);
        right.appendChild(acts);
        card.appendChild(right);

        card.addEventListener("click", (e) => {
          if (e.target.closest(".totp-icon-btn")) return;
          const code = codeEl.dataset.code;
          if (!code || code.length < 6) return;
          copyToClipboard(code).then(() => {
            recordCopyForActiveSite(acc);
            card.classList.add("is-copied");
            const prevText = code.slice(0, 3) + " " + code.slice(3);
            codeEl.textContent = "Kopyalandı ✓";
            setTimeout(() => {
              card.classList.remove("is-copied");
              const cur = codeEl.dataset.code;
              codeEl.textContent = cur ? (cur.slice(0, 3) + " " + cur.slice(3)) : prevText;
            }, 1250);
          });
        });

        listEl.appendChild(card);
      });
    }
    tick();
  }

  async function tick() {
    const now = Date.now();
    const step = Math.floor(now / 30000);
    const rem = 30 - (Math.floor(now / 1000) % 30);
    if (timerEl) timerEl.textContent = String(rem);
    if (ringEl) {
      ringEl.style.strokeDashoffset = String(RING_CIRC * (1 - rem / 30));
      ringEl.classList.toggle("danger", rem <= 4);
      ringEl.classList.toggle("warn", rem > 4 && rem <= 8);
    }
    if (step === lastStep) return;
    lastStep = step;
    for (const card of listEl.querySelectorAll(".totp-card")) {
      const acc = accounts.find((x) => x.id === card.dataset.id);
      const codeEl = card.querySelector(".totp-code");
      if (!acc || !codeEl) continue;
      try {
        const code = await totpCode(acc.secret, now);
        codeEl.dataset.code = code;
        if (!card.classList.contains("is-copied")) {
          codeEl.textContent = code.slice(0, 3) + " " + code.slice(3);
        }
      } catch (e) {
        codeEl.textContent = "Hata";
      }
    }
  }

  if (toggleAddBtn && addCardEl) {
    toggleAddBtn.addEventListener("click", () => {
      addCardEl.hidden = !addCardEl.hidden;
      if (!addCardEl.hidden && issuerEl) issuerEl.focus();
    });
  }

  if (searchEl) {
    searchEl.addEventListener("input", () => {
      searchQuery = searchEl.value;
      render(true);
    });
  }

  if (useActiveSiteBtn && domainEl) {
    useActiveSiteBtn.addEventListener("click", () => {
      if (activeRoot) {
        domainEl.value = activeRoot;
        if (issuerEl && !issuerEl.value.trim()) {
          const brand = activeRoot.split(".")[0];
          issuerEl.value = brand.charAt(0).toUpperCase() + brand.slice(1);
        }
      } else {
        alert("Aktif sekmede geçerli bir web sitesi bulunamadı.");
      }
    });
  }

  if (editUseSiteBtn && editDomainEl) {
    editUseSiteBtn.addEventListener("click", () => {
      if (activeRoot) editDomainEl.value = activeRoot;
      else alert("Aktif sekmede geçerli bir web sitesi bulunamadı.");
    });
  }

  document.getElementById("totp-edit-close")?.addEventListener("click", closeEditModal);
  document.getElementById("totp-edit-cancel")?.addEventListener("click", closeEditModal);
  document.getElementById("totp-edit-save")?.addEventListener("click", () => {
    const id = editIdEl.value;
    const acc = accounts.find((x) => x.id === id);
    if (!acc) { closeEditModal(); return; }
    acc.issuer = editIssuerEl.value.trim();
    acc.label = editLabelEl.value.trim() || acc.issuer || "Hesap";
    acc.domain = totpCleanDomain(editDomainEl.value) || editDomainEl.value.trim().toLowerCase();
    acc.icon = editIconEl.value.trim();
    saveAccounts();
    closeEditModal();
    render(true);
  });

  document.getElementById("totp-add-btn").addEventListener("click", () => {
    const raw = secretEl.value.trim();
    if (!raw) { alert("Gizli anahtar veya otpauth:// bağlantısı girin."); return; }
    try {
      let acc;
      if (raw.toLowerCase().indexOf("otpauth://") === 0) {
        acc = totpParseOtpauth(raw);
        if (issuerEl && issuerEl.value.trim()) acc.issuer = issuerEl.value.trim();
        if (labelEl && labelEl.value.trim()) acc.label = labelEl.value.trim();
        if (domainEl && domainEl.value.trim()) acc.domain = totpCleanDomain(domainEl.value) || domainEl.value.trim().toLowerCase();
        if (iconEl && iconEl.value.trim()) acc.icon = iconEl.value.trim();
      } else {
        totpBase32Decode(raw);
        const issuerVal = (issuerEl && issuerEl.value.trim()) || "";
        const labelVal = (labelEl && labelEl.value.trim()) || issuerVal || "Hesap";
        const domVal = (domainEl && (totpCleanDomain(domainEl.value) || domainEl.value.trim().toLowerCase())) || "";
        acc = {
          id: "totp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
          issuer: issuerVal,
          label: labelVal,
          domain: domVal || totpInferDomain({ issuer: issuerVal, label: labelVal, domain: "" }),
          icon: (iconEl && iconEl.value.trim()) || "",
          secret: raw.replace(/[\s-]/g, "")
        };
      }
      accounts.unshift(acc);
      saveAccounts();
      if (issuerEl) issuerEl.value = "";
      if (labelEl) labelEl.value = "";
      if (domainEl) domainEl.value = "";
      if (iconEl) iconEl.value = "";
      secretEl.value = "";
      if (addCardEl) addCardEl.hidden = true;
      render(true);
    } catch (e) {
      alert("Eklenemedi: " + e.message);
    }
  });

  document.getElementById("totp-import-btn").addEventListener("click", () => document.getElementById("totp-file-input").click());
  document.getElementById("totp-file-input").addEventListener("change", (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const text = String(r.result || "");
        let items = [];
        try {
          const j = JSON.parse(text);
          items = Array.isArray(j) ? j : (j.accounts || []);
        } catch (err) {
          void err;
          items = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        }
        let added = 0;
        for (const it of items) {
          try {
            if (typeof it === "string" && it.toLowerCase().indexOf("otpauth://") === 0) {
              accounts.unshift(totpParseOtpauth(it));
              added++;
            } else if (typeof it === "string") {
              totpBase32Decode(it);
              accounts.unshift({ id: "totp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7), label: "Hesap", issuer: "", domain: "", icon: "", secret: it.replace(/[\s-]/g, "") });
              added++;
            } else if (it && it.secret) {
              totpBase32Decode(it.secret);
              const issuer = String(it.issuer || "");
              const label = String(it.label || it.name || "Hesap");
              const domain = totpCleanDomain(it.domain) || totpInferDomain({ issuer, label, domain: "" });
              accounts.unshift({
                id: "totp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
                label,
                issuer,
                domain,
                icon: String(it.icon || ""),
                secret: String(it.secret).replace(/[\s-]/g, "")
              });
              added++;
            }
          } catch (err) { void err; }
        }
        if (!added) { alert("Dosyada geçerli hesap bulunamadı."); return; }
        saveAccounts();
        render(true);
        alert(added + " hesap içe aktarıldı.");
      } catch (err) {
        alert("Dosya okunamadı: " + err.message);
      }
    };
    r.readAsText(f);
  });

  document.getElementById("totp-export-btn").addEventListener("click", () => {
    if (!accounts.length) { alert("Yedeklenecek hesap yok."); return; }
    const payload = accounts.map((a) => ({
      label: a.label,
      issuer: a.issuer || "",
      domain: a.domain || "",
      icon: a.icon || "",
      secret: a.secret
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    a.href = url;
    a.download = "authenticator-backup-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });

  chrome.storage.local.get(["totpAccounts", "totpSiteUsage"], (res) => {
    accounts = Array.isArray(res.totpAccounts) ? res.totpAccounts : [];
    siteUsage = (res.totpSiteUsage && typeof res.totpSiteUsage === "object") ? res.totpSiteUsage : {};
    queryActiveSite(() => render(true));
  });
  setInterval(tick, 1000);
}

// ============================================================
// MUZIK BUL (sekme sesi -> Shazam, anahtarsiz)
// Bulana kadar dinler (6 sn'de bir son 12 sn'yi sorgular), 60 sn'de birakir.
// ============================================================
function openMusicCapture() {
  return new Promise((resolve, reject) => {
    chrome.tabCapture.capture({ audio: true, video: false }, async (stream) => {
      if (!stream) {
        reject(new Error(chrome.runtime.lastError ? chrome.runtime.lastError.message : "Sekme sesi alınamadı. (chrome:// sayfalarında çalışmaz)"));
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      try { await ctx.resume(); } catch (e) { void e; }
      // AudioWorklet: ana threadden bagimsiz, parca dusurmez.
      try {
        await ctx.audioWorklet.addModule(chrome.runtime.getURL("music-worklet.js"));
      } catch (e) {
        try { stream.getTracks().forEach((t) => t.stop()); } catch (err) { void err; }
        try { ctx.close(); } catch (err) { void err; }
        reject(new Error("Ses motoru başlatılamadı: " + e.message));
        return;
      }
      const src = ctx.createMediaStreamSource(stream);
      // Dinleme <audio> elemanıyla geri çalınır: tabCapture yakalayınca
      // sekmenin kendi çıkışı kesilir, sesi uzantının geri vermesi gerekir.
      // WebAudio hattı (src->destination) işlemeden geçirip kaliteyi düşürür,
      // o yüzden duyulan yol element olur; analiz dalı (src->node) sessizdir.
      const node = new AudioWorkletNode(ctx, "music-capture", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2 });
      const zero = ctx.createGain();
      zero.gain.value = 0;
      node.connect(zero);
      zero.connect(ctx.destination);
      src.connect(node);
      const audio = new Audio();
      audio.srcObject = stream;
      audio.volume = 1;
      try { await audio.play(); }
      catch (e) { try { src.connect(ctx.destination); } catch (err) { void err; } }
      const cleanup = () => {
        try { audio.pause(); } catch (e) { void e; }
        try { audio.srcObject = null; } catch (e) { void e; }
        try { src.disconnect(); } catch (e) { void e; }
        try { node.disconnect(); } catch (e) { void e; }
        try { zero.disconnect(); } catch (e) { void e; }
        try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { void e; }
        try { ctx.close(); } catch (e) { void e; }
      };
      resolve({ ctx, node, cleanup });
    });
  });
}

function drainWorklet(node) {
  return new Promise((resolve) => {
    node.port.onmessage = (e) => resolve(e.data);
    node.port.postMessage("get");
  });
}

// Ham mono (ctx ornekleme hizinda) -> 16kHz int16 + istatistik
function resampleTo16k(mono, rate) {
  const got = mono.length;
  const step = Math.max(1, Math.floor(got / 4000));
  let sum = 0, cnt = 0, peak = 0;
  for (let i = 0; i < got; i += step) { sum += mono[i] * mono[i]; cnt++; const a = Math.abs(mono[i]); if (a > peak) peak = a; }
  const rms = Math.sqrt(sum / Math.max(1, cnt));
  const outLen = Math.floor((got / rate) * 16000);
  const i16 = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = (i * rate) / 16000;
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, got - 1);
    const f = pos - i0;
    const s = Math.max(-1, Math.min(1, mono[i0] * (1 - f) + mono[i1] * f));
    i16[i] = s < 0 ? s * 32768 : s * 32767;
  }
  return { i16, rms: Math.round(rms * 1000) / 1000, peak: Math.round(peak * 1000) / 1000, seconds: Math.round((got / rate) * 10) / 10 };
}

// Teshis: son muzik kaydi (hata durumunda WAV indirilir)
let lastMusicCapture = null;

function downloadLastMusicWav() {
  if (!lastMusicCapture) return;
  const i16 = lastMusicCapture.samples;
  const buf = new ArrayBuffer(44 + i16.length * 2);
  const v = new DataView(buf);
  const wstr = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  wstr(0, "RIFF"); v.setUint32(4, 36 + i16.length * 2, true); wstr(8, "WAVE");
  wstr(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); wstr(36, "data");
  v.setUint32(40, i16.length * 2, true);
  for (let i = 0; i < i16.length; i++) v.setInt16(44 + i * 2, i16[i], true);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  a.download = "muzik-bul-kayit.wav";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function setupMusicPanel() {
  const btn = document.getElementById("music-find-btn");
  if (!btn) return;
  const spinner = btn.querySelector(".loader-spinner");
  const progSec = document.getElementById("music-progress-section");
  const progLabel = document.getElementById("music-progress-label");
  const progPct = document.getElementById("music-progress-percent");
  const progFill = document.getElementById("music-progress-fill");
  const card = document.getElementById("music-result-card");
  const out = document.getElementById("music-output");

  let musicListening = false;
  let musicStopReq = false;

  btn.addEventListener("click", async () => {
    // Dinlerken basilirsa durdur
    if (musicListening) {
      musicStopReq = true;
      return;
    }
    musicListening = true;
    musicStopReq = false;
    const labelSpan = btn.querySelector("span");
    const origLabel = labelSpan ? labelSpan.textContent : "";
    if (labelSpan) labelSpan.textContent = "Durdur";
    if (spinner) spinner.hidden = false;
    if (card) card.hidden = true;
    if (progSec) progSec.hidden = false;
    if (progLabel) progLabel.textContent = "Dinleniyor... (bulunca durur)";
    const setPct = (p) => {
      const v = Math.round(p * 100) + "%";
      if (progPct) progPct.textContent = v;
      if (progFill) progFill.style.width = v;
    };
    setPct(0);
    // 6 sn'de bir biriken sesin son 12 sn'sini sorgula, 60 sn'de birak
    const TIMEOUT = 60, POLL = 3, STEP = 6, WIN = 12;
    const t0 = Date.now();
    const elapsed = () => (Date.now() - t0) / 1000;
    let cap = null;
    let acc = new Float32Array(0);
    let lastAttemptAt = 0;
    let track = null;
    try {
      cap = await openMusicCapture();
      const rate = cap.ctx.sampleRate;
      while (!musicStopReq && elapsed() < TIMEOUT) {
        await new Promise((r) => setTimeout(r, POLL * 1000));
        if (musicStopReq) break;
        try {
          const chunk = await drainWorklet(cap.node);
          if (chunk && chunk.length) {
            const merged = new Float32Array(acc.length + chunk.length);
            merged.set(acc, 0);
            merged.set(chunk, acc.length);
            acc = merged.length > rate * 70 ? merged.slice(merged.length - rate * 70) : merged;
          }
        } catch (e) { void e; }
        setPct(Math.min(elapsed() / TIMEOUT, 1));
        if (progLabel) progLabel.textContent = `Dinleniyor... (${Math.floor(elapsed())} sn)`;
        if (elapsed() - lastAttemptAt >= STEP && acc.length >= rate * 3) {
          lastAttemptAt = elapsed();
          const winLen = Math.min(acc.length, rate * WIN);
          const R = resampleTo16k(acc.slice(acc.length - winLen), rate);
          lastMusicCapture = { samples: R.i16, seconds: R.seconds, rms: R.rms, peak: R.peak };
          if (R.rms < 0.005) continue; // sessiz pencereyi sorgulama
          if (progLabel) progLabel.textContent = "Tanınıyor...";
          try {
            if (typeof shazamSignatureUri !== "function") throw new Error("İmza modülü yüklenemedi.");
            const sig = shazamSignatureUri(R.i16);
            if (!sig) throw new Error("Ses imzası üretilemedi.");
            track = await new Promise((resolve, reject) => {
              chrome.runtime.sendMessage({ action: "shazam-recognize-uri", uri: sig.uri, samplems: sig.samplems }, (res) => {
                if (chrome.runtime.lastError) { reject(new Error(chrome.runtime.lastError.message)); return; }
                if (res && res.success) resolve(res.track);
                else reject(new Error(res && res.error ? res.error : "Bilinmeyen hata."));
              });
            });
            break;
          } catch (e) {
            if (e && /^Eşleşme bulunamadı/.test(e.message)) continue; // dinlemeye devam
            throw e;
          }
        }
      }
      if (cap) { try { cap.cleanup(); } catch (e) { void e; } cap = null; }
      if (track) {
        const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const spotifyUrl = "https://open.spotify.com/search/" + encodeURIComponent([track.title, track.artist].filter(Boolean).join(" "));
        out.innerHTML = (track.cover ? `<img src="${esc(track.cover)}" alt="" style="width:72px;height:72px;border-radius:8px;object-fit:cover;flex-shrink:0;">` : "")
          + `<div style="flex:1;min-width:0;"><div style="font-weight:700;">${esc(track.title) || "Bilinmiyor"}</div>`
          + `<div style="opacity:.75;">${esc(track.artist)}</div>`
          + (track.album ? `<div style="opacity:.6;font-size:12px;">${esc(track.album)}${track.year ? " (" + esc(track.year) + ")" : ""}</div>` : "")
          + `</div>`;
        out.style.display = "flex";
        out.style.gap = "10px";
        out.style.alignItems = "center";
        out.style.position = "relative";
        out.style.paddingBottom = "30px";
        const spBtn = document.createElement("button");
        spBtn.title = "Spotify'da Aç";
        spBtn.setAttribute("aria-label", "Spotify'da Aç");
        spBtn.style.cssText = "position:absolute;right:8px;bottom:6px;background:transparent;border:none;cursor:pointer;padding:4px;border-radius:50%;line-height:0;";
        spBtn.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="#1DB954"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.36.719 1.02.42 1.56-.299.421-1.02.599-1.56.3z"/></svg>`;
        spBtn.addEventListener("click", () => { chrome.tabs.create({ url: spotifyUrl }); });
        out.appendChild(spBtn);
        card.hidden = false;
        if (progSec) progSec.hidden = true;
      } else if (musicStopReq) {
        out.style.display = "";
        out.style.position = "";
        out.style.paddingBottom = "";
        out.textContent = "Durduruldu.";
        if (card) card.hidden = false;
        if (progSec) progSec.hidden = true;
      } else {
        throw new Error("60 sn dinlendi, bulunamadı.");
      }
    } catch (e) {
      const outEl = document.getElementById("music-output");
      outEl.style.display = "";
      outEl.style.position = "";
      outEl.style.paddingBottom = "";
      displayError("music-output", e.message);
      // Teshis bilgisi + kayit indirme: sorunun kayitta mi eslesmede mi oldugunu ayirir
      if (outEl && lastMusicCapture) {
        const info = document.createElement("div");
        info.style.cssText = "margin-top:8px;font-size:11px;opacity:.7;";
        info.textContent = `Kayıt: ${lastMusicCapture.seconds} sn, seviye RMS ${lastMusicCapture.rms}, tepe ${lastMusicCapture.peak}`;
        outEl.appendChild(info);
        const dl = document.createElement("button");
        dl.className = "btn btn-secondary btn-small";
        dl.style.marginTop = "8px";
        dl.textContent = "Kaydı İndir (WAV)";
        dl.addEventListener("click", downloadLastMusicWav);
        outEl.appendChild(dl);
      }
      if (card) card.hidden = false;
      if (progSec) progSec.hidden = true;
    } finally {
      if (cap) { try { cap.cleanup(); } catch (e) { void e; } }
      musicListening = false;
      musicStopReq = false;
      if (labelSpan) labelSpan.textContent = origLabel;
      if (spinner) spinner.hidden = true;
    }
  });
}

// ============================================================
// SADELEŞTİRİLMİŞ SES MİKSERİ (düz kart listesi, hızlı filtre, tek tık sıfırla)
// ============================================================
let soundFilterMode = "auto"; // "auto" | "active" | "all"

function setupSoundPanel() {
  const activeBtn = document.getElementById("sound-filter-active");
  const allBtn = document.getElementById("sound-filter-all");
  const resetBtn = document.getElementById("sound-reset-all");

  const setFilter = (mode) => {
    soundFilterMode = mode;
    if (activeBtn) activeBtn.classList.toggle("active", mode === "active");
    if (allBtn) allBtn.classList.toggle("active", mode === "all");
    renderSoundList();
  };

  activeBtn?.addEventListener("click", () => setFilter("active"));
  allBtn?.addEventListener("click", () => setFilter("all"));

  resetBtn?.addEventListener("click", async () => {
    try {
      const tabs = await chrome.tabs.query({});
      await Promise.all(tabs.map((t) => new Promise((resolve) => {
        if (t.mutedInfo && t.mutedInfo.muted) {
          chrome.tabs.update(t.id, { muted: false }, () => resolve());
        } else {
          resolve();
        }
      })));
      await Promise.all(tabs.map((t) => new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: "mixer-set-volume", tabId: t.id, volume: 100 }, () => resolve());
      })));
    } catch (e) { void e; }
    renderSoundList();
  });
}

function soundShowError(msg) {
  const el = document.getElementById("sound-error");
  if (!el) return;
  if (!msg) { el.hidden = true; return; }
  el.textContent = msg;
  el.hidden = false;
}

function renderSoundList() {
  const listEl = document.getElementById("sound-list");
  const activeBtn = document.getElementById("sound-filter-active");
  const allBtn = document.getElementById("sound-filter-all");
  const resetBtn = document.getElementById("sound-reset-all");
  if (!listEl) return;
  soundShowError(null);

  const SPK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
  const SPKX = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';

  Promise.all([
    chrome.tabs.query({}),
    new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: "mixer-get-state" }, (res) => {
        resolve(res && res.success ? res : { gains: {}, captured: [] });
      });
    })
  ]).then(([tabs, state]) => {
    const gains = state.gains || {};
    const supportedTabs = tabs.filter((t) => {
      if (!t.url) return true;
      if (/^(chrome|edge|about|chrome-extension|view-source|devtools|chrome-search):/i.test(t.url)) return false;
      try {
        if (/(^|\.)chromewebstore\.google\.com$/i.test(new URL(t.url).hostname || "")) return false;
      } catch (e) { void e; }
      return true;
    });

    const isAdjusted = (t) => (gains[t.id] !== undefined && gains[t.id] < 100) || (t.mutedInfo && t.mutedInfo.muted);
    const activeTabs = supportedTabs.filter((t) => t.audible || isAdjusted(t));
    const hasAnyModified = supportedTabs.some(isAdjusted);

    if (soundFilterMode === "auto") {
      soundFilterMode = activeTabs.length > 0 ? "active" : "all";
    }
    if (activeBtn) {
      activeBtn.textContent = "Ses Çalanlar (" + activeTabs.length + ")";
      activeBtn.classList.toggle("active", soundFilterMode === "active");
    }
    if (allBtn) {
      allBtn.textContent = "Tüm Sekmeler (" + supportedTabs.length + ")";
      allBtn.classList.toggle("active", soundFilterMode === "all");
    }
    if (resetBtn) resetBtn.hidden = !hasAnyModified;

    const shownTabs = (soundFilterMode === "active" ? activeTabs : supportedTabs)
      .slice()
      .sort((a, b) =>
        ((b.audible ? 1 : 0) - (a.audible ? 1 : 0)) ||
        ((isAdjusted(b) ? 1 : 0) - (isAdjusted(a) ? 1 : 0)) ||
        ((b.active ? 1 : 0) - (a.active ? 1 : 0)) ||
        (a.windowId - b.windowId) ||
        (a.index - b.index)
      );

    listEl.innerHTML = "";
    if (!shownTabs.length) {
      const empty = document.createElement("div");
      empty.className = "sound-empty-state";
      empty.innerHTML = '<span>' + (soundFilterMode === "active" ? "Şu an ses çalan sekme yok." : "Desteklenen açık sekme yok.") + '</span>';
      if (soundFilterMode === "active" && supportedTabs.length > 0) {
        const showAllBtn = document.createElement("button");
        showAllBtn.type = "button";
        showAllBtn.className = "btn btn-secondary btn-small";
        showAllBtn.textContent = "Tüm Sekmeleri Göster";
        showAllBtn.addEventListener("click", () => {
          soundFilterMode = "all";
          renderSoundList();
        });
        empty.appendChild(showAllBtn);
      }
      listEl.appendChild(empty);
      return;
    }

    shownTabs.forEach((tab) => {
      const isMuted = !!(tab.mutedInfo && tab.mutedInfo.muted);
      const curVol = gains[tab.id] !== undefined ? gains[tab.id] : 100;

      const card = document.createElement("div");
      card.className = "sound-card" + (tab.audible ? " is-playing" : "") + (isMuted ? " is-muted" : "");

      const top = document.createElement("div");
      top.className = "sound-card-top";

      const fav = document.createElement("div");
      fav.className = "sound-card-fav";
      if (tab.favIconUrl) {
        const img = document.createElement("img");
        img.src = tab.favIconUrl;
        img.alt = "";
        img.draggable = false;
        img.addEventListener("error", () => {
          img.remove();
          fav.textContent = (tab.title || "?").trim().charAt(0).toUpperCase() || "?";
        }, { once: true });
        fav.appendChild(img);
      } else {
        fav.textContent = (tab.title || "?").trim().charAt(0).toUpperCase() || "?";
      }
      if (tab.audible) {
        const dot = document.createElement("span");
        dot.className = "sound-playing-badge";
        dot.title = "Ses çalıyor";
        fav.appendChild(dot);
      }
      top.appendChild(fav);

      const title = document.createElement("span");
      title.className = "sound-card-title";
      title.textContent = tab.title || "Sekme";
      title.title = (tab.title || "") + " — sekmeye gitmek için tıkla";
      title.addEventListener("click", () => {
        chrome.windows.update(tab.windowId, { focused: true }, () => { void chrome.runtime.lastError; });
        chrome.tabs.update(tab.id, { active: true }, () => { void chrome.runtime.lastError; });
      });
      top.appendChild(title);

      const muteBtn = document.createElement("button");
      muteBtn.type = "button";
      muteBtn.className = "sound-mute-btn" + (isMuted ? " muted" : "");
      muteBtn.innerHTML = isMuted ? SPKX : SPK;
      muteBtn.title = isMuted ? "Sesi aç" : "Sessize al";
      muteBtn.addEventListener("click", () => {
        chrome.tabs.get(tab.id, (fresh) => {
          if (chrome.runtime.lastError || !fresh) return;
          const next = !(fresh.mutedInfo && fresh.mutedInfo.muted);
          chrome.tabs.update(tab.id, { muted: next }, (updated) => {
            if (chrome.runtime.lastError || !updated) return;
            const mutedNow = !!(updated.mutedInfo && updated.mutedInfo.muted);
            muteBtn.innerHTML = mutedNow ? SPKX : SPK;
            muteBtn.classList.toggle("muted", mutedNow);
            muteBtn.title = mutedNow ? "Sesi aç" : "Sessize al";
            card.classList.toggle("is-muted", mutedNow);
            if (resetBtn && mutedNow) resetBtn.hidden = false;
          });
        });
      });
      top.appendChild(muteBtn);
      card.appendChild(top);

      const ctrls = document.createElement("div");
      ctrls.className = "sound-card-controls";

      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "100";
      slider.value = String(curVol);
      slider.className = "sound-card-slider";
      slider.title = "Ses seviyesi";

      const pct = document.createElement("span");
      pct.className = "sound-card-pct";
      pct.textContent = curVol + "%";
      pct.title = "100% yapmak için çift tıkla";

      let deb = null;
      let busy = false;
      const sendVolume = (val) => {
        if (busy) return;
        busy = true;
        chrome.runtime.sendMessage({ action: "mixer-set-volume", tabId: tab.id, volume: val }, (res) => {
          busy = false;
          if (chrome.runtime.lastError || !res || !res.success) {
            slider.value = "100";
            pct.textContent = "100%";
            const msg = (res && res.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || "bilinmiyor";
            soundShowError("Ses ayarlanamadı: " + msg);
          } else {
            soundShowError(null);
            if (resetBtn && val < 100) resetBtn.hidden = false;
          }
        });
      };

      slider.addEventListener("input", () => {
        const val = Number(slider.value);
        pct.textContent = val + "%";
        if (deb) clearTimeout(deb);
        deb = setTimeout(() => sendVolume(val), 160);
      });

      pct.addEventListener("dblclick", () => {
        slider.value = "100";
        pct.textContent = "100%";
        if (deb) clearTimeout(deb);
        sendVolume(100);
      });

      ctrls.appendChild(slider);
      ctrls.appendChild(pct);
      card.appendChild(ctrls);
      listEl.appendChild(card);
    });
  }).catch(() => {
    listEl.innerHTML = '<div class="sound-empty-state">Sekme listesi alınamadı.</div>';
  });
}

// ============================================================
// MAİL & DOĞRULAMA KODLARI PANELİ
// ============================================================
let refreshMailPanel = null;

function setupMailPanel() {
  const modeCodesBtn = document.getElementById("mail-mode-codes");
  const modeAllBtn = document.getElementById("mail-mode-all");
  const refreshBtn = document.getElementById("mail-refresh-btn");
  const accountsBtn = document.getElementById("mail-accounts-btn");
  const accountHiddenEl = document.getElementById("mail-account-filter");
  const accountOptionsEl = document.getElementById("mail-account-options");
  const accountSelectEl = accountHiddenEl ? accountHiddenEl.closest(".custom-select") : null;
  const searchEl = document.getElementById("mail-search");
  const errorEl = document.getElementById("mail-error");
  const listEl = document.getElementById("mail-list");

  const accountsModal = document.getElementById("mail-accounts-modal");
  const accountsCloseBtn = document.getElementById("mail-accounts-close");
  const accountsListEl = document.getElementById("mail-accounts-list");
  const oauthClientIdEl = document.getElementById("mail-oauth-client-id");
  const oauthClientSecretEl = document.getElementById("mail-oauth-client-secret");
  const oauthRedirectEl = document.getElementById("mail-oauth-redirect");
  const copyRedirectBtn = document.getElementById("mail-copy-redirect");
  const openGmailBtn = document.getElementById("mail-open-gmail-btn");
  const oauthConnectBtn = document.getElementById("mail-oauth-connect-btn");
  const oauthErrorEl = document.getElementById("mail-oauth-error");

  const detailModal = document.getElementById("mail-detail-modal");
  const detailCloseBtn = document.getElementById("mail-detail-close");
  const detailSubjectEl = document.getElementById("mail-detail-subject");
  const detailMetaEl = document.getElementById("mail-detail-meta");
  const detailCodeBarEl = document.getElementById("mail-detail-code-bar");
  const detailCodeEl = document.getElementById("mail-detail-code");
  const detailCopyCodeBtn = document.getElementById("mail-detail-copy-code");
  const detailBodyEl = document.getElementById("mail-detail-body");
  const detailOpenBtn = document.getElementById("mail-detail-open");

  if (!listEl) return;

  const FREE_MAIL_DOMAINS = new Set([
    "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com",
    "yahoo.com", "icloud.com", "me.com", "yandex.com", "proton.me", "protonmail.com"
  ]);
  const ACC_COLORS = [
    "#0d9488", "#0284c7", "#059669", "#d97706",
    "#e11d48", "#0891b2", "#ea580c", "#475569"
  ];

  let filterMode = "codes";
  let selectedAccount = "all";
  let searchQuery = "";
  let stateAccounts = [];
  let stateMessages = [];
  let stateUnauthorized = 0;
  let hasLoadedOnce = false;
  let activeDetailMsg = null;

  function mailAccountColor(email) {
    let h = 0;
    const s = String(email || "");
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return ACC_COLORS[Math.abs(h) % ACC_COLORS.length];
  }

  function mailShowError(msg) {
    if (!errorEl) return;
    if (!msg) { errorEl.hidden = true; return; }
    errorEl.textContent = msg;
    errorEl.hidden = false;
  }

  function mailFormatTime(ms) {
    if (!ms) return "";
    const d = new Date(ms);
    const now = new Date();
    const hhmm = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    if (d.toDateString() === now.toDateString()) return hhmm;
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (d.toDateString() === yest.toDateString()) return "Dün " + hhmm;
    const months = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
    if (d.getFullYear() === now.getFullYear()) return `${d.getDate()} ${months[d.getMonth()]}`;
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  }

  function mailSenderDomain(msg) {
    const email = String(msg.fromEmail || "").toLowerCase();
    const at = email.indexOf("@");
    if (at < 0) return "";
    const dom = email.slice(at + 1).trim();
    if (!dom || FREE_MAIL_DOMAINS.has(dom)) return "";
    const parts = dom.split(".");
    if (parts.length > 2 && !/^(co|com|org|net|gov|edu)\.[a-z]{2}$/.test(parts.slice(-2).join("."))) {
      return parts.slice(-2).join(".");
    }
    return dom;
  }

  function buildSenderIconEl(msg) {
    const wrap = document.createElement("div");
    wrap.className = "mail-sender-icon";
    const title = msg.fromName || msg.fromEmail || "?";
    const setMono = () => {
      wrap.classList.remove("has-img");
      wrap.textContent = title.trim().charAt(0).toUpperCase() || "?";
      wrap.style.backgroundColor = mailAccountColor(title);
      wrap.style.color = "#ffffff";
    };
    const dom = mailSenderDomain(msg);
    if (dom) {
      wrap.classList.add("has-img");
      const img = document.createElement("img");
      img.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(dom) + "&sz=64";
      img.alt = "";
      img.draggable = false;
      img.addEventListener("error", setMono, { once: true });
      img.addEventListener("load", () => {
        if (img.naturalWidth <= 16 && img.naturalHeight <= 16) setMono();
      }, { once: true });
      wrap.appendChild(img);
    } else {
      setMono();
    }
    return wrap;
  }

  function syncModeButtons() {
    if (modeCodesBtn) modeCodesBtn.classList.toggle("active", filterMode === "codes");
    if (modeAllBtn) modeAllBtn.classList.toggle("active", filterMode === "all");
  }

  function renderAccountFilterOptions() {
    if (!accountOptionsEl || !accountHiddenEl || !accountSelectEl) return;
    const emails = Array.from(new Set(stateAccounts.map((a) => a.email).filter(Boolean)));
    if (selectedAccount !== "all" && !emails.includes(selectedAccount)) {
      emails.push(selectedAccount);
    }

    accountOptionsEl.innerHTML = "";
    const allOpt = document.createElement("div");
    allOpt.className = "custom-option" + (selectedAccount === "all" ? " active" : "");
    allOpt.setAttribute("data-value", "all");
    allOpt.textContent = emails.length > 0 ? `Tüm Hesaplar (${emails.length})` : "Tüm Hesaplar";
    accountOptionsEl.appendChild(allOpt);

    emails.forEach((em) => {
      const opt = document.createElement("div");
      opt.className = "custom-option" + (selectedAccount === em ? " active" : "");
      opt.setAttribute("data-value", em);
      const dot = document.createElement("span");
      dot.className = "mail-acc-dot";
      dot.style.backgroundColor = mailAccountColor(em);
      const lbl = document.createElement("span");
      lbl.className = "option-label";
      lbl.textContent = em;
      opt.appendChild(dot);
      opt.appendChild(lbl);
      accountOptionsEl.appendChild(opt);
    });

    accountHiddenEl.value = selectedAccount;
    const triggerSpan = accountSelectEl.querySelector(".custom-select-trigger span");
    if (triggerSpan) {
      const activeOpt = accountOptionsEl.querySelector(`.custom-option[data-value='${CSS.escape(selectedAccount)}']`) || allOpt;
      triggerSpan.replaceChildren(...Array.from(activeOpt.childNodes).map((n) => n.cloneNode(true)));
    }
  }

  function openDetailModal(msg) {
    if (!detailModal || !msg) return;
    activeDetailMsg = msg;
    if (detailSubjectEl) detailSubjectEl.textContent = msg.subject || "(Konu yok)";
    if (detailMetaEl) {
      const who = msg.fromEmail ? `${msg.fromName} <${msg.fromEmail}>` : msg.fromName;
      detailMetaEl.textContent = `${who} · ${msg.accountEmail} · ${mailFormatTime(msg.dateMs)}`;
    }
    if (detailCodeBarEl && detailCodeEl) {
      if (msg.code) {
        detailCodeEl.textContent = msg.codeDisplay || msg.code;
        detailCodeBarEl.hidden = false;
      } else {
        detailCodeBarEl.hidden = true;
      }
    }
    if (detailBodyEl) {
      detailBodyEl.textContent = (msg.bodyText || msg.snippet || "(İçerik yok)").trim();
    }
    detailModal.hidden = false;
  }

  function closeDetailModal() {
    if (detailModal) detailModal.hidden = true;
    activeDetailMsg = null;
  }

  function renderAccountsModalList() {
    if (!accountsListEl) return;
    accountsListEl.innerHTML = "";
    if (stateAccounts.length === 0) {
      const empty = document.createElement("div");
      empty.className = "yt-cache-empty";
      empty.textContent = "Algılanan Gmail hesabı yok. Tarayıcıda Gmail'e giriş yapın veya aşağıdan OAuth ile bağlayın.";
      accountsListEl.appendChild(empty);
      return;
    }

    stateAccounts.forEach((acc) => {
      const row = document.createElement("div");
      row.className = "mail-acc-row";

      const av = document.createElement("div");
      av.className = "mail-acc-avatar";
      av.style.backgroundColor = mailAccountColor(acc.email);
      if (acc.avatar) {
        const img = document.createElement("img");
        img.src = acc.avatar;
        img.alt = "";
        img.addEventListener("error", () => {
          img.remove();
          av.textContent = acc.email.charAt(0).toUpperCase();
        }, { once: true });
        av.appendChild(img);
      } else {
        av.textContent = acc.email.charAt(0).toUpperCase();
      }
      row.appendChild(av);

      const info = document.createElement("div");
      info.className = "mail-acc-info";
      const emailEl = document.createElement("div");
      emailEl.className = "mail-acc-email";
      emailEl.textContent = acc.email;
      const statusEl = document.createElement("div");
      statusEl.className = "mail-acc-status";
      if (acc.source === "oauth") {
        if (acc.status === "ok") statusEl.textContent = "OAuth bağlı · Tüm postalar";
        else if (acc.status === "reauth") { statusEl.textContent = "Oturum süresi doldu, yeniden bağlayın"; statusEl.classList.add("is-err"); }
        else { statusEl.textContent = acc.error || "Bağlantı hatası"; statusEl.classList.add("is-err"); }
      } else {
        if (acc.status === "ok") statusEl.textContent = `Tarayıcı oturumu · ${acc.unreadCount || 0} okunmamış`;
        else if (acc.status === "unauthorized") { statusEl.textContent = "Atom erişimi kapalı (401) · OAuth ile bağlanabilir"; statusEl.classList.add("is-err"); }
        else statusEl.textContent = "Oturum kapalı";
      }
      info.appendChild(emailEl);
      info.appendChild(statusEl);
      row.appendChild(info);

      if (acc.source === "oauth") {
        const rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "totp-icon-btn danger";
        rmBtn.title = "Hesabı Kaldır";
        rmBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>';
        rmBtn.addEventListener("click", () => {
          chrome.runtime.sendMessage({ action: "mail-oauth-disconnect", email: acc.email }, () => {
            if (selectedAccount === acc.email) {
              selectedAccount = "all";
              chrome.storage.local.set({ mailSelectedAccount: "all" });
            }
            fetchMailData(true);
          });
        });
        row.appendChild(rmBtn);
      } else {
        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "totp-icon-btn";
        openBtn.title = "Gmail'de Aç";
        openBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>';
        openBtn.addEventListener("click", () => {
          const u = acc.slot !== undefined
            ? `https://mail.google.com/mail/u/${acc.slot}/`
            : `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(acc.email)}`;
          chrome.tabs.create({ url: u });
        });
        row.appendChild(openBtn);
      }

      accountsListEl.appendChild(row);
    });
  }

  function renderMailList() {
    mailShowError(null);

    if (!hasLoadedOnce && stateMessages.length === 0 && stateAccounts.length === 0) {
      listEl.innerHTML = '<div class="yt-cache-empty">Postalar yükleniyor...</div>';
      return;
    }

    const q = searchQuery.trim().toLowerCase();
    const accountScoped = stateMessages.filter((m) => selectedAccount === "all" || m.accountEmail === selectedAccount);
    const modeScoped = accountScoped.filter((m) => filterMode === "all" || !!m.code);
    const filtered = modeScoped.filter((m) => {
      if (!q) return true;
      const hay = [m.fromName, m.fromEmail, m.subject, m.code, m.accountEmail, m.snippet].join(" ").toLowerCase();
      return hay.includes(q);
    });

    if (stateUnauthorized > 0 && stateMessages.length === 0) {
      mailShowError("Tarayıcı oturumu posta erişimi reddetti (401). Gmail'e giriş yapın veya Hesaplar menüsünden OAuth ile bağlayın.");
    }

    listEl.innerHTML = "";
    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "sound-empty-state";
      const span = document.createElement("span");
      if (stateAccounts.length === 0) {
        span.textContent = "Açık Gmail hesabı bulunamadı.";
      } else if (q) {
        span.textContent = "Aramayla eşleşen posta bulunamadı.";
      } else if (filterMode === "codes" && accountScoped.length > 0) {
        span.textContent = "Doğrulama kodu içeren posta bulunamadı.";
      } else if (filterMode === "codes") {
        span.textContent = "Gelen kutusunda yeni doğrulama kodu yok.";
      } else {
        span.textContent = "Gösterilecek posta bulunamadı.";
      }
      empty.appendChild(span);

      const acts = document.createElement("div");
      acts.className = "mail-empty-actions";
      if (filterMode === "codes" && accountScoped.length > 0 && !q) {
        const showAllBtn = document.createElement("button");
        showAllBtn.type = "button";
        showAllBtn.className = "btn btn-secondary btn-small";
        showAllBtn.textContent = `Tüm Postaları Göster (${accountScoped.length})`;
        showAllBtn.addEventListener("click", () => {
          filterMode = "all";
          chrome.storage.local.set({ mailFilterMode: "all" });
          syncModeButtons();
          renderMailList();
        });
        acts.appendChild(showAllBtn);
      }
      if (stateAccounts.length === 0 || stateUnauthorized > 0) {
        const openGm = document.createElement("button");
        openGm.type = "button";
        openGm.className = "btn btn-secondary btn-small";
        openGm.textContent = "Gmail'i Aç";
        openGm.addEventListener("click", () => chrome.tabs.create({ url: "https://mail.google.com/" }));
        acts.appendChild(openGm);

        const cfgBtn = document.createElement("button");
        cfgBtn.type = "button";
        cfgBtn.className = "btn btn-primary btn-small";
        cfgBtn.textContent = "Hesap Bağla";
        cfgBtn.addEventListener("click", openAccountsModal);
        acts.appendChild(cfgBtn);
      }
      if (acts.childElementCount > 0) empty.appendChild(acts);
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach((msg) => {
      const card = document.createElement("div");
      card.className = "mail-card" + (msg.unread ? " is-unread" : "") + (msg.code ? " has-code" : "");

      card.appendChild(buildSenderIconEl(msg));

      const info = document.createElement("div");
      info.className = "mail-card-info";

      const top = document.createElement("div");
      top.className = "mail-card-top";
      const sender = document.createElement("span");
      sender.className = "mail-card-sender";
      sender.textContent = msg.fromName || msg.fromEmail || "Gönderen";
      const time = document.createElement("span");
      time.className = "mail-card-time";
      time.textContent = mailFormatTime(msg.dateMs);
      top.appendChild(sender);
      top.appendChild(time);
      info.appendChild(top);

      const subj = document.createElement("div");
      subj.className = "mail-card-subject";
      subj.textContent = msg.subject || "(Konu yok)";
      subj.title = msg.subject || "";
      info.appendChild(subj);

      const sub = document.createElement("div");
      sub.className = "mail-card-sub";
      if (selectedAccount === "all" && msg.accountEmail) {
        const accBadge = document.createElement("span");
        accBadge.className = "mail-card-acc";
        accBadge.style.color = mailAccountColor(msg.accountEmail);
        accBadge.textContent = msg.accountEmail;
        sub.appendChild(accBadge);
      }
      if (msg.snippet) {
        const snip = document.createElement("span");
        snip.className = "mail-card-snippet";
        snip.textContent = msg.snippet;
        sub.appendChild(snip);
      }
      if (sub.childElementCount > 0) info.appendChild(sub);
      card.appendChild(info);

      const right = document.createElement("div");
      right.className = "mail-card-right";

      let codePill = null;
      if (msg.code) {
        codePill = document.createElement("span");
        codePill.className = "mail-code-pill";
        codePill.title = "Kodu kopyalamak için tıkla";
        codePill.textContent = msg.codeDisplay || msg.code;
        right.appendChild(codePill);
      }

      const acts = document.createElement("div");
      acts.className = "totp-card-actions";

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "totp-icon-btn";
      viewBtn.title = "İçeriği Oku";
      viewBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
      viewBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openDetailModal(msg);
      });
      acts.appendChild(viewBtn);

      if (msg.url) {
        const extBtn = document.createElement("button");
        extBtn.type = "button";
        extBtn.className = "totp-icon-btn";
        extBtn.title = "Gmail'de Aç";
        extBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>';
        extBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          chrome.tabs.create({ url: msg.url });
        });
        acts.appendChild(extBtn);
      }

      right.appendChild(acts);
      card.appendChild(right);

      card.addEventListener("click", (e) => {
        if (e.target.closest(".totp-icon-btn")) return;
        if (msg.code && codePill) {
          copyToClipboard(msg.code).then(() => {
            card.classList.add("is-copied");
            codePill.textContent = "Kopyalandı ✓";
            setTimeout(() => {
              card.classList.remove("is-copied");
              codePill.textContent = msg.codeDisplay || msg.code;
            }, 1250);
          });
        } else {
          openDetailModal(msg);
        }
      });

      listEl.appendChild(card);
    });
  }

  function openAccountsModal() {
    if (!accountsModal) return;
    if (oauthErrorEl) oauthErrorEl.hidden = true;
    renderAccountsModalList();
    accountsModal.hidden = false;
  }

  function closeAccountsModal() {
    if (accountsModal) accountsModal.hidden = true;
  }

  function fetchMailData(forceRefresh) {
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.classList.add("is-spinning");
    }
    chrome.runtime.sendMessage({ action: "mail-fetch", forceRefresh: !!forceRefresh }, (res) => {
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.classList.remove("is-spinning");
      }
      hasLoadedOnce = true;
      if (chrome.runtime.lastError || !res || !res.success) {
        mailShowError((res && res.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || "Postalar alınamadı.");
        renderMailList();
        return;
      }
      stateAccounts = Array.isArray(res.accounts) ? res.accounts : [];
      stateMessages = Array.isArray(res.messages) ? res.messages : [];
      stateUnauthorized = Number(res.unauthorizedSlots) || 0;
      renderAccountFilterOptions();
      renderMailList();
      if (accountsModal && !accountsModal.hidden) renderAccountsModalList();
    });
  }

  refreshMailPanel = (force) => fetchMailData(!!force);

  // Filtre butonlari ("Kodlar" / "Tüm Postalar") — kalici kaydedilir
  modeCodesBtn?.addEventListener("click", () => {
    filterMode = "codes";
    chrome.storage.local.set({ mailFilterMode: "codes" });
    syncModeButtons();
    renderMailList();
  });
  modeAllBtn?.addEventListener("click", () => {
    filterMode = "all";
    chrome.storage.local.set({ mailFilterMode: "all" });
    syncModeButtons();
    renderMailList();
  });

  // Hesap secici — kalici kaydedilir
  accountHiddenEl?.addEventListener("change", () => {
    selectedAccount = accountHiddenEl.value || "all";
    chrome.storage.local.set({ mailSelectedAccount: selectedAccount });
    renderMailList();
  });

  searchEl?.addEventListener("input", () => {
    searchQuery = searchEl.value || "";
    renderMailList();
  });

  refreshBtn?.addEventListener("click", () => fetchMailData(true));
  accountsBtn?.addEventListener("click", openAccountsModal);
  accountsCloseBtn?.addEventListener("click", closeAccountsModal);
  accountsModal?.addEventListener("click", (e) => {
    if (e.target === accountsModal) closeAccountsModal();
  });

  detailCloseBtn?.addEventListener("click", closeDetailModal);
  detailModal?.addEventListener("click", (e) => {
    if (e.target === detailModal) closeDetailModal();
  });
  detailCopyCodeBtn?.addEventListener("click", () => {
    if (!activeDetailMsg || !activeDetailMsg.code) return;
    copyToClipboard(activeDetailMsg.code).then(() => {
      const prev = detailCopyCodeBtn.textContent;
      detailCopyCodeBtn.textContent = "Kopyalandı ✓";
      setTimeout(() => { detailCopyCodeBtn.textContent = prev; }, 1200);
    });
  });
  detailOpenBtn?.addEventListener("click", () => {
    if (activeDetailMsg && activeDetailMsg.url) {
      chrome.tabs.create({ url: activeDetailMsg.url });
    }
  });

  openGmailBtn?.addEventListener("click", () => chrome.tabs.create({ url: "https://mail.google.com/" }));

  copyRedirectBtn?.addEventListener("click", () => {
    const val = oauthRedirectEl ? oauthRedirectEl.value : "";
    if (!val) return;
    copyToClipboard(val).then(() => {
      copyRedirectBtn.textContent = "Kopyalandı";
      setTimeout(() => { copyRedirectBtn.textContent = "Kopyala"; }, 1200);
    });
  });

  oauthConnectBtn?.addEventListener("click", () => {
    const clientId = oauthClientIdEl ? oauthClientIdEl.value.trim() : "";
    const clientSecret = oauthClientSecretEl ? oauthClientSecretEl.value.trim() : "";
    if (oauthErrorEl) oauthErrorEl.hidden = true;
    if (!clientId) {
      if (oauthErrorEl) {
        oauthErrorEl.textContent = "Lütfen Google OAuth Client ID girin.";
        oauthErrorEl.hidden = false;
      }
      return;
    }
    const spinner = oauthConnectBtn.querySelector(".loader-spinner");
    oauthConnectBtn.disabled = true;
    if (spinner) spinner.hidden = false;
    chrome.runtime.sendMessage({ action: "mail-oauth-connect", clientId, clientSecret }, (res) => {
      oauthConnectBtn.disabled = false;
      if (spinner) spinner.hidden = true;
      if (chrome.runtime.lastError || !res || !res.success) {
        if (oauthErrorEl) {
          oauthErrorEl.textContent = (res && res.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || "Hesap bağlanamadı.";
          oauthErrorEl.hidden = false;
        }
        return;
      }
      fetchMailData(true);
    });
  });

  chrome.runtime.sendMessage({ action: "mail-get-redirect-uri" }, (res) => {
    if (res && res.success && oauthRedirectEl) {
      oauthRedirectEl.value = res.redirectUri || "";
    }
  });

  // Tercihleri + son önbelleği yükle, ardından canlı veriyi çek
  chrome.storage.local.get([
    "mailFilterMode", "mailSelectedAccount", "mailOAuthClientId", "mailOAuthClientSecret", "mailCachedState"
  ], (res) => {
    filterMode = res.mailFilterMode === "all" ? "all" : "codes";
    selectedAccount = typeof res.mailSelectedAccount === "string" && res.mailSelectedAccount ? res.mailSelectedAccount : "all";
    if (oauthClientIdEl && res.mailOAuthClientId) oauthClientIdEl.value = res.mailOAuthClientId;
    if (oauthClientSecretEl && res.mailOAuthClientSecret) oauthClientSecretEl.value = res.mailOAuthClientSecret;

    syncModeButtons();
    if (res.mailCachedState && typeof res.mailCachedState === "object") {
      stateAccounts = Array.isArray(res.mailCachedState.accounts) ? res.mailCachedState.accounts : [];
      stateMessages = Array.isArray(res.mailCachedState.messages) ? res.mailCachedState.messages : [];
      hasLoadedOnce = stateAccounts.length > 0 || stateMessages.length > 0;
    }
    renderAccountFilterOptions();
    renderMailList();
    fetchMailData(false);
  });
}
