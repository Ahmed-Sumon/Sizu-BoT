const axios = require("axios");
const yts = require("yt-search");
const fs = require("fs-extra");
const path = require("path");

const CACHE_DIR = path.resolve(process.cwd(), "cache");
const VIDEO_API_BASE = "https://eryxenx.agi.bd/api/video";

async function fetchVideoInfo(videoUrl) {
    const infoRes = await axios.get(VIDEO_API_BASE, {
        params: { url: videoUrl },
        timeout: 60000
    });

    const data = infoRes.data;

    if (!data?.success || !data?.downloadUrl) {
        throw new Error(
            data?.error || "downloadUrl paoa jayni API response e"
        );
    }

    return data;
}

async function streamDownloadToFile(dlUrl, filePath) {
    await fs.ensureDir(CACHE_DIR);

    const response = await axios.get(dlUrl, {
        responseType: "stream",
        timeout: 300000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        headers: {
            "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"
        }
    });

    const contentType = response.headers["content-type"] || "";

    if (
        !contentType.includes("video") &&
        !contentType.includes("octet-stream")
    ) {
        throw new Error(
            `Invalid video response. Content-Type: ${contentType}`
        );
    }

    const writer = fs.createWriteStream(filePath);

    await new Promise((resolve, reject) => {
        let finished = false;

        const fail = (err) => {
            if (finished) return;
            finished = true;

            try {
                writer.destroy();
            } catch (_) {}

            fs.unlink(filePath, () => {});
            reject(err);
        };

        response.data.on("error", fail);
        writer.on("error", fail);

        writer.on("finish", () => {
            if (finished) return;
            finished = true;
            resolve();
        });

        response.data.pipe(writer);
    });

    const stats = await fs.stat(filePath);

    if (stats.size < 1024) {
        await fs.remove(filePath);
        throw new Error(
            `Downloaded video too small (${stats.size} bytes)`
        );
    }
}

function extractApiErrorMessage(err) {
    const raw = err?.response?.data;

    if (raw && typeof raw === "object" && !Buffer.isBuffer(raw)) {
        if (raw.error) return raw.error;
        if (raw.message) return raw.message;
    }

    if (raw) {
        try {
            const text = Buffer.isBuffer(raw)
                ? raw.toString("utf-8")
                : String(raw);

            const parsed = JSON.parse(text);

            if (parsed?.error) return parsed.error;
            if (parsed?.message) return parsed.message;
        } catch (_) {}
    }

    return err?.message || "Unknown error";
}

function tempFilePath() {
    return path.join(
        CACHE_DIR,
        `video_${Date.now()}_${Math.floor(Math.random() * 10000)}.mp4`
    );
}

async function sendWithRetry(message, msg, retries = 2) {
    for (let i = 0; i <= retries; i++) {
        try {
            return await message.reply(msg);
        } catch (err) {
            const is408 =
                err?.error === 408 ||
                String(err?.message || err).includes("408");

            if (is408 && i < retries) {
                await new Promise((resolve) =>
                    setTimeout(resolve, 2000)
                );
                continue;
            }

            throw err;
        }
    }
}

module.exports = {
    config: {
        name: "video",
        aliases: ["yt", "ytvideo", "v"],
        version: "2.3.0",
        author: "Sumon",
        countDown: 5,
        role: 0,

        shortDescription: {
            en: "Search and download YouTube video"
        },

        longDescription: {
            en: "Search YouTube and send the video automatically."
        },

        category: "media",

        guide: {
            en: "{pn} <video name>"
        }
    },

    onStart: async function ({ message, args, event, api }) {
        const query = args.join(" ").trim();

        if (!query) {
            return message.reply(
                "❌ Please provide a video name.\n\nExample: -video Sumon Ahmed"
            );
        }

        let file = null;

        try {
            api.setMessageReaction("⏳", event.messageID);

            // YouTube search
            const search = await yts(query);
            const video = search.videos?.[0];

            if (!video) {
                api.setMessageReaction("❌", event.messageID);

                return message.reply(
                    "❌ No YouTube video found."
                );
            }

            // Get download URL
            const info = await fetchVideoInfo(video.url);

            if (!info.downloadUrl) {
                throw new Error("Download URL পাওয়া যায়নি।");
            }

            // Create cache folder
            await fs.ensureDir(CACHE_DIR);

            // Temporary video file
            file = tempFilePath();

            // Download video
            await streamDownloadToFile(
                info.downloadUrl,
                file
            );

            // Send video
            await sendWithRetry(message, {
                body:
                    `🎬 ${info.title || video.title}\n\n` +
                    `━━━━━━━━━━━━━━\n` +
                    `▶️ YouTube Video\n` +
                    `━━━━━━━━━━━━━━`,

                attachment: fs.createReadStream(file)
            });

            api.setMessageReaction("✅", event.messageID);

        } catch (error) {

            console.error(
                "[VIDEO COMMAND ERROR]:",
                error?.response?.data ||
                error?.message ||
                error
            );

            api.setMessageReaction("❌", event.messageID);

            await message.reply(
                "❌ Video download failed!\n\n" +
                "Error: " +
                extractApiErrorMessage(error)
            );

        } finally {

            // Delete temporary file
            if (file) {
                try {
                    await fs.remove(file);
                } catch (_) {}
            }
        }
    }
};
