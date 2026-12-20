"use strict";

const axios = require("axios");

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
    version: "3.0.0",
    author: "Sumon",
    countDown: 3,
    role: 0,
    shortDescription: "Cover song",
    longDescription: "Send one cover song per command",
    category: "media"
  },

  onStart: async function ({ api, event }) {
    const { threadID, messageID } = event;

    if (isSending) return;

    isSending = true;

    api.setMessageReaction(
      "⏳",
      messageID,
      () => {},
      true
    );

    try {
      const videoURL = videos[currentIndex];

      const response = await axios.get(videoURL, {
        responseType: "stream",
        timeout: 60000
      });

      await new Promise((resolve, reject) => {
        api.sendMessage(
          {
            body: "🎧 Hear your coversong baby 🖤",
            attachment: response.data
          },
          threadID,
          (error) => {
            if (error) reject(error);
            else resolve();
          }
        );
      });

      // Move to next video only after successful sending
      currentIndex = (currentIndex + 1) % videos.length;

      // Completion reaction
      api.setMessageReaction(
        "🖤",
        messageID,
        () => {},
        true
      );

    } catch (error) {
      console.error("[COVERSONG ERROR]", error);
    } finally {
      isSending = false;
    }
  }
};
