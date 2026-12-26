"use strict";

module.exports = {
  config: {
    name: "pending",
    version: "1.3.0",
    author: "Sumon",
    aliases: [],
    role: 2,
    shortDescription: "ᴍᴀɴᴀɢᴇ ᴘᴇɴᴅɪɴɢ ɢʀᴏᴜᴘs",
    longDescription: "ᴀᴘᴘʀᴏᴠᴇ ᴏʀ ᴄᴀɴᴄᴇʟ ᴘᴇɴᴅɪɴɢ ɢʀᴏᴜᴘs",
    category: "ᴏᴡɴᴇʀ",
    countDown: 10
  },

  languages: {
    en: {
      invaildNumber: "❌ %1 ɪs ɴᴏᴛ ᴀ ᴠᴀʟɪᴅ ɴᴜᴍʙᴇʀ.",
      cancelSuccess: "✅ ᴄᴀɴᴄᴇʟʟᴇᴅ %1 ᴛʜʀᴇᴀᴅ(s).",
      approveSuccess: "✅ ᴀᴘᴘʀᴏᴠᴇᴅ %1 ᴛʜʀᴇᴀᴅ(s).",
      cantGetPendingList: "⚠️ ᴄᴀɴ'ᴛ ɢᴇᴛ ᴘᴇɴᴅɪɴɢ ʟɪsᴛ.",
      returnListClean: "📭 ɴᴏ ᴘᴇɴᴅɪɴɢ ɢʀᴏᴜᴘ ғᴏᴜɴᴅ."
    },

    bn: {
      invaildNumber: "❌ %1 সঠিক নাম্বার নয়।",
      cancelSuccess: "✅ %1 টি গ্রুপ বাতিল করা হয়েছে।",
      approveSuccess: "✅ %1 টি গ্রুপ অনুমোদন করা হয়েছে।",
      cantGetPendingList: "⚠️ পেন্ডিং লিস্ট আনা যাচ্ছে না।",
      returnListClean: "📭 কোনো পেন্ডিং গ্রুপ পাওয়া যায়নি।"
    }
  },

  _getText(key, ...args) {
    const lang = global.GoatBot?.config?.language || "en";
    const text =
      this.languages[lang]?.[key] ||
      this.languages.en[key] ||
      key;

    return args.length
      ? text.replace("%1", args[0] ?? "").replace("%2", args[1] ?? "")
      : text;
  },

  onStart: async function ({ api, event }) {
    const { threadID, messageID, senderID } = event;

    let pendingList = [];

    try {
      const other = await api.getThreadList(100, null, ["OTHER"]);
      const pending = await api.getThreadList(100, null, ["PENDING"]);

      pendingList = [...other, ...pending].filter(
        g => g.isGroup && g.isSubscribed
      );
    } catch (err) {
      console.error("Pending list error:", err);

      return api.sendMessage(
        this._getText("cantGetPendingList"),
        threadID,
        messageID
      );
    }

    if (!pendingList.length) {
      return api.sendMessage(
        this._getText("returnListClean"),
        threadID,
        messageID
      );
    }

    const prefix = global.GoatBot?.config?.prefix || "!";

    let msg = "";

    pendingList.forEach((g, i) => {
      msg += `${i + 1}️⃣ ${g.name || "ᴜɴᴋɴᴏᴡɴ ɢʀᴏᴜᴘ"}\n`;
      msg += `🆔 ${g.threadID}\n\n`;
    });

    const finalMsg =
`╭━━━━━━━━━━━━━━━━━━╮
       📋 ᴘᴇɴᴅɪɴɢ ɢʀᴏᴜᴘs
╰━━━━━━━━━━━━━━━━━━╯

📌 ᴛᴏᴛᴀʟ ᴘᴇɴᴅɪɴɢ: ${pendingList.length}

${msg}
━━━━━━━━━━━━━━━━━━
✅ ᴀᴘᴘʀᴏᴠᴇ
${prefix}pending 1 2

❌ ᴄᴀɴᴄᴇʟ
${prefix}pending c 1 2
━━━━━━━━━━━━━━━━━━
💙 ᴘᴏᴡᴇʀᴇᴅ ʙʏ sᴜᴍᴏɴ`;

    return api.sendMessage(
      finalMsg,
      threadID,
      (err, info) => {
        if (err || !info) return;

        global.GoatBot.onReply.set(info.messageID, {
          commandName: this.config.name,
          author: senderID,
          pending: pendingList
        });
      },
      messageID
    );
  },

  onReply: async function ({ event, Reply, api }) {
    const { author, pending } = Reply;

    if (String(event.senderID) !== String(author)) return;

    const input = event.body.trim().toLowerCase().split(/\s+/);

    if (!input.length || !input[0]) return;

    const botID = api.getCurrentUserID();
    const prefix = global.GoatBot?.config?.prefix || "!";

    let count = 0;

    // CANCEL GROUPS
    if (input[0] === "c" || input[0] === "cancel") {
      for (let i = 1; i < input.length; i++) {
        const idx = parseInt(input[i], 10);

        if (isNaN(idx) || idx <= 0 || idx > pending.length) {
          return api.sendMessage(
            this._getText("invaildNumber", input[i]),
            event.threadID
          );
        }

        try {
          await api.removeUserFromGroup(
            botID,
            pending[idx - 1].threadID
          );
          count++;
        } catch (err) {
          console.error("Cancel error:", err);
        }
      }

      return api.sendMessage(
        this._getText("cancelSuccess", count),
        event.threadID
      );
    }

    // APPROVE GROUPS
    for (const v of input) {
      const idx = parseInt(v, 10);

      if (isNaN(idx) || idx <= 0 || idx > pending.length) {
        return api.sendMessage(
          this._getText("invaildNumber", v),
          event.threadID
        );
      }

      const tID = pending[idx - 1].threadID;

      try {
        let groupName = pending[idx - 1].name || "ᴜɴᴋɴᴏᴡɴ ɢʀᴏᴜᴘ";

        try {
          const info = await api.getThreadInfo(tID);
          groupName = info?.threadName || groupName;
        } catch (err) {
          console.log("Group info unavailable:", err.message);
        }

        // ANGRY AVATAR EFFECT
        const approvedMessage =
`╭━━━━━━━━━━━━━━━━━━━━╮
    🎉 ɢʀᴏᴜᴘ ᴀᴘᴘʀᴏᴠᴇᴅ 🎉
╰━━━━━━━━━━━━━━━━━━━━╯

👋 ʜᴇʟʟᴏ ᴇᴠᴇʀʏᴏɴᴇ!

💙 ᴛʜᴀɴᴋ ʏᴏᴜ ғᴏʀ ᴀᴅᴅɪɴɢ ᴍᴇ
   ᴛᴏ ʏᴏᴜʀ ᴀᴍᴀᴢɪɴɢ ɢʀᴏᴜᴘ!

📌 ɢʀᴏᴜᴘ ɪɴғᴏʀᴍᴀᴛɪᴏɴ
━━━━━━━━━━━━━━━━━━━━
🏷️ ɢʀᴏᴜᴘ ɴᴀᴍᴇ: ${groupName}
🆔 ɢʀᴏᴜᴘ ɪᴅ: ${tID}

🤖 ʙᴏᴛ ɪɴғᴏʀᴍᴀᴛɪᴏɴ
━━━━━━━━━━━━━━━━━━━━
⚡ sᴛᴀᴛᴜs: sᴜᴄᴄᴇssғᴜʟʟʏ ᴀᴄᴛɪᴠᴀᴛᴇᴅ
🔰 ᴘʀᴇғɪx: ${prefix}
📜 ʜᴇʟᴘ ᴄᴏᴍᴍᴀɴᴅ: ${prefix}help

💡 ᴛʏᴘᴇ ${prefix}help ᴛᴏ sᴇᴇ ᴀʟʟ
   ᴀᴠᴀɪʟᴀʙʟᴇ ᴄᴏᴍᴍᴀɴᴅs.

━━━━━━━━━━━━━━━━━━━━
       🧿 ᴘᴏᴡᴇʀᴇᴅ ʙʏ sᴜᴍᴏɴ
━━━━━━━━━━━━━━━━━━━━

✨ ᴇɴᴊᴏʏ ᴜsɪɴɢ ᴛʜᴇ ʙᴏᴛ!`;

        await api.sendMessage({
          body: approvedMessage,
          effect: "avatar_angry"
        }, tID);

        // CHANGE BOT NICKNAME
        const nickNameBot = global.GoatBot?.config?.nickNameBot;

        if (nickNameBot) {
          try {
            await api.changeNickname(
              nickNameBot,
              tID,
              botID
            );
          } catch (err) {
            console.log("Nickname update failed:", err.message);
          }
        }

        count++;

      } catch (err) {
        console.error(`Approval error for ${tID}:`, err);
      }
    }

    return api.sendMessage(
      this._getText("approveSuccess", count),
      event.threadID
    );
  }
};
