// NOT: API anahtarı koda gömülmez. Her kullanıcı kendi anahtarını Ayarlar'dan girer.
const DEFAULT_API_KEY = "";
const DEFAULT_MODEL = "gemini-4-hydrogen";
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
function applyThinkingConfig(genConfig, thinkingLevel) {
  const level = String(thinkingLevel || "MINIMAL").toUpperCase();
  if (level !== "NONE") {
    genConfig.thinkingConfig = { thinkingLevel: level };
  }
  return genConfig;
}
function thinkingMaxTokens(base, thinkingLevel) {
  const level = String(thinkingLevel || "MINIMAL").toUpperCase();
  if (level === "XHIGH" || level === "HIGH") return Math.max(base, 32768);
  if (level === "MEDIUM" || level === "LOW") return Math.max(base, 16384);
  return Math.max(base, 8192);
}
const DEFAULT_USE_MULTI_KEYS = false;
const DEFAULT_GEMINI_API_KEYS = "";
const IMG_TRANS_CACHE = new Map();
const IMG_TRANS_CACHE_MAX = 40;

// Bellek ici Gemini yanit onbellegi + ucus halindeki es istek birlestirme.
// Sayfa/X yorumu gibi ayni metnin defalarca cevrilmesini API'ye gitmeden cozer.
const GEM_MEM_CACHE = new Map();
const GEM_INFLIGHT = new Map();
const GEM_MEM_MAX = 300;
const GEM_MEM_TTL = 24 * 3600 * 1000;
function gemHash(s) {
  let h = 5381;
  s = String(s || "");
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return s.length + ":" + (h >>> 0).toString(36);
}
function gemCached(key, fn) {
  const now = Date.now();
  const hit = GEM_MEM_CACHE.get(key);
  if (hit && now - hit.ts < GEM_MEM_TTL) {
    GEM_MEM_CACHE.delete(key);
    GEM_MEM_CACHE.set(key, hit);
    return Promise.resolve(hit.v);
  } else if (hit) {
    GEM_MEM_CACHE.delete(key);
  }
  const flying = GEM_INFLIGHT.get(key);
  if (flying) return flying;
  const p = fn().then(v => {
    GEM_INFLIGHT.delete(key);
    GEM_MEM_CACHE.set(key, { v, ts: Date.now() });
    if (GEM_MEM_CACHE.size > GEM_MEM_MAX) GEM_MEM_CACHE.delete(GEM_MEM_CACHE.keys().next().value);
    return v;
  }, e => { GEM_INFLIGHT.delete(key); throw e; });
  GEM_INFLIGHT.set(key, p);
  return p;
}

const LANG_LABELS = {
  auto: "Otomatik Algılanan",
  tr: "Türkçe",
  en: "İngilizce",
  de: "Almanca",
  fr: "Fransızca",
  es: "İspanyolca",
  it: "İtalyanca",
  pt: "Portekizce",
  ru: "Rusça",
  ar: "Arapça",
  zh: "Çince (Basit)",
  "zh-TW": "Çince (Geleneksel)",
  ja: "Japonca",
  ko: "Korece",
  hi: "Hintçe",
  id: "Endonezce",
  nl: "Hollandaca",
  pl: "Lehçe",
  sv: "İsveççe",
  no: "Norveççe",
  da: "Danca",
  fi: "Fince",
  el: "Yunanca",
  he: "İbranice",
  hu: "Macarca",
  cs: "Çekçe",
  sk: "Slovakça",
  sl: "Slovence",
  hr: "Hırvatça",
  sr: "Sırpça",
  bs: "Boşnakça",
  mk: "Makedonca",
  sq: "Arnavutça",
  bg: "Bulgarca",
  ro: "Romence",
  uk: "Ukraynaca",
  be: "Beyaz Rusça",
  et: "Estonca",
  lv: "Letonca",
  lt: "Litvanca",
  is: "İzlandaca",
  ga: "İrlandaca",
  cy: "Galce",
  ca: "Katalanca",
  eu: "Baskça",
  gl: "Galiçyaca",
  mt: "Maltaca",
  lb: "Lüksemburgca",
  fy: "Frizce",
  co: "Korsikaca",
  fa: "Farsça",
  ur: "Urduca",
  ps: "Peştuca",
  ku: "Kürtçe",
  sd: "Sindhi Dili",
  bn: "Bengalce",
  pa: "Pencapça",
  gu: "Güceratça",
  mr: "Marathice",
  ta: "Tamilce",
  te: "Teluguca",
  kn: "Kannadaca",
  ml: "Malayalamca",
  si: "Sinhala Dili",
  ne: "Nepalce",
  as: "Asamca",
  or: "Odiyaca",
  th: "Tayca",
  vi: "Vietnamca",
  km: "Kmerce",
  lo: "Laoca",
  my: "Birmanca",
  ms: "Malayca",
  tl: "Filipince (Tagalog)",
  ceb: "Sebuano Dili",
  jv: "Cava Dili",
  su: "Sundanca",
  sw: "Svahilice",
  am: "Amharca",
  ha: "Hausaca",
  yo: "Yorubaca",
  ig: "İgboca",
  zu: "Zuluca",
  xh: "Xhosaca",
  st: "Güney Sothoca",
  sn: "Şonaca",
  ny: "Nyanjaca",
  mg: "Malgaşça",
  so: "Somalice",
  af: "Afrikanca",
  az: "Azerbaycan Türkçesi",
  kk: "Kazakça",
  ky: "Kırgızca",
  uz: "Özbekçe",
  tk: "Türkmence",
  tt: "Tatarca",
  mn: "Moğolca",
  ka: "Gürcüce",
  hy: "Ermenice",
  yi: "Yidiş",
  ht: "Haiti Kreyolu",
  haw: "Hawaiice",
  mi: "Maori Dili",
  sm: "Samoaca",
  eo: "Esperanto",
  la: "Latince",
  hmn: "Hmong",
  tg: "Tacikçe",
  jw: "Cava Dili",
  jv: "Cava Dili"
};

// Setup declarativeNetRequest rules on startup/installation to bypass frame
// restrictions for Google search PiP (yalnizca Google alan adlarinda gecerli;
// tum sitelerde CSP kaldirma hem yavaslatir hem guvenlik riskidir)
chrome.runtime.onInstalled.addListener(() => {
  setupDeclarativeNetRequestRules();
  setupContextMenus();
  try { chrome.storage.local.remove(["dsToken", "dsChats", "dsActiveId", "dsLastResult", "dsVerifiedAt", "dsWasmBin", "dsWasmUrl"]); } catch (e) {}
  // Eski varsayilan gemini-3.8-flash / 3.6-flash kurulumlarini manuel secim degilse gemini-4-hydrogen'e gecir
  try {
    chrome.storage.local.get(["modelName", "modelMode", "geminiModel", "ytModelMode", "imageTranslateBtnPos", "imageTranslateTargetLang", "xVideoTranslateEnabled"], (r) => {
      const patch = {};
      if (r.modelMode !== "custom" && (!r.modelName || r.modelName === "gemini-3.8-flash" || r.modelName === "gemini-3.6-flash")) {
        patch.modelName = DEFAULT_MODEL;
      }
      if (r.ytModelMode !== "custom" && (!r.geminiModel || r.geminiModel === "gemini-3.8-flash" || r.geminiModel === "gemini-3.6-flash")) {
        patch.geminiModel = DEFAULT_MODEL;
      }
      if (!r.imageTranslateBtnPos) patch.imageTranslateBtnPos = "right";
      if (!r.imageTranslateTargetLang) patch.imageTranslateTargetLang = "tr";
      if (r.xVideoTranslateEnabled === undefined) patch.xVideoTranslateEnabled = true;
      if (Object.keys(patch).length > 0) chrome.storage.local.set(patch);
    });
  } catch (e) { void e; }
});

chrome.runtime.onStartup.addListener(() => {
  setupDeclarativeNetRequestRules();
  setupContextMenus();
});

// Sağ tık menüsü (görsel çevir her zaman resimlerde aktif; alan seçerek çevir ayarlardan açılıp kapatılabilir)
function setupContextMenus() {
  if (!chrome.contextMenus) return;
  chrome.storage.local.get(["visualMenuEnabled"], (res) => {
    try {
      chrome.contextMenus.removeAll(() => {
        chrome.contextMenus.create({
          id: "gemini-translate-page",
          title: "Gemini ile Sayfayı Çevir",
          contexts: ["page"]
        });
        chrome.contextMenus.create({
          id: "gemini-translate-image",
          title: "Gemini ile Görseli Çevir",
          contexts: ["image"]
        });
        if (res.visualMenuEnabled) {
          chrome.contextMenus.create({
            id: "gemini-visual-translate",
            title: "Gemini ile Alan Seçerek Çevir",
            contexts: ["page"]
          });
        }
      });
    } catch (e) {
      console.error("Context menu kurulamadı:", e);
    }
  });
}

chrome.storage.onChanged.addListener((changes) => {
  if (changes.visualMenuEnabled) setupContextMenus();
  if (changes.soundMutedHosts) mixerMutedHosts = changes.soundMutedHosts.newValue || {};
  // Model/anahtar/ceviri motoru degisince bellek onbellegindeki eski sonuclar gecersiz kalir
  if (
    changes.apiKey || changes.modelName || changes.thinkingLevel ||
    changes.useMultiKeys || changes.geminiApiKeys ||
    changes.separateTranslationEngine || changes.translationProvider || changes.deeplApiKey
  ) {
    GEM_MEM_CACHE.clear();
    IMG_TRANS_CACHE.clear();
  }
});

if (chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener((cmd) => {
    if (cmd !== "visual-translate") return;
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const t = tabs && tabs[0];
      if (!t || t.id === undefined) return;
      chrome.tabs.sendMessage(t.id, { action: "visual-translate-start" }, () => {
        void chrome.runtime.lastError;
      });
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab || tab.id === undefined) return;
  if (info.menuItemId === "gemini-translate-image") {
    chrome.storage.local.get(["imageTranslateTargetLang"], (res) => {
      const targetLang = (res && res.imageTranslateTargetLang) || "tr";
      chrome.tabs.sendMessage(tab.id, {
        action: "image-translate-context",
        srcUrl: info.srcUrl || "",
        targetLang
      }, () => {
        void chrome.runtime.lastError;
      });
    });
    return;
  }
  if (info.menuItemId === "gemini-visual-translate") {
    chrome.tabs.sendMessage(tab.id, { action: "visual-translate-start" }, () => {
      void chrome.runtime.lastError;
    });
    return;
  }
  chrome.storage.local.get(["pageTransTarget"], (res) => {
    const targetLang = res.pageTransTarget || "tr";
    chrome.tabs.sendMessage(tab.id, { action: "translate-page-start", targetLang }, () => {
      // chrome:// gibi content script çalışmayan sayfalarda sessizce geç
      void chrome.runtime.lastError;
    });
  });
});

// Run immediately as well in case service worker starts up
setupDeclarativeNetRequestRules();

