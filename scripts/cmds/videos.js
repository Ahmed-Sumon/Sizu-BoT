const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const baseApiUrl = async () => {
  const res = await axios.get(
    "https://raw.githubusercontent.com/mahmud-aura-dev/HINATA/main/baseApiUrl.json",
    { timeout: 15000 }
  );

  return res.data.mahmud.replace(/\/+$/, "");
};

module.exports = {
  config: {
    name: "videos",
    version: "7.0",
    author: "Sumon",
    countDown: 10,
    role: 0,
    description: {
      en: "Search and download YouTube videos"
    },
    category: "media",
    guide: {
      en: "{pn} <video name>"
    }
  },

  langs: {
    en: {
      noInput: "❌ Please provide a video name.",
      noResult: "❌ No results found.",
      select: "🎬 VIDEO SEARCH RESULTS\n\n%1\nReply with a number (1-6) to download.",
      success: "✅ VIDEO DOWNLOADED\n\n🎬 Title: %1",
      error: "❌ Download Error: %1"
    }
  },

  onStart: async function ({
    api,
    event,
    args,
    message,
    getLang,
    commandName
  }) {
    const keyWord = args.join(" ").trim();

    if (!keyWord) {
      return message.reply(getLang("noInput"));
    }

    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const thumbPaths = [];

    try {
      api.setMessageReaction("⏳", event.messageID, () => {}, true);

      const base = await baseApiUrl();

      const res = await axios.get(
        `${base}/api/ytb/search`,
        {
          params: { q: keyWord },
          timeout: 30000
        }
      );

      const result = (res.data.results || []).slice(0, 6);

      if (!result.length) {
        api.setMessageReaction("🥹", event.messageID, () => {}, true);
        return message.reply(getLang("noResult"));
      }

      let listMsg = "";

      for (let i = 0; i < result.length; i++) {
        const info = result[i];

        const channel =
          typeof info.channel === "object"
            ? info.channel?.name
            : info.channel;

        listMsg +=
          `${i + 1}. ${info.title}\n` +
          `⏱ Duration: ${info.time || "N/A"}\n` +
          `📺 Channel: ${channel || "N/A"}\n\n`;

        if (info.thumbnail) {
          try {
            const thumbPath = path.join(
              cacheDir,
              `thumb_${event.senderID}_${Date.now()}_${i}.jpg`
            );

            const thumb = await axios.get(info.thumbnail, {
              responseType: "arraybuffer",
              timeout: 20000
            });

            await fs.writeFile(thumbPath, thumb.data);
            thumbPaths.push(thumbPath);
          } catch (e) {
            console.log("Thumbnail error:", e.message);
          }
        }
      }

      const attachments = thumbPaths.map(file =>
        fs.createReadStream(file)
      );

      return message.reply(
        {
          body: getLang("select", listMsg),
          attachment: attachments
        },
        (err, info) => {
          thumbPaths.forEach(file => {
            fs.remove(file).catch(() => {});
          });

          if (err || !info?.messageID) {
            console.error("Menu send error:", err);
            return;
          }

          global.GoatBot.onReply.set(info.messageID, {
            commandName,
            author: event.senderID,
            result,
            menuMessageID: info.messageID
          });
        }
      );

    } catch (err) {
      console.error("Search Error:", err);

      thumbPaths.forEach(file => {
        fs.remove(file).catch(() => {});
      });

      api.setMessageReaction("❌", event.messageID, () => {}, true);

      return message.reply(
        getLang("error", err.message || "Search failed")
      );
    }
  },

  onReply: async function ({
    event,
    api,
    Reply,
    getLang,
    message
  }) {
    const {
      result,
      author,
      menuMessageID
    } = Reply;

    if (event.senderID !== author) return;

    const choice = Number(event.body.trim());

    if (
      !Number.isInteger(choice) ||
      choice < 1 ||
      choice > result.length
    ) {
      return message.reply("❌ Invalid selection. Reply with a number from 1 to 6.");
    }

    const selected = result[choice - 1];

    api.unsendMessage(menuMessageID);

    api.setMessageReaction(
      "⏳",
      event.messageID,
      () => {},
      true
    );

    const cacheDir = path.join(__dirname, "cache");

    await fs.ensureDir(cacheDir);

    const filePath = path.join(
      cacheDir,
      `video_${Date.now()}.mp4`
    );

    try {
      const base = await baseApiUrl();

      const res = await axios.get(
        `${base}/api/ytb/get`,
        {
          params: {
            id: selected.id,
            type: "video"
          },
          timeout: 60000
        }
      );

      const data = res.data?.data;

      if (!data?.downloadLink) {
        throw new Error("Download link not found");
      }

      const response = await axios.get(
        data.downloadLink,
        {
          responseType: "stream",
          timeout: 120000,
          maxRedirects: 5
        }
      );

      if (
        response.headers["content-type"]?.includes("text/html")
      ) {
        throw new Error("Invalid video response from API");
      }

      await new Promise((resolve, reject) => {
        const writer = fs.createWriteStream(filePath);

        response.data.pipe(writer);

        writer.on("finish", resolve);
        writer.on("error", reject);
        response.data.on("error", reject);
      });

      const stat = await fs.stat(filePath);

      if (!stat.size) {
        throw new Error("Downloaded video is empty");
      }

      const title = data.title || selected.title || "YouTube Video";

      await new Promise((resolve, reject) => {
        message.reply(
          {
            body: getLang("success", title),
            attachment: fs.createReadStream(filePath)
          },
          err => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      api.setMessageReaction(
        "✅",
        event.messageID,
        () => {},
        true
      );

    } catch (err) {
      console.error("Video Download Error:", err);

      api.setMessageReaction(
        "❌",
        event.messageID,
        () => {},
        true
      );

      return message.reply(
        getLang("error", err.message || "Download failed")
      );

    } finally {
      await fs.remove(filePath).catch(() => {});
    }
  }
};
