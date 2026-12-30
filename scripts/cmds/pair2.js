const axios = require("axios");
const { createCanvas, loadImage } = require("canvas");
const fs = require("fs-extra");
const path = require("path");

const CACHE = path.join(__dirname, "cache");
fs.ensureDirSync(CACHE);

const WIDTH = 1200;
const HEIGHT = 700;
const BATCH_SIZE = 20;
const API_TIMEOUT = 8000;
const IMAGE_TIMEOUT = 10000;

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

function random(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = random(0, i);
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function timeout(promise, ms) {
  return Promise.race([
    promise,
    sleep(ms).then(() => null)
  ]).catch(() => null);
}

function normGender(value) {
  if (value === 1 || value === "1") return "MALE";
  if (value === 2 || value === "2") return "FEMALE";

  const gender = String(value || "").trim().toLowerCase();

  if (["male", "boy", "m", "man"].includes(gender)) {
    return "MALE";
  }

  if (["female", "girl", "f", "woman"].includes(gender)) {
    return "FEMALE";
  }

  return null;
}

function oppositeGender(gender) {
  return gender === "MALE" ? "FEMALE" :
    gender === "FEMALE" ? "MALE" : null;
}

function getUserInfo(api, id) {
  return timeout(
    new Promise(resolve => {
      try {
        api.getUserInfo(id, (err, info) => {
          if (err || !info) return resolve(null);
          resolve(info[id] || info);
        });
      } catch {
        resolve(null);
      }
    }),
    API_TIMEOUT
  );
}

async function getUser(api, usersData, id) {
  let saved = null;

  try {
    saved = await usersData.get(id);
  } catch {}

  const info = await getUserInfo(api, id);

  return {
    id,
    name:
      info?.name ||
      saved?.name ||
      saved?.firstName ||
      "Unknown",
    gender: normGender(
      info?.gender ?? saved?.gender
    ),
    avatar:
      info?.thumbSrc ||
      info?.profileUrl ||
      info?.photoUrl ||
      info?.picture?.data?.url ||
      info?.url ||
      saved?.avatar ||
      saved?.profileUrl ||
      null
  };
}

async function getAvatar(usersData, user) {
  if (!user?.avatar) return null;

  try {
    const response = await axios.get(user.avatar, {
      responseType: "arraybuffer",
      timeout: IMAGE_TIMEOUT,
      maxRedirects: 5,
      headers: {
        "User-Agent": "Mozilla/5.0"
      }
    });

    return await loadImage(Buffer.from(response.data));
  } catch {
    return null;
  }
}

// সব গ্রুপ মেম্বার পরীক্ষা
async function findPartner(api, usersData, threadInfo, senderID) {
  const allMembers = [
    ...new Set(
      (threadInfo.participantIDs || [])
        .filter(id => String(id) !== String(senderID))
    )
  ];

  if (!allMembers.length) {
    throw new Error("NO_MATCH_FOUND");
  }

  const sender = await getUser(api, usersData, senderID);

  if (!sender.gender) {
    throw new Error("YOUR_GENDER_NOT_FOUND");
  }

  const targetGender = oppositeGender(sender.gender);
  const candidates = [];

  const total = allMembers.length;
  let checked = 0;

  // ২০ জন করে ব্যাচ, কিন্তু সব মেম্বার পরীক্ষা হবে
  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = allMembers.slice(i, i + BATCH_SIZE);

    const results = await Promise.all(
      batch.map(id =>
        getUser(api, usersData, id).catch(() => null)
      )
    );

    for (const user of results) {
      checked++;

      if (user && user.gender === targetGender) {
        candidates.push(user);
      }
    }
  }

  if (!candidates.length) {
    throw new Error("NO_MATCH_FOUND");
  }

  const partner =
    candidates[random(0, candidates.length - 1)];

  return {
    sender,
    partner,
    totalMembers: total,
    checkedMembers: checked,
    availableMatches: candidates.length
  };
}