async function setupDeclarativeNetRequestRules() {
  if (chrome.declarativeNetRequest) {
    const rules = [
      {
        id: 1,
        priority: 1,
        action: {
          type: "modifyHeaders",
          responseHeaders: [
            { header: "x-frame-options", operation: "remove" },
            { header: "content-security-policy", operation: "remove" },
            { header: "cross-origin-embedder-policy", operation: "remove" },
            { header: "cross-origin-resource-policy", operation: "remove" }
          ]
        },
        condition: {
          urlFilter: "google.",
          resourceTypes: ["sub_frame"]
        }
      },
      {
        id: 2,
        priority: 1,
        action: {
          type: "modifyHeaders",
          responseHeaders: [
            { header: "x-frame-options", operation: "remove" },
            { header: "content-security-policy", operation: "remove" },
            { header: "cross-origin-embedder-policy", operation: "remove" },
            { header: "cross-origin-embedder-policy-report-only", operation: "remove" },
            { header: "cross-origin-resource-policy", operation: "remove" }
          ]
        },
        condition: {
          urlFilter: "google.",
          resourceTypes: ["main_frame"]
        }
      },
      {
        id: 5,
        priority: 1,
        action: {
          type: "modifyHeaders",
          requestHeaders: [
            { header: "origin", operation: "remove" }
          ]
        },
        condition: {
          initiatorDomains: [chrome.runtime.id],
          urlFilter: "||accounts.google.com/ListAccounts",
          resourceTypes: ["xmlhttprequest"]
        }
      },
      {
        id: 6,
        priority: 1,
        action: {
          type: "modifyHeaders",
          requestHeaders: [
            { header: "origin", operation: "remove" }
          ]
        },
        condition: {
          initiatorDomains: [chrome.runtime.id],
          urlFilter: "||mail.google.com/",
          resourceTypes: ["xmlhttprequest"]
        }
      }
    ];

    try {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [1, 2, 3, 4, 5, 6],
        addRules: rules
      });
      console.log("DeclarativeNetRequest rules set successfully.");
    } catch (e) {
      console.error("Error setting DeclarativeNetRequest rules:", e);
    }
  }
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;
  if (message.action === "translate") {
    gemCached("t:" + message.sourceLang + ":" + message.targetLang + ":" + gemHash(message.text),
      () => handleTranslation(message.text, message.sourceLang, message.targetLang))
      .then(result => sendResponse({ success: true, translation: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));

    return true; // Keep the message channel open for async response
  } else if (message.action === "translate-batch") {
    const engineKey = message.engineOverride || "auto";
    const srcKey = message.sourceLang || "auto";
    gemCached("tb:" + engineKey + ":" + srcKey + ":" + message.targetLang + ":" + gemHash(JSON.stringify(message.texts)),
      () => handleBatchTranslation(message.texts, message.targetLang, message.sourceLang || "auto", message.engineOverride || ""))
      .then(results => sendResponse({ success: true, translations: results }))
      .catch(error => sendResponse({ success: false, error: error.message }));

    return true; // Keep the message channel open
  } else if (message.action === "smart-reply") {
    handleSmartReply(message.thread, message.stance, message.targetLang)
      .then(reply => sendResponse({ success: true, reply }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  } else if (message.action === "open-search-tab") {
    const query = encodeURIComponent(message.query);
    chrome.tabs.create({ url: `https://www.google.com/search?q=${query}` });
    sendResponse({ success: true });
    return false;
  } else if (message.action === "open-search-tab-url") {
    try {
      const u = new URL(String(message.url || ""));
      if (u.protocol === "http:" || u.protocol === "https:") {
        chrome.tabs.create({ url: u.toString() });
      }
    } catch (e) { void e; }
    sendResponse({ success: true });
    return false;
  } else if (message.action === "visual-capture") {
    try {
      const winId = sender && sender.tab && sender.tab.windowId;
      const opts = { format: "png" };
      const done = (dataUrl) => {
        if (chrome.runtime.lastError) sendResponse({ success: false, error: chrome.runtime.lastError.message });
        else sendResponse({ success: true, dataUrl });
      };
      if (winId !== undefined) chrome.tabs.captureVisibleTab(winId, opts, done);
      else chrome.tabs.captureVisibleTab(opts, done);
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
    return true;
  } else if (message.action === "visual-translate-image") {
    gemCached("vis:" + message.targetLang + ":" + gemHash(message.imageData),
      () => handleVisualTranslation(message.imageData, message.targetLang))
      .then((translation) => sendResponse({ success: true, translation }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true;
  } else if (message.action === "image-translate-run") {
    handleImageTranslatePipeline({
      imageSrc: message.imageSrc || "",
      imageDataUrl: message.imageDataUrl || "",
      targetLang: message.targetLang || "tr",
      forceRefresh: !!message.forceRefresh
    })
      .then((res) => sendResponse(res))
      .catch((error) => sendResponse({ success: false, error: error.message || "Görsel çevrilemedi." }));
    return true;
  } else if (message.action === "shazam-recognize-uri") {
    handleShazamQuery(message.uri, message.samplems)
      .then((track) => sendResponse({ success: true, track }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true;
  } else if (message.type === "YT_TRANSLATOR_FETCH_TEXT") {
    ytFetchText(message.url)
      .then((text) => sendResponse({ success: true, text }))
      .catch((error) => sendResponse({ success: false, error: error.message }));

    return true;
  } else if (message.action === "mixer-get-state") {
    sendResponse({ success: true, gains: mixerGains, captured: Array.from(mixerCaptured) });
    return false;
  } else if (message.action === "mixer-set-volume") {
    const mTabId = message.tabId;
    const mVol = Math.max(0, Math.min(100, Math.round(message.volume)));
    (async () => {
      const tab = await chrome.tabs.get(mTabId).catch(() => null);
      if (!tab) throw Object.assign(new Error("Sekme bulunamadı."), { code: "unknown" });
      if (mixerTabUnsupported(tab.url)) {
        const e = new Error("Bu sayfa desteklenmez (tarayıcı ve mağaza sayfaları).");
        e.code = "unsupported";
        throw e;
      }
      if (mVol === 100) {
        try { await mixerSetElementVolume(mTabId, 100); } catch (e) { void e; }
        await mixerRelease(mTabId);
      } else {
        // 1) Oynatici elemanlarina dogrudan yaz: arka sekmede de calisir,
        // kayit simgesi cikarmaz, yetki istemez.
        try {
          await mixerSetElementVolume(mTabId, mVol);
          mixerGains[mTabId] = mVol;
          if (mixerCaptured.has(mTabId)) await mixerRelease(mTabId);
          mixerGains[mTabId] = mVol;
          sendResponse({ success: true, captured: false, mode: "element" });
          return;
        } catch (e) {
          if (e && e.code !== "no-receiver") throw e;
          // icerik betigi yok/yakalanamadi -> yakalama yoluna dus
        }
        mixerGains[mTabId] = mVol;
        await mixerEnsureCapture(mTabId);
        await mixerTellOffscreen({ action: "mixer-gain", tabId: mTabId, volume: mVol });
      }
      sendResponse({ success: true, captured: mixerCaptured.has(mTabId) });
    })().catch((e) => {
      mixerCaptured.delete(mTabId);
      const friendly = mixerFriendlyError(e);
      sendResponse({ success: false, error: friendly.error, code: friendly.code });
    });
    return true;
  } else if (message.action === "mixer-release") {
    mixerRelease(message.tabId).catch(() => {});
    sendResponse({ success: true });
    return false;
  } else if (message.action === "mixer-died") {
    if (message.tabId !== undefined) {
      mixerCaptured.delete(message.tabId);
      delete mixerGains[message.tabId];
    }
    sendResponse({ success: true });
    return false;
  } else if (message.type === "YT_TRANSLATOR_FETCH_JSON") {
    ytFetchJSON(message)
      .then((json) => sendResponse({ success: true, json }))
      .catch((error) => sendResponse({ success: false, error: error.message }));

    return true;
  } else if (message.action === "x-video-load-vtt") {
    handleXVideoLoadVtt(message.m3u8Url, message.preferredLang || "")
      .then((res) => sendResponse(Object.assign({ success: true }, res)))
      .catch((err) => sendResponse({ success: false, error: err.message || "X video altyazısı alınamadı." }));
    return true;
  } else if (message.action === "x-video-transcribe-translate") {
    handleXVideoAudioFallback(message.mp4Url, message.targetLang || "tr")
      .then((cues) => sendResponse({ success: true, cues }))
      .catch((err) => sendResponse({ success: false, error: err.message || "Video sesinden altyazı üretilemedi." }));
    return true;
  } else if (message.action === "x-download-media") {
    handleXDownloadMedia(message.url, message.fallbackUrl || "", message.filename || "")
      .then((res) => sendResponse(Object.assign({ success: true }, res)))
      .catch((err) => sendResponse({ success: false, error: err.message || "Medya indirilemedi." }));
    return true;
  } else if (message.action === "mail-fetch") {
    handleMailFetch(!!message.forceRefresh)
      .then((res) => sendResponse(Object.assign({ success: true }, res)))
      .catch((err) => sendResponse({ success: false, error: err.message || "Postalar alınamadı." }));
    return true;
  } else if (message.action === "mail-oauth-connect") {
    handleMailOAuthConnect(message.clientId, message.clientSecret)
      .then((account) => sendResponse({ success: true, account }))
      .catch((err) => sendResponse({ success: false, error: err.message || "Gmail hesabı bağlanamadı." }));
    return true;
  } else if (message.action === "mail-oauth-disconnect") {
    handleMailOAuthDisconnect(message.email)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: err.message || "Hesap kaldırılamadı." }));
    return true;
  } else if (message.action === "mail-get-redirect-uri") {
    const uri = (chrome.identity && chrome.identity.getRedirectURL) ? chrome.identity.getRedirectURL() : "";
    sendResponse({ success: true, redirectUri: uri });
    return false;
  }
});

// ---- YouTube Translator defaults (runs alongside main defaults, overwrites nothing) ----
const YT_DEFAULT_SETTINGS = {
  enabled: true,
  targetLanguage: "tr",
  preferredSourceLanguage: "auto",
  isOverlayHiddenByUser: false,
  fontSize: 24,
  styleShadow: true,
  styleBox: false,
  styleOutline: false,
  subtitleBgOpacity: 75,
  subtitleBgColor: "#000000",
  subtitleFontColor: "#ffffff",
  subtitleFontWeight: "700",
  filterExtraExplanations: true,
  translationParts: 3,
  autoTranslate: true,
  autoSaveTranslation: true,
  ytCommentsEnabled: true
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(Object.keys(YT_DEFAULT_SETTINGS), (result) => {
    const defaults = {};
    Object.entries(YT_DEFAULT_SETTINGS).forEach(([key, value]) => {
      if (result[key] === undefined) defaults[key] = value;
    });
    if (Object.keys(defaults).length > 0) chrome.storage.local.set(defaults);
  });
});

async function ytFetchText(url) {
  const parsedUrl = new URL(url);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Invalid subtitle URL.");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(parsedUrl.toString(), {
      credentials: "include",
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`Subtitle file could not be fetched. Status: ${response.status}`);
    }
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

async function ytFetchJSON(message) {
  const parsedUrl = new URL(message.url);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Invalid request URL.");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 300000);
  try {
    const response = await fetch(parsedUrl.toString(), {
      method: message.method || "GET",
      headers: message.headers || {},
      body: message.body,
      signal: controller.signal
    });
    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(errorText || `HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

// Lite veya farklı modeller thinkingConfig/XHIGH'ı 400 ile reddedebilir;
// XHIGH -> HIGH -> thinking'siz fallback zinciriyle tek tek dene.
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

// ==========================================
// HARİCİ ÇEVİRİ MOTORLARI (Google Translate Ücretsiz & DeepL API)
// ==========================================
function loadTranslationEngineSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(
      ["apiKey", "modelName", "thinkingLevel", "useMultiKeys", "geminiApiKeys", "separateTranslationEngine", "translationProvider", "deeplApiKey"],
      (result) => {
        resolve({
          apiKey: result.apiKey || DEFAULT_API_KEY,
          modelName: normalizeModelName(result.modelName),
          thinkingLevel: result.thinkingLevel || "MINIMAL",
          useMultiKeys: result.useMultiKeys !== undefined ? !!result.useMultiKeys : DEFAULT_USE_MULTI_KEYS,
          geminiApiKeys: result.geminiApiKeys || DEFAULT_GEMINI_API_KEYS,
          separateTranslationEngine: !!result.separateTranslationEngine,
          translationProvider: (result.translationProvider === "deepl" || result.translationProvider === "google") ? result.translationProvider : "google",
          deeplApiKey: String(result.deeplApiKey || "").trim()
        });
      }
    );
  });
}

function resolveEffectiveTranslationProvider(settings, engineOverride) {
  const ov = String(engineOverride || "").toLowerCase();
  if (ov === "gemini" || ov === "google" || ov === "deepl") return ov;
  if (settings.separateTranslationEngine) {
    if (settings.translationProvider === "google" || settings.translationProvider === "deepl") {
      return settings.translationProvider;
    }
  }
  return "gemini";
}

function mapGoogleLangCode(code) {
  const c = String(code || "auto").trim();
  if (!c || c === "auto") return "auto";
  if (c === "zh") return "zh-CN";
  if (c === "zh-TW" || c === "zh-Hant") return "zh-TW";
  if (c === "jw") return "jv";
  return c;
}

async function googleTranslateSingleRaw(text, sourceLang, targetLang) {
  const raw = String(text ?? "");
  if (!raw.trim()) return raw;
  const sl = mapGoogleLangCode(sourceLang || "auto");
  const tl = mapGoogleLangCode(targetLang || "tr");
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t`;
  const body = new URLSearchParams({ q: raw }).toString();
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body
  });
  if (!res.ok) {
    throw new Error(`Google Translate hatası (HTTP ${res.status}).`);
  }
  const data = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error("Google Translate geçersiz yanıt döndürdü.");
  }
  return data[0].map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : "")).join("");
}

async function translateWithGoogleFree(text, sourceLang, targetLang) {
  const raw = String(text ?? "");
  if (!raw.trim()) return raw;
  const MAX_CHUNK = 4200;
  if (raw.length <= MAX_CHUNK) {
    return googleTranslateSingleRaw(raw, sourceLang, targetLang);
  }
  // Uzun metni paragraf/satır sınırlarından bölerek çevir
  const parts = raw.split(/(\n+)/);
  const chunks = [];
  let cur = "";
  for (const p of parts) {
    if (cur.length + p.length > MAX_CHUNK && cur) {
      chunks.push(cur);
      cur = p;
    } else {
      cur += p;
    }
  }
  if (cur) chunks.push(cur);
  const out = [];
  for (const ch of chunks) {
    out.push(await googleTranslateSingleRaw(ch, sourceLang, targetLang));
  }
  return out.join("");
}

