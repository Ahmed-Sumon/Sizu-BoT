const axios = require("axios");
const { Readable } = require("stream");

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

function bufferToStream(buffer) {
  const stream = new Readable();
  stream.push(buffer);
  stream.push(null);
  return stream;
}

function setReaction(api, emoji, messageID) {
  api.setMessageReaction(
    emoji,
    messageID,
    () => {},
    true
  );
}

module.exports = {
  config: {
    name: "coversong",
    aliases: ["cv", "cbr", "cs"],
    version: "4.0.0",
    author: "Sumon",
    countDown: 3,
    role: 0,
    shortDescription: "Send cover song video",
    longDescription: "Sends one cover song video directly to Messenger chat.",
    category: "media",
    guide: "{pn}coversong"
  },

  onStart: async function ({ api, event }) {
    const { threadID, messageID } = event;

    if (isSending) {
      return;
    }

    isSending = true;

    setReaction(api, "⏳", messageID);

    try {
      const videoURL = videos[currentIndex];

      // Download video as buffer
      const response = await axios.get(videoURL, {
        responseType: "arraybuffer",
        timeout: 60000,
        maxContentLength: 100 * 1024 * 1024
      });

      const videoBuffer = Buffer.from(response.data);

      if (!videoBuffer.length) {
        throw new Error("Video buffer is empty");
      }

      // Send video directly to Messenger
      await new Promise((resolve, reject) => {
        api.sendMessage(
          {
            body: "🎧 Hear your coversong 🖤",
            attachment: bufferToStream(videoBuffer)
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

      // Success reaction
      setReaction(api, "🖤", messageID);

    } catch (error) {
      console.error("[COVERSONG ERROR]", error);

      // Error reaction
      setReaction(api, "❌", messageID);

    } finally {
      isSending = false;
    }
  }
};
