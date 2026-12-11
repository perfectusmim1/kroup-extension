// X (Twitter) Video Altyazi Yakalayici (MAIN world, document_start)
(function () {
  if (window.__geminiXVideoInjected) return;
  window.__geminiXVideoInjected = true;

  const videoCache = (window.__geminiXVideoMetaCache = window.__geminiXVideoMetaCache || new Map());
  const MAX_CACHE = 80;
  let xAdBlockEnabled = true;
  try {
    xAdBlockEnabled = localStorage.getItem("__geminiXAdBlock") !== "0";
  } catch (e) { void e; }

  function isTimelineGraphqlUrl(url) {
    return /(?:\/i\/api\/|api\.x\.com\/)graphql\/.*(?:Tweet|Timeline|Home|UserTweets|Search|Explore|List|Communit|Bookmark|Likes)/i.test(String(url || ""));
  }

  function isPromotedGraphqlEntry(entry) {
    if (!entry || typeof entry !== "object") return false;
    if (typeof entry.entryId === "string" && /^(?:promoted[-_]?tweet|promoted[-_])/i.test(entry.entryId)) {
      return true;
    }
    const ic = entry.content && entry.content.itemContent
      ? entry.content.itemContent
      : (entry.item && entry.item.itemContent ? entry.item.itemContent : null);
    if (ic) {
      if (ic.promotedMetadata) return true;
      const tr = ic.tweet_results && ic.tweet_results.result;
      if (tr && (tr.promotedMetadata || (tr.tweet && tr.tweet.promotedMetadata))) return true;
    }
    return false;
  }

  function stripPromotedFromGraphql(obj, depth) {
    if (!obj || typeof obj !== "object" || depth > 16) return false;
    let changed = false;
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        if (stripPromotedFromGraphql(obj[i], depth + 1)) changed = true;
      }
      return changed;
    }
    if (Array.isArray(obj.entries)) {
      const beforeLen = obj.entries.length;
      const filtered = [];
      for (let i = 0; i < obj.entries.length; i++) {
        const e = obj.entries[i];
        if (isPromotedGraphqlEntry(e)) {
          changed = true;
          continue;
        }
        if (e && e.content && Array.isArray(e.content.items)) {
          const origItemsLen = e.content.items.length;
          const keptItems = e.content.items.filter((it) => !isPromotedGraphqlEntry(it));
          if (keptItems.length !== origItemsLen) {
            e.content.items = keptItems;
            changed = true;
            if (origItemsLen > 0 && keptItems.length === 0) continue;
          }
        }
        filtered.push(e);
      }
      if (filtered.length !== beforeLen) {
        obj.entries = filtered;
        changed = true;
      }
    }
    if (Array.isArray(obj.items)) {
      const beforeLen = obj.items.length;
      const filtered = obj.items.filter((it) => !isPromotedGraphqlEntry(it));
      if (filtered.length !== beforeLen) {
        obj.items = filtered;
        changed = true;
      }
    }
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k === "data" || k === "home" || k === "home_timeline_urt" || k === "user" || k === "result" ||
          k === "timeline_v2" || k === "timeline" || k === "instructions" || k === "addEntries" ||
          k === "search_by_raw_query" || k === "search_timeline" || k === "threaded_conversation_with_injections_v2" ||
          k === "list" || k === "explore_page" || k === "body" || k === "initialTimeline" ||
          k === "entries" || k === "content" || k === "items") {
        if (stripPromotedFromGraphql(obj[k], depth + 1)) changed = true;
      }
    }
    return changed;
  }

  function findVirtualizerForCell(cell) {
    const parent = cell && cell.parentElement;
    if (!parent) return null;
    const fk = Object.keys(parent).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
    let cur = fk ? parent[fk] : null;
    for (let i = 0; i < 12 && cur; i++) {
      const p = cur.memoizedProps;
      if (p && p.virtualizer && typeof p.virtualizer === "object") {
        return p.virtualizer;
      }
      cur = cur.return;
    }
    return null;
  }

  function cacheSet(key, val) {
    if (!key || !val) return;
    if (videoCache.has(key)) videoCache.delete(key);
    videoCache.set(key, val);
    if (videoCache.size > MAX_CACHE) {
      videoCache.delete(videoCache.keys().next().value);
    }
  }

  function extractMediaId(url) {
    const m = /\/(?:amplify_video|ext_tw_video|dm_video|tweet_video)\/([^/?#]+?)(?:\/|\.)/.exec(String(url || ""));
    return m ? m[1] : "";
  }

  function notifyCaptured(info) {
    try {
      window.postMessage({ type: "GEMINI_X_VIDEO_CAPTURED", info }, "*");
    } catch (e) { void e; }
  }

  function recordMediaUrl(url) {
    const s = String(url || "");
    if (!s || !s.includes("video.twimg.com")) return;
    const mediaId = extractMediaId(s);
    if (!mediaId) return;
    const prev = videoCache.get(mediaId) || { mediaId };
    if (/\.m3u8(?:\?|$)/i.test(s) && !/\/(?:avc1|mp4a|av01|vp09)\//i.test(s)) {
      if (/\/pl\/s\d+\//i.test(s)) {
        prev.subPlaylistUrl = s;
      } else {
        prev.m3u8Url = s;
      }
      cacheSet(mediaId, prev);
      notifyCaptured(prev);
    } else if (/\.vtt(?:\?|$)/i.test(s)) {
      prev.vttUrl = s;
      cacheSet(mediaId, prev);
      notifyCaptured(prev);
    } else if (/\.mp4(?:\?|$)/i.test(s)) {
      if (!prev.mp4Url) prev.mp4Url = s;
      if (!prev.bestMp4Url) prev.bestMp4Url = s;
      cacheSet(mediaId, prev);
      notifyCaptured(prev);
    }
  }

  // Deep scan TweetDetail / TweetResultByRestId responses for video variants
  function scanGraphqlMedia(obj, depth) {
    if (!obj || typeof obj !== "object" || depth > 14) return;
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) scanGraphqlMedia(obj[i], depth + 1);
      return;
    }
    if (obj.video_info && Array.isArray(obj.video_info.variants)) {
      const m3u8 = obj.video_info.variants.find((v) => v && v.src || (v && v.url && /\.m3u8/i.test(v.url)));
      const m3u8Url = m3u8 ? (m3u8.src || m3u8.url) : "";
      const mp4List = obj.video_info.variants
        .filter((v) => v && /\.mp4/i.test(v.url || v.src || ""))
        .map((v) => ({ bitrate: Number(v.bitrate) || 0, url: v.url || v.src }));
      const ascMp4s = mp4List.slice().sort((a, b) => (a.bitrate || 9e9) - (b.bitrate || 9e9));
      const descMp4s = mp4List.slice().sort((a, b) => b.bitrate - a.bitrate);
      const lowMp4 = ascMp4s[0] ? ascMp4s[0].url : "";
      const bestMp4 = descMp4s[0] ? descMp4s[0].url : "";
      const id = extractMediaId(m3u8Url || bestMp4 || lowMp4) || String(obj.id_str || "");
      if (id && (m3u8Url || lowMp4 || bestMp4)) {
        const prev = videoCache.get(id) || {};
        const entry = Object.assign(prev, {
          mediaId: id,
          m3u8Url: m3u8Url || prev.m3u8Url || "",
          mp4Url: lowMp4 || prev.mp4Url || "",
          bestMp4Url: bestMp4 || prev.bestMp4Url || "",
          durationMs: obj.video_info.duration_millis || prev.durationMs || 0
        });
        cacheSet(id, entry);
        notifyCaptured(entry);
      }
    }
    if (typeof obj.progressive_src === "string" && /\.mp4/i.test(obj.progressive_src)) {
      const id = extractMediaId(obj.progressive_src) || String(obj.content_id || obj.id_str || "");
      if (id) {
        const prev = videoCache.get(id) || {};
        const entry = Object.assign(prev, {
          mediaId: id,
          m3u8Url: (typeof obj.media_asset_url === "string" && obj.media_asset_url) || prev.m3u8Url || "",
          bestMp4Url: obj.progressive_src,
          mp4Url: prev.mp4Url || obj.progressive_src
        });
        cacheSet(id, entry);
        notifyCaptured(entry);
      }
    }
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k === "legacy" || k === "extended_entities" || k === "media" || k === "media_entities2" || k === "result" ||
          k === "tweet" || k === "tweetResult" || k === "data" || k === "threaded_conversation_with_injections_v2" ||
          k === "instructions" || k === "entries" || k === "content" || k === "itemContent" ||
          k === "tweet_results" || k === "items" || k === "item") {
        scanGraphqlMedia(obj[k], depth + 1);
      }
    }
  }

  // fetch interceptor
  try {
    const origFetch = window.fetch;
    if (typeof origFetch === "function") {
      window.fetch = function (input, init) {
        try {
          const reqUrl = typeof input === "string" ? input : (input && input.url) || "";
          if (reqUrl.includes("video.twimg.com")) recordMediaUrl(reqUrl);
          const p = origFetch.apply(this, arguments);
          if (isTimelineGraphqlUrl(reqUrl)) {
            return p.then(async (res) => {
              try {
                if (!res || !res.ok) return res;
                const clone = res.clone();
                const j = await clone.json();
                scanGraphqlMedia(j, 0);
                if (xAdBlockEnabled && stripPromotedFromGraphql(j, 0)) {
                  const headers = new Headers(res.headers);
                  headers.delete("content-length");
                  headers.delete("content-encoding");
                  return new Response(JSON.stringify(j), {
                    status: res.status,
                    statusText: res.statusText,
                    headers
                  });
                }
                return res;
              } catch (e) {
                return res;
              }
            });
          }
          return p;
        } catch (e) {
          return origFetch.apply(this, arguments);
        }
      };
    }
  } catch (e) { void e; }

  // XMLHttpRequest interceptor (video.js / hls.js + X GraphQL XHR istekleri)
  try {
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    const origRespDesc = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, "response");
    const origTextDesc = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, "responseText");

    function processGraphqlXhrResponse(xhr) {
      if (xhr.__geminiXhrProcessed) return xhr.__geminiXhrResult;
      xhr.__geminiXhrProcessed = true;
      xhr.__geminiXhrResult = null;
      try {
        if (xhr.readyState !== 4 || xhr.status < 200 || xhr.status >= 300) return null;
        const rt = xhr.responseType;
        if (rt && rt !== "text" && rt !== "json") return null;
        let parsed = null;
        if (rt === "json") {
          const rawObj = origRespDesc && origRespDesc.get ? origRespDesc.get.call(xhr) : null;
          if (!rawObj || typeof rawObj !== "object") return null;
          parsed = rawObj;
        } else {
          const rawText = origTextDesc && origTextDesc.get ? origTextDesc.get.call(xhr) : "";
          if (!rawText || typeof rawText !== "string") return null;
          parsed = JSON.parse(rawText);
        }
        scanGraphqlMedia(parsed, 0);
        if (xAdBlockEnabled && stripPromotedFromGraphql(parsed, 0)) {
          xhr.__geminiXhrResult = {
            modified: true,
            json: parsed,
            text: JSON.stringify(parsed)
          };
        }
      } catch (e) { void e; }
      return xhr.__geminiXhrResult;
    }

    XMLHttpRequest.prototype.open = function (method, url) {
      try {
        const sUrl = typeof url === "string" ? url : String(url || "");
        this.__geminiReqUrl = sUrl;
        this.__geminiXhrProcessed = false;
        this.__geminiXhrResult = null;
        if (sUrl.includes("video.twimg.com")) {
          recordMediaUrl(sUrl);
        }
      } catch (e) { void e; }
      return origOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function () {
      try {
        if (isTimelineGraphqlUrl(this.__geminiReqUrl) && !this.__geminiXhrHooked && origRespDesc && origTextDesc) {
          this.__geminiXhrHooked = true;
          Object.defineProperty(this, "responseText", {
            configurable: true,
            get: function () {
              const processed = processGraphqlXhrResponse(this);
              if (processed && processed.modified) return processed.text;
              return origTextDesc.get.call(this);
            }
          });
          Object.defineProperty(this, "response", {
            configurable: true,
            get: function () {
              const processed = processGraphqlXhrResponse(this);
              if (processed && processed.modified) {
                return this.responseType === "json" ? processed.json : processed.text;
              }
              return origRespDesc.get.call(this);
            }
          });
        }
      } catch (e) { void e; }
      return origSend.apply(this, arguments);
    };
  } catch (e) { void e; }

  function pickVariantsInfo(variants, fallbackMediaId) {
    if (!Array.isArray(variants) || variants.length === 0) return null;
    let m3u8Url = "";
    const mp4s = [];
    for (const v of variants) {
      if (!v) continue;
      const src = v.src || v.url || "";
      if (!src) continue;
      if (v.type === "application/x-mpegURL" || /\.m3u8(?:\?|$)/i.test(src)) {
        if (!m3u8Url) m3u8Url = src;
      } else if (v.type === "video/mp4" || /\.mp4(?:\?|$)/i.test(src)) {
        mp4s.push({ bitrate: Number(v.bitrate) || 0, src });
      }
    }
    const asc = mp4s.slice().sort((a, b) => (a.bitrate || 9e9) - (b.bitrate || 9e9));
    const desc = mp4s.slice().sort((a, b) => b.bitrate - a.bitrate);
    const lowMp4 = asc[0] ? asc[0].src : "";
    const bestMp4 = desc[0] ? desc[0].src : "";
    const mediaId = extractMediaId(m3u8Url || bestMp4 || lowMp4) || fallbackMediaId || "";
    return { mediaId, m3u8Url, mp4Url: lowMp4, bestMp4Url: bestMp4 };
  }

  function inspectReactVideoProps(videoEl) {
    const posterUrl = videoEl.getAttribute("poster") || "";
    const directSrc = videoEl.currentSrc || videoEl.getAttribute("src") || "";
    const isDirectMp4 = directSrc && !directSrc.startsWith("blob:") && /\.mp4(?:\?|$)/i.test(directSrc);
    const posterMediaId = extractMediaId(posterUrl) || (isDirectMp4 ? extractMediaId(directSrc) : "");
    const out = {
      mediaId: posterMediaId,
      tweetId: "",
      m3u8Url: "",
      mp4Url: isDirectMp4 ? directSrc : "",
      bestMp4Url: isDirectMp4 ? directSrc : "",
      durationMs: 0,
      language: ""
    };

    const startNode = (videoEl.parentElement && Object.keys(videoEl.parentElement).some((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$")))
      ? videoEl.parentElement
      : (videoEl.closest('[data-testid="videoComponent"], [data-testid="videoPlayer"], .aspect-video, article[data-testid="tweet"]') || videoEl.parentElement);

    if (startNode) {
      const fk = Object.keys(startNode).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
      let cur = fk ? startNode[fk] : null;
      for (let i = 0; i < 24 && cur; i++) {
        const p = cur.memoizedProps || cur.pendingProps;
        if (p && typeof p === "object") {
          // New X video player props (progressiveSrc, content.mediaAssetUrl, captionLanguage)
          if (typeof p.progressiveSrc === "string" && /\.mp4(?:\?|$)/i.test(p.progressiveSrc)) {
            out.bestMp4Url = out.bestMp4Url || p.progressiveSrc;
            out.mp4Url = out.mp4Url || p.progressiveSrc;
            if (!out.mediaId) out.mediaId = extractMediaId(p.progressiveSrc);
          }
          if (typeof p.src === "string") {
            if (/\.m3u8(?:\?|$)/i.test(p.src) && !out.m3u8Url) out.m3u8Url = p.src;
            else if (/\.mp4(?:\?|$)/i.test(p.src)) {
              if (!out.bestMp4Url) out.bestMp4Url = p.src;
              if (!out.mp4Url) out.mp4Url = p.src;
            }
          }
          if (!out.language && typeof p.captionLanguage === "string" && p.captionLanguage) {
            out.language = p.captionLanguage;
          }
          if (p.content && typeof p.content === "object") {
            if (!out.mediaId && p.content.contentId) out.mediaId = String(p.content.contentId);
            if (!out.tweetId && p.content.tweetId) out.tweetId = String(p.content.tweetId);
            if (!out.durationMs && p.content.durationMs) out.durationMs = Number(p.content.durationMs) || 0;
            if (!out.m3u8Url && typeof p.content.mediaAssetUrl === "string" && /\.m3u8(?:\?|$)/i.test(p.content.mediaAssetUrl)) {
              out.m3u8Url = p.content.mediaAssetUrl;
            }
          }

          // Legacy X video player props
          if (Array.isArray(p.variants)) {
            const vInfo = pickVariantsInfo(p.variants, out.mediaId);
            if (vInfo) {
              if (!out.mediaId && vInfo.mediaId) out.mediaId = vInfo.mediaId;
              if (!out.m3u8Url && vInfo.m3u8Url) out.m3u8Url = vInfo.m3u8Url;
              if (!out.mp4Url && vInfo.mp4Url) out.mp4Url = vInfo.mp4Url;
              if (!out.bestMp4Url && vInfo.bestMp4Url) out.bestMp4Url = vInfo.bestMp4Url;
            }
          }
          if (!out.tweetId && p.videoId && typeof p.videoId === "object" && p.videoId.id) {
            out.tweetId = String(p.videoId.id);
          }
          if (!out.durationMs && p.durationMs) out.durationMs = Number(p.durationMs) || 0;
          if (!out.language && typeof p.language === "string") out.language = p.language;
          if (p.source && typeof p.source === "object" && Array.isArray(p.source.variants)) {
            const vInfo = pickVariantsInfo(p.source.variants, out.mediaId);
            if (vInfo) {
              if (!out.mediaId && vInfo.mediaId) out.mediaId = vInfo.mediaId;
              if (!out.m3u8Url && vInfo.m3u8Url) out.m3u8Url = vInfo.m3u8Url;
              if (!out.mp4Url && vInfo.mp4Url) out.mp4Url = vInfo.mp4Url;
              if (!out.bestMp4Url && vInfo.bestMp4Url) out.bestMp4Url = vInfo.bestMp4Url;
            }
          }
          if (out.m3u8Url && out.bestMp4Url && out.tweetId) break;
        }
        cur = cur.return;
      }
    }

    // Cache'ten eksik kalan bilgi varsa birlestir
    const cached = out.mediaId ? videoCache.get(out.mediaId) : null;
    if (cached) {
      if (!out.m3u8Url && cached.m3u8Url) out.m3u8Url = cached.m3u8Url;
      if (!out.mp4Url && cached.mp4Url) out.mp4Url = cached.mp4Url;
      if (!out.bestMp4Url && cached.bestMp4Url) out.bestMp4Url = cached.bestMp4Url;
      if (!out.durationMs && cached.durationMs) out.durationMs = cached.durationMs;
      if (cached.subPlaylistUrl) out.subPlaylistUrl = cached.subPlaylistUrl;
      if (cached.vttUrl) out.vttUrl = cached.vttUrl;
    }
    return out;
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data) return;
    if (event.data.type === "GEMINI_X_ADBLOCK_CONFIG") {
      xAdBlockEnabled = !!event.data.enabled;
      return;
    }
    if (event.data.type === "GEMINI_X_VIRTUALIZER_RESIZE" && event.data.token) {
      try {
        const cell = document.querySelector(`[data-gemini-ad-token="${CSS.escape(String(event.data.token))}"]`);
        if (!cell) return;
        const v = findVirtualizerForCell(cell);
        if (!v) return;
        if (event.data.remeasure) {
          if (typeof v.measureElement === "function") v.measureElement(cell);
          else if (typeof v.measure === "function") v.measure();
        } else {
          const idxAttr = cell.getAttribute("data-index");
          const idx = idxAttr != null ? Number(idxAttr) : (typeof v.indexFromElement === "function" ? v.indexFromElement(cell) : -1);
          if (typeof idx === "number" && !Number.isNaN(idx) && idx >= 0 && typeof v.resizeItem === "function") {
            v.resizeItem(idx, Number(event.data.height) || 0);
          }
        }
      } catch (e) { void e; }
      return;
    }
    if (event.data.type !== "GEMINI_X_VIDEO_QUERY") return;
    const { reqId, token } = event.data;
    try {
      const el = document.querySelector(`video[data-gemini-xv-token="${CSS.escape(String(token))}"]`);
      if (!el) {
        window.postMessage({ type: "GEMINI_X_VIDEO_INFO", reqId, info: null }, "*");
        return;
      }
      const info = inspectReactVideoProps(el);
      window.postMessage({ type: "GEMINI_X_VIDEO_INFO", reqId, info }, "*");
    } catch (e) {
      window.postMessage({ type: "GEMINI_X_VIDEO_INFO", reqId, info: null, error: e.message }, "*");
    }
  });
})();