async function translateBatchWithGoogleFree(texts, sourceLang, targetLang) {
  if (!Array.isArray(texts) || texts.length === 0) return [];
  const results = new Array(texts.length).fill("");

  // Küçük dizilerde doğrudan eşzamanlı tekli çağrı (%100 sıfır indeks kayması)
  if (texts.length <= 8) {
    const CONC = 4;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(CONC, texts.length) }, async () => {
      while (cursor < texts.length) {
        const idx = cursor++;
        const item = String(texts[idx] ?? "");
        results[idx] = item.trim() ? await translateWithGoogleFree(item, sourceLang, targetLang) : item;
      }
    });
    await Promise.all(workers);
    return results;
  }

  // Büyük dizilerde (YouTube altyazı, sayfa çevirisi) sayısal belirteçli paketleme + kayıp olursa tekli onarım
  const MAX_CHARS = 3600;
  const MAX_ITEMS = 28;
  const batches = [];
  let curBatch = [];
  let curChars = 0;
  for (let i = 0; i < texts.length; i++) {
    const t = String(texts[i] ?? "");
    if (!t.trim()) {
      results[i] = t;
      continue;
    }
    if (curBatch.length > 0 && (curBatch.length >= MAX_ITEMS || curChars + t.length + 14 > MAX_CHARS)) {
      batches.push(curBatch);
      curBatch = [];
      curChars = 0;
    }
    curBatch.push({ idx: i, text: t });
    curChars += t.length + 14;
  }
  if (curBatch.length > 0) batches.push(curBatch);

  const CONC = 3;
  let bCursor = 0;
  const runBatch = async (batch) => {
    const payload = batch.map((item, k) => `[${9000 + k}] ${item.text.replace(/\r?\n/g, " ")}`).join("\n");
    const translated = await googleTranslateSingleRaw(payload, sourceLang, targetLang);
    const parsedMap = new Map();
    const re = /\[\s*(9\d{3})\s*\]([\s\S]*?)(?=\[\s*9\d{3}\s*\]|$)/g;
    let m;
    while ((m = re.exec(translated)) !== null) {
      const k = parseInt(m[1], 10) - 9000;
      if (k >= 0 && k < batch.length) {
        parsedMap.set(k, m[2].trim());
      }
    }
    const missing = [];
    for (let k = 0; k < batch.length; k++) {
      if (parsedMap.has(k) && parsedMap.get(k) !== "") {
        results[batch[k].idx] = parsedMap.get(k);
      } else {
        missing.push(batch[k]);
      }
    }
    for (const miss of missing) {
      results[miss.idx] = await translateWithGoogleFree(miss.text, sourceLang, targetLang);
    }
  };

  const workers = Array.from({ length: Math.min(CONC, batches.length) }, async () => {
    while (bCursor < batches.length) {
      const b = batches[bCursor++];
      await runBatch(b);
    }
  });
  await Promise.all(workers);
  return results;
}

const DEEPL_TARGET_MAP = {
  tr: "TR", en: "EN-US", de: "DE", fr: "FR", es: "ES", it: "IT",
  pt: "PT-PT", ru: "RU", ar: "AR", zh: "ZH-HANS", "zh-TW": "ZH-HANT",
  ja: "JA", ko: "KO", id: "ID", nl: "NL", pl: "PL", sv: "SV",
  no: "NB", da: "DA", fi: "FI", el: "EL", hu: "HU", cs: "CS",
  sk: "SK", sl: "SL", bg: "BG", ro: "RO", uk: "UK", et: "ET",
  lv: "LV", lt: "LT", he: "HE", th: "TH", vi: "VI"
};

const DEEPL_SOURCE_MAP = {
  tr: "TR", en: "EN", de: "DE", fr: "FR", es: "ES", it: "IT",
  pt: "PT", ru: "RU", ar: "AR", zh: "ZH", "zh-TW": "ZH",
  ja: "JA", ko: "KO", id: "ID", nl: "NL", pl: "PL", sv: "SV",
  no: "NB", da: "DA", fi: "FI", el: "EL", hu: "HU", cs: "CS",
  sk: "SK", sl: "SL", bg: "BG", ro: "RO", uk: "UK", et: "ET",
  lv: "LV", lt: "LT", he: "HE", th: "TH", vi: "VI"
};

function getDeepLEndpoint(apiKey) {
  return String(apiKey || "").trim().endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";
}

async function translateBatchWithDeepL(texts, sourceLang, targetLang, apiKey) {
  const key = String(apiKey || "").trim();
  if (!key) {
    throw new Error("Lütfen Ayarlar'dan geçerli bir DeepL API anahtarı tanımlayın.");
  }
  const targetCode = DEEPL_TARGET_MAP[targetLang] || String(targetLang || "TR").toUpperCase();
  const srcClean = sourceLang && sourceLang !== "auto" ? (DEEPL_SOURCE_MAP[sourceLang] || String(sourceLang).split("-")[0].toUpperCase()) : "";
  const endpoint = getDeepLEndpoint(key);

  const results = new Array(texts.length).fill("");
  const nonEmpty = [];
  for (let i = 0; i < texts.length; i++) {
    const t = String(texts[i] ?? "");
    if (!t.trim()) results[i] = t;
    else nonEmpty.push({ idx: i, text: t });
  }
  if (nonEmpty.length === 0) return results;

  const CHUNK_MAX = 45;
  for (let s = 0; s < nonEmpty.length; s += CHUNK_MAX) {
    const slice = nonEmpty.slice(s, s + CHUNK_MAX);
    const bodyObj = {
      text: slice.map((x) => x.text),
      target_lang: targetCode
    };
    if (srcClean) bodyObj.source_lang = srcClean;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `DeepL-Auth-Key ${key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(bodyObj)
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson.message || `HTTP ${res.status}`;
      if (res.status === 403) throw new Error("DeepL API anahtarı geçersiz veya yetkisiz.");
      if (res.status === 456) throw new Error("DeepL API karakter kotası doldu.");
      if (res.status === 429) throw new Error("DeepL API istek limiti aşıldı, biraz bekleyin.");
      throw new Error(`DeepL hatası: ${msg}`);
    }
    const data = await res.json();
    const arr = Array.isArray(data?.translations) ? data.translations : [];
    for (let k = 0; k < slice.length; k++) {
      results[slice[k].idx] = (arr[k] && typeof arr[k].text === "string") ? arr[k].text : slice[k].text;
    }
  }
  return results;
}

async function translateWithDeepL(text, sourceLang, targetLang, apiKey) {
  const arr = await translateBatchWithDeepL([text], sourceLang, targetLang, apiKey);
  return arr[0] ?? "";
}

async function handleTranslation(text, sourceLang, targetLang) {
  // Load settings from local storage
  const settings = await loadTranslationEngineSettings();
  const provider = resolveEffectiveTranslationProvider(settings, "");
  if (provider === "google") {
    return translateWithGoogleFree(text, sourceLang, targetLang);
  }
  if (provider === "deepl") {
    return translateWithDeepL(text, sourceLang, targetLang, settings.deeplApiKey);
  }

  const modelName = settings.modelName;

  let apiKeys = [];
  if (settings.useMultiKeys) {
    apiKeys = settings.geminiApiKeys.split("\n").map(k => k.trim()).filter(k => k !== "");
  } else {
    apiKeys = settings.apiKey && settings.apiKey.trim() ? [settings.apiKey.trim()] : [];
  }

  if (apiKeys.length === 0) {
    throw new Error("Lütfen ayarlardan bir API anahtarı tanımlayın.");
  }

  const srcLabel = LANG_LABELS[sourceLang] || "Otomatik Algılanan";
  const targetLabel = LANG_LABELS[targetLang] || "Türkçe";

  let systemPrompt = "";
  if (sourceLang === "auto") {
    systemPrompt = `Sen uzman ve son derece doğal bir çevirmensin. Gönderilen metnin dilini otomatik algıla ve ${targetLabel} diline çevir.

ÇEVİRİ İLKELERİ:
- Tıpkı o dili anadili olarak konuşan bir insanın günlük yaşamda (mesajlaşırken veya konuşurken) kullanacağı gibi doğal, rahat ve akıcı çevir.
- Yapay, kasıntı, aşırı resmi veya robotik bir dil KULLANMA.
- Doğallık katan genel ve yaygın kısaltmaları (örneğin İngilizceye çevirirken "idk", "gonna", "wanna", "btw" gibi) yeri geldiğinde rahatça kullan; fakat her kelimeyi zorla kısaltma ve yapay bir sokak ağzına dönüştürme.
- Orijinal cümlenin duygu, ima, bağlam ve ANLAMINI %100 koru. Anlamı asla bozma veya çarpıtma.
- Sadece çeviri sonucunu döndür. Ek açıklama, not, başlık, tırnak işareti veya giriş cümlesi ekleme.
- Emoji, hashtag, mention (@), URL, biçimlendirme işaretleri ve satır yapısını aynen koru.
- Sadece insan dilindeki metni çevir, geri kalan herşeyi olduğu gibi bırak.`;
  } else {
    systemPrompt = `Sen uzman ve son derece doğal bir çevirmensin. Metni ${srcLabel} dilinden ${targetLabel} diline çevir.

ÇEVİRİ İLKELERİ:
- Tıpkı o dili anadili olarak konuşan bir insanın günlük yaşamda (mesajlaşırken veya konuşurken) kullanacağı gibi doğal, rahat ve akıcı çevir.
- Yapay, kasıntı, aşırı resmi veya robotik bir dil KULLANMA.
- Doğallık katan genel ve yaygın kısaltmaları (örneğin İngilizceye çevirirken "idk", "gonna", "wanna", "btw" gibi) yeri geldiğinde rahatça kullan; fakat her kelimeyi zorla kısaltma ve yapay bir sokak ağzına dönüştürme.
- Orijinal cümlenin duygu, ima, bağlam ve ANLAMINI %100 koru. Anlamı asla bozma veya çarpıtma.
- Sadece çeviri sonucunu döndür. Ek açıklama, not, başlık, tırnak işareti veya giriş cümlesi ekleme.
- Emoji, hashtag, mention (@), URL, biçimlendirme işaretleri ve satır yapısını aynen koru.
- Sadece insan dilindeki metni çevir, geri kalan herşeyi olduğu gibi bırak.`;
  }

  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: text
          }
        ]
      }
    ],
    systemInstruction: {
      parts: [
        {
          text: systemPrompt
        }
      ]
    },
    generationConfig: applyThinkingConfig({
      temperature: 0.3,
      maxOutputTokens: thinkingMaxTokens(4096, settings.thinkingLevel)
    }, settings.thinkingLevel)
  };

  let lastError = null;
  const bodies = geminiRequestVariants(requestBody);
  for (let i = 0; i < apiKeys.length; i++) {
    const apiKey = apiKeys[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${apiKey}`;

    let keyFailed = false;
    for (let v = 0; v < bodies.length; v++) {
      try {
        const data = await postGeminiBody(url, bodies[v]);
        const finalText = extractGeminiText(data);

        if (!finalText) {
          throw new Error("Gemini API'den boş yanıt döndü.");
        }

        return finalText;
      } catch (error) {
        // thinking'li varyant 400 yediyse thinking'siz varyantı dene (lite uyumluluğu)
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

async function handleSmartReply(thread, stance, targetLang) {
  const cleanThread = String(thread || "").trim().slice(0, 8000);
  if (!cleanThread) throw new Error("Yanıt için tweet metni bulunamadı.");
  const cleanStance = String(stance || "").trim().slice(0, 2000);
  const settings = await new Promise((resolve) => {
    chrome.storage.local.get(["apiKey", "modelName", "thinkingLevel", "useMultiKeys", "geminiApiKeys"], (result) => {
      resolve({
        apiKey: result.apiKey || DEFAULT_API_KEY,
        modelName: normalizeModelName(result.modelName),
        thinkingLevel: result.thinkingLevel || "MINIMAL",
        useMultiKeys: result.useMultiKeys !== undefined ? !!result.useMultiKeys : DEFAULT_USE_MULTI_KEYS,
        geminiApiKeys: result.geminiApiKeys || DEFAULT_GEMINI_API_KEYS
      });
    });
  });
  let apiKeys = [];
  if (settings.useMultiKeys) {
    apiKeys = settings.geminiApiKeys.split("\n").map(k => k.trim()).filter(k => k !== "");
  } else {
    apiKeys = settings.apiKey && settings.apiKey.trim() ? [settings.apiKey.trim()] : [];
  }
  if (apiKeys.length === 0) throw new Error("Lütfen ayarlardan bir API anahtarı tanımlayın.");
  const targetLabel = LANG_LABELS[targetLang] || "Türkçe";
  const systemPrompt = `Sen X (Twitter) için yanıt taslağı yazan bir asistansın. Kullanıcı adına, hedef tweetin yazarına hitap eden bir yanıt yazarsın. Sana verilen sohbet zincirindeki en sondaki HEDEF TWEET'e verilecek yanıtı yaz. Dil: ${targetLabel}. Zincirdeki önceki tweetlerin bağlamını dikkate al. Asla kullanıcıya hitap etme, kullanıcının görüşünü değerlendirme, kullanıcıya katılıp katılmadığını söyleme; yanıt doğrudan hedef tweetin yazarına yazılmış olsun.` + (cleanStance ? ` Yanıt bu pozisyonu savunsun: "${cleanStance}".` : "") + ` Yanıt ikna edici olsun: pozisyonu gerekçeleriyle savun, karşı iddiadaki zayıf noktaya değin. Kısa kesip atma, nutuk da çekme; doğal X diliyle yaz. Sadece yanıt metnini döndür, açıklama, başlık, tırnak veya giriş cümlesi ekleme. Mention, hashtag ve emoji kullanımını hedef tweetin diline uygun tut.`;
  const userText = "SOHBET ZİNCİRİ (eskiden yeniye, sonuncu hedef):\n" + cleanThread + "\n\nHEDEF TWEET'in yazarına verilecek yanıtı, doğrudan X'e yapıştırılabilir şekilde yaz.";
  const requestBody = {
    contents: [{ parts: [{ text: userText }] }],
    systemInstruction: { parts: [{ text: systemPrompt }] },
    generationConfig: applyThinkingConfig({
      temperature: 0.7,
      maxOutputTokens: thinkingMaxTokens(4096, settings.thinkingLevel)
    }, settings.thinkingLevel)
  };
  let lastError = null;
  const bodies = geminiRequestVariants(requestBody);
  for (let i = 0; i < apiKeys.length; i++) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.modelName)}:generateContent?key=${apiKeys[i]}`;
    let keyFailed = false;
    for (let v = 0; v < bodies.length; v++) {
      try {
        const data = await postGeminiBody(url, bodies[v]);
        const finalText = extractGeminiText(data);
        if (!finalText) throw new Error("Gemini API'den boş yanıt döndü.");
        return finalText;
      } catch (error) {
        if (v < bodies.length - 1 && geminiThinkingRejected(error)) continue;
        lastError = error;
        keyFailed = true;
        break;
      }
    }
    if (keyFailed) console.log("Anahtar " + (i + 1) + " hata aldı, sonraki deneniyor...");
  }
  if (lastError && (lastError.message === "Failed to fetch" || lastError.message.includes("Failed to fetch"))) {
    throw new Error("Failed to fetch. Bu hata genellikle modelin yoğun/overloaded olması (503 Service Unavailable), rate-limit aşımı veya geçersiz API anahtarı sebebiyle Google sunucularının bağlantıyı kesmesinden kaynaklanır. Lütfen API anahtarlarınızı kontrol edin veya Ayarlar'dan gemini-3.5-flash-lite modelini seçin.");
  }
  throw lastError || new Error("Tüm API anahtarları başarısız oldu.");
}

async function handleVisualTranslation(imageDataUrl, targetLang) {
  if (!imageDataUrl || !imageDataUrl.startsWith("data:image")) {
    throw new Error("Görüntü alınamadı.");
  }
  const settings = await new Promise((resolve) => {
    chrome.storage.local.get(["apiKey", "modelName", "thinkingLevel", "useMultiKeys", "geminiApiKeys"], (result) => {
      resolve({
        apiKey: result.apiKey || DEFAULT_API_KEY,
        modelName: normalizeModelName(result.modelName),
        thinkingLevel: result.thinkingLevel || "MINIMAL",
        useMultiKeys: result.useMultiKeys !== undefined ? !!result.useMultiKeys : DEFAULT_USE_MULTI_KEYS,
        geminiApiKeys: result.geminiApiKeys || DEFAULT_GEMINI_API_KEYS
      });
    });
  });
  let apiKeys = settings.useMultiKeys
    ? settings.geminiApiKeys.split("\n").map(k => k.trim()).filter(k => k !== "")
    : (settings.apiKey && settings.apiKey.trim() ? [settings.apiKey.trim()] : []);
  if (apiKeys.length === 0) throw new Error("Lütfen ayarlardan bir API anahtarı tanımlayın.");

  const targetLabel = LANG_LABELS[targetLang] || "Türkçe";
  const comma = imageDataUrl.indexOf(",");
  const mimeMatch = imageDataUrl.slice(0, comma).match(/data:(image\/\w+);base64/);
  const requestBody = {
    contents: [{ parts: [
      { text: `Bu ekran görüntüsündeki TÜM yazıları oku ve ${targetLabel} diline çevir. Sadece çeviri sonucunu döndür, açıklama ekleme. Satır yapısını koru. Okunabilir yazı yoksa sadece şunu yaz: "Yazı bulunamadı."` },
      { inline_data: { mime_type: (mimeMatch && mimeMatch[1]) || "image/png", data: imageDataUrl.slice(comma + 1) } }
    ] }],
    generationConfig: applyThinkingConfig({
      temperature: 0.2,
      maxOutputTokens: thinkingMaxTokens(4096, settings.thinkingLevel)
    }, settings.thinkingLevel)
  };
  let lastError = null;
  const bodies = geminiRequestVariants(requestBody);
  for (let i = 0; i < apiKeys.length; i++) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.modelName)}:generateContent?key=${apiKeys[i]}`;
    let keyFailed = false;
    for (let v = 0; v < bodies.length; v++) {
      try {
        const data = await postGeminiBody(url, bodies[v]);
        const t = extractGeminiText(data);
        if (!t) throw new Error("Gemini API'den boş yanıt döndü.");
        return t;
      } catch (error) {
        if (v < bodies.length - 1 && geminiThinkingRejected(error)) continue;
        lastError = error; keyFailed = true; break;
      }
    }
    if (keyFailed) console.log("Anahtar " + (i + 1) + " hata aldı, sonraki deneniyor...");
  }
  throw lastError || new Error("Tüm API anahtarları başarısız oldu.");
}

// Shazam ile sekme sesini tanima (anahtarsiz, ucretsiz).
// Imza popup'ta uretilir (shazam-sig.js); buraya sadece kucuk imza metni gelir.
async function handleShazamQuery(uri, samplems) {
  if (!uri || !uri.startsWith("data:audio/vnd.shazam.sig;base64,")) {
    throw new Error("Ses imzası alınamadı.");
  }
  if (!samplems || samplems < 3000) {
    throw new Error("Kayıt çok kısa (en az 3 sn ses gerek).");
  }
  const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  }).toUpperCase();
  const url = `https://amp.shazam.com/discovery/v5/en/US/android/-/tag/${uuid()}/${uuid()}?sync=true&webv3=true&sampling=true&connected=&shazamapiversion=v3&sharehub=true&video=v3`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "X-Shazam-Platform": "IPHONE",
      "X-Shazam-AppVersion": "14.1.0",
      "Accept": "*/*",
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    },
    body: JSON.stringify({
      timezone: "Europe/Istanbul",
      signature: { uri, samplems },
      timestamp: Date.now(),
      context: {},
      geolocation: {}
    })
  });
  if (!res.ok) throw new Error(`Shazam Hata: ${res.status}`);
  const data = await res.json();
  if (!data.matches || !data.matches.length || !data.track) {
    const n = (data.matches || []).length;
    throw new Error(`Eşleşme bulunamadı (aday: ${n}, parça bilgisi: ${data.track ? "var" : "yok"}, imza: ${uri.length} karakter, süre: ${(samplems / 1000).toFixed(1)} sn).`);
  }
  const songSec = (data.track.sections || []).find((s) => s.type === "SONG");
  const meta = (songSec && songSec.metadata) || [];
  const pick = (t) => { const m = meta.find((x) => x.title === t); return m ? m.text : ""; };
  return {
    title: data.track.title || "",
    artist: data.track.subtitle || "",
    album: pick("Album"),
    year: pick("Released"),
    cover: (data.track.images && data.track.images.coverart) || ""
  };
}

