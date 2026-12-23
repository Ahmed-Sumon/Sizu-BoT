"use strict";

const fs = require("fs-extra");
const axios = require("axios");
const path = require("path");

const cfg = global.GoatBot.config;

const GIF_ON = "https://files.catbox.moe/l44lq7.gif";
const GIF_OFF = "https://files.catbox.moe/3wtbbb.gif";

const TEMP_DIR = path.join(__dirname, "cache", "whitelist");

fs.ensureDirSync(TEMP_DIR);

// Whitelist storage
function store() {
  const wl = (cfg.whiteListMode ||= {
    enable: false,
    whiteListIds: []
  });

  wl.whiteListIds = [
    ...new Set(
      (wl.whiteListIds || [])
        .map(String)
        .map(id => id.trim())
        .filter(Boolean)
    )
  ];

  return wl;
}

// Save config
function persist() {
  fs.writeFileSync(
    global.client.dirConfig,
    JSON.stringify(cfg, null, 2)
  );
}

// Get target users
function pickTargets(event, args) {
  const tagged = Object.keys(event.mentions || {});

  if (tagged.length) return tagged;

  if (event.messageReply) {
    return [String(event.messageReply.senderID)];
  }

  return args.filter(id => /^\d+$/.test(id));
}

// Get user names
async function labelUsers(usersData, ids) {
  const rows = await Promise.all(
    ids.map(async id => {
      let name = "Unknown";

      try {
        name = await usersData.getName(id);
      } catch (e) {}

      return ` ◈ ${name} ➜ ${id}`;
    })
  );

  return rows.join("\n");
}

// Download and send GIF
async function sendWithGif(api, threadID, messageID, text, gifLink) {
  const filePath = path.join(
    TEMP_DIR,
    `whitelist_${Date.now()}_${Math.random().toString(36).slice(2)}.gif`
  );

  try {
    const response = await axios.get(gifLink, {
      responseType: "arraybuffer",
      timeout: 30000,
      maxRedirects: 5,
      headers: {
        "User-Agent": "Mozilla/5.0"
      }
    });

    const buffer = Buffer.from(response.data);

    // Validate GIF signature
    const signature = buffer.subarray(0, 6).toString();

    if (
      signature !== "GIF87a" &&
      signature !== "GIF89a"
    ) {
      throw new Error("URL did not return a valid GIF");
    }

    await fs.writeFile(filePath, buffer);

    return await new Promise(resolve => {
      api.sendMessage(
        {
          body: text,
          attachment: fs.createReadStream(filePath)
        },
        threadID,
        async error => {
          try {
            await fs.remove(filePath);
          } catch (e) {}

          if (error) {
            console.error("[WHITELIST SEND ERROR]", error);

            api.sendMessage(
              text,
              threadID,
              null,
              messageID
            );
          }

          resolve();
        },
        messageID
      );
    });

  } catch (error) {
    console.error("[WHITELIST GIF ERROR]", error.message);

    await fs.remove(filePath).catch(() => {});

    return api.sendMessage(
      text,
      threadID,
      null,
      messageID
    );
  }
}

