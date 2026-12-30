const { createCanvas, loadImage } = require("canvas");
const fs = require("fs-extra");
const path = require("path");
const os = require("os");
const axios = require("axios");

const CACHE = path.join(os.tmpdir(), "shizu_ship_cache");
fs.ensureDirSync(CACHE);

module.exports = {
  config: {
    name: "ship",
    aliases: ["couple", "match"],
    version: "4.0.0",
    author: "Sumon",
    shortDescription: "HD Couple Matching Card",
    longDescription: "Fast premium couple matching card.",
    category: "fun",
    guide: "{pn}ship @mention OR reply"
  },

  onStart: async function ({ api, event, usersData }) {
    const threadID = event.threadID;
    const messageID = event.messageID;

    let tempFile = null;
    let loadingID = null;

    const send = (msg, reply = messageID) =>
      new Promise(resolve => {
        api.sendMessage(msg, threadID, (err, info) => {
          resolve({ err, info });
        }, reply);
      });

    const timeout = (promise, ms, fallback = null) =>
      Promise.race([
        promise,
        new Promise(resolve => setTimeout(() => resolve(fallback), ms))
      ]);

    try {
      // PARTNER
      const firstID = event.senderID;
      const secondID =
        Object.keys(event.mentions || {})[0] ||
        event.messageReply?.senderID;

      if (!secondID) {
        return send("💗 একজনকে Mention করো অথবা Reply দিয়ে ship লেখো!");
      }

      if (firstID === secondID) {
        return send("😂 নিজের সাথে Ship Match করা যাবে না!");
      }

      // LOADING
      const loading = await send("💞 Creating HD Love Match Card...\n⚡ Please wait!");

      loadingID = loading.info?.messageID;

      // USER DATA
      const getUser = id =>
        timeout(
          Promise.resolve().then(() => usersData.get(id)),
          5000
        );

      const [user1, user2] = await Promise.all([
        getUser(firstID),
        getUser(secondID)
      ]);

      const name1 = user1?.name || "Partner 1";
      const name2 = user2?.name || "Partner 2";

      const percent = Math.floor(Math.random() * 101);

      let status, emoji;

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

      // HD PROFILE URL
      function getUserInfo(id) {
        return new Promise(resolve => {
          const timer = setTimeout(() => resolve(null), 7000);

          try {
            api.getUserInfo(id, (err, data) => {
              clearTimeout(timer);

              if (err || !data) return resolve(null);

              const info = data[id] || data;

              resolve(
                info.profilePicUrl ||
                info.thumbSrc ||
                info.profileUrl ||
                info.photoUrl ||
                null
              );
            });
          } catch (e) {
            clearTimeout(timer);
            resolve(null);
          }
        });
      }

      // DOWNLOAD IMAGE AS BUFFER
      async function fetchProfile(id) {
        const url = await getUserInfo(id);

        if (!url) return null;

        try {
          const response = await axios.get(url, {
            responseType: "arraybuffer",
            timeout: 7000,
            maxContentLength: 8 * 1024 * 1024,
            headers: {
              "User-Agent": "Mozilla/5.0"
            }
          });

          return await loadImage(Buffer.from(response.data));
        } catch (e) {
          console.error("PROFILE FETCH:", e.message);
          return null;
        }
      }

      // FETCH BOTH IN PARALLEL
      const [img1, img2] = await Promise.all([
        fetchProfile(firstID),
        fetchProfile(secondID)
      ]);

      // CANVAS
      const W = 1000;
      const H = 1150;

      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      // BACKGROUND
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#07152e");
      bg.addColorStop(0.5, "#190b29");
      bg.addColorStop(1, "#07152e");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // BACKGROUND DECORATION
      function circle(x, y, r, color) {
        ctx.save();
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = color;
        ctx.shadowBlur = 50;
        ctx.shadowColor = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      circle(100, 400, 180, "#168bff");
      circle(900, 400, 180, "#ff35c8");
      circle(500, 900, 200, "#8b35ff");

      // BORDER
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#354b82";
      ctx.strokeRect(15, 15, 970, 1120);

      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ff35c8";
      ctx.strokeRect(27, 27, 946, 1096);

      // HEARTS
      ctx.textAlign = "center";
      ctx.font = "35px Arial";

      [
        [100, 280], [900, 280],
        [100, 800], [900, 800],
        [250, 1000], [750, 1000],
        [500, 310]
      ].forEach(([x, y], i) => {
        ctx.fillStyle = i % 2 ? "#ff4bc8" : "#399dff";
        ctx.fillText("♥", x, y);
      });

      // HEADER
      ctx.save();
      ctx.shadowBlur = 25;
      ctx.shadowColor = "#168bff";
      ctx.font = "bold 78px Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("SHIZU", 500, 125);
      ctx.restore();

      ctx.save();
      ctx.shadowBlur = 25;
      ctx.shadowColor = "#ff35c8";
      ctx.font = "bold 53px Arial";
      ctx.fillStyle = "#ff55d2";
      ctx.fillText("LOVE MATCH", 500, 195);
      ctx.restore();

      ctx.font = "22px Arial";
      ctx.fillStyle = "#b9caff";
      ctx.fillText("TWO HEARTS • ONE STORY", 500, 240);

      const line = ctx.createLinearGradient(150, 0, 850, 0);
      line.addColorStop(0, "#168bff");
      line.addColorStop(0.5, "#ffffff");
      line.addColorStop(1, "#ff35c8");

      ctx.fillStyle = line;
      ctx.fillRect(150, 270, 700, 4);

      // PROFILE DRAWER
      function drawProfile(img, x, y, color, fallback) {
        const r = 150;

        ctx.save();

        ctx.shadowBlur = 30;
        ctx.shadowColor = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = 9;

        ctx.beginPath();
        ctx.arc(x, y, r + 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0;

        ctx.beginPath();
        ctx.arc(x, y, r - 4, 0, Math.PI * 2);
        ctx.clip();

        ctx.fillStyle = "#15182d";
        ctx.fillRect(x - r, y - r, r * 2, r * 2);

        if (img) {
          const size = Math.min(img.width, img.height);

          ctx.drawImage(
            img,
            (img.width - size) / 2,
            (img.height - size) / 2,
            size,
            size,
            x - r + 4,
            y - r + 4,
            (r - 4) * 2,
            (r - 4) * 2
          );
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 100px Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(fallback, x, y);
        }

        ctx.restore();
      }

      drawProfile(img1, 260, 455, "#168bff", "1");
      drawProfile(img2, 740, 455, "#ff35c8", "2");

      // CENTER HEART
      ctx.save();
      ctx.shadowBlur = 35;
      ctx.shadowColor = "#ff35c8";
      ctx.fillStyle = "#ff45c9";
      ctx.font = "bold 110px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("♥", 500, 490);
      ctx.restore();

      // NAME BOX
      function roundedBox(x, y, w, h, color) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 22);
        ctx.fillStyle = "#0b1227";
        ctx.fill();

        ctx.lineWidth = 3;
        ctx.strokeStyle = color;
        ctx.stroke();
      }

      roundedBox(55, 680, 420, 110, "#168bff");
      roundedBox(525, 680, 420, 110, "#ff35c8");

      function shortName(name) {
        name = String(name);
        return name.length > 19
          ? name.slice(0, 16) + "..."
          : name;
      }

      ctx.textAlign = "center";
      ctx.font = "bold 30px Arial";
      ctx.fillStyle = "#ffffff";

      ctx.fillText(shortName(name1), 265, 735);
      ctx.fillText(shortName(name2), 735, 735);

      ctx.font = "19px Arial";
      ctx.fillStyle = "#65baff";
      ctx.fillText("PARTNER 1", 265, 770);

      ctx.fillStyle = "#ff79d9";
      ctx.fillText("PARTNER 2", 735, 770);

      // PERCENTAGE
      ctx.save();
      ctx.shadowBlur = 25;
      ctx.shadowColor = "#ff35c8";
      ctx.font = "bold 95px Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(percent + "%", 500, 920);
      ctx.restore();

      ctx.font = "24px Arial";
      ctx.fillStyle = "#ff8cda";
      ctx.fillText("LOVE MATCH PERCENTAGE", 500, 965);

      // PROGRESS BAR
      ctx.beginPath();
      ctx.roundRect(175, 995, 650, 25, 13);
      ctx.fillStyle = "#29233f";
      ctx.fill();

      if (percent > 0) {
        const bar = ctx.createLinearGradient(175, 0, 825, 0);
        bar.addColorStop(0, "#168bff");
        bar.addColorStop(1, "#ff35c8");

        ctx.beginPath();
        ctx.roundRect(
          175,
          995,
          Math.max(25, 650 * percent / 100),
          25,
          13
        );
        ctx.fillStyle = bar;
        ctx.fill();
      }

      // STATUS
      roundedBox(100, 1040, 800, 55, "#ff35c8");

      ctx.font = "bold 29px Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(emoji + " " + status + " " + emoji, 500, 1078);

      // FOOTER
      ctx.font = "18px Arial";
      ctx.fillStyle = "#b8caff";
      ctx.fillText("MADE WITH SHIZU BOT • POWERED BY SUMON", 500, 1120);

      // PNG
      const buffer = canvas.toBuffer("image/png");

      tempFile = path.join(
        CACHE,
        `ship_${Date.now()}_${firstID}.png`
      );

      await fs.writeFile(tempFile, buffer);

      // REMOVE LOADING
      if (loadingID) {
        await new Promise(resolve => {
          api.unsendMessage(loadingID, () => resolve());
        });
        loadingID = null;
      }

      // SEND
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

            await fs.remove(tempFile).catch(() => {});

            if (err) {
              console.error("SHIP SEND ERROR:", err);
              await send("❌ ছবি পাঠানো যায়নি! Attachment error.");
              return resolve(null);
            }

            resolve(info);
          },
          messageID
        );
      });

    } catch (error) {
      console.error("SHIP ERROR:", error);

      if (tempFile) {
        await fs.remove(tempFile).catch(() => {});
      }

      if (loadingID) {
        api.unsendMessage(loadingID, () => {});
      }

      return send(
        "❌ Ship Card তৈরি করতে সমস্যা হয়েছে!\n" +
        (error.message || "Unknown error")
      );
    }
  }
};
