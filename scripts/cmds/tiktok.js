const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { pipeline } = require("stream/promises");

const API = "https://eryxenx.agi.bd/api/tiktoksearch?keyword=";
const DL_API = "https://eryxenx.agi.bd/api/alldl?url=";

const CACHE = path.join(__dirname, "tiktok_cache");
const LINE = "━━━━━━━━━━━━━━━━━━";
const MAX_RESULTS = 6;
const MAX_SIZE = 100 * 1024 * 1024;

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
  Referer: "https://www.tiktok.com/"
};

const http = axios.create({
  timeout: 45000,
  maxRedirects: 5,
  headers: HEADERS
});

function fmt(n) {
  n = Number(n) || 0;

  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";

  return String(n);
}

function dur(s) {
  s = Number(s) || 0;

  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);

  return m
    ? `${m}:${String(r).padStart(2, "0")}`
    : `${r}s`;
}

function react(api, emoji, id) {
  if (!id) return;

  try {
    api.setMessageReaction(emoji, id, () => {}, true);
  } catch (_) {}
}

function clean(value, max = 100) {
  return String(value || "")
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function getUrl(...values) {
  for (const value of values) {
    if (
      typeof value === "string" &&
      /^https?:\/\//i.test(value)
    ) {
      return value;
    }
  }

  return null;
}

function normalizeVideo(v) {
  if (!v || typeof v !== "object") return null;

  const author = v.author || v.user || {};
  const stats = v.stats || v.statistics || {};

  const id = v.id || v.aweme_id || v.video_id;

  const uniqueId =
    author.unique_id ||
    author.uniqueId ||
    author.username ||
    author.nickname ||
    "unknown";

  const videoUrl = getUrl(
    v.videoUrl,
    v.video_url,
    v.play,
    v.play_url,
    v.downloadUrl,
    v.download_url,
    v.noWatermark,
    v.no_watermark,
    v.playAddr
  );

  if (!id && !videoUrl) return null;

  return {
    id: String(id || Date.now()),
    title: clean(v.title || v.desc || v.description || "TikTok Video", 150),

    author: {
      unique_id: clean(uniqueId, 60),
      nickname: clean(author.nickname || author.name || uniqueId, 60)
    },

    duration: Number(v.duration || v.video?.duration || 0),

    cover: getUrl(
      v.cover,
      v.coverUrl,
      v.cover_url,
      v.origin_cover
    ),

    videoUrl,

    wmVideoUrl: getUrl(
      v.wmVideoUrl,
      v.wm_video_url,
      v.watermarkUrl
    ),

    stats: {
      digg_count: Number(
        stats.digg_count || stats.like_count || stats.likes || 0
      ),
      play_count: Number(
        stats.play_count || stats.view_count || stats.views || 0
      )
    }
  };
}

function getResults(data) {
  const candidates = [
    data?.results,
    data?.data?.results,
    data?.data?.videos,
    data?.videos,
    data?.data,
    data?.result
  ];

  for (const item of candidates) {
    if (Array.isArray(item)) {
      return item.map(normalizeVideo).filter(Boolean);
    }
  }

  return [];
}

async function getCover(url) {
  if (!url) return null;

  try {
    const response = await http.get(url, {
      responseType: "stream",
      timeout: 15000
    });

    const chunks = [];

    for await (const chunk of response.data) {
      chunks.push(chunk);
    }

    const buffer = Buffer.concat(chunks);

    if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
      return null;
    }

    return buffer;
  } catch (_) {
    return null;
  }
}

async function saveVideo(url, file) {
  const response = await http.get(url, {
    responseType: "stream",
    timeout: 180000,
    maxContentLength: MAX_SIZE,
    maxBodyLength: MAX_SIZE
  });

  const contentType = String(
    response.headers["content-type"] || ""
  ).toLowerCase();

  if (
    contentType.includes("application/json") ||
    contentType.includes("text/html")
  ) {
    response.data.destroy();
    throw new Error("Invalid video response");
  }

  let downloaded = 0;

  response.data.on("data", chunk => {
    downloaded += chunk.length;

    if (downloaded > MAX_SIZE) {
      response.data.destroy(
        new Error("Video exceeds maximum allowed size")
      );
    }
  });

  const output = fs.createWriteStream(file);

  await pipeline(response.data, output);

  const size = (await fs.stat(file)).size;

  if (size < 50 * 1024) {
    throw new Error("Invalid or incomplete video");
  }
}

async function downloadVideo(video, file) {
  const pageUrl = `https://www.tiktok.com/@${encodeURIComponent(
    video.author.unique_id
  )}/video/${encodeURIComponent(video.id)}`;

  const attempts = [
    video.videoUrl,
    video.wmVideoUrl
  ].filter(Boolean);

  let lastError;

  for (const url of attempts) {
    try {
      await saveVideo(url, file);
      return;
    } catch (error) {
      lastError = error;
      await fs.remove(file).catch(() => {});
      console.log("[TikTok] Direct download failed:", error.message);
    }
  }

  // API fallback
  try {
    const response = await http.get(
      DL_API + encodeURIComponent(pageUrl),
      {
        responseType: "stream",
        timeout: 180000
      }
    );

    const contentType = String(
      response.headers["content-type"] || ""
    ).toLowerCase();

    if (
      contentType.includes("application/json") ||
      contentType.includes("text/")
    ) {
      const chunks = [];

      for await (const chunk of response.data) {
        chunks.push(chunk);
      }

      const json = JSON.parse(Buffer.concat(chunks).toString());

      const findUrl = (obj, depth = 0) => {
        if (!obj || depth > 5) return null;

        if (typeof obj === "string") {
          return /^https?:\/\//i.test(obj) ? obj : null;
        }

        if (Array.isArray(obj)) {
          for (const item of obj) {
            const found = findUrl(item, depth + 1);
            if (found) return found;
          }
        }

        if (typeof obj === "object") {
          const preferred = [
            "nowm", "no_watermark", "video",
            "download_url", "downloadUrl",
            "play", "url", "link"
          ];

          for (const key of preferred) {
            if (obj[key]) {
              const found = findUrl(obj[key], depth + 1);
              if (found) return found;
            }
          }

          for (const [key, value] of Object.entries(obj)) {
            if (/cover|avatar|music|author/i.test(key)) continue;

            const found = findUrl(value, depth + 1);
            if (found) return found;
          }
        }

        return null;
      };

      const downloadUrl = findUrl(json);

      if (!downloadUrl) {
        throw new Error("No download URL in API response");
      }

      await saveVideo(downloadUrl, file);
    } else {
      response.data.destroy();
      await saveVideo(
        DL_API + encodeURIComponent(pageUrl),
        file
      );
    }
  } catch (error) {
    lastError = error;
    await fs.remove(file).catch(() => {});
    throw lastError || new Error("Download failed");
  }
}