module.exports = {
  config: {
    name: "whitelist",
    aliases: ["wl"],
    version: "3.0",
    author: "Sumon",
    countDown: 5,
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Manage whitelist mode"
    },

    longDescription: {
      en: "Enable or disable whitelist mode and manage allowed users"
    },

    guide: {
      en:
        "{pn} on\n" +
        "{pn} off\n" +
        "{pn} add <UID | @tag | reply>\n" +
        "{pn} remove <UID | @tag | reply>\n" +
        "{pn} list"
    }
  },

  langs: {
    en: {
      on: "🟢 WHITELIST MODE IS NOW ON",
      off: "🔴 WHITELIST MODE IS NOW OFF",
      status: "📋 WHITELIST STATUS: %1",

      noTarget: "⚠️ Please provide a UID, tag someone or reply.",

      added: "✅ SUCCESSFULLY ADDED %1 USER(S):\n%2",
      existed: "ℹ️ ALREADY WHITELISTED (%1):\n%2",

      removed: "🗑 SUCCESSFULLY REMOVED %1 USER(S):\n%2",
      missing: "ℹ️ NOT FOUND IN WHITELIST (%1):\n%2",

      list: "👥 WHITELIST USERS (%1):\n%2",
      empty: " (Nobody yet)"
    },

    bn: {
      on: "🟢 হোয়াইটলিস্ট মোড চালু হয়েছে",
      off: "🔴 হোয়াইটলিস্ট মোড বন্ধ হয়েছে",
      status: "📋 হোয়াইটলিস্ট স্ট্যাটাস: %1",

      noTarget: "⚠️ UID দিন, কাউকে ট্যাগ করুন অথবা রিপ্লাই দিন।",

      added: "✅ %1 জনকে যোগ করা হয়েছে:\n%2",
      existed: "ℹ️ আগে থেকেই আছে (%1):\n%2",

      removed: "🗑 %1 জনকে সরানো হয়েছে:\n%2",
      missing: "ℹ️ লিস্টে পাওয়া যায়নি (%1):\n%2",

      list: "👥 হোয়াইটলিস্ট সদস্য (%1):\n%2",
      empty: " (এখনো কেউ নেই)"
    }
  },

  onStart: async function ({
    message,
    args,
    event,
    usersData,
    getLang,
    api
  }) {
    const wl = store();
    const sub = (args[0] || "").toLowerCase();

    // Enable
    if (sub === "on") {
      wl.enable = true;
      persist();

      return sendWithGif(
        api,
        event.threadID,
        event.messageID,
        getLang("on"),
        GIF_ON
      );
    }

    // Disable
    if (sub === "off") {
      wl.enable = false;
      persist();

      return sendWithGif(
        api,
        event.threadID,
        event.messageID,
        getLang("off"),
        GIF_OFF
      );
    }

    // Targets
    const getTargets = () => [
      ...new Set(pickTargets(event, args.slice(1)))
    ];

    // Add
    const addUsers = async () => {
      const targets = getTargets();

      if (!targets.length) {
        return getLang("noTarget");
      }

      const fresh = targets.filter(
        id => !wl.whiteListIds.includes(id)
      );

      const old = targets.filter(
        id => wl.whiteListIds.includes(id)
      );

      wl.whiteListIds.push(...fresh);
      persist();

      const parts = [];

      if (fresh.length) {
        parts.push(
          getLang(
            "added",
            fresh.length,
            await labelUsers(usersData, fresh)
          )
        );
      }

      if (old.length) {
        parts.push(
          getLang(
            "existed",
            old.length,
            old.map(id => ` ◈ ${id}`).join("\n")
          )
        );
      }

      return parts.join("\n\n");
    };

    // Remove
    const removeUsers = async () => {
      const targets = getTargets();

      if (!targets.length) {
        return getLang("noTarget");
      }

      const found = targets.filter(
        id => wl.whiteListIds.includes(id)
      );

      const absent = targets.filter(
        id => !wl.whiteListIds.includes(id)
      );

      const parts = [];

      if (found.length) {
        const names = await labelUsers(usersData, found);

        wl.whiteListIds = wl.whiteListIds.filter(
          id => !found.includes(id)
        );

        parts.push(
          getLang("removed", found.length, names)
        );
      }

      if (absent.length) {
        parts.push(
          getLang(
            "missing",
            absent.length,
            absent.map(id => ` ◈ ${id}`).join("\n")
          )
        );
      }

      persist();

      return parts.join("\n\n");
    };

    // List
    const listUsers = async () => {
      const body = wl.whiteListIds.length
        ? await labelUsers(usersData, wl.whiteListIds)
        : getLang("empty");

      return getLang(
        "list",
        wl.whiteListIds.length,
        body
      );
    };

    // Aliases
    const aliasMap = {
      "-a": "add",
      "+": "add",
      "-r": "remove",
      "-": "remove",
      "-l": "list"
    };

    const key = aliasMap[sub] || sub;

    const actions = {
      add: addUsers,
      remove: removeUsers,
      list: listUsers
    };

    if (Object.prototype.hasOwnProperty.call(actions, key)) {
      const result = await actions[key]();
      return message.reply(result);
    }

    // Status
    return message.reply(
      getLang(
        "status",
        wl.enable ? "ON ✅" : "OFF ❌"
      )
    );
  }
};
