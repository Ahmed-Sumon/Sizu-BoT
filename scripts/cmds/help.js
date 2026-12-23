"use strict";

const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

const GIFS = [
  "https://files.catbox.moe/r7gngy.gif",
  "https://files.catbox.moe/pzniiq.gif",
  "https://files.catbox.moe/xjq0ea.gif"
];

module.exports = {
  config: {
    name: "help",
    aliases: ["menu", "commands"],
    version: "10.0.0",
    author: "Sumon",
    countDown: 3,
    role: 0,
    shortDescription: "Show all bot commands",
    longDescription: "Complete GoatBot-Pro command menu",
    category: "system",
    guide: "{pn}help [command name]"
  },

  onStart: async function ({ api, event, args }) {
    const threadID = event.threadID;
    const commands = global.GoatBot.commands;

    if (!commands || commands.size === 0) {
      return api.sendMessage(
        "❌ No commands found in the bot.",
        threadID
      );
    }

    const commandList = Array.from(commands.values());
    const requested = args[0]?.toLowerCase();

    // Specific command information
    if (requested) {
      const cmd = commandList.find(command => {
        const config = command.config || {};
        return (
          config.name?.toLowerCase() === requested ||
          (config.aliases || []).some(
            alias => alias.toLowerCase() === requested
          )
        );
      });

      if (!cmd) {
        return api.sendMessage(
          `❌ Command "${requested}" not found.`,
          threadID
        );
      }

      const config = cmd.config || {};

      const info = `
╭──────『 COMMAND INFO 』
│
│ ✦ Name: ${config.name || "Unknown"}
│ ✦ Author: ${config.author || "Unknown"}
│ ✦ Version: ${config.version || "1.0"}
│ ✦ Category: ${config.category || "Other"}
│ ✦ Role: ${config.role ?? 0}
│ ✦ Aliases: ${(config.aliases || []).join(", ") || "None"}
│
│ ✦ Description:
│ ${config.longDescription || config.shortDescription || "No description"}
│
│ ✦ Guide:
│ ${config.guide || "No guide available"}
│
╰──────────────────
`;

      return api.sendMessage(info, threadID);
    }

    // Group commands by category
    const categories = {};

    for (const cmd of commandList) {
      const config = cmd.config || {};
      const category = config.category || "Other";

      if (!categories[category]) {
        categories[category] = [];
      }

      categories[category].push(config.name || "Unknown");
    }

    const totalCommands = commandList.length;
    const totalCategories = Object.keys(categories).length;

    let menu = `
╭━━━━━━━━━━━━━━━━━━╮
       ✦  HELP MENU ✦
╰━━━━━━━━━━━━━━━━━━╯

👑 BOT NAME: GOATBOT PRO
⚡ FRAMEWORK: ERYXENX
🔧 FCA: @eryxenxdev/fca-v2
📦 VERSION: 7.1.0

╭━━━━━━━━━━━━━━━━━━╮
│ ✦ TOTAL COMMANDS: ${totalCommands}
│ ✦ TOTAL CATEGORY: ${totalCategories}
│ ✦ PREFIX: ${global.GoatBot.config?.prefix || "Not Set"}
│ ✦ DEVELOPER: SUMON
╰━━━━━━━━━━━━━━━━━━╯

`;

    for (const category of Object.keys(categories).sort()) {
      const list = categories[category].sort();

      menu += `\n╭────『 ${category.toUpperCase()} 』\n`;

      for (let i = 0; i < list.length; i++) {
        menu += `│ ${i + 1}. ${list[i]}\n`;
      }

      menu += `╰────────────────\n`;
    }

    menu += `
╭━━━━━━━━━━━━━━━━━━╮
│ ✦ COMMAND DETAILS
│ Type: ${global.GoatBot.config?.prefix || "-"}help command
│ Example: -help ping
│
│ ✦ POWERED BY SUMON
╰━━━━━━━━━━━━━━━━━━╯
`;

    // Send menu text separately
    const chunkSize = 18000;
    const chunks = [];

    for (let i = 0; i < menu.length; i += chunkSize) {
      chunks.push(menu.substring(i, i + chunkSize));
    }

    const sendChunk = (index) => {
      if (index >= chunks.length) {
        return sendRandomGif();
      }

      api.sendMessage(chunks[index], threadID, (err) => {
        if (err) {
          console.error("Help text error:", err);
          return;
        }

        sendChunk(index + 1);
      });
    };

    // Download and send random GIF separately
    const sendRandomGif = async () => {
      const gifURL = GIFS[Math.floor(Math.random() * GIFS.length)];

      const cacheDir = path.join(__dirname, "cache");
      const gifPath = path.join(cacheDir, "help.gif");

      try {
        await fs.ensureDir(cacheDir);

        const response = await axios.get(gifURL, {
          responseType: "arraybuffer",
          timeout: 30000,
          headers: {
            "User-Agent": "Mozilla/5.0"
          }
        });

        await fs.writeFile(gifPath, response.data);

        api.sendMessage(
          {
            attachment: fs.createReadStream(gifPath)
          },
          threadID,
          (err) => {
            if (err) {
              console.error("GIF sending error:", err);
            }

            fs.remove(gifPath).catch(() => {});
          }
        );

      } catch (error) {
        console.error("GIF download error:", error.message);
      }
    };

    sendChunk(0);
  }
};
