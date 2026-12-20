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

const sleep = (ms) =>
  new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
  config: {
    name: "coversong",
    aliases: ["cover", "csong"],
    version: "1.0.0",
    author: "Sumon",
    countDown: 30,
    role: 0,
    shortDescription: "Cover song collection",
    longDescription: "Send all cover song videos one by one",
    category: "media"
  },

  onStart: async function ({ api, event }) {
    const { threadID, messageID } = event;

    // React to command message
    api.setMessageReaction(
      "🖤",
      messageID,
      () => {},
      true
    );

    try {
      for (let i = 0; i < videos.length; i++) {
        const url = videos[i];

        // Download video
        const response = await axios.get(url, {
          responseType: "stream",
          timeout: 60000
        });

        // Send video one by one
        await new Promise((resolve, reject) => {
          api.sendMessage(
            {
              body: "🎧 Hear your coversong baby 🖤",
              attachment: response.data
            },
            threadID,
            (err) => {
              if (err) reject(err);
              else resolve();
            }
          );
        });

        // Small delay between videos
        await sleep(1200);
      }

      // Completion reaction
      api.setMessageReaction(
        "🖤",
        messageID,
        () => {},
        true
      );

    } catch (error) {
      console.error("[COVERSong ERROR]", error);

      api.sendMessage(
        "❌ Sorry! Coversong sending failed.",
        threadID
      );
    }
  }
};
