const axios = require("axios");
const { createCanvas, loadImage } = require("canvas");
const fs = require("fs-extra");
const path = require("path");

const API = "https://diablo-moodswings-api.onrender.com";
const CACHE = path.join(__dirname, "cache");

// Cache settings
const BG_TTL = 30 * 60 * 1000;
const AVATAR_TTL = 10 * 60 * 1000;
const REQUEST_TIMEOUT = 3500;

fs.ensureDirSync(CACHE);

// Fast HTTP client
const http = axios.create({
  timeout: REQUEST_TIMEOUT,
  headers: {
    "User-Agent": "Mozilla/5.0"
  },
  maxRedirects: 2
});

// Memory caches
const backgroundCache = {
  image: null,
  time: 0,
  promise: null
};

const avatarCache = new Map();
const userCache = new Map();

// Gender normalization
function normGender(value) {
  if (value == null) return null;

  const gender = String(value).trim().toLowerCase();

  if (["female", "girl", "woman", "f", "1"].includes(gender))
    return "FEMALE";

  if (["male", "boy", "man", "m", "2"].includes(gender))
    return "MALE";

  return null;
}

// Cached user data
async function getUserData(usersData, uid) {
  uid = String(uid);

  if (userCache.has(uid)) {
    return userCache.get(uid);
  }

  const promise = Promise.resolve()
    .then(() => usersData.get(uid))
    .catch(() => null);

  userCache.set(uid, promise);

  const result = await promise;

  if (result) {
    userCache.set(uid, result);

    setTimeout(() => {
      if (userCache.get(uid) === result) {
        userCache.delete(uid);
      }
    }, 60000);
  } else {
    userCache.delete(uid);
  }

  return result;
}

// Download image
async function fetchImageFromUrl(url) {
  if (!url) return null;

  try {
    const res = await http.get(url, {
      responseType: "arraybuffer"
    });

    if (!res.data || res.data.length < 100) {
      return null;
    }

    return await loadImage(Buffer.from(res.data));
  } catch (_) {
    return null;
  }
}

// Optimized avatar loader
async function loadAvatar(uid, usersData, existingData = null) {
  uid = String(uid);

  const cached = avatarCache.get(uid);

  if (cached && Date.now() - cached.time < AVATAR_TTL) {
    return cached.image;
  }

  // Prevent duplicate downloads
  if (cached?.promise) {
    return cached.promise;
  }

  const promise = (async () => {
    let img = null;
    let data = existingData;

    try {
      if (typeof usersData.getAvatarUrl === "function") {
        const url = await usersData.getAvatarUrl(uid);
        img = await fetchImageFromUrl(url);
      }
    } catch (_) {}

    if (!img) {
      if (!data) {
        data = await getUserData(usersData, uid);
      }

      const url =
        data?.avatarUrl ||
        data?.profilePic ||
        data?.photoUrl;

      if (url) {
        img = await fetchImageFromUrl(url);
      }
    }

    if (!img) {
      img = await fetchImageFromUrl(
        `https://graph.facebook.com/${encodeURIComponent(uid)}/picture?width=720&height=720`
      );
    }

    if (img) {
      avatarCache.set(uid, {
        image: img,
        time: Date.now()
      });
    } else {
      avatarCache.delete(uid);
    }

    return img;
  })();

  avatarCache.set(uid, {
    promise,
    time: Date.now()
  });

  return promise;
}

// Optimized background loader
async function loadBackground() {
  const now = Date.now();

  if (
    backgroundCache.image &&
    now - backgroundCache.time < BG_TTL
  ) {
    return backgroundCache.image;
  }

  if (backgroundCache.promise) {
    return backgroundCache.promise;
  }

  const promise = (async () => {
    try {
      const res = await http.get(
        `${API}/api/pair/background?style=1`
      );

      if (res.data?.image) {
        const img = await fetchImageFromUrl(res.data.image);

        if (img) {
          backgroundCache.image = img;
          backgroundCache.time = Date.now();
          return img;
        }
      }
    } catch (_) {}

    return backgroundCache.image || null;
  })();

  backgroundCache.promise = promise;

  try {
    return await promise;
  } finally {
    backgroundCache.promise = null;
  }
}

// Circular avatar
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

