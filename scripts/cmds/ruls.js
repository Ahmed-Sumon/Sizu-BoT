const fs = require("fs-extra");
const axios = require("axios");
const path = require("path");

module.exports = {
  config: {
    name: "rules",
    aliases: ["rule", "addaRules"],
    version: "1.2.0",
    author: "Sumon",
    countDown: 5,
    role: 0,
    shortDescription: "Show group rules",
    longDescription: "Show group rules with group name and video",
    category: "group"
  },

  onStart: async function ({ message, event, threadsData }) {
    const videoUrl = "https://files.catbox.moe/b4xyuf.mp4";
    const cacheDir = path.join(__dirname, "cache");
    const videoPath = path.join(cacheDir, "sizu_rules.mp4");

    let groupName = "Sizu Adda Box";

    try {
      const threadData = await threadsData.get(event.threadID);
      if (threadData && threadData.threadName) {
        groupName = threadData.threadName;
      }
    } catch (e) {
      console.log("Group name error:", e.message);
    }

    const msg = `
╭━━━━━━━━━━━━━━━━━━╮
       ✦ 𝐀𝐃𝐃𝐀 𝐁𝐎𝐗 ✦
╰━━━━━━━━━━━━━━━━━━╯

🌸 Welcome to ${groupName}!

📜 GROUP RULES

01. 💗 Respect Everyone
সবাইকে সম্মান করুন।

02. 🚫 No Bad Words
গালাগালি বা খারাপ ভাষা ব্যবহার নিষেধ।

03. 🔞 No 18+ Content
Adult বা inappropriate content নিষেধ।

04. 📵 No Spam
অতিরিক্ত মেসেজ বা Spam করবেন না।

05. 🤝 No Personal Attack
কাউকে ব্যক্তিগতভাবে অপমান করবেন না।

06. 🎵 Enjoy The Adda
Song, Story, Fun & আড্ডা দিন।

07. 🚫 No Promotion
Admin permission ছাড়া Promotion নিষেধ।

08. 💬 No Fake Drama
অযথা ঝগড়া বা Drama করবেন না।

09. 👑 Respect Admins
Admin ও Moderators-দের সম্মান করুন।

10. ❤️ Keep The Group Friendly
সবাই মিলে সুন্দর একটা Family তৈরি করুন।

━━━━━━━━━━━━━━━━━━

⚠️ RULES ভাঙলে Warning অথবা Remove করা হতে পারে।

🌷 Stay Active • Stay Friendly
💗 Love From SIZU BOT

✦ POWERED BY SUMON ✦
`;

    try {
      await fs.ensureDir(cacheDir);

      if (!fs.existsSync(videoPath)) {
        const response = await axios.get(videoUrl, {
          responseType: "arraybuffer",
          timeout: 60000
        });

        await fs.writeFile(videoPath, response.data);
      }

      return message.reply({
        body: msg,
        attachment: fs.createReadStream(videoPath)
      });
    } catch (err) {
      console.error("Rules Video Error:", err);
      return message.reply(msg);
    }
  }
};
