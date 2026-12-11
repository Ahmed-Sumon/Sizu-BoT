const fs = require("fs-extra");
const { utils } = global;

const VIDEO_URL = "https://files.catbox.moe/mu7ax3.gif";

async function replyWithVideo(message, body, callback) {
	try {
		const attachment = await utils.getStreamFromURL(VIDEO_URL);

		return message.reply({
			body,
			attachment
		}, callback);
	}
	catch (err) {
		console.error("[PREFIX VIDEO ERROR]", err);
		return message.reply(body, callback);
	}
}

module.exports = {
	config: {
		name: "prefix",
		version: "2.2",
		author: "Sumon",
		countDown: 5,
		role: 0,
		description: "CHANGE GROUP OR GLOBAL BOT PREFIX",
		category: "config",
		guide: {
			en:
				"{pn} <NEW PREFIX> : CHANGE GROUP PREFIX"
				+ "\nEXAMPLE: {pn} !"
				+ "\n\n{pn} <NEW PREFIX> -g : CHANGE GLOBAL PREFIX (ADMIN ONLY)"
				+ "\nEXAMPLE: {pn} ! -g"
				+ "\n\n{pn} reset : RESET GROUP PREFIX"
				+ "\n\nTYPE PREFIX TO VIEW CURRENT PREFIX"
		}
	},

	langs: {
		en: {
			usage:
				"╭━━━『 ⚠️ 𝗣𝗥𝗘𝗙𝗜𝗫 𝗛𝗘𝗟𝗣 』━━━╮\n" +
				"┃\n" +
				"┃ 🔰 𝗨𝗦𝗘: PREFIX <NEW PREFIX>\n" +
				"┃ 💎 𝗘𝗫𝗔𝗠𝗣𝗟𝗘: PREFIX !\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯",

			reset:
				"╭━━━『 ♻️ 𝗣𝗥𝗘𝗙𝗜𝗫 𝗥𝗘𝗦𝗘𝗧 』━━━╮\n" +
				"┃\n" +
				"┃ ✅ 𝗣𝗥𝗘𝗙𝗜𝗫 𝗥𝗘𝗦𝗘𝗧 𝗦𝗨𝗖𝗖𝗘𝗦𝗦𝗙𝗨𝗟𝗟𝗬!\n" +
				"┃\n" +
				"┃ 🌐 𝗗𝗘𝗙𝗔𝗨𝗟𝗧 𝗣𝗥𝗘𝗙𝗜𝗫: 【 %1 】\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯\n" +
				"⚡ 𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗦𝗨𝗠𝗢𝗡 ⚡",

			onlyAdmin:
				"╭━━━『 🚫 𝗔𝗖𝗖𝗘𝗦𝗦 𝗗𝗘𝗡𝗜𝗘𝗗 』━━━╮\n" +
				"┃\n" +
				"┃ ❌ 𝗔𝗗𝗠𝗜𝗡 𝗢𝗡𝗟𝗬!\n" +
				"┃\n" +
				"┃ 👑 𝗢𝗡𝗟𝗬 𝗕𝗢𝗧 𝗔𝗗𝗠𝗜𝗡𝗦\n" +
				"┃ 𝗖𝗔𝗡 𝗖𝗛𝗔𝗡𝗚𝗘 𝗚𝗟𝗢𝗕𝗔𝗟 𝗣𝗥𝗘𝗙𝗜𝗫!\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯",

			invalid:
				"╭━━━『 ❌ 𝗜𝗡𝗩𝗔𝗟𝗜𝗗 𝗣𝗥𝗘𝗙𝗜𝗫 』━━━╮\n" +
				"┃\n" +
				"┃ ⚠️ 𝗣𝗥𝗘𝗙𝗜𝗫 𝗠𝗨𝗦𝗧 𝗡𝗢𝗧 𝗘𝗫𝗖𝗘𝗘𝗗\n" +
				"┃ 𝟭𝟬 𝗖𝗛𝗔𝗥𝗔𝗖𝗧𝗘𝗥𝗦!\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯",

			confirmGlobal:
				"╭━━━『 🌐 𝗚𝗟𝗢𝗕𝗔𝗟 𝗣𝗥𝗘𝗙𝗜𝗫 』━━━╮\n" +
				"┃\n" +
				"┃ ⚙️ 𝗚𝗟𝗢𝗕𝗔𝗟 𝗣𝗥𝗘𝗙𝗜𝗫 𝗖𝗛𝗔𝗡𝗚𝗘\n" +
				"┃\n" +
				"┃ 🔰 𝗬𝗢𝗨 𝗔𝗥𝗘 𝗔𝗕𝗢𝗨𝗧 𝗧𝗢 𝗖𝗛𝗔𝗡𝗚𝗘\n" +
				"┃ 𝗧𝗛𝗘 𝗘𝗡𝗧𝗜𝗥𝗘 𝗕𝗢𝗧 𝗦𝗬𝗦𝗧𝗘𝗠!\n" +
				"┃\n" +
				"┃ 💙 𝗥𝗘𝗔𝗖𝗧 𝗧𝗢 𝗧𝗛𝗜𝗦 𝗠𝗘𝗦𝗦𝗔𝗚𝗘\n" +
				"┃ 𝗧𝗢 𝗖𝗢𝗡𝗙𝗜𝗥𝗠 𝗧𝗛𝗘 𝗖𝗛𝗔𝗡𝗚𝗘!\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯",

			confirmThisThread:
				"╭━━━『 💬 𝗚𝗥𝗢𝗨𝗣 𝗣𝗥𝗘𝗙𝗜𝗫 』━━━╮\n" +
				"┃\n" +
				"┃ 🔧 𝗚𝗥𝗢𝗨𝗣 𝗣𝗥𝗘𝗙𝗜𝗫 𝗖𝗛𝗔𝗡𝗚𝗘\n" +
				"┃\n" +
				"┃ 💬 𝗬𝗢𝗨 𝗔𝗥𝗘 𝗔𝗕𝗢𝗨𝗧 𝗧𝗢 𝗖𝗛𝗔𝗡𝗚𝗘\n" +
				"┃ 𝗧𝗛𝗜𝗦 𝗚𝗥𝗢𝗨𝗣'𝗦 𝗣𝗥𝗘𝗙𝗜𝗫!\n" +
				"┃\n" +
				"┃ 💙 𝗥𝗘𝗔𝗖𝗧 𝗧𝗢 𝗧𝗛𝗜𝗦 𝗠𝗘𝗦𝗦𝗔𝗚𝗘\n" +
				"┃ 𝗧𝗢 𝗖𝗢𝗡𝗙𝗜𝗥𝗠 𝗧𝗛𝗘 𝗖𝗛𝗔𝗡𝗚𝗘!\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯",

			successGlobal:
				"╭━━━『 👑 𝗚𝗟𝗢𝗕𝗔𝗟 𝗨𝗣𝗗𝗔𝗧𝗘𝗗 』━━━╮\n" +
				"┃\n" +
				"┃ ✅ 𝗚𝗟𝗢𝗕𝗔𝗟 𝗣𝗥𝗘𝗙𝗜𝗫 𝗖𝗛𝗔𝗡𝗚𝗘𝗗!\n" +
				"┃\n" +
				"┃ 🌐 𝗡𝗘𝗪 𝗣𝗥𝗘𝗙𝗜𝗫: 【 %1 】\n" +
				"┃\n" +
				"┃ 🚀 𝗘𝗡𝗧𝗜𝗥𝗘 𝗕𝗢𝗧 𝗦𝗬𝗦𝗧𝗘𝗠\n" +
				"┃ 𝗨𝗣𝗗𝗔𝗧𝗘𝗗 𝗦𝗨𝗖𝗖𝗘𝗦𝗦𝗙𝗨𝗟𝗟𝗬!\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯\n" +
				"⚡ 𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗦𝗨𝗠𝗢𝗡 ⚡",

			successThisThread:
				"╭━━━『 💎 𝗚𝗥𝗢𝗨𝗣 𝗨𝗣𝗗𝗔𝗧𝗘𝗗 』━━━╮\n" +
				"┃\n" +
				"┃ ✅ 𝗚𝗥𝗢𝗨𝗣 𝗣𝗥𝗘𝗙𝗜𝗫 𝗖𝗛𝗔𝗡𝗚𝗘𝗗!\n" +
				"┃\n" +
				"┃ 💬 𝗡𝗘𝗪 𝗣𝗥𝗘𝗙𝗜𝗫: 【 %1 】\n" +
				"┃\n" +
				"┃ 🚀 𝗚𝗥𝗢𝗨𝗣 𝗦𝗘𝗧𝗧𝗜𝗡𝗚𝗦\n" +
				"┃ 𝗨𝗣𝗗𝗔𝗧𝗘𝗗 𝗦𝗨𝗖𝗖𝗘𝗦𝗦𝗙𝗨𝗟𝗟𝗬!\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯\n" +
				"⚡ 𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗦𝗨𝗠𝗢𝗡 ⚡",

			myPrefix:
				"╭━━━『 ✨ 𝗣𝗥𝗘𝗙𝗜𝗫 𝗜𝗡𝗙𝗢 』━━━╮\n" +
				"┃\n" +
				"┃ 🤖 𝗚𝗟𝗢𝗕𝗔𝗟 𝗣𝗥𝗘𝗙𝗜𝗫\n" +
				"┃ ➤ 【 %1 】\n" +
				"┃\n" +
				"┃ 💬 𝗚𝗥𝗢𝗨𝗣 𝗣𝗥𝗘𝗙𝗜𝗫\n" +
				"┃ ➤ 【 %2 】\n" +
				"┃\n" +
				"┃ 👑 𝗗𝗘𝗩𝗘𝗟𝗢𝗣𝗘𝗥: 𝗦𝗨𝗠𝗢𝗡\n" +
				"┃\n" +
				"╰━━━━━━━━━━━━━━━━━━━━╯\n" +
				"💙 𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗦𝗨𝗠𝗢𝗡"
		}
	},

	onStart: async function ({
		message,
		role,
		args,
		commandName,
		event,
		threadsData,
		getLang
	}) {
		if (!args[0])
			return replyWithVideo(message, getLang("usage"));

		if (args[0].toLowerCase() === "reset") {
			await threadsData.set(
				event.threadID,
				null,
				"data.prefix"
			);

			return replyWithVideo(
				message,
				getLang("reset", global.GoatBot.config.prefix)
			);
		}

		const newPrefix = args[0];

		if (
			newPrefix.length > 10 ||
			!newPrefix.trim()
		) {
			return replyWithVideo(
				message,
				getLang("invalid")
			);
		}

		const formSet = {
			commandName,
			author: event.senderID,
			newPrefix,
			setGlobal: false
		};

		if (args[1] === "-g") {
			if (role < 2)
				return replyWithVideo(
					message,
					getLang("onlyAdmin")
				);

			formSet.setGlobal = true;
		}

		return replyWithVideo(
			message,
			getLang(
				formSet.setGlobal
					? "confirmGlobal"
					: "confirmThisThread"
			),
			(err, info) => {
				if (err || !info)
					return;

				formSet.messageID = info.messageID;

				global.GoatBot.onReaction.set(
					info.messageID,
					formSet
				);
			}
		);
	},

	onReaction: async function ({
		message,
		threadsData,
		event,
		Reaction,
		getLang
	}) {
		const {
			author,
			newPrefix,
			setGlobal,
			messageID
		} = Reaction;

		if (event.userID !== author)
			return;

		// DELETE OLD CONFIRMATION MESSAGE
		try {
			await message.unsend(messageID);
		}
		catch (err) {
			console.error("[PREFIX DELETE ERROR]", err);
		}

		if (setGlobal) {
			global.GoatBot.config.prefix = newPrefix;

			fs.writeFileSync(
				global.client.dirConfig,
				JSON.stringify(
					global.GoatBot.config,
					null,
					2
				)
			);

			return replyWithVideo(
				message,
				getLang("successGlobal", newPrefix)
			);
		}

		await threadsData.set(
			event.threadID,
			newPrefix,
			"data.prefix"
		);

		return replyWithVideo(
			message,
			getLang("successThisThread", newPrefix)
		);
	},

	onChat: async function ({
		event,
		message,
		getLang
	}) {
		if (
			event.body &&
			event.body.trim().toLowerCase() === "prefix"
		) {
			return () => {
				return replyWithVideo(
					message,
					getLang(
						"myPrefix",
						global.GoatBot.config.prefix,
						utils.getPrefix(event.threadID)
					)
				);
			};
		}
	}
};