// ==========================================
// SES MİKSERİ (sekme bazında ses seviyesi)
// Yakalama + gain offscreen belgede tutulur, durum burada.
// ==========================================
const mixerGains = {}; // tabId -> 0..100
const mixerCaptured = new Set();
let mixerMutedHosts = {};
try { chrome.storage.local.get(["soundMutedHosts"], (res) => { mixerMutedHosts = (res && res.soundMutedHosts) || {}; }); } catch (e) { void e; }
function mixerHostOfUrl(url) {
  try {
    const h = new URL(url || "").hostname.toLowerCase().replace(/^www\./, "");
    return h || "";
  } catch (e) { return ""; }
}
function mixerAutoMute(tabId, url) {
  const h = mixerHostOfUrl(url);
  if (!h || !mixerMutedHosts[h]) return;
  chrome.tabs.get(tabId, (t) => {
    if (chrome.runtime.lastError || !t) return;
    if (t.mutedInfo && t.mutedInfo.muted) return;
    chrome.tabs.update(tabId, { muted: true }, () => { void chrome.runtime.lastError; });
  });
}
chrome.tabs.onCreated.addListener((tab) => {
  if (tab && tab.id !== undefined) mixerAutoMute(tab.id, tab.pendingUrl || tab.url);
});
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.url || info.status === "complete") mixerAutoMute(tabId, (tab && (tab.pendingUrl || tab.url)) || info.url);
});

async function mixerEnsureOffscreen() {
  if (!chrome.offscreen || !chrome.offscreen.createDocument) {
    throw new Error("Offscreen API yok. Eklentiyi yeniden yükleyip Chrome'u güncelle (109+).");
  }
  let exists = false;
  try { exists = await chrome.offscreen.hasDocument(); } catch (e) { exists = false; }
  if (exists) return;
  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK", "WORKERS"],
      justification: "Sekme ses mikseri ve yerel görsel çeviri (OCR/Inpaint)"
    });
  } catch (e) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Sekme ses mikseri ve yerel görsel çeviri"
    });
  }
}

function mixerTellOffscreen(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(Object.assign({ scope: "mixer-offscreen" }, msg), (res) => {
      if (chrome.runtime.lastError) { reject(new Error(chrome.runtime.lastError.message)); return; }
      if (res && res.success) resolve(res);
      else reject(new Error(res && res.error ? res.error : "Offscreen hatası."));
    });
  });
}

function mixerCaptureError(e) {
  const m = (e && e.message) || "";
  const err = new Error(m || "Sekme yakalanamadı.");
  if (/not been invoked/i.test(m)) err.code = "need-grant";
  else if (/chrome pages|cannot be captured|invalid|secure/i.test(m)) err.code = "unsupported";
  else if (/active stream|already|in use/i.test(m)) err.code = "busy";
  else err.code = "unknown";
  return err;
}

function mixerFriendlyError(e) {
  if (!e) return { error: "Bilinmeyen hata.", code: "unknown" };
  if (e.code === "need-grant") return { error: "Bu sekmede yetki yok: sekmeye geçip eklenti simgesine bir kez tıkla, sonra tekrar dene.", code: e.code };
  if (e.code === "unsupported") return { error: "Bu sayfa desteklenmez (tarayıcı ve mağaza sayfaları).", code: e.code };
  if (e.code === "busy") return { error: "Sekme şu an başka işlemde (ör. Müzik Bul kaydı). Bitince tekrar dene.", code: e.code };
  return { error: e.message || "Ses ayarlanamadı.", code: "unknown" };
}

function mixerSetElementVolume(tabId, volume) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, { action: "mixer-set-element-volume", volume }, (res) => {
      if (chrome.runtime.lastError) {
        const m = chrome.runtime.lastError.message || "";
        if (/Could not establish|receiving end|no receiving/i.test(m)) {
          const e = new Error("no-receiver");
          e.code = "no-receiver";
          reject(e);
        } else {
          reject(new Error(m));
        }
        return;
      }
      if (res && res.success) resolve();
      else reject(new Error((res && res.error) || "Element sesi ayarlanamadı."));
    });
  });
}

function mixerTabUnsupported(url) {
  if (!url) return false;
  if (/^(chrome|edge|about|chrome-extension|view-source|devtools|chrome-search):/i.test(url)) return true;
  try {
    const host = new URL(url).hostname || "";
    if (/(^|\.)chromewebstore\.google\.com$/i.test(host)) return true;
  } catch (e) { void e; }
  return false;
}

async function mixerEnsureCapture(tabId) {
  if (mixerCaptured.has(tabId)) return;
  await mixerEnsureOffscreen();
  let streamId = null;
  try {
    streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  } catch (e) {
    throw mixerCaptureError(e);
  }
  if (!streamId) throw mixerCaptureError(null);
  await mixerTellOffscreen({
    action: "mixer-ensure", tabId, streamId,
    volume: mixerGains[tabId] !== undefined ? mixerGains[tabId] : 100
  });
  mixerCaptured.add(tabId);
}

async function mixerRelease(tabId) {
  mixerCaptured.delete(tabId);
  delete mixerGains[tabId];
  try { await mixerTellOffscreen({ action: "mixer-release", tabId }); } catch (e) { void e; }
}

chrome.tabs.onRemoved.addListener((tabId) => {
  mixerCaptured.delete(tabId);
  delete mixerGains[tabId];
  mixerTellOffscreen({ action: "mixer-release", tabId }).catch(() => {});
});

