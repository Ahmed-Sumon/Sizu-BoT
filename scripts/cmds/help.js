"use strict";

const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

module.exports = {
  config: {
    name: "help",
    aliases: ["menu", "commands"],
    version: "8.0",
    author: "Sumon",
    shortDescription: "Show all commands",
    longDescription: "Stylish command menu with random GIF",
    category: "system",
    guide: "{pn}help [command name]"
  },

  onStart: async function ({ message, args, prefix }) {
    const allCommands = global.GoatBot.commands;

    if (!allCommands) {
      return message.reply("❌ Command list is unavailable.");
    }

    // FANCY FONT
    const fancyFont = (str) => {
      const normal =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
      const fancy =
        "𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙" +
        "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳";

      return String(str).split("").map(char => {
        const index = normal.indexOf(char);
        return index === -1 ? char : fancy[index];
      }).join("");
    };

    const categoryFont = (str) =>
      fancyFont(String(str).toUpperCase());

    const cleanCategory = (str) =>
      String(str || "Others").trim().toLowerCase();

    // INDIVIDUAL COMMAND INFO
    if (args[0]) {
      const search = args[0].toLowerCase();

      const cmd =
        allCommands.get(search) ||
        [...allCommands.values()].find(c =>
          c.config.aliases?.some(
            alias => String(alias).toLowerCase() === search
          )
        );

      if (!cmd) {
        return message.reply(
`╭━━━━━━━━━━━━━━━━━━╮
┃ ❌ COMMAND NOT FOUND
╰━━━━━━━━━━━━━━━━━━╯

✦ Command: ${search}

➤ Try ${prefix}help`
        );
      }

      const config = cmd.config;

      const guide = typeof config.guide === "string"
        ? config.guide.replace(/\{pn\}/g, prefix + config.name)
        : prefix + config.name;

      return message.reply(
`╭━━━━━━━━━━━━━━━━━━━━╮
┃ 🧩 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐈𝐍𝐅𝐎
╰━━━━━━━━━━━━━━━━━━━━╯

✦ Name: ${fancyFont(config.name)}
✦ Aliases: ${config.aliases?.join(", ") || "None"}
✦ Category: ${categoryFont(config.category || "Others")}
✦ Version: ${config.version || "1.0"}
✦ Author: ${config.author || "Sumon"}

━━━━━━━━━━━━━━━━━━━━

📌 USAGE
➤ ${guide}

📝 DESCRIPTION
➤ ${config.longDescription ||
  config.shortDescription ||
  "No description available."}

━━━━━━━━━━━━━━━━━━━━
👑 ${prefix}help`
      );
    }

    // CATEGORY GROUPING
    const categories = {};

    for (const [name, cmd] of allCommands) {
      if (!cmd?.config) continue;

      const category = cleanCategory(cmd.config.category);

      if (!categories[category]) {
        categories[category] = [];
      }

      categories[category].push(name);
    }

    // SORT
    const sortedCategories = Object.keys(categories).sort();

    for (const category of sortedCategories) {
      categories[category].sort();
    }

    const totalCommands = [...allCommands.values()]
      .filter(cmd => cmd?.config).length;

    // MENU HEADER
    let msg =
`╭━━━━━━━━━━━━━━━━━━━━━━╮
┃ 👑 𝐒𝐈𝐙𝐔 𝐁𝐎𝐓 𝐌𝐄𝐍𝐔
╰━━━━━━━━━━━━━━━━━━━━━━╯

┏━━━━━━━━━━━━━━━━━━━━━━┓
┃ 🤖 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐈𝐍𝐅𝐎
┣━━━━━━━━━━━━━━━━━━━━━━┫
┃ ✦ Prefix: ${prefix}
┃ ✦ Total: ${totalCommands} Commands
┃ ✦ Author: 𝐒𝐔𝐌𝐎𝐍
┃ ✦ Version: 8.0
┗━━━━━━━━━━━━━━━━━━━━━━┛

💠 𝐀𝐋𝐋 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒
`;

    // CATEGORY MENU
    for (const category of sortedCategories) {
      msg += `\n╭─── ${categoryFont(category)} ───╮\n`;

      for (const name of categories[category]) {
        msg += `│ ⎙ ${fancyFont(name)}\n`;
      }

      msg += "╰────────────────────╯\n";
    }

    msg +=
`
╭━━━━━━━━━━━━━━━━━━━━━━╮
┃ 📖 𝐇𝐎𝐖 𝐓𝐎 𝐔𝐒𝐄
╰━━━━━━━━━━━━━━━━━━━━━━╯

➤ ${prefix}help
➤ ${prefix}help command

💡 EXAMPLE:
➤ ${prefix}help weather
➤ ${prefix}help ai

━━━━━━━━━━━━━━━━━━━━━━
👑 𝐒𝐈𝐙𝐔 𝐁𝐎𝐓
⚡ 𝐒𝐓𝐀𝐘 𝐀𝐂𝐓𝐈𝐕𝐄 • 𝐄𝐍𝐉𝐎𝐘`;

    // RANDOM GIF
    const gifURLs = [
      "https://files.catbox.moe/r7gngy.gif",
      "https://files.catbox.moe/pzniiq.gif",
      "https://files.catbox.moe/xjq0ea.gif"
    ];

    // Split menu into Messenger-safe chunks
    const MAX_LENGTH = 18000;
    const chunks = [];

    let current = "";

    for (const line of msg.split("\n")) {
      if ((current + line + "\n").length > MAX_LENGTH) {
        if (current) chunks.push(current);
        current = "";
      }

      current += line + "\n";
    }

    if (current) chunks.push(current);

    // SEND FIRST CHUNK WITH GIF
    let gifSent = false;

    const cacheDir = path.join(__dirname, "cache");

    try {
      await fs.ensureDir(cacheDir);

      // Shuffle GIF list
      const shuffled = [...gifURLs].sort(
        () => Math.random() - 0.5
      );

      for (const url of shuffled) {
        try {
          const filename = path.basename(
            new URL(url).pathname
          );

          const gifPath = path.join(cacheDir, filename);

          // Download GIF if not cached
          if (
            !(await fs.pathExists(gifPath)) ||
            (await fs.stat(gifPath)).size < 1000
          ) {
            await fs.remove(gifPath);

            const response = await axios.get(url, {
              responseType: "arraybuffer",
              timeout: 30000,
              maxRedirects: 5,
              headers: {
                "User-Agent": "Mozilla/5.0"
              }
            });

            if (!response.data ||
                response.data.length < 1000) {
              throw new Error("Invalid GIF file");
            }

            await fs.writeFile(gifPath, response.data);
          }

          // Send GIF with first menu part
          await message.reply({
            body: chunks[0],
            attachment: fs.createReadStream(gifPath)
          });

          gifSent = true;
          break;

        } catch (err) {
          console.error(
            "[HELP GIF ERROR]",
            url,
            err.message
          );
        }
      }

    } catch (error) {
      console.error("[HELP CACHE ERROR]", error);
    }

    // FALLBACK: SEND MENU WITHOUT GIF
    if (!gifSent) {
      await message.reply(chunks[0]);
    }

    // SEND REMAINING MENU PARTS
    for (let i = 1; i < chunks.length; i++) {
      await new Promise(resolve =>
        setTimeout(resolve, 700)
      );

      await message.reply(chunks[i]);
    }
  }
};
