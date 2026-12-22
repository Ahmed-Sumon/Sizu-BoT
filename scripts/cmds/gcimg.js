"use strict";

const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const { createCanvas, loadImage } = require("canvas");

const CACHE = path.join(__dirname, "cache");

const MAX_MEMBERS = 250;
const COLS = 10;
const CELL = 150;
const HEADER = 180;
const FOOTER = 75;

module.exports = {
  config: {
    name: "gcimg",
    aliases: ["groupimg", "gcpp"],
    version: "3.0.0",
    author: "Sumon",
    countDown: 30,
    role: 0,
    shortDescription: "Group member profile collage",
    longDescription: "Create HD group member profile collage",
    category: "group"
  },

  onStart: async function ({ api, event, message }) {
    let output;

    try {
      await fs.ensureDir(CACHE);

      const info = await new Promise((resolve, reject) => {
        api.getThreadInfo(event.threadID, (err, data) => {
          if (err) reject(err);
          else resolve(data);
        });
      });

      const members = info.participantIDs || [];

      if (!members.length) {
        return message.reply("❌ No group members found!");
      }

      const selected = members.slice(0, MAX_MEMBERS);
      const total = selected.length;

      const rows = Math.ceil(total / COLS);
      const width = COLS * CELL;
      const height = HEADER + rows * CELL + FOOTER;

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      // Background
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, "#050b18");
      bg.addColorStop(0.5, "#102744");
      bg.addColorStop(1, "#030812");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Decorative circles
      for (let i = 0; i < 20; i++) {
        ctx.beginPath();
        ctx.arc(
          Math.random() * width,
          Math.random() * height,
          Math.random() * 5 + 2,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = "rgba(40,180,255,0.12)";
        ctx.fill();
      }

      // Header
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 43px Arial";

      const groupName = info.threadName || "GROUP MEMBERS";
      ctx.fillText(
        groupName.length > 25
          ? groupName.substring(0, 25) + "..."
          : groupName,
        width / 2,
        65
      );

      ctx.font = "bold 27px Arial";
      ctx.fillStyle = "#36caff";
      ctx.fillText("GROUP PROFILE COLLECTION", width / 2, 112);

      ctx.font = "bold 22px Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(`TOTAL MEMBERS : ${members.length}`, width / 2, 153);

      // Fetch user information
      const userInfo = await new Promise(resolve => {
        api.getUserInfo(selected, (err, data) => {
          resolve(err ? {} : data || {});
        });
      });

      let loaded = 0;

      // Profile picture loader
      async function getProfile(uid) {
        const user = userInfo[uid] || {};
        const urls = [
          user.thumbSrc,
          user.profileUrl,
          user.avatar,
          `https://graph.facebook.com/${uid}/picture?type=large`
        ].filter(Boolean);

        for (const url of urls) {
          try {
            const response = await axios.get(url, {
              responseType: "arraybuffer",
              timeout: 12000,
              maxRedirects: 5,
              headers: {
                "User-Agent": "Mozilla/5.0"
              }
            });

            const image = await loadImage(
              Buffer.from(response.data)
            );

            if (image.width > 0 && image.height > 0) {
              return image;
            }
          } catch (e) {}
        }

        return null;
      }

      // Process in batches
      const BATCH_SIZE = 10;

      for (let start = 0; start < total; start += BATCH_SIZE) {
        const batch = selected.slice(start, start + BATCH_SIZE);

        const results = await Promise.all(
          batch.map(async uid => ({
            uid,
            image: await getProfile(uid)
          }))
        );

        for (const result of results) {
          const index = selected.indexOf(result.uid);

          const x = (index % COLS) * CELL;
          const y = HEADER + Math.floor(index / COLS) * CELL;

          const centerX = x + CELL / 2;
          const imageY = y + 7;
          const radius = 49;

          // Card
          ctx.fillStyle = "rgba(16,39,65,0.95)";
          ctx.fillRect(x + 5, y + 4, CELL - 10, CELL - 8);

          // Profile image
          ctx.save();
          ctx.beginPath();
          ctx.arc(centerX, imageY + radius, radius, 0, Math.PI * 2);
          ctx.clip();

          if (result.image) {
            const img = result.image;
            const scale = Math.max(
              (radius * 2) / img.width,
              (radius * 2) / img.height
            );

            const w = img.width * scale;
            const h = img.height * scale;

            ctx.drawImage(
              img,
              centerX - w / 2,
              imageY + radius - h / 2,
              w,
              h
            );

            loaded++;
          } else {
            ctx.fillStyle = "#244665";
            ctx.fillRect(
              centerX - radius,
              imageY,
              radius * 2,
              radius * 2
            );

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 35px Arial";
            ctx.textAlign = "center";
            ctx.fillText("?", centerX, imageY + radius + 12);
          }

          ctx.restore();

          // Circle border
          ctx.beginPath();
          ctx.arc(centerX, imageY + radius, radius, 0, Math.PI * 2);
          ctx.strokeStyle = "#39caff";
          ctx.lineWidth = 4;
          ctx.stroke();

          // Member name
          const user = userInfo[result.uid] || {};
          let name = user.name || `Member ${index + 1}`;

          if (name.length > 17) {
            name = name.substring(0, 15) + "...";
          }

          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 13px Arial";
          ctx.textAlign = "center";
          ctx.fillText(name, centerX, y + 125);

          // Member number
          ctx.fillStyle = "#43caff";
          ctx.font = "11px Arial";
          ctx.fillText(`#${index + 1}`, centerX, y + 143);
        }
      }

      // Footer
      ctx.fillStyle = "#38caff";
      ctx.font = "bold 20px Arial";
      ctx.textAlign = "center";
      ctx.fillText(
        `LOADED ${loaded}/${total} PROFILE PICTURES`,
        width / 2,
        height - 42
      );

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px Arial";
      ctx.fillText(
        "POWERED BY SUMON",
        width / 2,
        height - 15
      );

      output = path.join(
        CACHE,
        `gcimg_${Date.now()}.jpg`
      );

      await fs.writeFile(
        output,
        canvas.toBuffer("image/jpeg", { quality: 0.88 })
      );

      await message.reply({
        body:
          `✨ GROUP IMAGE CREATED\n\n` +
          `👥 Total Members: ${members.length}\n` +
          `🖼️ Loaded PP: ${loaded}/${total}\n` +
          `👑 Developer: Sumon`,
        attachment: fs.createReadStream(output)
      });

    } catch (error) {
      console.error("GCIMG ERROR:", error);
      return message.reply(
        "❌ GCIMG ERROR: " + (error.message || "Unknown error")
      );
    } finally {
      if (output) {
        setTimeout(() => {
          fs.remove(output).catch(() => {});
        }, 60000);
      }
    }
  }
};
