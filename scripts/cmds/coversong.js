"use strict";

const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const CACHE_DIR = path.join(__dirname, "cache");

const videos = [
  "https://files.catbox.moe/7ph0dh.mp4",
  "https://files.catbox.moe/zype15.mp4",
  "https://files.catbox.moe/ips9vn.mp4",
  "https://files.catbox.moe/pbqtnk.mp4",
  "https://files.catbox.moe/ost5h6.mp4",
  "https://files.catbox.moe/ajbuxg.mp4",
  "https://files.catbox.moe/v8ldt4.mp4",
  "https://files.catbox.moe/j6qcmj.mp4",
  "https://files.catbox.moe/acqxbo.mp4",
  "https://files.catbox.moe/1fyyvi.mp4",
  "https://files.catbox.moe/u0jdrx.mp4",
  "https://files.catbox.moe/oyozs2.mp4",
  "https://files.catbox.moe/5o286b.mp4",
  "https://files.catbox.moe/21mmnk.mp4",
  "https://files.catbox.moe/ijzi37.mp4",
  "https://files.catbox.moe/zm9jol.mp4",
  "https://files.catbox.moe/zm8zww.mp4",
  "https://files.catbox.moe/7b9eky.mp4",
  "https://files.catbox.moe/0t1igc.mp4",
  "https://files.catbox.moe/85p9p6.mp4",
  "https://files.catbox.moe/cq7k7j.mp4",
  "https://files.catbox.moe/c6bw3d.mp4"
];

let currentIndex = 0;
let isSending = false;

module.exports = {
  config: {
    name: "coversong",
    aliases: ["cv", "cbr", "cs"],
    version: "5.0.0",
    author: "Sumon",
    countDown: 3,
    role: 0,
    shortDescription: "Send cover song video",
    longDescription: "Send MP4 cover songs directly in Messenger",
    category: "media",
    guide: "{pn}coversong"
  },

  onStart: async function ({ api, event }) {
    const { threadID, messageID } = event;

    if (isSending) return;

    isSending = true;

    let filePath;

    const reaction = (emoji) => {
      api.setMessageReaction(
        emoji,
        messageID,
        () => {},
        true
      );
    };

    try {
      reaction("⏳");

      await fs.ensureDir(CACHE_DIR);

      const videoURL = videos[currentIndex];

      filePath = path.join(
        CACHE_DIR,
        `coversong_${Date.now()}.mp4`
      );

      // Download actual MP4 file
      const response = await axios.get(videoURL, {
        responseType: "stream",
        timeout: 120000
      });

      await new Promise((resolve, reject) => {
        const writer = fs.createWriteStream(filePath);

        response.data.pipe(writer);

        writer.on("finish", resolve);
        writer.on("error", reject);
        response.data.on("error", reject);
      });

      // Check downloaded file
      const stats = await fs.stat(filePath);

      if (!stats.size) {
        throw new Error("Downloaded video is empty");
      }

      // Send as MP4 attachment
      await new Promise((resolve, reject) => {
        const videoStream = fs.createReadStream(filePath);

        videoStream.on("error", reject);

        api.sendMessage(
          {
            body: "🎧 Hear your coversong 🖤",
            attachment: videoStream
          },
          threadID,
          (error, info) => {
            if (error) {
              return reject(error);
            }

            resolve(info);
          }
        );
      });

      // Next video after successful sending
      currentIndex = (currentIndex + 1) % videos.length;

      reaction("🖤");

    } catch (error) {
      console.error(
        "[COVERSONG ERROR]",
        error.message
      );

      reaction("❌");

    } finally {
      // Remove temporary downloaded file
      if (filePath) {
        await fs.remove(filePath).catch(() => {});
      }

      isSending = false;
    }
  }
};
