const axios = require("axios");
const { createCanvas, loadImage } = require("canvas");
const fs = require("fs-extra");
const path = require("path");

const API = "https://diablo-moodswings-api.onrender.com";
const CACHE = path.join(__dirname, "cache");

fs.ensureDirSync(CACHE);

function normGender(value) {
  if (value === undefined || value === null) return null;

  const gender = String(value).trim().toLowerCase();

  if (["female", "girl", "woman", "f", "1"].includes(gender)) {
    return "FEMALE";
  }

  if (["male", "boy", "man", "m", "2"].includes(gender)) {
    return "MALE";
  }

  return null;
}

async function getGender(api, usersData, user) {
  const uid = String(user.id || user.userID || user.userId || "");
  if (!uid) return null;

  try {
    const data = await usersData.get(uid);
    const gender = normGender(data?.gender || user.gender || user.sex);
    if (gender) return gender;
  } catch (_) {}

  try {
    const result = await api.getUserInfo(uid);
    const info = result?.[uid] || result || {};
    return normGender(info.gender || info.sex);
  } catch (_) {}

  return null;
}

async function fetchImageFromUrl(url) {
  if (!url) return null;

  try {
    const res = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 10000,
      headers: {
        "User-Agent": "Mozilla/5.0"
      },
      maxRedirects: 5
    });

    if (!res.data || res.data.length < 100) return null;

    return await loadImage(Buffer.from(res.data));
  } catch (_) {
    return null;
  }
}

async function loadAvatar(uid, usersData) {
  try {
    if (typeof usersData.getAvatarUrl === "function") {
      const url = await usersData.getAvatarUrl(String(uid));
      const img = await fetchImageFromUrl(url);
      if (img) return img;
    }
  } catch (_) {}

  try {
    const data = await usersData.get(String(uid));
    const url = data?.avatarUrl || data?.profilePic || data?.photoUrl;
    const img = await fetchImageFromUrl(url);
    if (img) return img;
  } catch (_) {}

  return fetchImageFromUrl(
    `https://graph.facebook.com/${encodeURIComponent(uid)}/picture?width=720&height=720`
  );
}

async function loadBackground(styleUrl) {
  try {
    const res = await axios.get(styleUrl, {
      timeout: 8000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });

    if (res.data?.image) {
      return await fetchImageFromUrl(res.data.image);
    }
  } catch (_) {}

  return null;
}

function drawCircularAvatar(ctx, img, x, y, size) {
  ctx.save();

  ctx.beginPath();
  ctx.arc(
    x + size / 2,
    y + size / 2,
    size / 2,
    0,
    Math.PI * 2
  );
  ctx.closePath();
  ctx.clip();

  if (img) {
    const scale = Math.max(
      size / img.width,
      size / img.height
    );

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
    ctx.fillStyle = "#2a3248";
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.floor(size * 0.4)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", x + size / 2, y + size / 2);
  }

  ctx.restore();
}

