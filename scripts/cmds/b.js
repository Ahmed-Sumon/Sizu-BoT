"use strict";

module.exports = {
  config: {
    name: "b",
    version: "1.0.0",
    author: "Sumon",
    countDown: 2,
    role: 0,
    shortDescription: "Bump replied message",
    longDescription: "Bump any replied message",
    category: "utility",
    guide: "{pn}"
  },

  onStart: async function ({ api, event }) {
    try {
      const reply = event.messageReply;

      if (!reply) {
        return api.sendMessage(
          "⚠️ Please reply to a message to bump it.",
          event.threadID,
          event.messageID
        );
      }

      const threadID = event.threadID;

      // Bump text message
      if (reply.body) {
        await api.sendMessage(reply.body, threadID);
      }

      // Bump attachments
      if (reply.attachments && reply.attachments.length > 0) {
        for (const attachment of reply.attachments) {
          if (attachment.type === "photo") {
            await api.sendMessage({
              attachment: await global.utils.getStreamFromURL(
                attachment.url
              )
            }, threadID);
          } 
          else if (attachment.type === "video") {
            await api.sendMessage({
              attachment: await global.utils.getStreamFromURL(
                attachment.url
              )
            }, threadID);
          }
          else if (attachment.type === "audio") {
            await api.sendMessage({
              attachment: await global.utils.getStreamFromURL(
                attachment.url
              )
            }, threadID);
          }
        }
      }

      if (!reply.body && (!reply.attachments || !reply.attachments.length)) {
        return api.sendMessage(
          "❌ Unable to bump this message.",
          threadID,
          event.messageID
        );
      }

    } catch (error) {
      console.error("BUMP ERROR:", error);
      api.sendMessage(
        "❌ Bump failed. Please try again.",
        event.threadID,
        event.messageID
      );
    }
  }
};
