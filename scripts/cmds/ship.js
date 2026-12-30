const { createCanvas, loadImage } = require("canvas");
const fs = require("fs-extra");
const path = require("path");
const os = require("os");

module.exports = {
  config: {
    name: "ship",
    aliases: ["couple", "match"],
    version: "3.0.0",
    author: "Sumon",
    shortDescription: "Beautiful Couple Matching Card",
    longDescription: "Create a premium couple matching card using Canvas.",
    category: "fun",
    guide: "{pn}ship @mention OR reply to someone's message"
  },

  onStart: async function ({ api, event, usersData }) {
    const threadID = event.threadID;
    const messageID = event.messageID;

    let loadingID = null;
    let tempFile = null;

    const send = (message, replyID) => {
      return new Promise(resolve => {
        api.sendMessage(message, threadID, (err, info) => {
          resolve({ err, info });
        }, replyID);
      });
    };

    try {
      // ==================================
      // PARTNER SELECTION
      // ==================================

      const firstID = event.senderID;
      const mentions = Object.keys(event.mentions || {});

      let secondID;

      if (mentions.length > 0) {
        secondID = mentions[0];
      } else if (event.messageReply?.senderID) {
        secondID = event.messageReply.senderID;
      } else {
        return send(
          "💞 একজনকে Mention করো অথবা তার মেসেজে Reply দিয়ে ship লেখো!",
          messageID
        );
      }

      if (firstID === secondID) {
        return send(
          "😂 নিজের সাথেই আবার Couple Match করবে?",
          messageID
        );
      }

      // ==================================
      // LOADING
      // ==================================

      const loading = await send(
        "💗 SHIP MATCH CARD\n\n" +
        "✨ Creating beautiful couple card...\n" +
        "⏳ Please wait a moment!",
        messageID
      );

      loadingID = loading.info?.messageID || null;

      // ==================================
      // USER INFORMATION
      // ==================================

      const [user1, user2] = await Promise.all([
        usersData.get(firstID),
        usersData.get(secondID)
      ]);

      const name1 = user1?.name || "Partner 1";
      const name2 = user2?.name || "Partner 2";

      // ==================================
      // RANDOM LOVE PERCENTAGE
      // ==================================

      const percent = Math.floor(Math.random() * 101);

      let status;
      let emoji;

      if (percent >= 90) {
        status = "PERFECT COUPLE";
        emoji = "💍";
      } else if (percent >= 70) {
        status = "MADE FOR EACH OTHER";
        emoji = "💖";
      } else if (percent >= 50) {
        status = "CUTE COUPLE";
        emoji = "💕";
      } else if (percent >= 30) {
        status = "JUST FRIENDS";
        emoji = "🤝";
      } else {
        status = "TRY AGAIN";
        emoji = "💔";
      }

      // ==================================
      // PROFILE PICTURE FETCHER
      // ==================================

      function getUserInfo(id) {
        return new Promise(resolve => {
          api.getUserInfo(id, (err, data) => {
            if (err || !data) return resolve(null);

            const info = data[id] || data;

            resolve(
              info.thumbSrc ||
              info.profilePicUrl ||
              info.profileUrl ||
              info.photoUrl ||
              null
            );
          });
        });
      }

      const [pic1, pic2] = await Promise.all([
        getUserInfo(firstID),
        getUserInfo(secondID)
      ]);

      // ==================================
      // CANVAS DESIGN
      // ==================================

      const W = 1100;
      const H = 1250;

      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      // Background
      const bg = ctx.createLinearGradient(0, 0, W, H);

      bg.addColorStop(0, "#020817");
      bg.addColorStop(0.45, "#160827");
      bg.addColorStop(1, "#030918");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Background decoration
      function glowCircle(x, y, radius, color) {
        ctx.save();

        ctx.globalAlpha = 0.12;
        ctx.shadowBlur = 70;
        ctx.shadowColor = color;
        ctx.fillStyle = color;

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      glowCircle(100, 450, 250, "#008cff");
      glowCircle(1000, 450, 250, "#ff28c8");
      glowCircle(550, 950, 250, "#a000ff");

      // Border
      ctx.strokeStyle = "#26345d";
      ctx.lineWidth = 5;
      ctx.strokeRect(20, 20, W - 40, H - 40);

      ctx.strokeStyle = "#ff36c8";
      ctx.lineWidth = 2;
      ctx.strokeRect(32, 32, W - 64, H - 64);

      // Floating hearts
      const hearts = [
        [100, 250], [980, 230], [140, 800],
        [960, 820], [550, 300], [270, 1050],
        [820, 1080], [180, 570], [900, 590],
        [400, 900], [700, 900]
      ];

      hearts.forEach(([x, y], i) => {
        ctx.save();
        ctx.globalAlpha = 0.75;
        ctx.font = "42px Arial";
        ctx.fillStyle = i % 2 ? "#ff42c8" : "#299bff";
        ctx.fillText("♥", x, y);
        ctx.restore();
      });

      // Header
      ctx.textAlign = "center";

      ctx.save();
      ctx.shadowBlur = 35;
      ctx.shadowColor = "#168bff";
      ctx.font = "bold 90px Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("SHIZU", 550, 145);
      ctx.restore();

      ctx.save();
      ctx.shadowBlur = 30;
      ctx.shadowColor = "#ff28c8";
      ctx.font = "bold 65px Arial";
      ctx.fillStyle = "#ff52d2";
      ctx.fillText("LOVE MATCH", 550, 225);
      ctx.restore();

      ctx.font = "25px Arial";
      ctx.fillStyle = "#b7ceff";
      ctx.fillText("TWO HEARTS • ONE STORY", 550, 275);

      // Decorative line
      const line = ctx.createLinearGradient(180, 0, 920, 0);
      line.addColorStop(0, "#168bff");
      line.addColorStop(0.5, "#ffffff");
      line.addColorStop(1, "#ff35c8");

      ctx.fillStyle = line;
      ctx.fillRect(180, 305, 740, 4);

      // ==================================
      // PROFILE IMAGE DRAWER
      // ==================================

      async function drawProfile(url, x, y, color, fallback) {
        const radius = 165;

        ctx.save();

        // Outer glow
        ctx.shadowBlur = 45;
        ctx.shadowColor = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = 12;

        ctx.beginPath();
        ctx.arc(x, y, radius + 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0;

        // Inner circle
        ctx.beginPath();
        ctx.arc(x, y, radius - 5, 0, Math.PI * 2);
        ctx.clip();

        ctx.fillStyle = "#11182d";
        ctx.fillRect(
          x - radius,
          y - radius,
          radius * 2,
          radius * 2
        );

        let loaded = false;

        if (url) {
          try {
            const img = await loadImage(url);

            const size = Math.min(img.width, img.height);

            ctx.drawImage(
              img,
              (img.width - size) / 2,
              (img.height - size) / 2,
              size,
              size,
              x - radius + 5,
              y - radius + 5,
              radius * 2 - 10,
              radius * 2 - 10
            );

            loaded = true;
          } catch (error) {
            console.error("PROFILE IMAGE ERROR:", error.message);
          }
        }

        if (!loaded) {
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 110px Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(fallback, x, y);
        }

        ctx.restore();
      }

      await drawProfile(pic1, 280, 510, "#168bff", "1");
      await drawProfile(pic2, 820, 510, "#ff35c8", "2");

      // ==================================
      // CENTER HEART
      // ==================================

      ctx.save();

      ctx.shadowBlur = 40;
      ctx.shadowColor = "#ff35c8";
      ctx.font = "bold 120px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ff43c8";
      ctx.fillText("♥", 550, 550);

      ctx.restore();

      // ==================================
      // PARTNER NAME BOXES
      // ==================================

      function roundedBox(x, y, w, h, color) {
        ctx.save();

        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 25);

        ctx.fillStyle = "#090f23";
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.restore();
      }

      roundedBox(65, 735, 450, 115, "#168bff");
      roundedBox(585, 735, 450, 115, "#ff35c8");

      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";

      function shortName(name) {
        name = String(name);

        if (name.length > 21) {
          return name.slice(0, 19) + "...";
        }

        return name;
      }

      ctx.font = "bold 34px Arial";
      ctx.fillStyle = "#ffffff";

      ctx.fillText(shortName(name1), 290, 800);
      ctx.fillText(shortName(name2), 810, 800);

      ctx.font = "21px Arial";
      ctx.fillStyle = "#69baff";
      ctx.fillText("PARTNER 1", 290, 830);

      ctx.fillStyle = "#ff79d9";
      ctx.fillText("PARTNER 2", 810, 830);

      // ==================================
      // LOVE PERCENTAGE
      // ==================================

      ctx.save();

      ctx.shadowBlur = 30;
      ctx.shadowColor = "#ff35c8";

      ctx.font = "bold 100px Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(percent + "%", 550, 970);

      ctx.restore();

      ctx.font = "27px Arial";
      ctx.fillStyle = "#ff8cda";
      ctx.fillText("LOVE MATCH PERCENTAGE", 550, 1020);

      // Progress bar background
      ctx.beginPath();
      ctx.roundRect(200, 1060, 700, 28, 14);
      ctx.fillStyle = "#24223d";
      ctx.fill();

      // Progress bar
      if (percent > 0) {
        const bar = ctx.createLinearGradient(200, 0, 900, 0);

        bar.addColorStop(0, "#168bff");
        bar.addColorStop(1, "#ff35c8");

        ctx.beginPath();
        ctx.roundRect(
          200,
          1060,
          Math.max(28, 700 * percent / 100),
          28,
          14
        );

        ctx.fillStyle = bar;
        ctx.fill();
      }

      // ==================================
      // STATUS PANEL
      // ==================================

      roundedBox(100, 1120, 900, 70, "#ff35c8");

      ctx.font = "bold 34px Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(emoji + " " + status + " " + emoji, 550, 1167);

      // Footer
      ctx.font = "22px Arial";
      ctx.fillStyle = "#a9caff";
      ctx.fillText("MADE WITH SHIZU BOT • POWERED BY SUMON", 550, 1220);

      // ==================================
      // CREATE REAL PNG FILE
      // ==================================

      const buffer = canvas.toBuffer("image/png");

      tempFile = path.join(
        os.tmpdir(),
        `shizu_ship_${Date.now()}_${firstID}.png`
      );

      await fs.writeFile(tempFile, buffer);

      // Remove loading message
      if (loadingID) {
        await new Promise(resolve => {
          api.unsendMessage(loadingID, () => resolve());
        });
        loadingID = null;
      }

      // ==================================
      // SEND PNG ATTACHMENT
      // ==================================

      return await new Promise(resolve => {
        const attachment = fs.createReadStream(tempFile);

        api.sendMessage(
          {
            body:
              `💞 SHIZU LOVE MATCH 💞\n\n` +
              `👑 Partner 1: ${name1}\n` +
              `💗 Partner 2: ${name2}\n\n` +
              `💘 Love Percentage: ${percent}%\n` +
              `✨ Status: ${status}\n\n` +
              `💕 Made With Shizu Bot`,
            attachment
          },
          threadID,
          async (err, info) => {
            attachment.destroy();

            // Delete temporary image
            try {
              await fs.remove(tempFile);
            } catch (e) {
              console.error("TEMP FILE CLEANUP:", e.message);
            }

            if (err) {
              console.error("SHIP SEND ERROR:", err);

              await send(
                "❌ ছবি পাঠানো যায়নি!\nFCA attachment error হয়েছে।",
                messageID
              );

              return resolve(null);
            }

            resolve(info);
          },
          messageID
        );
      });

    } catch (error) {
      console.error("SHIP COMMAND ERROR:", error);

      if (tempFile) {
        await fs.remove(tempFile).catch(() => {});
      }

      if (loadingID) {
        api.unsendMessage(loadingID, () => {});
      }

      return send(
        "❌ Ship Card তৈরি করতে সমস্যা হয়েছে!\n\n" +
        "Error: " + (error.message || "Unknown error") +
        "\n\nকিছুক্ষণ পর আবার চেষ্টা করো।",
        messageID
      );
    }
  }
};