module.exports = {
  config: {
    name: "pair",
    version: "2.1",
    author: "Sumon",
    countDown: 5,
    role: 0,
    category: "love",
    shortDescription: "Find your perfect match",
    guide: {
      en: "{pn} | Reply to someone | Mention someone"
    }
  },

  onStart: async function ({
    api,
    event,
    message,
    usersData
  }) {
    const pathOutput = path.join(
      CACHE,
      `pair_${Date.now()}.png`
    );

    const sendMsg = (txt) => {
      if (message?.reply) return message.reply(txt);
      return api.sendMessage(txt, event.threadID, event.messageID);
    };

    try {
      const senderID = String(event.senderID);
      const senderData = await usersData.get(senderID);
      const senderName = senderData?.name || "User";

      const threadData = await api.getThreadInfo(event.threadID);
      let users = threadData?.userInfo || [];

      let matchId = null;
      let matchName = "Partner";
      let myGender = null;

      // Mention অথবা reply target
      const mentionIDs = Object.keys(event.mentions || {});

      if (mentionIDs.length) {
        matchId = String(mentionIDs[0]);
      } else if (event.messageReply?.senderID) {
        matchId = String(event.messageReply.senderID);
      }

      if (matchId) {
        if (matchId === senderID) {
          return sendMsg("❌ | নিজের সাথে pair করা যাবে না!");
        }

        const targetData = await usersData.get(matchId);
        const targetInfo = users.find(
          u => String(u.id || u.userID) === matchId
        );

        matchName =
          targetData?.name ||
          targetInfo?.name ||
          "Partner";
      } else {
        myGender = await getGender(
          api,
          usersData,
          {
            id: senderID,
            gender: senderData?.gender
          }
        );

        if (!myGender) {
          return sendMsg(
            "❌ | তোমার gender information পাওয়া যায়নি। কাউকে mention অথবা reply করে pair করো।"
          );
        }

        const candidates = [];

        for (const user of users) {
          const uid = String(user.id || user.userID || user.userId || "");

          if (!uid || uid === senderID) continue;

          const gender = await getGender(api, usersData, user);

          if (gender && gender !== myGender) {
            candidates.push(user);
          }
        }

        if (!candidates.length) {
          return sendMsg(
            "❌ | No suitable match found in the group."
          );
        }

        const selectedMatch =
          candidates[Math.floor(Math.random() * candidates.length)];

        matchId = String(
          selectedMatch.id ||
          selectedMatch.userID ||
          selectedMatch.userId
        );

        matchName = selectedMatch.name || "Partner";
      }

      if (!matchId) {
        return sendMsg("❌ | Could not determine partner ID.");
      }

      const [bgImg, senderImg, partnerImg] = await Promise.all([
        loadBackground(`${API}/api/pair/background?style=1`),
        loadAvatar(senderID, usersData),
        loadAvatar(matchId, usersData)
      ]);

      const width = bgImg ? bgImg.width : 720;
      const height = bgImg ? bgImg.height : 720;

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, width, height);
      } else {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, "#1a1b2e");
        grad.addColorStop(1, "#2d1b4e");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      const headSize = 140;
      const girlX = 190;
      const girlY = 240;
      const boyX = 540;
      const boyY = 200;

      if (myGender === "FEMALE") {
        drawCircularAvatar(ctx, senderImg, girlX, girlY, headSize);
        drawCircularAvatar(ctx, partnerImg, boyX, boyY, headSize);
      } else {
        drawCircularAvatar(ctx, partnerImg, girlX, girlY, headSize);
        drawCircularAvatar(ctx, senderImg, boyX, boyY, headSize);
      }

      fs.writeFileSync(pathOutput, canvas.toBuffer("image/png"));

      const percentage = Math.floor(Math.random() * 31) + 70;

      const successMsg =
        `"𝐀 𝐩𝐞𝐫𝐟𝐞𝐜𝐭 𝐦𝐚𝐭𝐜𝐡 𝐦𝐚𝐝𝐞 𝐢𝐧 𝐡𝐞𝐚𝐯𝐞𝐧."\n\n` +
        `💖 𝐋𝐨𝐯𝐞 𝐏𝐞𝐫𝐜𝐞𝐧𝐭𝐚𝐠𝐞: ${percentage}%\n\n` +
        `👤 ${senderName} ✦ ${matchName}`;

      const replyObj = {
        body: successMsg,
        mentions: [
          { tag: senderName, id: senderID },
          { tag: matchName, id: matchId }
        ],
        attachment: fs.createReadStream(pathOutput)
      };

      if (message?.reply) {
        await message.reply(replyObj);

        setTimeout(() => {
          fs.remove(pathOutput).catch(() => {});
        }, 15000);

        return;
      }

      return api.sendMessage(
        replyObj,
        event.threadID,
        () => fs.remove(pathOutput).catch(() => {}),
        event.messageID
      );

    } catch (err) {
      console.error("[PAIR ERROR]", err);

      fs.remove(pathOutput).catch(() => {});

      return sendMsg(
        `❌ | An error occurred: ${err.message}`
      );
    }
  }
};
