const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const { createCanvas, loadImage } = require("canvas");

const CACHE = path.join(__dirname, "cache");
const MAX_MEMBERS = 40;
const COLS = 5;
const SIZE = 180;
const HEADER = 130;

module.exports = {
  config: {
    name: "gcimg",
    aliases: ["groupimg", "gcpp"],
    version: "2.0.0",
    author: "Sumon",
    countDown: 15,
    role: 0,
    shortDescription: "Create group member collage",
    longDescription: "Create a collage of group members' profile pictures",
    category: "group"
  },

  onStart: async function ({ api, event, message }) {
    const threadID = event.threadID;
    const filePath = path.join(
      CACHE,
      `gcimg_${threadID}_${Date.now()}.jpg`
    );

    try {
      await fs.ensureDir(CACHE);

      const info = await api.getThreadInfo(threadID);
      const members = info.participantIDs || [];

      if (!members.length) {
        return message.reply("❌ No group members found.");
      }

      const selected = members.slice(0, MAX_MEMBERS);

      const width = COLS * SIZE;
      const rows = Math.ceil(selected.length / COLS);
      const height = HEADER + rows * SIZE;

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      // Background
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, "#071b33");
      gradient.addColorStop(0.5, "#102e50");
      gradient.addColorStop(1, "#061321");

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Header
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 34px Arial";
      ctx.fillText("GROUP MEMBERS", width / 2, 53);

      ctx.font = "bold 19px Arial";
      ctx.fillStyle = "#55d9ff";
      ctx.fillText(
        `TOTAL MEMBERS: ${members.length}`,
        width / 2,
        91
      );

      let success = 0;

      // Get profile information
      const userInfo = await new Promise((resolve) => {
        api.getUserInfo(selected, (err, data) => {
          resolve(err ? {} : (data || {}));
        });
      });

      // Draw member pictures
      for (let i = 0; i < selected.length; i++) {
        const uid = selected[i];
        const x = (i % COLS) * SIZE;
        const y = HEADER + Math.floor(i / COLS) * SIZE;

        try {
          const profileUrl =
            userInfo[uid]?.profileUrl ||
            `https://graph.facebook.com/${uid}/picture?width=300&height=300`;

          const response = await axios.get(profileUrl, {
            responseType: "arraybuffer",
            timeout: 15000,
            maxRedirects: 5
          });

          const avatar = await loadImage(
            Buffer.from(response.data)
          );

          // Image background
          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 5, y + 5, SIZE - 10, SIZE - 10);
          ctx.clip();

          const scale = Math.max(
            (SIZE - 10) / avatar.width,
            (SIZE - 10) / avatar.height
          );

          const w = avatar.width * scale;
          const h = avatar.height * scale;

          ctx.drawImage(
            avatar,
            x + (SIZE - w) / 2,
            y + (SIZE - h) / 2,
            w,
            h
          );

          ctx.restore();

          success++;
        } catch (err) {
          // Placeholder when profile picture is unavailable
          ctx.fillStyle = "#183c5b";
          ctx.fillRect(x + 5, y + 5, SIZE - 10, SIZE - 10);

          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 35px Arial";
          ctx.textAlign = "center";
          ctx.fillText(
            "?",
            x + SIZE / 2,
            y + SIZE / 2 + 12
          );
        }

        // Border
        ctx.strokeStyle = "#45cfff";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 5, y + 5, SIZE - 10, SIZE - 10);
      }

      // Footer
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px Arial";
      ctx.textAlign = "center";

      const buffer = canvas.toBuffer("image/jpeg", {
        quality: 0.85
      });

      await fs.writeFile(filePath, buffer);

      await message.reply({
        body:
          `✨ GROUP IMAGE CREATED\n\n` +
          `👥 Total Members: ${members.length}\n` +
          `✅ Loaded Pictures: ${success}\n` +
          `❌ Failed Pictures: ${selected.length - success}\n\n` +
          `Developed by Sumon`,
        attachment: fs.createReadStream(filePath)
      });

    } catch (error) {
      console.error("GCIMG ERROR:", error);

      return message.reply(
        "❌ Group image could not be created.\n" +
        "Please try again later or contact Ahmed Sumon."
      );
    } finally {
      setTimeout(async () => {
        await fs.remove(filePath).catch(() => {});
      }, 30000);
    }
  }
};
