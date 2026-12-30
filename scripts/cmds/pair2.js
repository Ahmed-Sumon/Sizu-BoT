const axios = require("axios");
const Canvas = require("canvas");
const fs = require("fs-extra");
const path = require("path");

const CACHE = path.join(__dirname, "cache");
fs.ensureDirSync(CACHE);

function getGender(value) {
  if (value === 1) return "MALE";
  if (value === 2) return "FEMALE";

  const v = String(value || "").toLowerCase();

  if (["male", "boy", "m"].includes(v)) return "MALE";
  if (["female", "girl", "f"].includes(v)) return "FEMALE";

  return null;
}

async function getUser(api, usersData, id) {
  let saved = {};
  let info = {};

  try {
    saved = await usersData.get(String(id)) || {};
  } catch (_) {}

  try {
    if (api.getUserInfo) {
      const result = await api.getUserInfo(String(id));
      info = result?.[id] || {};
    }
  } catch (_) {}

  return {
    id: String(id),
    name: saved.name || info.name || "User",
    gender: getGender(saved.gender) || getGender(info.gender),
    avatar: saved.profileUrl || info.profileUrl || null
  };
}

async function getImage(url) {
  if (!url) return null;

  try {
    const res = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 15000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });

    return await Canvas.loadImage(Buffer.from(res.data));
  } catch (_) {
    return null;
  }
}

async function getAvatar(user, usersData) {
  try {
    if (typeof usersData.getAvatarUrl === "function") {
      const url = await usersData.getAvatarUrl(user.id);
      const img = await getImage(url);
      if (img) return img;
    }
  } catch (_) {}

  const img = await getImage(user.avatar);
  if (img) return img;

  return getImage(
    `https://graph.facebook.com/${user.id}/picture?width=720&height=720`
  );
}

// Draw clean heart
function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);

  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.bezierCurveTo(-100, -35, -55, -100, 0, -55);
  ctx.bezierCurveTo(55, -100, 100, -35, 0, 30);

  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 25;
  ctx.fill();

  ctx.restore();
}

function drawBackground(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, w, h);

  bg.addColorStop(0, "#10001f");
  bg.addColorStop(0.35, "#610044");
  bg.addColorStop(0.7, "#b00072");
  bg.addColorStop(1, "#160022");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft pink glow
  const glow = ctx.createRadialGradient(
    640, 500, 30,
    640, 500, 600
  );

  glow.addColorStop(0, "rgba(255,80,180,0.28)");
  glow.addColorStop(1, "rgba(255,80,180,0)");

  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Small stars without emojis
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;

    ctx.beginPath();
    ctx.arc(x, y, Math.random() * 2 + 1, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,220,245,0.65)";
    ctx.fill();
  }

  // Bottom waves
  ctx.fillStyle = "rgba(20,0,35,0.65)";
  ctx.beginPath();
  ctx.moveTo(0, 950);
  ctx.quadraticCurveTo(300, 850, 640, 970);
  ctx.quadraticCurveTo(950, 1050, 1280, 920);
  ctx.lineTo(1280, 1280);
  ctx.lineTo(0, 1280);
  ctx.fill();

  // Border
  ctx.strokeStyle = "#ff55b9";
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, w - 24, h - 24);
}

