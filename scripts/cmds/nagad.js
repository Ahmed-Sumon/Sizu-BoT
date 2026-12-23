const fs = require("fs-extra");
const axios = require("axios");
const { loadImage, createCanvas } = require("canvas");

const TEMPLATE = "https://i.ibb.co/6RCTpxWc/nagad-template.jpg";

module.exports = {
  config: {
    name: "nagad",
    version: "1.0.0",
    author: "EryXenX",
    countDown: 5,
    role: 0,
    shortDescription: "Fake Nagad send money screenshot",
    longDescription: "Nagad Send Money Successful screenshot with amount and number.",
    category: "fun",
    guide: {
      en: "{pn} amount - Number\nExample: {pn} 5000 - 01812345678"
    }
  },

  onStart: async function ({ event, args, message }) {
    const outPath = __dirname + "/cache/nagad_" + Date.now() + ".jpg";
    if (!args || !args.length) {
      return message.reply(
        "Usage:\n/nagad amount - Number\nExample\n/nagad 5000 - 01812345678"
      );
    }
    try {
      const parts = (args || []).join(" ").split("-");
      let amount = parseFloat((parts[0] || "").replace(/[^\d.]/g, "")) || 5000;
      let number = (parts[1] || "").replace(/\D/g, "") || null;
      if (!number) {
        const op = ["3", "4", "5", "6", "7", "8", "9"][Math.floor(Math.random() * 7)];
        number = "01" + op + String(Math.floor(10000000 + Math.random() * 90000000));
      }
      const img = await makeNagadImage({ amount, number });
      await fs.ensureDir(__dirname + "/cache");
      fs.writeFileSync(outPath, img);
      await message.reply({
        attachment: fs.createReadStream(outPath)
      });
    } catch (err) {
      console.error(err);
      message.reply("❌ Something went wrong!");
    } finally {
      setTimeout(() => {
        try { fs.unlinkSync(outPath); } catch (_) {}
      }, 60000).unref?.();
    }
  },

  makeNagadImage
};

function drawStatusBar(ctx, width) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
  let h = now.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const time = h + ":" + String(now.getMinutes()).padStart(2, "0") + " " + ampm;
  const speed = (Math.random() * 9 + 0.5).toFixed(1) + "KB/s";
  ctx.fillStyle = "#1c1e21";
  ctx.font = "bold 24px Arial";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(time + " | " + speed + " ➤", 28, 27);

  const battery = 15 + Math.floor(Math.random() * 81);
  ctx.font = "bold 22px Arial";
  ctx.textAlign = "right";
  ctx.fillText(battery + "%", width - 24, 27);
  const pctW = ctx.measureText(battery + "%").width;
  const bx = width - 24 - pctW - 56, by = 16;
  ctx.strokeStyle = "#1c1e21";
  ctx.lineWidth = 2;
  rr(ctx, bx, by, 44, 22, 5);
  ctx.stroke();
  ctx.fillStyle = battery <= 20 ? "#e41e3f" : "#1c1e21";
  ctx.fillRect(bx + 3, by + 3, 38 * battery / 100, 16);
  ctx.fillStyle = "#1c1e21";
  ctx.fillRect(bx + 46, by + 6, 4, 10);
  ctx.strokeStyle = "#1c1e21";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  [20, 14, 8].forEach((r) => {
    ctx.beginPath();
    ctx.arc(bx - 74, 34, r, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  });
  ctx.fillStyle = "#1c1e21";
  ctx.beginPath();
  ctx.arc(bx - 74, 34, 3.2, 0, Math.PI * 2);
  ctx.fill();
  const sx = bx - 46;
  ctx.fillStyle = "#1c1e21";
  for (let i = 0; i < 4; i++) {
    const bh = 6 + i * 5;
    ctx.fillRect(sx + i * 11, 38 - bh, 7, bh);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawAvatar(ctx, img, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

async function loadTemplate() {
  const cachePath = __dirname + "/cache/nagad_template.jpg";
  try {
    if (fs.existsSync(cachePath)) return await loadImage(cachePath);
  } catch (_) {}
  const res = await axios.get(TEMPLATE, {
    responseType: "arraybuffer",
    timeout: 20000
  });
  const buf = Buffer.from(res.data);
  try {
    await fs.ensureDir(__dirname + "/cache");
    fs.writeFileSync(cachePath, buf);
  } catch (_) {}
  return await loadImage(buf);
}

function money(n) {
  return "৳" + n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

async function makeNagadImage({ amount, number, avatar }) {
  const tpl = await loadTemplate();
  const canvas = createCanvas(tpl.width, tpl.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(tpl, 0, 0);
  drawStatusBar(ctx, tpl.width);

  if (avatar) drawAvatar(ctx, avatar, 102, 474, 40);

  const charge = amount >= 1000 ? 5 : 5;
  const total = amount + charge;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let txn = "";
  for (let i = 0; i < 8; i++) txn += chars[Math.floor(Math.random() * chars.length)];
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let h = now.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const timeStr =
    String(now.getDate()).padStart(2, "0") + " " + months[now.getMonth()] + " " +
    now.getFullYear() + ", " + String(h).padStart(2, "0") + ":" +
    String(now.getMinutes()).padStart(2, "0") + " " + ampm;

  ctx.fillStyle = "#8a8378";
  ctx.font = "30px Arial";
  ctx.textAlign = "left";
  ctx.fillText(number.slice(0, 5) + "-" + number.slice(5), 172, 486);

  ctx.fillStyle = "#1c1e21";
  ctx.font = "bold 30px Arial";
  ctx.textAlign = "right";
  ctx.fillText(money(amount), 655, 612);
  ctx.fillText(money(charge), 655, 728);
  ctx.fillText(txn, 590, 834);
  ctx.font = "bold 28px Arial";
  ctx.fillText(timeStr, 655, 922);
  ctx.font = "bold 30px Arial";
  ctx.fillText(money(total), 632, 1052);
  ctx.textAlign = "left";

  return canvas.toBuffer("image/jpeg", { quality: 0.92 });
}