async function handleBatchTranslation(texts, targetLang, sourceLang = "auto", engineOverride = "") {
  // Load settings
  const settings = await loadTranslationEngineSettings();
  const provider = resolveEffectiveTranslationProvider(settings, engineOverride);
  if (provider === "google") {
    return translateBatchWithGoogleFree(texts, sourceLang, targetLang);
  }
  if (provider === "deepl") {
    return translateBatchWithDeepL(texts, sourceLang, targetLang, settings.deeplApiKey);
  }

  const modelName = settings.modelName;

  let apiKeys = [];
  if (settings.useMultiKeys) {
    apiKeys = settings.geminiApiKeys.split("\n").map(k => k.trim()).filter(k => k !== "");
  } else {
    apiKeys = settings.apiKey && settings.apiKey.trim() ? [settings.apiKey.trim()] : [];
  }

  if (apiKeys.length === 0) {
    throw new Error("Lütfen ayarlardan bir API anahtarı tanımlayın.");
  }

  const targetLabel = LANG_LABELS[targetLang] || "Türkçe";

  const systemPrompt = `Sen uzman ve son derece doğal bir çevirmensin. Sana gönderilen metin dizisindeki (array) her bir metni ${targetLabel} diline çevir.

ÇEVİRİ İLKELERİ:
- Tıpkı o dili anadili olarak konuşan bir insanın günlük yaşamda kullanacağı gibi doğal, rahat ve akıcı çevir. Aşırı resmi veya robotik olma.
- Doğallık katan genel kısaltmaları (örneğin "idk", "gonna", "btw" vb.) yeri geldiğinde rahatça kullan, ancak her kelimeyi zorla kısaltma.
- Orijinal cümlenin anlamını, duygusunu ve bağlamını tamamen koru.
- Bu dizi aynı gönderinin biçimlendirme nedeniyle bölünmüş parçalarıdır. Her parçayı tek başına çevir, parçaları asla birleştirme, bölme, atlama veya sıralarını değiştirme.
- Girdi ${texts.length} elemanlıdır, çıktı da kesinlikle ${texts.length} elemanlı olmalıdır.
- Çeviri sonucunu kesinlikle orijinal sırasını bozmadan ve tamamen aynı sayıda eleman içeren geçerli bir JSON string dizisi formatında döndür.
- Çıktı sadece geçerli bir JSON dizisi olmalıdır: ["çeviri1", "çeviri2", ...]
- Dizi dışında kesinlikle hiçbir açıklama, not veya ek metin ekleme.
- Orijinal dizide boşluk veya boş değerler varsa onları boş olarak bırak.
- Emoji, hashtag, mention, URL'leri aynen koru.
- Sadece insan dilindeki metni çevir, geri kalan herşeyi olduğu gibi bırak.`;

  const prompt = `Aşağıdaki ${texts.length} metni ${targetLabel} diline çevir. Parça sayısı: ${texts.length}. Aynı sayıda çeviri döndür:\n\n${JSON.stringify(texts)}`;

  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: prompt
          }
        ]
      }
    ],
    systemInstruction: {
      parts: [
        {
          text: systemPrompt
        }
      ]
    },
    generationConfig: applyThinkingConfig({
      temperature: 0.1,
      responseMimeType: "application/json",
      maxOutputTokens: 32768
    }, settings.thinkingLevel)
  };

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
          throw new Error("Gemini API'den boş yanıt döndü.");
        }

        try {
          let jsonText = candidateText.trim();
          const jsonMatch = jsonText.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            jsonText = jsonMatch[0];
          }

          const parsedTranslations = JSON.parse(jsonText);
          if (Array.isArray(parsedTranslations)) {
            if (parsedTranslations.length !== texts.length) {
              throw new Error(`Parça sayısı uyuşmadı: beklenen ${texts.length}, gelen ${parsedTranslations.length}.`);
            }
            return parsedTranslations.map(t => (typeof t === "string" ? t : String(t ?? "")));
          } else {
            throw new Error("API yanıtı bir dizi formatında değil.");
          }
        } catch (parseError) {
          console.error("JSON parse hatası: ", parseError, candidateText);
          throw new Error("Çeviri sonuçları JSON dizisi olarak çözümlenemedi.");
        }
      } catch (error) {
        // thinking'li varyant 400 yediyse thinking'siz varyantı dene (lite uyumluluğu)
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

// ==========================================
// GÖRSEL ÇEVİRİ (ToonParrot OCR + Gemini + Piksel Inpaint Hattı)
// ==========================================
function imgTranslateTellOffscreen(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(Object.assign({ scope: "img-translate-offscreen" }, msg), (res) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (res && res.success) resolve(res);
      else reject(new Error((res && res.error) || "Görsel işleme hatası."));
    });
  });
}

async function handleImageBubblesTranslation(texts, targetLang) {
  if (!Array.isArray(texts) || texts.length === 0) return [];
  const settings = await loadTranslationEngineSettings();
  const provider = resolveEffectiveTranslationProvider(settings, "");
  if (provider === "google") {
    return translateBatchWithGoogleFree(texts, "auto", targetLang);
  }
  if (provider === "deepl") {
    return translateBatchWithDeepL(texts, "auto", targetLang, settings.deeplApiKey);
  }

  const apiKeys = settings.useMultiKeys
    ? settings.geminiApiKeys.split("\n").map((k) => k.trim()).filter((k) => k !== "")
    : (settings.apiKey && settings.apiKey.trim() ? [settings.apiKey.trim()] : []);

  if (apiKeys.length === 0) {
    throw new Error("Lütfen ayarlardan bir Gemini API anahtarı tanımlayın.");
  }

  const targetLabel = LANG_LABELS[targetLang] || "Türkçe";
  const prompt = [
    "You are an expert translator for ALL web images: memes, signs, photos, YouTube thumbnails, UI screenshots, chat bubbles, posters, comics, and manga.",
    `Translate each of the following ${texts.length} text blocks into natural, fluent, idiomatic ${targetLabel} (ISO code: "${targetLang}").`,
    "STRICT RULES:",
    "1. Keep proper brand/game logos (e.g., 'grand theft auto') and personal names intact, but translate ALL meaningful headings, meme captions, t-shirt/sign text, UI labels, chats, and dialogue naturally.",
    "2. Keep translations concise so they fit cleanly inside the original text footprint without overflowing.",
    "3. Match natural capitalization: if an input is mixed/sentence case, return natural sentence case; if ALL CAPS, keep it punchy.",
    "4. Only return '[SFX]' for pure meaningless comic onomatopoeia (e.g. 'WHOOSH', 'CLANG', 'BOOM'). NEVER return '[SFX]' for signs, meme phrases, buttons, or exclamations (e.g. 'NO FUN', 'STOP', 'PRESS', 'HELP!').",
    `5. Return ONLY a JSON object with a "translations" array of exactly ${texts.length} strings in the exact same order.`,
    "Texts to translate:",
    JSON.stringify(texts)
  ].join("\n");

  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: applyThinkingConfig({
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          translations: {
            type: "ARRAY",
            items: { type: "STRING" }
          }
        },
        required: ["translations"]
      },
      maxOutputTokens: thinkingMaxTokens(16384, settings.thinkingLevel)
    }, settings.thinkingLevel)
  };

  let lastError = null;
  const bodies = geminiRequestVariants(requestBody);
  for (let i = 0; i < apiKeys.length; i++) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.modelName)}:generateContent?key=${apiKeys[i]}`;
    for (let v = 0; v < bodies.length; v++) {
      try {
        const data = await postGeminiBody(url, bodies[v]);
        const rawText = extractGeminiText(data);
        if (!rawText) throw new Error("Gemini API'den boş yanıt döndü.");
        const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        const arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.translations) ? parsed.translations : null);
        if (!arr || arr.length !== texts.length) {
          throw new Error(`Çeviri sayısı uyuşmadı (beklenen ${texts.length}, gelen ${arr ? arr.length : 0}).`);
        }
        return arr.map((t, idx) => (typeof t === "string" && t.trim() ? t.trim() : texts[idx]));
      } catch (error) {
        if (v < bodies.length - 1 && geminiThinkingRejected(error)) continue;
        lastError = error;
        break;
      }
    }
  }
  throw lastError || new Error("Görsel metinleri çevrilemedi.");
}

async function handleImageTranslatePipeline({ imageSrc, imageDataUrl, targetLang, forceRefresh }) {
  const cacheKey = `${targetLang}::${imageSrc || gemHash(imageDataUrl)}`;
  if (!forceRefresh && IMG_TRANS_CACHE.has(cacheKey)) {
    const cached = IMG_TRANS_CACHE.get(cacheKey);
    IMG_TRANS_CACHE.delete(cacheKey);
    IMG_TRANS_CACHE.set(cacheKey, cached);
    return cached;
  }

  await mixerEnsureOffscreen();

  // 1. Aşama: Yerel PaddleOCR (ONNX WASM Web Worker) ile balonları bul
  const ocrRes = await imgTranslateTellOffscreen({
    action: "img-ocr",
    imageSrc,
    imageDataUrl,
    targetLang
  });

  if (!ocrRes.jobId || !Array.isArray(ocrRes.texts) || ocrRes.texts.length === 0) {
    return {
      success: true,
      blocks: [],
      emptyReason: ocrRes.emptyReason || "no-text",
      width: ocrRes.width || 0,
      height: ocrRes.height || 0
    };
  }

  // 2. Aşama: Metin balonlarını Gemini ile tek seferde çevir
  let translations;
  try {
    translations = await handleImageBubblesTranslation(ocrRes.texts, targetLang);
  } catch (err) {
    imgTranslateTellOffscreen({ action: "img-abort", jobId: ocrRes.jobId }).catch(() => {});
    throw err;
  }

  // 3. Aşama: Piksel inpaint + stil çıkarımı + akıllı satır dizgisi
  const inpaintRes = await imgTranslateTellOffscreen({
    action: "img-inpaint",
    jobId: ocrRes.jobId,
    translations,
    targetLang
  });

  const finalRes = {
    success: true,
    blocks: inpaintRes.blocks || [],
    width: inpaintRes.width || ocrRes.width || 0,
    height: inpaintRes.height || ocrRes.height || 0
  };

  IMG_TRANS_CACHE.set(cacheKey, finalRes);
  if (IMG_TRANS_CACHE.size > IMG_TRANS_CACHE_MAX) {
    IMG_TRANS_CACHE.delete(IMG_TRANS_CACHE.keys().next().value);
  }
  return finalRes;
}

// ==========================================
// X (TWITTER) VİDEO ALTYAZI ÇEKİMİ (HLS .m3u8 -> .vtt + MP4 Ses Yedek)
// ==========================================
function isAllowedXMediaUrl(urlStr) {
  try {
    const u = new URL(String(urlStr || ""));
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    return /(?:^|\.)(?:twimg\.com|x\.com|twitter\.com)$/i.test(u.hostname);
  } catch (e) {
    return false;
  }
}

async function fetchXMediaText(urlStr) {
  if (!isAllowedXMediaUrl(urlStr)) {
    throw new Error("Geçersiz veya desteklenmeyen X medya bağlantısı.");
  }
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(urlStr, { signal: controller.signal });
    if (!res.ok) throw new Error(`Medya akışı indirilemedi (HTTP ${res.status}).`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

function parseM3u8AttrList(attrStr) {
  const attrs = {};
  const re = /([A-Z0-9-]+)=("([^"]*)"|([^,]*))/gi;
  let m;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1].toUpperCase()] = m[3] !== undefined ? m[3] : (m[4] || "").trim();
  }
  return attrs;
}

async function handleXVideoLoadVtt(m3u8Url, preferredLang) {
  const masterText = await fetchXMediaText(m3u8Url);
  const tracks = [];
  const lines = masterText.split(/\r?\n/);

  for (const line of lines) {
    if (!line.startsWith("#EXT-X-MEDIA:")) continue;
    const attrs = parseM3u8AttrList(line.slice(13));
    if ((attrs.TYPE || "").toUpperCase() !== "SUBTITLES" || !attrs.URI) continue;
    let absUri = "";
    try {
      absUri = new URL(attrs.URI, m3u8Url).href;
    } catch (e) { continue; }
    if (!isAllowedXMediaUrl(absUri)) continue;
    const characteristics = attrs.CHARACTERISTICS || "";
    tracks.push({
      language: (attrs.LANGUAGE || "en").trim(),
      name: (attrs.NAME || attrs.LANGUAGE || "Altyazı").trim(),
      uri: absUri,
      isAuto: /auto-generated/i.test(characteristics) || /auto-generated/i.test(attrs.NAME || ""),
      isDefault: (attrs.DEFAULT || "").toUpperCase() === "YES"
    });
  }

  if (tracks.length === 0) {
    return { tracks: [], activeTrack: null, vttTexts: [] };
  }

  // Track secimi: manuel altyazi > tercih edilen dil > ilk track
  const pref = String(preferredLang || "").split("-")[0].toLowerCase();
  let chosen =
    (pref ? tracks.find((t) => !t.isAuto && t.language.toLowerCase().startsWith(pref)) : null) ||
    tracks.find((t) => !t.isAuto) ||
    (pref ? tracks.find((t) => t.language.toLowerCase().startsWith(pref)) : null) ||
    tracks.find((t) => t.isDefault) ||
    tracks[0];

  const subPlText = await fetchXMediaText(chosen.uri);
  const segUrls = [];
  const segLines = subPlText.split(/\r?\n/);
  for (let i = 0; i < segLines.length; i++) {
    const ln = segLines[i].trim();
    if (!ln || ln.startsWith("#")) continue;
    try {
      const segAbs = new URL(ln, chosen.uri).href;
      if (isAllowedXMediaUrl(segAbs)) segUrls.push(segAbs);
    } catch (e) { void e; }
  }

  if (segUrls.length === 0) {
    return { tracks, activeTrack: chosen, vttTexts: [] };
  }

  const vttTexts = await Promise.all(segUrls.map((u) => fetchXMediaText(u)));
  return { tracks, activeTrack: chosen, vttTexts };
}

function uint8ToBase64Chunked(bytes) {
  const CHUNK = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const sub = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    binary += String.fromCharCode.apply(null, sub);
  }
  return btoa(binary);
}

function sanitizeDownloadFilename(name, fallbackExt) {
  const cleaned = String(name || "")
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, "_")
    .replace(/\s+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  if (!cleaned) return "x_media_" + Date.now() + (fallbackExt || ".bin");
  if (fallbackExt && !/\.[a-z0-9]{2,5}$/i.test(cleaned)) {
    return cleaned + fallbackExt;
  }
  return cleaned;
}

async function handleXDownloadMedia(url, fallbackUrl, filename) {
  if (!url || !isAllowedXMediaUrl(url)) {
    throw new Error("Geçersiz veya desteklenmeyen X medya bağlantısı.");
  }
  if (!chrome.downloads || typeof chrome.downloads.download !== "function") {
    throw new Error("İndirme izni etkin değil.");
  }

  let targetUrl = url;
  if (fallbackUrl && fallbackUrl !== url && isAllowedXMediaUrl(fallbackUrl)) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      try {
        const headRes = await fetch(url, { method: "HEAD", signal: ctrl.signal });
        if (!headRes.ok) targetUrl = fallbackUrl;
      } finally {
        clearTimeout(timer);
      }
    } catch (e) {
      targetUrl = fallbackUrl;
    }
  }

  let ext = ".mp4";
  try {
    const u = new URL(targetUrl);
    const fmt = u.searchParams.get("format");
    if (fmt && /^[a-z0-9]+$/i.test(fmt)) {
      ext = "." + fmt.toLowerCase();
    } else {
      const m = u.pathname.match(/\.([a-z0-9]{2,5})$/i);
      if (m) ext = "." + m[1].toLowerCase();
      else if (u.hostname.includes("pbs.twimg.com")) ext = ".jpg";
    }
  } catch (e) { void e; }

  const safeFilename = sanitizeDownloadFilename(filename, ext);
  return await new Promise((resolve, reject) => {
    chrome.downloads.download({
      url: targetUrl,
      filename: safeFilename,
      conflictAction: "uniquify",
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message || "İndirme başlatılamadı."));
        return;
      }
      if (!downloadId) {
        reject(new Error("İndirme başlatılamadı."));
        return;
      }
      resolve({ downloadId });
    });
  });
}

async function handleXVideoAudioFallback(mp4Url, targetLang) {
  if (!mp4Url || !isAllowedXMediaUrl(mp4Url)) {
    throw new Error("Bu videoda yerleşik altyazı akışı bulunamadı.");
  }
  const settings = await loadTranslationEngineSettings();
  const apiKeys = settings.useMultiKeys
    ? settings.geminiApiKeys.split("\n").map((k) => k.trim()).filter(Boolean)
    : (settings.apiKey && settings.apiKey.trim() ? [settings.apiKey.trim()] : []);
  if (apiKeys.length === 0) {
    throw new Error("Bu videoda yerleşik altyazı yok ve sesten çeviri için Gemini API anahtarı tanımlı değil.");
  }

  const headController = new AbortController();
  const headTimer = setTimeout(() => headController.abort(), 35000);
  let buf;
  try {
    const res = await fetch(mp4Url, { signal: headController.signal });
    if (!res.ok) throw new Error(`Video indirilemedi (HTTP ${res.status}).`);
    const len = Number(res.headers.get("content-length") || 0);
    if (len > 12 * 1024 * 1024) {
      throw new Error("Bu videoda altyazı yok ve dosya boyutu sesten çeviri sınırını (12 MB) aşıyor.");
    }
    buf = await res.arrayBuffer();
  } finally {
    clearTimeout(headTimer);
  }

  if (buf.byteLength > 12 * 1024 * 1024) {
    throw new Error("Bu videoda altyazı yok ve dosya boyutu sesten çeviri sınırını (12 MB) aşıyor.");
  }

  const base64 = uint8ToBase64Chunked(new Uint8Array(buf));
  const targetLabel = LANG_LABELS[targetLang] || "Türkçe";
  const prompt = [
    `Listen to all spoken speech in this video and return accurate time-synced subtitles translated directly into natural ${targetLabel}.`,
    `Return ONLY a JSON object with a "cues" array: {"cues":[{"startMs":number,"endMs":number,"text":"translated subtitle"}]}.`,
    "Keep each subtitle concise (1-2 sentences, natural spoken phrasing) synced cleanly with the speech timestamps in milliseconds."
  ].join("\n");

  const requestBody = {
    contents: [{
      parts: [
        { text: prompt },
        { inline_data: { mime_type: "video/mp4", data: base64 } }
      ]
    }],
    generationConfig: applyThinkingConfig({
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          cues: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                startMs: { type: "INTEGER" },
                endMs: { type: "INTEGER" },
                text: { type: "STRING" }
              },
              required: ["startMs", "endMs", "text"]
            }
          }
        },
        required: ["cues"]
      },
      maxOutputTokens: thinkingMaxTokens(16384, settings.thinkingLevel)
    }, settings.thinkingLevel)
  };

  let lastError = null;
  const bodies = geminiRequestVariants(requestBody);
  for (let i = 0; i < apiKeys.length; i++) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.modelName)}:generateContent?key=${apiKeys[i]}`;
    for (let v = 0; v < bodies.length; v++) {
      try {
        const data = await postGeminiBody(url, bodies[v]);
        const rawText = extractGeminiText(data);
        if (!rawText) throw new Error("Gemini API boş yanıt döndü.");
        const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        const cues = parsed && Array.isArray(parsed.cues) ? parsed.cues : [];
        if (cues.length === 0) throw new Error("Videoda konuşma bulunamadı.");
        return cues.map((c, idx) => ({
          id: idx,
          startMs: Math.max(0, Number(c.startMs) || 0),
          endMs: Math.max((Number(c.startMs) || 0) + 800, Number(c.endMs) || 0),
          text: String(c.text || "").trim()
        })).filter((c) => c.text);
      } catch (err) {
        if (v < bodies.length - 1 && geminiThinkingRejected(err)) continue;
        lastError = err;
        break;
      }
    }
  }
  throw lastError || new Error("Video sesinden altyazı üretilemedi.");
}

