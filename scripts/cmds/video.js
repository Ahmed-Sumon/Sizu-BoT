"use strict";

const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { pipeline } = require("stream/promises");

const API_URL = process.env.VIDEO_API_URL || "";

const CACHE_DIR = path.join(__dirname, "cache");
const MAX_SIZE = 25 * 1024 * 1024;

module.exports = {
    config: {
        name: "video",
        aliases: ["v"],
        version: "3.0.0",
        author: "Sumon",
        countDown: 10,
        role: 0,
        description: {
            en: "Get videos by name or link"
        },
        category: "media",
        guide: {
            en: "{pn} [video name or link]"
        }
    },

    langs: {
        en: {
            noInput: "❌ Please provide a video name or link!",
            noResult: "❌ No video found!",
            noAPI: "❌ VIDEO_API_URL is not configured.",
            success: "╭━━━〔 SIZU VIDEO 〕━━━╮\n\n🎬 Title: %1\n\n⚡ Powered by Sumon\n╰━━━━━━━━━━━━━━━━━━╯",
            error: "❌ Error: %1"
        }
    },

    onStart: async function ({ api, event, args, message, getLang }) {
        const input = args.join(" ").trim();

        if (!input)
            return message.reply(getLang("noInput"));

        if (!API_URL)
            return message.reply(getLang("noAPI"));

        let filePath;

        try {
            api.setMessageReaction("⏳", event.messageID, () => {}, true);

            const urlRegex =
                /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([a-zA-Z0-9_-]{11})/;

            let videoID = input.match(urlRegex)?.[1];

            if (!videoID) {
                const search = await axios.get(
                    `${API_URL}/api/ytb/search`,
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
            }

            const result = await axios.get(
                `${API_URL}/api/ytb/get`,
                {
                    params: {
                        id: videoID,
                        type: "video"
                    },
                    timeout: 30000
                }
            );

            const data = result.data?.data;

            if (!data?.downloadLink)
                throw new Error("Video download link unavailable");

            const title = data.title || "Video";

            await fs.ensureDir(CACHE_DIR);

            filePath = path.join(
                CACHE_DIR,
                `sizu_${Date.now()}.mp4`
            );

            const response = await axios.get(data.downloadLink, {
                responseType: "stream",
                timeout: 60000
            });

            const contentLength = Number(
                response.headers["content-length"] || 0
            );

            if (contentLength > MAX_SIZE) {
                response.data.destroy();
                throw new Error("Video is larger than 25 MB");
            }

            await pipeline(
                response.data,
                fs.createWriteStream(filePath)
            );

            if (!await fs.pathExists(filePath))
                throw new Error("Video file not found");

            if (await fs.stat(filePath).then(s => s.size) > MAX_SIZE)
                throw new Error("Video is larger than 25 MB");

            await new Promise((resolve, reject) => {
                message.reply({
                    body: getLang("success", title),
                    attachment: fs.createReadStream(filePath)
                }, err => {
                    if (err) reject(err);
                    else resolve();
                });
            });

            api.setMessageReaction("✅", event.messageID, () => {}, true);

        } catch (err) {
            console.error("[SIZU VIDEO]", err);

            api.setMessageReaction("❌", event.messageID, () => {}, true);

            return message.reply(
                getLang("error", err.message || "Download failed")
            );

        } finally {
            if (filePath) {
                await fs.remove(filePath).catch(console.error);
            }
        }
    }
};
