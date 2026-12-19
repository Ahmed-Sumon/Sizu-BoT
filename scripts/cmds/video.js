const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const BASE_URL =
  "https://raw.githubusercontent.com/mahmud-aura-dev/HINATA/main/baseApiUrl.json";

async function getBaseApi() {
  const res = await axios.get(BASE_URL, {
    timeout: 15000
  });

  if (!res.data || !res.data.mahmud) {
    throw new Error("Base API URL not found");
  }

  return res.data.mahmud.replace(/\/+$/, "");
}

module.exports = {
  config: {
    name: "video",
    aliases: ["v"],
    version: "7.0",
    author: "Sumon",
    countDown: 10,
    role: 0,
    description: {
      en: "Download YouTube videos"
    },
    category: "media",
    guide: {
      en: "{pn} <video name or YouTube link>"
    }
  },

  langs: {
    en: {
      noInput: "❌ Please enter a video name or link.",
      noResult: "❌ No video found.",
      downloading: "⏳ Searching and downloading video...",
      success: "✅ VIDEO DOWNLOADED\n\n🎬 Title: %1",
      error: "❌ Download failed: %1"
    }
  },

  onStart: async function ({ api, event, args, message, getLang }) {
    const input = args.join(" ").trim();

    if (!input) {
      return message.reply(getLang("noInput"));
    }

    let filePath;

    try {
      api.setMessageReaction("⏳", event.messageID, () => {}, true);

      const baseApi = await getBaseApi();

      const youtubeRegex =
        /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;

      let videoID;

      const match = input.match(youtubeRegex);

      if (match) {
        videoID = match[1];
      } else {
        const search = await axios.get(
          `${baseApi}/api/ytb/search`,
          {
            params: { q: input },
            timeout: 20000
          }
        );

        const results = search.data?.results;

        if (!results || !results.length) {
          api.setMessageReaction("🥹", event.messageID, () => {}, true);
          return message.reply(getLang("noResult"));
        }

        videoID = results[0].id;
      }

      const download = await axios.get(
        `${baseApi}/api/ytb/get`,
        {
          params: {
            id: videoID,
            type: "video"
          },
          timeout: 30000
        }
      );

      const data = download.data?.data;

      if (!data?.downloadLink) {
        throw new Error("Video download link unavailable");
      }

      const title = data.title || "YouTube Video";

      const cacheDir = path.join(__dirname, "cache");

      await fs.ensureDir(cacheDir);

      filePath = path.join(
        cacheDir,
        `video_${Date.now()}.mp4`
      );

      const response = await axios.get(data.downloadLink, {
        responseType: "stream",
        timeout: 60000,
        maxRedirects: 5
      });

      if (
        response.headers["content-type"]?.includes("text/html")
      ) {
        throw new Error("API returned an invalid video file");
      }

      const writer = fs.createWriteStream(filePath);

      await new Promise((resolve, reject) => {
        response.data.pipe(writer);

        writer.on("finish", resolve);
        writer.on("error", reject);
        response.data.on("error", reject);
      });

      const stat = await fs.stat(filePath);

      if (!stat.size) {
        throw new Error("Downloaded video is empty");
      }

      await message.reply(
        {
          body: getLang("success", title),
          attachment: fs.createReadStream(filePath)
        },
        async (err) => {
          if (err) console.error("Send error:", err);

          api.setMessageReaction(
            err ? "❌" : "✅",
            event.messageID,
            () => {},
            true
          );

          await fs.remove(filePath).catch(() => {});
        }
      );

    } catch (err) {
      console.error("VIDEO ERROR:", err);

      api.setMessageReaction(
        "❌",
        event.messageID,
        () => {},
        true
      );

      return message.reply(
        getLang("error", err.message || "Unknown error")
      );

    } finally {
      if (filePath && await fs.pathExists(filePath)) {
        // File cleanup is handled after sending.
      }
    }
  }
};