// ==========================================
// MAİL & DOĞRULAMA KODU MOTORU
// (Tarayıcı oturumu + opsiyonel OAuth 2.0 Gmail API)
// ==========================================
const MAIL_CACHE_TTL_MS = 20000;
const MAIL_MAX_SLOTS = 6;
let mailMemoryCache = null;
let mailMemoryCacheAt = 0;
let mailInflightPromise = null;
const mailIkCache = new Map();

function mailDecodeEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'");
}

function mailHtmlToText(input) {
  if (!input) return "";
  let s = String(input);
  s = s
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|h[1-6]|section|article|header|footer|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  s = mailDecodeEntities(s)
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return s;
}

function extractVerificationCode(subject, bodyText, snippet) {
  const cleanSubj = mailHtmlToText(subject || "");
  const cleanBody = mailHtmlToText(bodyText || "");
  const cleanSnip = mailHtmlToText(snippet || "");
  const combined = [cleanSubj, cleanBody, cleanSnip].filter(Boolean).join("\n");
  if (!combined) return null;

  // URL ve e-posta adreslerini maskele ki icindeki kimlik/numaralar kod sanilmasin
  const maskedSubj = cleanSubj
    .replace(/https?:\/\/[^\s<>"')]+/gi, " ")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, " ");
  const maskedBody = [cleanBody, cleanSnip]
    .filter(Boolean)
    .join("\n")
    .replace(/https?:\/\/[^\s<>"')]+/gi, " ")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, " ");
  const maskedAll = [maskedSubj, maskedBody].filter(Boolean).join("\n");

  const contextRe = /(do[gğ]rulama|onay\s*kod|g[uü]venlik\s*kod|tek\s*kullan[ıi]ml[ıi]k|giri[sş]\s*kod|oturum\s*kod|kimlik\s*do[gğ]rulama|[sş]ifre\s*s[ıi]f[ıi]rlama|aktivasyon\s*kod|parola\s*kod|kodu\s*(?:gir|kullan)|2\s*a[sş]amal[ıi]|verification|verify\s+(?:your|email|account|login)|security\s*code|login\s*code|sign[- ]?in\s*code|one[- ]?time|passcode|\botp\b|\b2fa\b|\bmfa\b|auth(?:entication)?\s*code|confirmation\s*code|confirm\s+your|pin\s*code|access\s*code|reset\s*code|activation\s*code|your\s*code\s*is|use\s*(?:this|the)?\s*code|enter\s*(?:this|the)?\s*code|steam\s*guard)/i;
  const hasContext = contextRe.test(maskedAll);

  const candidates = [];
  const addCandidate = (rawCode, textRef, matchIndex, matchLen, baseScore, isAlpha) => {
    const raw = String(rawCode || "").trim();
    if (!raw) return;
    const normalized = raw.replace(/[\s-]+/g, "").toUpperCase();
    if (normalized.length < 4 || normalized.length > 8) return;

    if (isAlpha) {
      if (/[a-z]/.test(rawCode)) return;
      if (!/[A-Z]/.test(normalized) || !/[0-9]/.test(normalized)) return;
      if (/^(SHA|UTF|TLS|SSL|AES|RSA|RGB|HEX|H\d|\d+PX|\d+KB|\d+MB)$/i.test(normalized)) return;
    } else if (!/^\d{4,8}$/.test(normalized)) {
      return;
    }

    const before = textRef.slice(Math.max(0, matchIndex - 28), matchIndex);
    const after = textRef.slice(matchIndex + matchLen, Math.min(textRef.length, matchIndex + matchLen + 28));

    // Tarih, saat, para, telefon, CSS hex kalintisi elemesi
    if (/^\d+[./:]/.test(after) || /[./:]\d+$/.test(before)) return;
    if (/^[$,€£₺¥%]\s*$/.test(before.slice(-3)) || /^\s*(?:TL|TRY|USD|EUR|GBP|%)\b/i.test(after)) return;
    if (/#$/.test(before) && /^[0-9a-f]{6}$/i.test(normalized) && !/kod|code|#|otp|pin/i.test(before)) return;
    if (/(\+\d{1,3}|\b(?:tel|phone|fax|sipariş|order|fatura|invoice|ticket|kargo|tracking|zip|postal)\b)[:#\s-]*$/i.test(before)) return;
    if (/\b(?:indirim|kupon|hediye|kampanya|promo|coupon|discount|voucher|referral)\b/i.test(before)) return;

    // 4 haneli yil elemesi (1990..2035)
    if (/^\d{4}$/.test(normalized)) {
      const yr = parseInt(normalized, 10);
      if (yr >= 1990 && yr <= 2035) {
        const nearYearCtx = /(©|copyright|all rights|tüm hakları|ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(before + " " + after);
        if (nearYearCtx || baseScore < 70) return;
      }
    }

    let score = baseScore;
    if (/^\d{6}$/.test(normalized)) score += 18;
    else if (/^\d{4,5}$/.test(normalized) || /^\d{7,8}$/.test(normalized)) score += 8;
    if (/(?:^|\n)[ \t]*$/.test(before) && /^[ \t]*(?:\n|$)/.test(after)) score += 20;
    if (/(?:kod|code|otp|pin|passcode|guard)\s*(?:is|ise|:|#|-)?\s*$/i.test(before)) score += 15;

    candidates.push({
      code: normalized,
      display: /^\d{6}$/.test(normalized) ? `${normalized.slice(0, 3)} ${normalized.slice(3)}` : normalized,
      score
    });
  };

  // 1) Google G-XXXXXX formati ve acik anahtar kelime oncesindeki sayisal kod
  const googleGRe = /\bG-(\d{6})\b/g;
  for (const m of maskedAll.matchAll(googleGRe)) {
    addCandidate(m[1], maskedAll, m.index, m[0].length, hasContext ? 92 : 70, false);
  }

  const labeledNumRe = /(?:verification|verify|security|login|sign[- ]?in|confirmation|confirm|auth(?:entication)?|one[- ]?time|access|reset|activation|passcode|otp|2fa|mfa|pin|do[gğ]rulama|onay|g[uü]venlik|giri[sş]|oturum|aktivasyon|tek\s+kullan[ıi]ml[ıi]k)\s*(?:code|kodu|kodunuz|kod|key|numaras[ıi])?\s*(?:is|ise|are|:|#|-|\s){1,4}(?:G-)?(\d{4,8}|\d{3}[\s-]\d{3}|\d{4}[\s-]\d{4})\b/gi;
  for (const m of maskedAll.matchAll(labeledNumRe)) {
    const codeStr = m[1];
    const offset = m.index + m[0].lastIndexOf(codeStr);
    addCandidate(codeStr, maskedAll, offset, codeStr.length, 85, false);
  }

  // 1b) HTML tablo/span kutucuklarina bolunmus kodlar (orn: "4 8 2 9 1 0")
  if (hasContext) {
    const spacedDigitsRe = /(?:^|[\s:>])((?:\d[ \t]+){3,7}\d)(?=$|[\s<.,;!?])/g;
    for (const m of maskedAll.matchAll(spacedDigitsRe)) {
      const codeStr = m[1];
      const offset = m.index + m[0].indexOf(codeStr);
      addCandidate(codeStr, maskedAll, offset, codeStr.length, 74, false);
    }
  }

  // 2) Genel "code / kodu / kodunuz:" etiketi
  const genericNumRe = /(?:code|kodu|kodunuz)\s*(?:is|ise|:|#|-|\s){1,3}(\d{4,8}|\d{3}[\s-]\d{3}|\d{4}[\s-]\d{4})\b/gi;
  for (const m of maskedAll.matchAll(genericNumRe)) {
    const codeStr = m[1];
    const offset = m.index + m[0].lastIndexOf(codeStr);
    addCandidate(codeStr, maskedAll, offset, codeStr.length, 76, false);
  }

  // 3) Alfanumerik etiketli kod (Steam Guard, vb.) - yalnizca dogrulama baglaminda
  if (hasContext) {
    const alphaRe = /(?:verification\s*code|security\s*code|steam\s*guard\s*code|passcode|otp|do[gğ]rulama\s*kodu|onay\s*kodu|giri[sş]\s*kodu|code|kodu|kodunuz)(?:[^\n:#]{0,36}?[:#]\s*|\s+(?:is|ise|:|#|-)?\s*)([A-Z0-9]{5,8})\b/gi;
    for (const m of maskedAll.matchAll(alphaRe)) {
      const codeStr = m[1];
      const offset = m.index + m[0].lastIndexOf(codeStr);
      addCandidate(codeStr, maskedAll, offset, codeStr.length, 72, true);
    }
  }

  // 4) Konu satiri icindeki izole sayi (baglam varsa)
  if (hasContext && maskedSubj) {
    const subjNumRe = /\b(\d{4,8}|\d{3}[\s-]\d{3}|\d{4}[\s-]\d{4})\b/g;
    for (const m of maskedSubj.matchAll(subjNumRe)) {
      addCandidate(m[1], maskedSubj, m.index, m[1].length, 68, false);
    }
  }

  // 5) Kendi satirinda izole sayi (HTML kutusundaki buyuk kod)
  if (hasContext && maskedBody) {
    const lineNumRe = /(?:^|\n)[ \t]*(\d{4,8}|\d{3}[\s-]\d{3}|\d{4}[\s-]\d{4})[ \t]*(?=\n|$)/g;
    for (const m of maskedBody.matchAll(lineNumRe)) {
      const codeStr = m[1];
      const offset = m.index + m[0].indexOf(codeStr);
      addCandidate(codeStr, maskedBody, offset, codeStr.length, 64, false);
    }
  }

  // 6) Baglam varsa govdedeki genel 5-8 haneli adaylar
  if (hasContext && maskedBody) {
    const bodyNumRe = /\b(\d{5,8}|\d{3}[\s-]\d{3})\b/g;
    for (const m of maskedBody.matchAll(bodyNumRe)) {
      addCandidate(m[1], maskedBody, m.index, m[1].length, 42, false);
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].score >= 50 ? candidates[0] : null;
}

async function mailFetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, Object.assign({}, options, { signal: controller.signal }));
  } finally {
    clearTimeout(timer);
  }
}

function mailParseListAccountsText(rawText) {
  const cleaned = String(rawText || "").replace(/^\)\]\}'\s*/, "").trim();
  if (!cleaned) return [];
  let data;
  try {
    data = JSON.parse(cleaned);
  } catch (e) {
    return [];
  }
  const rows = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
  const list = [];
  rows.forEach((row, idx) => {
    if (!Array.isArray(row)) return;
    const email = String(row[3] || "").trim().toLowerCase();
    if (!email || !email.includes("@")) return;
    list.push({
      slot: idx,
      name: String(row[2] || "").trim(),
      email,
      avatar: typeof row[4] === "string" ? row[4] : "",
      valid: row[1] !== 0
    });
  });
  return list;
}

async function mailDiscoverBrowserAccounts() {
  const url = "https://accounts.google.com/ListAccounts?gpsia=1&source=ChromiumBrowser&json=standard";
  try {
    const postRes = await mailFetchWithTimeout(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: " "
    }, 7000);
    if (postRes.ok) {
      const parsed = mailParseListAccountsText(await postRes.text());
      if (parsed.length > 0) return parsed;
    }
  } catch (e) { void e; }

  try {
    const getRes = await mailFetchWithTimeout(url, {
      method: "GET",
      credentials: "include"
    }, 7000);
    if (getRes.ok) {
      return mailParseListAccountsText(await getRes.text());
    }
  } catch (e) { void e; }

  return [];
}

function mailExtractXmlTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = block.match(re);
  return m ? mailDecodeEntities(m[1]).trim() : "";
}

function mailParseAtomXml(xmlText, slot, hintedEmail) {
  const feedTitle = mailExtractXmlTag(xmlText, "title");
  const titleEmailMatch = feedTitle.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  const fullCountRaw = mailExtractXmlTag(xmlText, "fullcount");
  const unreadCount = parseInt(fullCountRaw, 10) || 0;

  let accountEmail = (titleEmailMatch && titleEmailMatch[1]) ? titleEmailMatch[1].toLowerCase() : (hintedEmail || "");
  const entries = [];
  const entryRe = /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi;
  let m;
  while ((m = entryRe.exec(xmlText)) !== null) {
    const block = m[1];
    const subject = mailExtractXmlTag(block, "title") || "(Konu yok)";
    const summary = mailExtractXmlTag(block, "summary");
    const atomId = mailExtractXmlTag(block, "id");
    const issued = mailExtractXmlTag(block, "issued") || mailExtractXmlTag(block, "modified");
    const authorBlock = mailExtractXmlTag(block, "author");
    const authorName = mailExtractXmlTag(authorBlock, "name");
    const authorEmail = mailExtractXmlTag(authorBlock, "email");

    const linkMatch = block.match(/<link[^>]*\bhref="([^"]+)"/i);
    const linkHref = linkMatch ? mailDecodeEntities(linkMatch[1]) : "";
    let msgId = "";
    if (linkHref) {
      try {
        const u = new URL(linkHref);
        msgId = u.searchParams.get("message_id") || "";
        const accParam = u.searchParams.get("account_id");
        if (!accountEmail && accParam && accParam.includes("@")) accountEmail = accParam.toLowerCase();
      } catch (e) { void e; }
    }

    const ts = Date.parse(issued) || Date.now();
    const openUrl = msgId
      ? `https://mail.google.com/mail/u/${slot}/#inbox/${encodeURIComponent(msgId)}`
      : (linkHref || `https://mail.google.com/mail/u/${slot}/`);

    const otp = extractVerificationCode(subject, summary, "");
    entries.push({
      id: msgId || atomId || `${slot}_${ts}_${entries.length}`,
      messageId: msgId,
      slot,
      accountEmail,
      source: "atom",
      subject,
      snippet: summary,
      bodyText: summary,
      fromName: authorName || authorEmail || "Bilinmeyen Gönderen",
      fromEmail: authorEmail || "",
      dateMs: ts,
      unread: true,
      url: openUrl,
      code: otp ? otp.code : "",
      codeDisplay: otp ? otp.display : ""
    });
  }

  return { accountEmail, unreadCount, entries };
}

async function mailGetSlotIk(slot) {
  if (mailIkCache.has(slot)) return mailIkCache.get(slot);
  try {
    const res = await mailFetchWithTimeout(`https://mail.google.com/mail/u/${slot}/`, {
      method: "GET",
      credentials: "include"
    }, 6000);
    if (!res.ok || !res.url.startsWith("https://mail.google.com/")) return "";
    const html = await res.text();
    const m = html.match(/"ik"\s*:\s*"([a-f0-9]{6,20})"/i) || html.match(/GLOBALS=\[[^\]]*?"([a-f0-9]{8,20})"/i);
    const ik = m ? m[1] : "";
    if (ik) mailIkCache.set(slot, ik);
    return ik;
  } catch (e) {
    return "";
  }
}

async function mailEnrichAtomEntry(entry) {
  if (!entry || entry.code || !entry.messageId || entry.slot === undefined) return;
  const ik = await mailGetSlotIk(entry.slot);
  if (!ik) return;
  try {
    const url = `https://mail.google.com/mail/u/${entry.slot}/?ui=2&ik=${encodeURIComponent(ik)}&view=pt&search=all&th=${encodeURIComponent(entry.messageId)}`;
    const res = await mailFetchWithTimeout(url, { method: "GET", credentials: "include" }, 4500);
    if (!res.ok || !res.url.startsWith("https://mail.google.com/")) return;
    const html = await res.text();
    if (!html || /accounts\.google\.com\/ServiceLogin/i.test(html)) return;
    const plain = mailHtmlToText(html);
    if (plain && plain.length > (entry.bodyText || "").length) {
      entry.bodyText = plain.slice(0, 6000);
      const otp = extractVerificationCode(entry.subject, entry.bodyText, entry.snippet);
      if (otp) {
        entry.code = otp.code;
        entry.codeDisplay = otp.display;
      }
    }
  } catch (e) { void e; }
}

async function mailFetchAtomForSlot(slot, hintedEmail) {
  const url = `https://mail.google.com/mail/u/${slot}/feed/atom`;
  try {
    const res = await mailFetchWithTimeout(url, {
      method: "GET",
      credentials: "include",
      cache: "no-store"
    }, 9000);
    if (res.status === 401 || res.status === 403) {
      return { status: "unauthorized", slot, email: hintedEmail || "" };
    }
    if (!res.ok) {
      return { status: "error", slot, email: hintedEmail || "", error: `HTTP ${res.status}` };
    }
    if (!res.url || !res.url.startsWith("https://mail.google.com/")) {
      return { status: "signed_out", slot, email: hintedEmail || "" };
    }
    const xml = await res.text();
    if (!xml || !/<feed[\s>]/i.test(xml)) {
      return { status: "signed_out", slot, email: hintedEmail || "" };
    }
    const parsed = mailParseAtomXml(xml, slot, hintedEmail);
    return {
      status: "ok",
      slot,
      email: parsed.accountEmail,
      unreadCount: parsed.unreadCount,
      entries: parsed.entries
    };
  } catch (e) {
    return { status: "error", slot, email: hintedEmail || "", error: e.message || "Ağ hatası" };
  }
}

function mailBase64UrlEncode(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function mailBase64UrlDecodeUtf8(b64u) {
  if (!b64u) return "";
  try {
    const norm = String(b64u).replace(/-/g, "+").replace(/_/g, "/");
    const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
    const bin = atob(norm + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch (e) {
    return "";
  }
}

function mailExtractMimeBodies(payload, acc = { plain: [], html: [] }) {
  if (!payload) return acc;
  const mime = String(payload.mimeType || "").toLowerCase();
  if (payload.body && payload.body.data) {
    const decoded = mailBase64UrlDecodeUtf8(payload.body.data);
    if (decoded) {
      if (mime === "text/plain") acc.plain.push(decoded);
      else if (mime === "text/html") acc.html.push(decoded);
      else if (!payload.parts || payload.parts.length === 0) acc.plain.push(decoded);
    }
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) mailExtractMimeBodies(part, acc);
  }
  return acc;
}

function mailParseFromHeader(rawFrom) {
  const s = String(rawFrom || "").trim();
  const m = s.match(/^"?([^"<]+?)"?\s*<([^>]+)>$/);
  if (m) return { name: m[1].trim(), email: m[2].trim() };
  if (s.includes("@")) return { name: s.split("@")[0], email: s };
  return { name: s || "Bilinmeyen Gönderen", email: "" };
}

async function mailLaunchAuthFlow(url, interactive) {
  return new Promise((resolve, reject) => {
    if (!chrome.identity || !chrome.identity.launchWebAuthFlow) {
      reject(new Error("Tarayıcı kimlik API'si (identity) kullanılamıyor."));
      return;
    }
    chrome.identity.launchWebAuthFlow({ url, interactive }, (responseUrl) => {
      if (chrome.runtime.lastError || !responseUrl) {
        reject(new Error(chrome.runtime.lastError ? chrome.runtime.lastError.message : "OAuth oturumu iptal edildi."));
        return;
      }
      resolve(responseUrl);
    });
  });
}

async function handleMailOAuthConnect(rawClientId, rawClientSecret) {
  const clientId = String(rawClientId || "").trim();
  const clientSecret = String(rawClientSecret || "").trim();
  if (!clientId) throw new Error("Lütfen Google OAuth Client ID girin.");

  await chrome.storage.local.set({ mailOAuthClientId: clientId, mailOAuthClientSecret: clientSecret });

  const redirectUri = chrome.identity.getRedirectURL();
  const scopes = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile"
  ].join(" ");

  let accessToken = "";
  let refreshToken = "";
  let expiresAt = 0;

  if (clientSecret) {
    const verifierBytes = new Uint8Array(32);
    crypto.getRandomValues(verifierBytes);
    const codeVerifier = mailBase64UrlEncode(verifierBytes);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier));
    const codeChallenge = mailBase64UrlEncode(new Uint8Array(digest));

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", scopes);
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "consent select_account");
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");

    const respUrl = await mailLaunchAuthFlow(authUrl.toString(), true);
    const parsedUrl = new URL(respUrl);
    const errParam = parsedUrl.searchParams.get("error");
    if (errParam) throw new Error(`OAuth hatası: ${errParam}`);
    const code = parsedUrl.searchParams.get("code");
    if (!code) throw new Error("Yetkilendirme kodu alınamadı.");

    const tokenRes = await mailFetchWithTimeout("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      }).toString()
    }, 10000);
    const tokenJson = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(tokenJson.error_description || tokenJson.error || "Erişim belirteci alınamadı.");
    }
    accessToken = tokenJson.access_token;
    refreshToken = tokenJson.refresh_token || "";
    expiresAt = Date.now() + ((Number(tokenJson.expires_in) || 3600) * 1000);
  } else {
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "token");
    authUrl.searchParams.set("scope", scopes);
    authUrl.searchParams.set("prompt", "select_account");

    const respUrl = await mailLaunchAuthFlow(authUrl.toString(), true);
    const hashStr = new URL(respUrl).hash.replace(/^#/, "");
    const hashParams = new URLSearchParams(hashStr);
    const errParam = hashParams.get("error");
    if (errParam) throw new Error(`OAuth hatası: ${errParam}`);
    accessToken = hashParams.get("access_token") || "";
    if (!accessToken) throw new Error("Erişim belirteci alınamadı.");
    expiresAt = Date.now() + ((Number(hashParams.get("expires_in")) || 3600) * 1000);
  }

  const infoRes = await mailFetchWithTimeout("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` }
  }, 8000);
  if (!infoRes.ok) throw new Error("Kullanıcı profili alınamadı.");
  const info = await infoRes.json();
  const email = String(info.email || "").trim().toLowerCase();
  if (!email) throw new Error("Hesap e-posta adresi alınamadı.");

  const account = {
    email,
    name: String(info.name || "").trim(),
    avatar: String(info.picture || "").trim(),
    accessToken,
    refreshToken,
    expiresAt
  };

  const stored = await chrome.storage.local.get(["mailOAuthAccounts"]);
  const list = Array.isArray(stored.mailOAuthAccounts) ? stored.mailOAuthAccounts : [];
  const filtered = list.filter((x) => x && x.email !== email);
  filtered.push(account);
  await chrome.storage.local.set({ mailOAuthAccounts: filtered });
  mailMemoryCache = null;

  return { email: account.email, name: account.name, avatar: account.avatar };
}

async function handleMailOAuthDisconnect(email) {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return;
  const stored = await chrome.storage.local.get(["mailOAuthAccounts"]);
  const list = Array.isArray(stored.mailOAuthAccounts) ? stored.mailOAuthAccounts : [];
  const next = list.filter((x) => x && x.email !== target);
  await chrome.storage.local.set({ mailOAuthAccounts: next });
  mailMemoryCache = null;
}

async function mailEnsureOAuthToken(acc, clientId, clientSecret) {
  if (acc.accessToken && acc.expiresAt && Date.now() < acc.expiresAt - 60000) {
    return acc.accessToken;
  }
  if (acc.refreshToken && clientId && clientSecret) {
    const res = await mailFetchWithTimeout("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: acc.refreshToken,
        grant_type: "refresh_token"
      }).toString()
    }, 9000);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.access_token) {
      acc.accessToken = json.access_token;
      acc.expiresAt = Date.now() + ((Number(json.expires_in) || 3600) * 1000);
      return acc.accessToken;
    }
  }
  if (clientId && !clientSecret) {
    try {
      const redirectUri = chrome.identity.getRedirectURL();
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", clientId);
      authUrl.searchParams.set("redirect_uri", redirectUri);
      authUrl.searchParams.set("response_type", "token");
      authUrl.searchParams.set("scope", "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile");
      authUrl.searchParams.set("login_hint", acc.email);
      authUrl.searchParams.set("prompt", "none");
      const respUrl = await mailLaunchAuthFlow(authUrl.toString(), false);
      const hashParams = new URLSearchParams(new URL(respUrl).hash.replace(/^#/, ""));
      const tok = hashParams.get("access_token");
      if (tok) {
        acc.accessToken = tok;
        acc.expiresAt = Date.now() + ((Number(hashParams.get("expires_in")) || 3600) * 1000);
        return tok;
      }
    } catch (e) { void e; }
  }
  return "";
}

async function mailFetchOAuthMessages(oauthAccounts, clientId, clientSecret) {
  const results = [];
  let updatedAny = false;

  for (const acc of oauthAccounts) {
    if (!acc || !acc.email) continue;
    const prevToken = acc.accessToken;
    const token = await mailEnsureOAuthToken(acc, clientId, clientSecret);
    if (acc.accessToken !== prevToken) updatedAny = true;
    if (!token) {
      results.push({ email: acc.email, name: acc.name || "", avatar: acc.avatar || "", status: "reauth", messages: [] });
      continue;
    }

    try {
      const listRes = await mailFetchWithTimeout(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&includeSpamTrash=false",
        { headers: { Authorization: `Bearer ${token}` } },
        10000
      );
      if (listRes.status === 401) {
        acc.expiresAt = 0;
        updatedAny = true;
        results.push({ email: acc.email, name: acc.name || "", avatar: acc.avatar || "", status: "reauth", messages: [] });
        continue;
      }
      if (!listRes.ok) {
        results.push({ email: acc.email, name: acc.name || "", avatar: acc.avatar || "", status: "error", messages: [], error: `HTTP ${listRes.status}` });
        continue;
      }

      const listData = await listRes.json();
      const refs = Array.isArray(listData.messages) ? listData.messages.slice(0, 25) : [];
      const msgs = new Array(refs.length);
      let cursor = 0;
      const CONC = 5;
      const workers = Array.from({ length: Math.min(CONC, refs.length) }, async () => {
        while (cursor < refs.length) {
          const i = cursor++;
          const ref = refs[i];
          try {
            const mRes = await mailFetchWithTimeout(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
              { headers: { Authorization: `Bearer ${token}` } },
              9000
            );
            if (!mRes.ok) continue;
            const m = await mRes.json();
            const headers = Array.isArray(m.payload?.headers) ? m.payload.headers : [];
            const getHdr = (name) => {
              const found = headers.find((h) => String(h.name || "").toLowerCase() === name);
              return found ? String(found.value || "") : "";
            };
            const subject = getHdr("subject") || "(Konu yok)";
            const fromParsed = mailParseFromHeader(getHdr("from"));
            const snippet = mailDecodeEntities(m.snippet || "");
            const bodies = mailExtractMimeBodies(m.payload);
            const rawPlain = bodies.plain.join("\n").trim();
            const rawHtmlText = mailHtmlToText(bodies.html.join("\n"));
            const bodyText = rawPlain || rawHtmlText || snippet;
            const dateMs = Number(m.internalDate) || Date.parse(getHdr("date")) || Date.now();
            const unread = Array.isArray(m.labelIds) && m.labelIds.includes("UNREAD");
            const otp = extractVerificationCode(subject, bodyText, snippet);

            msgs[i] = {
              id: m.id,
              messageId: m.threadId || m.id,
              accountEmail: acc.email,
              source: "oauth",
              subject,
              snippet,
              bodyText: bodyText.slice(0, 6000),
              fromName: fromParsed.name,
              fromEmail: fromParsed.email,
              dateMs,
              unread,
              url: `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(acc.email)}#all/${encodeURIComponent(m.threadId || m.id)}`,
              code: otp ? otp.code : "",
              codeDisplay: otp ? otp.display : ""
            };
          } catch (e) { void e; }
        }
      });
      await Promise.all(workers);
      results.push({
        email: acc.email,
        name: acc.name || "",
        avatar: acc.avatar || "",
        status: "ok",
        messages: msgs.filter(Boolean)
      });
    } catch (e) {
      results.push({ email: acc.email, name: acc.name || "", avatar: acc.avatar || "", status: "error", messages: [], error: e.message });
    }
  }

  if (updatedAny) {
    await chrome.storage.local.set({ mailOAuthAccounts: oauthAccounts });
  }
  return results;
}

async function handleMailFetch(forceRefresh = false) {
  if (!forceRefresh && mailMemoryCache && (Date.now() - mailMemoryCacheAt < MAIL_CACHE_TTL_MS)) {
    return mailMemoryCache;
  }
  if (!forceRefresh && mailInflightPromise) {
    return mailInflightPromise;
  }

  const run = async () => {
    const stored = await chrome.storage.local.get(["mailOAuthAccounts", "mailOAuthClientId", "mailOAuthClientSecret"]);
    const oauthAccounts = Array.isArray(stored.mailOAuthAccounts) ? stored.mailOAuthAccounts : [];
    const clientId = String(stored.mailOAuthClientId || "").trim();
    const clientSecret = String(stored.mailOAuthClientSecret || "").trim();

    const [browserDiscovered, oauthResults] = await Promise.all([
      mailDiscoverBrowserAccounts(),
      oauthAccounts.length > 0 ? mailFetchOAuthMessages(oauthAccounts, clientId, clientSecret) : Promise.resolve([])
    ]);

    const oauthEmailSet = new Set(oauthResults.filter((r) => r.status === "ok").map((r) => r.email));
    const slotCount = Math.min(8, Math.max(browserDiscovered.length + 1, MAIL_MAX_SLOTS));
    const slotPromises = [];
    for (let s = 0; s < slotCount; s++) {
      const hint = browserDiscovered.find((b) => b.slot === s);
      slotPromises.push(mailFetchAtomForSlot(s, hint ? hint.email : ""));
    }
    const atomResults = await Promise.all(slotPromises);

    const accountsMap = new Map();
    for (const b of browserDiscovered) {
      accountsMap.set(b.email, {
        email: b.email,
        name: b.name,
        avatar: b.avatar,
        slot: b.slot,
        source: "browser",
        status: b.valid ? "signed_out" : "signed_out",
        unreadCount: 0
      });
    }

    const allMessages = [];
    const needEnrich = [];

    for (const r of atomResults) {
      if (r.status === "ok" && r.email) {
        if (oauthEmailSet.has(r.email)) continue;
        const prev = accountsMap.get(r.email) || { email: r.email, name: "", avatar: "", slot: r.slot };
        accountsMap.set(r.email, Object.assign({}, prev, {
          slot: r.slot,
          source: "browser",
          status: "ok",
          unreadCount: r.unreadCount || 0
        }));
        for (const entry of r.entries) {
          allMessages.push(entry);
          if (!entry.code && entry.messageId && needEnrich.length < 4) {
            needEnrich.push(entry);
          }
        }
      } else if (r.status === "unauthorized" && r.email && !oauthEmailSet.has(r.email)) {
        const prev = accountsMap.get(r.email) || { email: r.email, name: "", avatar: "", slot: r.slot };
        accountsMap.set(r.email, Object.assign({}, prev, { status: "unauthorized" }));
      }
    }

    if (needEnrich.length > 0) {
      await Promise.all(needEnrich.map((e) => mailEnrichAtomEntry(e)));
    }

    for (const o of oauthResults) {
      const prev = accountsMap.get(o.email) || {};
      accountsMap.set(o.email, {
        email: o.email,
        name: o.name || prev.name || "",
        avatar: o.avatar || prev.avatar || "",
        slot: prev.slot,
        source: "oauth",
        status: o.status,
        unreadCount: o.messages.filter((m) => m.unread).length,
        error: o.error || ""
      });
      allMessages.push(...o.messages);
    }

    // Mükerrerleri (aynı hesap + mesajId veya konu+dakika) temizle
    const dedupMap = new Map();
    for (const msg of allMessages) {
      const key = msg.accountEmail + "::" + (msg.messageId || msg.id);
      const existing = dedupMap.get(key);
      if (!existing || (msg.source === "oauth" && existing.source !== "oauth") || (msg.code && !existing.code)) {
        dedupMap.set(key, msg);
      }
    }

    const messages = Array.from(dedupMap.values()).sort((a, b) => (b.dateMs || 0) - (a.dateMs || 0));
    const accounts = Array.from(accountsMap.values());
    const unauthorizedSlots = atomResults.filter((r) => r.status === "unauthorized").length;

    const payload = {
      accounts,
      messages,
      unauthorizedSlots,
      fetchedAt: Date.now()
    };

    mailMemoryCache = payload;
    mailMemoryCacheAt = Date.now();
    chrome.storage.local.set({
      mailCachedState: {
        accounts: accounts.slice(0, 20),
        messages: messages.slice(0, 60),
        fetchedAt: payload.fetchedAt
      }
    });
    return payload;
  };

  mailInflightPromise = run().finally(() => {
    mailInflightPromise = null;
  });
  return mailInflightPromise;
}