function drawAvatar(ctx, img, x, y, size, color) {
  ctx.save();

  const centerX = x + size / 2;
  const centerY = y + size / 2;

  // Outer glow
  ctx.beginPath();
  ctx.arc(centerX, centerY, size / 2 + 10, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 30;
  ctx.fill();

  ctx.shadowBlur = 0;

  // Clip circle
  ctx.beginPath();
  ctx.arc(centerX, centerY, size / 2, 0, Math.PI * 2);
  ctx.clip();

  if (img) {
    const scale = Math.max(size / img.width, size / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;

    ctx.drawImage(
      img,
      x + (size - dw) / 2,
      y + (size - dh) / 2,
      dw,
      dh
    );
  } else {
    ctx.fillStyle = "#32102e";
    ctx.fillRect(x, y, size, size);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 75px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", centerX, centerY);
  }

  ctx.restore();

  // White border
  ctx.beginPath();
  ctx.arc(centerX, centerY, size / 2 + 5, 0, Math.PI * 2);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.stroke();
}

function drawName(ctx, name, x, y, color) {
  ctx.save();

  ctx.fillStyle = "rgba(20,0,30,0.92)";
  ctx.beginPath();
  ctx.roundRect(x, y, 390, 75, 22);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  let size = 35;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  while (size > 18) {
    ctx.font = `bold ${size}px sans-serif`;

    if (ctx.measureText(name).width < 355) break;

    size -= 2;
  }

  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;

  ctx.fillText(name, x + 195, y + 38);

  ctx.restore();
}

module.exports = {
  config: {
    name: "pair2",
    version: "8.0.0",
    author: "Sumon",
    countDown: 5,
    role: 0,
    shortDescription: "Romantic random pair",
    category: "LOVE"
  },

  onStart: async function ({
    api,
    event,
    usersData,
    message
  }) {
    const { senderID, threadID, messageReply } = event;

    const output = path.join(
      CACHE,
      `pair2_${Date.now()}.png`
    );

    let loading;

    const send = text => {
      if (message?.reply) return message.reply(text);
      return api.sendMessage(text, threadID, event.messageID);
    };

    try {
      loading = await api.sendMessage(
        "Finding Your Perfect Partner...",
        threadID
      );

      const sender = await getUser(api, usersData, senderID);

      const mentions = Object.keys(event.mentions || {});
      const targetID = mentions[0] || messageReply?.senderID;

      let partner;

      if (targetID) {
        if (String(targetID) === String(senderID)) {
          throw new Error("You cannot pair yourself!");
        }

        partner = await getUser(api, usersData, targetID);

        if (
          sender.gender &&
          partner.gender &&
          sender.gender === partner.gender
        ) {
          throw new Error("Opposite gender partner required!");
        }
      } else {
        const thread = await api.getThreadInfo(threadID);

        if (!sender.gender) {
          throw new Error("Your gender information is unavailable!");
        }

        const opposite =
          sender.gender === "MALE" ? "FEMALE" : "MALE";

        const ids = (thread.participantIDs || []).filter(
          id => String(id) !== String(senderID)
        );

        const members = await Promise.all(
          ids.map(async id => {
            try {
              return await getUser(api, usersData, id);
            } catch (_) {
              return null;
            }
          })
        );

        const candidates = members.filter(
          u => u && u.gender === opposite
        );

        if (!candidates.length) {
          throw new Error("No opposite gender partner found!");
        }

        partner = candidates[
          Math.floor(Math.random() * candidates.length)
        ];
      }

      const name1 = String(sender.name).slice(0, 30);
      const name2 = String(partner.name).slice(0, 30);

      const [avatar1, avatar2] = await Promise.all([
        getAvatar(sender, usersData),
        getAvatar(partner, usersData)
      ]);

      // Canvas
      const W = 1280;
      const H = 1280;

      const canvas = Canvas.createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      drawBackground(ctx, W, H);

      // Header
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#ff1493";
      ctx.shadowBlur = 25;
      ctx.font = "bold 85px sans-serif";
      ctx.fillText("PERFECT PAIR", 640, 130);

      ctx.shadowBlur = 0;
      ctx.font = "32px sans-serif";
      ctx.fillStyle = "#ffd6ed";
      ctx.fillText("TWO HEARTS • ONE STORY", 640, 200);

      // Smaller profile pictures
      drawAvatar(
        ctx, avatar1,
        145, 380, 290,
        "#ff69b4"
      );

      drawAvatar(
        ctx, avatar2,
        845, 380, 290,
        "#ff69b4"
      );

      // Central heart mark
      drawHeart(ctx, 640, 535, 125, "#ff2995");

      // Heart highlight
      drawHeart(ctx, 640, 535, 55, "#ffb6dc");

      // Names
      drawName(ctx, name1, 75, 745, "#ff62c1");
      drawName(ctx, name2, 815, 745, "#ff62c1");

      // Center separator
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(640, 900);
      ctx.lineTo(640, 970);
      ctx.stroke();

      // Footer
      ctx.textAlign = "center";

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 42px sans-serif";
      ctx.fillText("TOGETHER FOREVER", 640, 1035);

      ctx.fillStyle = "#ffc1e3";
      ctx.font = "26px sans-serif";
      ctx.fillText("MADE WITH LOVE", 640, 1100);

      // Decorative bottom heart
      drawHeart(ctx, 640, 1170, 55, "#ff2995");

      // Generate PNG
      await fs.writeFile(
        output,
        canvas.toBuffer("image/png")
      );

      const percentage = Math.floor(Math.random() * 31) + 70;

      const result =
        percentage >= 90 ? "Perfect Couple" :
        percentage >= 80 ? "Amazing Match" :
        "Cute Couple";

      const body =
`💗 PERFECT PAIR

👤 ${name1}
❤️
👤 ${name2}

━━━━━━━━━━━━━━
Love Percentage: ${percentage}%
Result: ${result}
━━━━━━━━━━━━━━

Made With Love`;

      if (loading?.messageID) {
        try {
          await api.unsendMessage(loading.messageID);
        } catch (_) {}
      }

      return api.sendMessage(
        {
          body,
          mentions: [
            { tag: sender.name, id: String(senderID) },
            { tag: partner.name, id: String(partner.id) }
          ],
          attachment: fs.createReadStream(output)
        },
        threadID,
        () => fs.remove(output).catch(() => {}),
        event.messageID
      );

    } catch (err) {
      console.error("PAIR2 ERROR:", err);

      if (loading?.messageID) {
        try {
          await api.unsendMessage(loading.messageID);
        } catch (_) {}
      }

      await fs.remove(output).catch(() => {});

      return send(`Pair2 Error: ${err.message}`);
    }
  }
};