// Main command
module.exports = {
  config: {
    name: "pair",
    version: "3.1.0",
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
    const output = path.join(
      CACHE,
      `pair_${Date.now()}_${Math.random().toString(36).slice(2)}.png`
    );

    const sendMsg = txt => {
      if (message?.reply) return message.reply(txt);

      return api.sendMessage(
        txt,
        event.threadID,
        event.messageID
      );
    };

    try {
      const senderID = String(event.senderID);

      // Get sender information
      const senderData = await getUserData(
        usersData,
        senderID
      );

      const senderName = senderData?.name || "User";

      let matchId = null;
      let matchName = "Partner";
      let myGender = null;
      let targetData = null;

      // Mention / Reply matching
      const mentionIDs = Object.keys(event.mentions || {});

      if (mentionIDs.length) {
        matchId = String(mentionIDs[0]);
      } else if (event.messageReply?.senderID) {
        matchId = String(event.messageReply.senderID);
      }

      // Random matching
      if (!matchId) {
        const threadData = await api.getThreadInfo(
          event.threadID
        );

        const users = threadData?.userInfo || [];

        myGender = normGender(senderData?.gender);

        if (!myGender) {
          return sendMsg(
            "❌ | Gender information not found. Mention or reply to someone."
          );
        }

        const candidates = users.filter(user => {
          const uid = String(
            user.id ||
            user.userID ||
            user.userId ||
            ""
          );

          const gender = normGender(
            user.gender || user.sex
          );

          return (
            uid &&
            uid !== senderID &&
            gender &&
            gender !== myGender
          );
        });

        if (!candidates.length) {
          return sendMsg(
            "❌ | No suitable match found. Try mentioning someone."
          );
        }

        const selected =
          candidates[
            Math.floor(Math.random() * candidates.length)
          ];

        matchId = String(
          selected.id ||
          selected.userID ||
          selected.userId
        );

        matchName = selected.name || "Partner";
      } else {
        if (matchId === senderID) {
          return sendMsg(
            "❌ | নিজের সাথে pair করা যাবে না!"
          );
        }

        targetData = await getUserData(
          usersData,
          matchId
        );

        matchName = targetData?.name || "Partner";
      }

      // Load all images simultaneously
      const [bgImg, senderImg, partnerImg] =
        await Promise.all([
          loadBackground(),

          loadAvatar(
            senderID,
            usersData,
            senderData
          ),

          loadAvatar(
            matchId,
            usersData,
            targetData
          )
        ]);

      // Canvas
      const width = bgImg ? bgImg.width : 720;
      const height = bgImg ? bgImg.height : 720;

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      // Background
      if (bgImg) {
        ctx.drawImage(
          bgImg,
          0,
          0,
          width,
          height
        );
      } else {
        const grad = ctx.createLinearGradient(
          0,
          0,
          width,
          height
        );

        grad.addColorStop(0, "#1a1b2e");
        grad.addColorStop(1, "#2d1b4e");

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Original avatar positions
      const headSize = 140;
      const girlX = 190;
      const girlY = 240;
      const boyX = 540;
      const boyY = 200;

      if (myGender === "FEMALE") {
        drawCircularAvatar(
          ctx,
          senderImg,
          girlX,
          girlY,
          headSize
        );

        drawCircularAvatar(
          ctx,
          partnerImg,
          boyX,
          boyY,
          headSize
        );
      } else {
        drawCircularAvatar(
          ctx,
          partnerImg,
          girlX,
          girlY,
          headSize
        );

        drawCircularAvatar(
          ctx,
          senderImg,
          boyX,
          boyY,
          headSize
        );
      }

      // Save PNG
      fs.writeFileSync(
        output,
        canvas.toBuffer("image/png")
      );

      const percentage =
        Math.floor(Math.random() * 31) + 70;

      const successMsg =
        `"𝐀 𝐩𝐞𝐫𝐟𝐞𝐜𝐭 𝐦𝐚𝐭𝐜𝐡 𝐦𝐚𝐝𝐞 𝐢𝐧 𝐡𝐞𝐚𝐯𝐞𝐧."\n\n` +
        `💖 𝐋𝐨𝐯𝐞 𝐏𝐞𝐫𝐜𝐞𝐧𝐭𝐚𝐠𝐞: ${percentage}%\n\n` +
        `👤 ${senderName} ✦ ${matchName}`;

      const replyObj = {
        body: successMsg,

        mentions: [
          {
            tag: senderName,
            id: senderID
          },
          {
            tag: matchName,
            id: matchId
          }
        ],

        attachment: fs.createReadStream(output)
      };

      if (message?.reply) {
        await message.reply(replyObj);
      } else {
        await api.sendMessage(
          replyObj,
          event.threadID,
          event.messageID
        );
      }

      // Cleanup
      setTimeout(() => {
        fs.remove(output).catch(() => {});
      }, 15000);

    } catch (err) {
      console.error("[PAIR ERROR]", err);

      fs.remove(output).catch(() => {});

      return sendMsg(
        `❌ | Pair Error: ${err.message}`
      );
    }
  }
};