module.exports = {
  config: {
    name: "tiktok",
    aliases: ["tt"],
    version: "4.0.0",
    author: "Sumon",
    role: 0,
    countDown: 5,
    category: "media",

    description: {
      en: "Search and download TikTok videos."
    },

    guide: {
      en: "{pn} <keyword>"
    }
  },

  onStart: async function ({
    api,
    event,
    args,
    commandName
  }) {
    const query = args.join(" ").trim();

    if (!query) {
      return api.sendMessage(
        "❌ Please enter a TikTok search keyword.\n\nExample: tiktok funny video",
        event.threadID,
        event.messageID
      );
    }

    react(api, "⏳", event.messageID);

    try {
      const response = await http.get(
        API + encodeURIComponent(query) + "&count=" + MAX_RESULTS
      );

      const data = response.data;

      if (
        data?.status === false ||
        data?.success === false
      ) {
        throw new Error(data.message || "Search API failed");
      }

      const results = getResults(data).slice(0, MAX_RESULTS);

      if (!results.length) {
        react(api, "❌", event.messageID);

        return api.sendMessage(
          "❌ No TikTok videos found.\nTry another keyword.",
          event.threadID,
          event.messageID
        );
      }

      let body =
        `🎵 TIKTOK SEARCH\n` +
        `${LINE}\n` +
        `🔎 Keyword: ${query}\n\n`;

      results.forEach((v, i) => {
        body +=
          `${i + 1}. ${clean(v.title, 65)}\n` +
          `👤 @${v.author.unique_id}\n` +
          `⏱ ${dur(v.duration)}\n` +
          `❤️ ${fmt(v.stats.digg_count)}  ` +
          `👁 ${fmt(v.stats.play_count)}\n\n`;
      });

      body +=
        `${LINE}\n` +
        `📥 Reply with a number (1-${results.length}) to download.`;

      const covers = await Promise.all(
        results.map(v => getCover(v.cover))
      );

      const attachments = covers.filter(Boolean);

      api.sendMessage(
        {
          body,
          ...(attachments.length ? { attachment: attachments } : {})
        },
        event.threadID,
        (err, info) => {
          if (err || !info?.messageID) {
            react(api, "❌", event.messageID);
            return;
          }

          react(api, "🎵", event.messageID);

          global.GoatBot.onReply.set(info.messageID, {
            commandName,
            author: event.senderID,
            messageID: info.messageID,
            results
          });
        }
      );
    } catch (error) {
      console.error("[TikTok Search]", error);

      react(api, "❌", event.messageID);

      api.sendMessage(
        "❌ TikTok Search API is currently unavailable.\nPlease try again later.",
        event.threadID,
        event.messageID
      );
    }
  },

  onReply: async function ({
    api,
    event,
    Reply
  }) {
    const input = String(event.body || "").trim();

    if (!/^\d+$/.test(input)) return;

    const choose = Number(input);

    const {
      results,
      messageID
    } = Reply;

    if (
      !Array.isArray(results) ||
      choose < 1 ||
      choose > results.length
    ) {
      return api.sendMessage(
        `❌ Invalid selection. Choose 1-${results?.length || 0}.`,
        event.threadID,
        event.messageID
      );
    }

    const video = results[choose - 1];

    await fs.ensureDir(CACHE);

    const file = path.join(
      CACHE,
      `tiktok_${Date.now()}_${Math.floor(Math.random() * 10000)}.mp4`
    );

    react(api, "⏳", event.messageID);

    try {
      await downloadVideo(video, file);

      const title = clean(video.title, 80);

      const body =
        `✅ TIKTOK VIDEO READY\n` +
        `${LINE}\n` +
        `🎬 ${title}\n` +
        `👤 ${video.author.nickname} (@${video.author.unique_id})\n` +
        `⏱ ${dur(video.duration)}\n` +
        `❤️ ${fmt(video.stats.digg_count)}  ` +
        `👁 ${fmt(video.stats.play_count)}\n` +
        `${LINE}\n` +
        `Powered by Sumon`;

      await new Promise((resolve, reject) => {
        api.sendMessage(
          {
            body,
            attachment: fs.createReadStream(file)
          },
          event.threadID,
          err => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      react(api, "✅", event.messageID);

      try {
        if (messageID) {
          await api.unsendMessage(messageID);
        }
      } catch (_) {}

    } catch (error) {
      console.error("[TikTok Download]", error);

      react(api, "❌", event.messageID);

      api.sendMessage(
        "❌ Video download failed.\nThe video may be unavailable or the download API may be down.",
        event.threadID,
        event.messageID
      );

    } finally {
      await fs.remove(file).catch(() => {});
    }
  }
};
