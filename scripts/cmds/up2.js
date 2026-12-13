const os = require("os");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { bold } = require("fontstyles");

function formatUptime(totalSeconds) {
  const sec = Math.floor(totalSeconds);
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;

  return {
    compact: `${days}d ${hours}h ${minutes}m ${seconds}s`,
    detailed: `Days: ${days} | Hours: ${hours}\n│ Minutes: ${minutes} | Seconds: ${seconds}`
  };
}

function buildStyledCard({
  userCount,
  threadCount,
  cmdCount,
  pingMs,
  mediaStatus,
  bangladeshTime,
  hasVideo,
  author
}) {
  const up = formatUptime(process.uptime());

  const totalMemBytes = os.totalmem();
  const freeMemBytes = os.freemem();
  const usedMemGB = ((totalMemBytes - freeMemBytes) / 1024 / 1024 / 1024).toFixed(2);
  const totalMemGB = (totalMemBytes / 1024 / 1024 / 1024).toFixed(2);
  const memPct = (((totalMemBytes - freeMemBytes) / totalMemBytes) * 100).toFixed(1);

  const cpuInfo = os.cpus()?.[0];
  const cpuModel = cpuInfo?.model?.trim() || "Unknown CPU";
  const cpuCores = os.cpus()?.length || 1;
  const platform = `${os.platform()} ${os.arch()}`;
  const nodeVer = process.version;
  const loadAvg = os.loadavg()[0].toFixed(2);

  return (
`╭───「 ⏱️ ${bold("UPTIME")} 」───
│ 🕒 ${up.compact}
│ ${up.detailed}
│ 📊 ▰▰▰▰▰ 100% ✨
╰──────────────────

╭───「 💻 ${bold("SYSTEM")} 」───
│ ⚙️ CPU: ${cpuModel} (${cpuCores} Cores)
│ 🧠 RAM: ${usedMemGB} GB / ${totalMemGB} GB (${memPct}%)
│ ⚡ Load: ${loadAvg}
│ 🖥️ Platform: ${platform}
│ 🟢 Node: ${nodeVer}
╰──────────────────

╭───「 🤖 ${bold("BOT INFO")} 」───
│ 🤖 Bot: 🩵~Sïzû~🩵 🦋 <3
│ 🚀 Ping: ${pingMs}ms
│ 💬 Commands: ${cmdCount}
│ 👥 Users: ${userCount}
│ 🧵 Threads: ${threadCount}
│ 🖼️ Media: ${mediaStatus}
│ 📅 ${bangladeshTime}
│ 🎬 Video: ${hasVideo ? "Selected" : "Not Available"}
│ ✨ Author: ${author}
╰──────────────────`
  );
}

module.exports = {
  config: {
    name: "uptime2",
    aliases: ["upt2", "up2"],
    version: "4.0",
    author: "Sumon",
    countDown: 15,
    role: 0,
    shortDescription: "Display bot uptime with random video",
    longDescription: "Display bot uptime, system stats and send a random video",
    category: "system",
    guide: {
      en: "{pn}uptime2"
    }
  },

  onStart: async function ({
    message,
    event,
    threadsData
  }) {
    const videoLinks = [
      "https://files.catbox.moe/bbaylt.mp4",
      "https://files.catbox.moe/15fg06.mp4",
      "https://files.catbox.moe/bei56p.mp4",
      "https://files.catbox.moe/w93ovb.mp4",
      "https://files.catbox.moe/0q1dn1.mp4"
    ];

    const validVideos = videoLinks.filter(
      link =>
        link &&
        link.startsWith("http") &&
        !link.includes("PASTE_VIDEO_LINK")
    );

    let randomVideo = null;
    if (validVideos.length > 0) {
      randomVideo =
        validVideos[
          Math.floor(Math.random() * validVideos.length)
        ];
    }

    const startTime = Date.now();

    try {
      const userCount = 5342;
      const threadCount = 248;
      const cmdCount = global.GoatBot?.commands?.size || 118;

      const bangladeshTime = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Dhaka",
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });

      let mediaBan = false;
      try {
        mediaBan =
          (await threadsData?.get(event.threadID, "mediaBan")) || false;
      } catch (_) {
        mediaBan = false;
      }

      const mediaStatus = mediaBan ? "🚫 Restricted" : "✅ Active";
      const pingMs = Date.now() - startTime;

      const dashboard = buildStyledCard({
        userCount,
        threadCount,
        cmdCount,
        pingMs,
        mediaStatus,
        bangladeshTime,
        hasVideo: Boolean(randomVideo),
        author: this.config.author
      });

      if (randomVideo) {
        try {
          const tempDir = path.join(__dirname, "cache");
          await fs.ensureDir(tempDir);

          const videoPath = path.join(tempDir, `uptime_${Date.now()}.mp4`);

          const response = await axios({
            method: "GET",
            url: randomVideo,
            responseType: "stream",
            timeout: 30000
          });

          const writer = fs.createWriteStream(videoPath);
          response.data.pipe(writer);

          await new Promise((resolve, reject) => {
            writer.on("finish", resolve);
            writer.on("error", reject);
          });

          await message.reply({
            body: dashboard,
            attachment: fs.createReadStream(videoPath)
          });

          setTimeout(async () => {
            try {
              await fs.remove(videoPath);
            } catch (_) {}
          }, 10000);
        } catch (videoError) {
          console.error("Uptime2 video error:", videoError);
          await message.reply(
            dashboard + "\n\n⚠️ Video could not be loaded."
          );
        }
      } else {
        await message.reply(
          dashboard + "\n\n⚠️ No video link has been added yet."
        );
      }
    } catch (err) {
      console.error("Uptime2 Error:", err);
      return message.reply("❌ Error: System data fetch failed.");
    }
  }
};
