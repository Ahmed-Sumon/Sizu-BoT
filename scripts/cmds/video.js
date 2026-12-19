"use strict";

const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { pipeline } = require("stream/promises");

const API_CONFIG = "https://raw.githubusercontent.com/mahmud-aura-dev/HINATA/main/baseApiUrl.json";

const CACHE_DIR = path.join(__dirname, "cache");
const MAX_SIZE = 25 * 1024 * 1024;

async function getBaseApiUrl() {
    const res = await axios.get(API_CONFIG, {
        timeout: 15000
    });

    const url = res.data?.mahmud;

    if (!url) throw new Error("API URL not found");

    return url.replace(/\/+$/, "");
}

function extractVideoID(input) {
    const regex = /(?:youtube\.com\/(?:watch\?.*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const match = input.match(regex);
    return match ? match[1] : null;
}

async function downloadVideo(url, filePath) {
    const response = await axios.get(url, {
        responseType: "stream",
        timeout: 60000,
        maxRedirects: 5
    });

    if (response.headers["content-type"]?.includes("text/html")) {
        throw new Error("Invalid video download URL");
    }

    const contentLength = Number(response.headers["content-length"] || 0);

    if (contentLength > MAX_SIZE) {
        response.data.destroy();
        throw new Error("Video exceeds 25MB limit");
    }

    let downloaded = 0;

    response.data.on("data", chunk => {
        downloaded += chunk.length;

        if (downloaded > MAX_SIZE) {
            response.data.destroy(new Error("Video exceeds 25MB limit"));
        }
    });

    await pipeline(
        response.data,
        fs.createWriteStream(filePath)
    );
}

module.exports = {
    config: {
        name: "video",
        aliases: ["v"],
        version: "2.0.0",
        author: "Sumon",
        countDown: 10,
        role: 0,
        description: {
            en: "Search YouTube and retrieve authorized videos"
        },
        category: "media",
        guide: {
            en: "{pn} [video name or YouTube link]"
        }
    },

    langs: {
        en: {
            noInput: "❌ Please provide a video name or YouTube link!",
            noResult: "❌ No video found!",
            processing: "🔎 Searching for your video...",
            success: "✅ VIDEO READY\n\n🎬 Title: %1",
            error: "❌ Error: %1"
        }
    },

    onStart: async function ({ api, event, args, message, getLang }) {
        const input = args.join(" ").trim();

        if (!input) {
            return message.reply(getLang("noInput"));
        }

        let filePath;

        try {
            api.setMessageReaction("⏳", event.messageID, () => {}, true);

            const baseURL = await getBaseApiUrl();

            let videoID = extractVideoID(input);
            let title = "";

            if (!videoID) {
                const search = await axios.get(
                    `${baseURL}/api/ytb/search`,
                    {
                        params: { q: input },
                        timeout: 20000
                    }
                );

                const results = search.data?.results;

                if (!Array.isArray(results) || !results.length) {
                    api.setMessageReaction("🥹", event.messageID, () => {}, true);
                    return message.reply(getLang("noResult"));
                }

                videoID = results[0].id;
                title = results[0].title || "YouTube Video";
            }

            if (!videoID) {
                throw new Error("Invalid video ID");
            }

            const download = await axios.get(
                `${baseURL}/api/ytb/get`,
                {
                    params: {
                        id: videoID,
                        type: "video"
                    },
                    timeout: 30000
                }
            );

            const data = download.data?.data;

            if (!data?.downloadLink) {
                throw new Error("Download link unavailable");
            }

            title = data.title || title || "YouTube Video";

            // Only use direct links for content you own
            // or have permission to download.
            await fs.ensureDir(CACHE_DIR);

            filePath = path.join(
                CACHE_DIR,
                `video_${Date.now()}.mp4`
            );

            await downloadVideo(data.downloadLink, filePath);

            if (!await fs.pathExists(filePath)) {
                throw new Error("Video file not created");
            }

            message.reply(
                {
                    body: getLang("success", title),
                    attachment: fs.createReadStream(filePath)
                },
                () => {
                    api.setMessageReaction(
                        "✅",
                        event.messageID,
                        () => {},
                        true
                    );

                    fs.remove(filePath).catch(console.error);
                }
            );

        } catch (err) {
            console.error("[VIDEO ERROR]", err);

            api.setMessageReaction(
                "❌",
                event.messageID,
                () => {},
                true
            );

            if (filePath) {
                await fs.remove(filePath).catch(() => {});
            }

            return message.reply(
                getLang("error", err.message || "Something went wrong")
            );
        }
    }
};