function drawHeart(ctx, x, y, size, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();

  ctx.moveTo(x, y + size / 2);
  ctx.bezierCurveTo(
    x - size, y - size / 2,
    x - size, y - size,
    x, y - size / 3
  );
  ctx.bezierCurveTo(
    x + size, y - size,
    x + size, y - size / 2,
    x, y + size / 2
  );

  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, x, y, radius) {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();

  for (let i = 0; i < 10; i++) {
    const angle = Math.PI * i / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.4;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;

    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }

  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAvatar(ctx, image, x, y, size) {
  ctx.save();

  ctx.shadowColor = "rgba(255, 40, 130, 0.4)";
  ctx.shadowBlur = 25;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, size / 2 + 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x, y, size / 2, 0, Math.PI * 2);
  ctx.clip();

  if (image) {
    const scale = Math.max(
      size / image.width,
      size / image.height
    );

    const w = image.width * scale;
    const h = image.height * scale;

    ctx.drawImage(
      image,
      x - w / 2,
      y - h / 2,
      w,
      h
    );
  } else {
    ctx.fillStyle = "#e879aa";
    ctx.fillRect(
      x - size / 2,
      y - size / 2,
      size,
      size
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 65px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", x, y);
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(x, y, size / 2 + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawName(ctx, name, x, y) {
  let text = String(name || "Unknown");

  ctx.save();
  ctx.font = "bold 34px Arial";

  while (ctx.measureText(text).width > 390 && text.length > 8) {
    text = text.slice(0, -2) + "...";
  }

  ctx.fillStyle = "#9b2459";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

async function createPairImage(user1, user2, usersData, filePath) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(
    0, 0, WIDTH, HEIGHT
  );

  gradient.addColorStop(0, "#ffe0ed");
  gradient.addColorStop(0.5, "#fff0f6");
  gradient.addColorStop(1, "#ffd4e8");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (let i = 0; i < 25; i++) {
    drawHeart(
      ctx,
      random(30, WIDTH - 30),
      random(30, HEIGHT - 30),
      random(10, 22),
      "#ff75a9",
      0.35
    );
  }

  for (let i = 0; i < 40; i++) {
    drawStar(
      ctx,
      random(20, WIDTH - 20),
      random(20, HEIGHT - 20),
      random(5, 11)
    );
  }

  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.beginPath();
  ctx.roundRect(65, 55, WIDTH - 130, HEIGHT - 110, 45);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#e44d88";
  ctx.font = "bold 65px Arial";
  ctx.fillText("PERFECT MATCH", WIDTH / 2, 145);

  ctx.fillStyle = "#bd6a91";
  ctx.font = "25px Arial";
  ctx.fillText(
    "Two hearts • One beautiful story",
    WIDTH / 2,
    190
  );

  const [image1, image2] = await Promise.all([
    getAvatar(usersData, user1),
    getAvatar(usersData, user2)
  ]);

  drawAvatar(ctx, image1, 350, 365, 245);
  drawAvatar(ctx, image2, 850, 365, 245);

  drawHeart(ctx, WIDTH / 2, 365, 55, "#ff4385");

  drawName(ctx, user1.name, 350, 535);
  drawName(ctx, user2.name, 850, 535);

  ctx.fillStyle = "#e44d88";
  ctx.font = "bold 27px Arial";
  ctx.fillText(
    "MADE FOR EACH OTHER",
    WIDTH / 2,
    615
  );

  await fs.writeFile(filePath, canvas.toBuffer("image/png"));

  return filePath;
}

module.exports = {
  config: {
    name: "pair2",
    aliases: ["couple2", "love2"],
    version: "11.0.0",
    author: "Sumon",
    countDown: 10,
    role: 0,
    shortDescription: "Find your perfect partner",
    longDescription: "Find a random partner from all group members.",
    category: "fun",
    guide: "{pn} [mention/reply]"
  },

  onStart: async function ({
    api,
    event,
    message,
    usersData
  }) {
    let filePath = null;
    let loadingID = null;

    try {
      const loading = await message.reply(
        "💗 ғɪɴᴅɪɴɢ ʏᴏᴜʀ ᴘᴇʀғᴇᴄᴛ ᴘᴀɪʀ...\n" +
        "🔍 ᴄʜᴇᴄᴋɪɴɢ ɢʀᴏᴜᴘ ᴍᴇᴍʙᴇʀs...\n" +
        "✨ ᴘʟᴇᴀsᴇ ᴡᴀɪᴛ!"
      );

      loadingID = loading?.messageID;

      const senderID = event.senderID;
      const threadID = event.threadID;

      const mentions = event.mentions || {};
      const mentionIDs = Object.keys(mentions);

      const replyID =
        event.messageReply?.senderID || null;

      const targetID =
        mentionIDs.find(id => String(id) !== String(senderID)) ||
        (replyID && String(replyID) !== String(senderID)
          ? replyID
          : null);

      let user1;
      let user2;
      let checkedMembers = 0;
      let totalMembers = 0;

      if (targetID) {
        [user1, user2] = await Promise.all([
          getUser(api, usersData, senderID),
          getUser(api, usersData, targetID)
        ]);

        if (!user2) {
          throw new Error("USER_NOT_FOUND");
        }
      } else {
        const threadInfo = await timeout(
          new Promise(resolve => {
            api.getThreadInfo(threadID, (err, info) => {
              if (err || !info) return resolve(null);
              resolve(info);
            });
          }),
          API_TIMEOUT
        );

        if (!threadInfo?.participantIDs) {
          throw new Error("GROUP_INFO_FAILED");
        }

        const result = await findPartner(
          api,
          usersData,
          threadInfo,
          senderID
        );

        user1 = result.sender;
        user2 = result.partner;
        checkedMembers = result.checkedMembers;
        totalMembers = result.totalMembers;
      }

      const percentage = random(70, 100);

      filePath = path.join(
        CACHE,
        `pair2_${Date.now()}_${senderID}.png`
      );

      await createPairImage(
        user1,
        user2,
        usersData,
        filePath
      );

      await message.reply({
        body:
          `💗 ᴘᴇʀғᴇᴄᴛ ᴘᴀɪʀ ᴅᴇᴛᴇᴄᴛᴇᴅ! 💗\n\n` +
          `👤 ${user1.name}\n` +
          `💕 ${user2.name}\n\n` +
          `💘 ᴍᴀᴛᴄʜ ᴘᴇʀᴄᴇɴᴛᴀɢᴇ: ${percentage}%\n` +
          (
            totalMembers
              ? `🔍 ɢʀᴏᴜᴘ ᴍᴇᴍʙᴇʀs ᴄʜᴇᴄᴋᴇᴅ: ${checkedMembers}/${totalMembers}\n`
              : ""
          ) +
          `✨ ᴍᴀʏ ʏᴏᴜʀ sᴛᴏʀʏ ʙᴇ ʙᴇᴀᴜᴛɪғᴜʟ!`,
        attachment: fs.createReadStream(filePath)
      });

    } catch (error) {
      const errors = {
        YOUR_GENDER_NOT_FOUND:
          "❌ তোমার Gender তথ্য পাওয়া যায়নি।",
        NO_MATCH_FOUND:
          "💔 উপযুক্ত Gender-এর কোনো মেম্বারের তথ্য পাওয়া যায়নি।",
        USER_NOT_FOUND:
          "❌ মেম্বারের তথ্য পাওয়া যায়নি।",
        GROUP_INFO_FAILED:
          "❌ গ্রুপের মেম্বার লোড করা যায়নি। আবার চেষ্টা করো।"
      };

      await message.reply(
        errors[error.message] ||
        "❌ Pair command failed. Please try again."
      );

    } finally {
      if (loadingID) {
        api.unsendMessage(loadingID, () => {});
      }

      if (filePath) {
        await fs.remove(filePath).catch(() => {});
      }
    }
  }
};
