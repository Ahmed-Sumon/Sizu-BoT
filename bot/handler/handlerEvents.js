const fs = require("fs-extra");
const path = require("path");
const nullAndUndefined = [undefined, null];

function getType(obj) {
	return Object.prototype.toString.call(obj).slice(8, -1);
}

function getRole(threadData, senderID) {
	const adminBot = global.GoatBot.config.adminBot || [];
	if (!senderID) return 0;
	const adminBox = threadData ? threadData.adminIDs || [] : [];
	return adminBot.includes(senderID) ? 2 : adminBox.includes(senderID) ? 1 : 0;
}

function getText(type, reason, time, targetID, lang) {
	const utils = global.utils;
	if (type == "userBanned")
		return utils.getText({ lang, head: "handlerEvents" }, "userBanned", reason, time, targetID);
	else if (type == "threadBanned")
		return utils.getText({ lang, head: "handlerEvents" }, "threadBanned", reason, time, targetID);
	else if (type == "onlyAdminBox")
		return utils.getText({ lang, head: "handlerEvents" }, "onlyAdminBox");
	else if (type == "onlyAdminBot")
		return utils.getText({ lang, head: "handlerEvents" }, "onlyAdminBot");
}

function replaceShortcutInLang(text, prefix, commandName) {
	return text
		.replace(/\{(?:p|prefix)\}/g, prefix)
		.replace(/\{(?:n|name)\}/g, commandName)
		.replace(/\{pn\}/g, `${prefix}${commandName}`);
}

function getRoleConfig(utils, command, isGroup, threadData, commandName) {
	let roleConfig;

	if (utils.isNumber(command.config.role)) {
		roleConfig = { onStart: command.config.role };
	}
	else if (typeof command.config.role == "object" && !Array.isArray(command.config.role)) {
		if (!command.config.role.onStart)
			command.config.role.onStart = 0;
		roleConfig = command.config.role;
	}
	else {
		roleConfig = { onStart: 0 };
	}

	if (isGroup)
		roleConfig.onStart = threadData.data.setRole?.[commandName] ?? roleConfig.onStart;

	for (const key of ["onChat", "onStart", "onReaction", "onReply"]) {
		if (roleConfig[key] == undefined)
			roleConfig[key] = roleConfig.onStart;
	}

	return roleConfig;
}

function isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, lang) {
	const config = global.GoatBot.config;
	const { adminBot, hideNotiMessage } = config;

	const infoBannedUser = userData.banned;
	if (infoBannedUser.status == true) {
		const { reason, date } = infoBannedUser;
		if (hideNotiMessage.userBanned == false)
			message.reply(getText("userBanned", reason, date, senderID, lang));
		return true;
	}

	if (
		config.adminOnly.enable == true &&
		!adminBot.includes(senderID) &&
		!config.adminOnly.ignoreCommand.includes(commandName)
	) {
		if (hideNotiMessage.adminOnly == false)
			message.reply(getText("onlyAdminBot", null, null, null, lang));
		return true;
	}

	if (isGroup == true) {
		if (
			threadData.data.onlyAdminBox === true &&
			!threadData.adminIDs.includes(senderID) &&
			!(threadData.data.ignoreCommanToOnlyAdminBox || []).includes(commandName)
		) {
			if (!threadData.data.hideNotiMessageOnlyAdminBox)
				message.reply(getText("onlyAdminBox", null, null, null, lang));
			return true;
		}

		const infoBannedThread = threadData.banned;
		if (infoBannedThread.status == true) {
			const { reason, date } = infoBannedThread;
			if (hideNotiMessage.threadBanned == false)
				message.reply(getText("threadBanned", reason, date, threadID, lang));
			return true;
		}
	}

	return false;
}

function createGetText2(langCode, pathCustomLang, prefix, command) {
	const commandType = command.config.countDown ? "command" : "command event";
	const commandName = command.config.name;
	let customLang = {};
	let getText2 = () => {};

	if (fs.existsSync(pathCustomLang))
		customLang = require(pathCustomLang)[commandName]?.text || {};

	if (command.langs || customLang || {}) {
		getText2 = function (key, ...args) {
			let lang = command.langs?.[langCode]?.[key] || customLang[key] || "";
			lang = replaceShortcutInLang(lang, prefix, commandName);

			for (let i = args.length - 1; i >= 0; i--)
				lang = lang.replace(new RegExp(`%${i + 1}`, "g"), args[i]);

			return lang || `❌ Can't find text on language "${langCode}" for ${commandType} "${commandName}" with key "${key}"`;
		};
	}

	return getText2;
}

module.exports = function (
	api,
	threadModel,
	userModel,
	dashBoardModel,
	globalModel,
	usersData,
	threadsData,
	dashBoardData,
	globalData
) {
	return async function (event, message) {
		const { utils, client, GoatBot } = global;
		const { getPrefix, removeHomeDir, log, getTime } = utils;
		const { config, configCommands: { envGlobal, envCommands, envEvents } } = GoatBot;
		const { autoRefreshThreadInfoFirstTime } = config.database;
		let { hideNotiMessage = {} } = config;

		const { body, messageID, threadID, isGroup } = event;

		if (!threadID)
			return;

		const senderID = event.userID || event.senderID || event.author;

		let threadData = global.db.allThreadData.find(t => t.threadID == threadID);
		let userData = global.db.allUserData.find(u => u.userID == senderID);

		if (!userData && !isNaN(senderID))
			userData = await usersData.create(senderID);

		if (event.isE2EE) {
			if (!threadData)
				threadData = {
					settings: {},
					data: {},
					adminIDs: [],
					members: [],
					banned: { status: false }
				};

			if (!userData)
				userData = {
					userID: senderID,
					name: "",
					exp: 0,
					money: 0,
					banned: { status: false },
					settings: {},
					data: {}
				};
		}
		else {
			if (!threadData && !isNaN(threadID)) {
				if (global.temp.createThreadDataError.includes(threadID))
					return;

				threadData = await threadsData.create(threadID);
				global.db.receivedTheFirstMessage[threadID] = true;
			}
			else {
				if (
					autoRefreshThreadInfoFirstTime === true &&
					!global.db.receivedTheFirstMessage[threadID]
				) {
					global.db.receivedTheFirstMessage[threadID] = true;
					await threadsData.refreshInfo(threadID);
				}
			}
		}

		if (typeof threadData.settings.hideNotiMessage == "object")
			hideNotiMessage = threadData.settings.hideNotiMessage;

		const langCode = threadData.data.lang || config.language || "en";

		// =====================================================
		// GROUP MESSAGE EFFECT
		// Applies the Angry Avatar effect ONLY for English (en)
		// text-only replies in groups (skips attachments).
		// =====================================================
		if (
			isGroup === true &&
			langCode === "en" &&
			message &&
			typeof message.reply === "function"
		) {
			const originalReply = message.reply.bind(message);

			message.reply = function (content, ...args) {
				if (typeof content === "string") {
					return originalReply({
						body: content,
						effect: "avatar_angry"
					}, ...args);
				}

				if (
					content &&
					typeof content === "object" &&
					!Buffer.isBuffer(content) &&
					!content.attachment
				) {
					return originalReply({
						...content,
						effect: "avatar_angry"
					}, ...args);
				}

				return originalReply(content, ...args);
			};
		}
		// =====================================================

		// Automatic read receipt.
		if (
			!event.isE2EE &&
			event.type !== "typ" &&
			event.type !== "presence" &&
			typeof api.markAsRead === "function"
		) {
			try {
				const autoseenPath = path.join(
					__dirname,
					"..",
					"..",
					"scripts/cmds/cache/autoseen.json"
				);

				const autoseenOn =
					!fs.existsSync(autoseenPath) ||
					(fs.readJsonSync(autoseenPath, { throws: false }) || { status: true }).status !== false;

				if (autoseenOn)
					api.markAsRead(threadID).catch(() => {});
			}
			catch {}
		}

		// Automatic delivered receipt.
		if (
			!event.isE2EE &&
			event.type !== "typ" &&
			event.type !== "presence" &&
			threadID &&
			event.messageID &&
			typeof api.markAsDelivered === "function"
		) {
			try {
				Promise.resolve(api.markAsDelivered(threadID, event.messageID)).catch(() => {});
			}
			catch {}
		}

		const prefix = event.isE2EE ? config.prefix : getPrefix(threadID);
		const role = getRole(threadData, senderID);

		const parameters = {
			api,
			usersData,
			threadsData,
			message,
			event,
			userModel,
			threadModel,
			prefix,
			dashBoardModel,
			globalModel,
			dashBoardData,
			globalData,
			envCommands,
			envEvents,
			envGlobal,
			role,

			removeCommandNameFromBody: function (body_, prefix_, commandName_) {
				if ([body_, prefix_, commandName_].every(x => nullAndUndefined.includes(x)))
					throw new Error("Please provide body, prefix and commandName to use this function.");

				for (let i = 0; i < arguments.length; i++) {
					if (typeof arguments[i] != "string")
						throw new Error(`Parameter "${i + 1}" must be a string, but got "${getType(arguments[i])}"`);
				}

				return body_.replace(
					new RegExp(`^${prefix_}(\\s+|)${commandName_}`, "i"),
					""
				).trim();
			}
		};

		function createMessageSyntaxError(commandName) {
			message.SyntaxError = async function () {
				return await message.reply(
					utils.getText(
						{ lang: langCode, head: "handlerEvents" },
						"commandSyntaxError",
						prefix,
						commandName
					)
				);
			};
		}

		// =====================================================
		// COMMAND HANDLER
		// =====================================================
		let isUserCallCommand = false;

		async function onStart() {
			if (!body) return;

			const noPrefixEnable = global.GoatBot.config.noPrefix?.enable === true;
			const isAdminBot = (global.GoatBot.config.adminBot || []).includes(senderID);

			let usedPrefix = prefix;
			let bodyToParse = body;

			if (body.startsWith(prefix)) {
				bodyToParse = body;
				usedPrefix = prefix;
			}
			else if (noPrefixEnable && isAdminBot) {
				const possibleCmd = body.trim().split(/ +/)[0].toLowerCase();
				const cmdExists =
					GoatBot.commands.has(possibleCmd) ||
					GoatBot.commands.has(GoatBot.aliases.get(possibleCmd));

				if (!cmdExists) return;

				usedPrefix = "";
				bodyToParse = body;
			}
			else {
				return;
			}

			const dateNow = Date.now();
			const args = bodyToParse.slice(usedPrefix.length).trim().split(/ +/);

			let commandName = args.shift().toLowerCase();
			let command =
				GoatBot.commands.get(commandName) ||
				GoatBot.commands.get(GoatBot.aliases.get(commandName));

			const aliasesData = threadData.data.aliases || {};

			for (const cmdName in aliasesData) {
				if (aliasesData[cmdName].includes(commandName)) {
					command = GoatBot.commands.get(cmdName);
					break;
				}
			}

			if (command)
				commandName = command.config.name;

			function removeCommandNameFromBody(body_, prefix_, commandName_) {
				if (arguments.length) {
					if (typeof body_ != "string")
						throw new Error(`The first argument must be a string, but got "${getType(body_)}"`);

					if (typeof prefix_ != "string")
						throw new Error(`The second argument must be a string, but got "${getType(prefix_)}"`);

					if (typeof commandName_ != "string")
						throw new Error(`The third argument must be a string, but got "${getType(commandName_)}"`);

					return body_.replace(
						new RegExp(`^${prefix_}(\\s+|)${commandName_}`, "i"),
						""
					).trim();
				}

				return body.replace(
					new RegExp(`^${usedPrefix}(\\s+|)${commandName}`, "i"),
					""
				).trim();
			}

			if (
				isBannedOrOnlyAdmin(
					userData,
					threadData,
					senderID,
					threadID,
					isGroup,
					commandName,
					message,
					langCode
				)
			) return;

			if (!command) {
				if (!hideNotiMessage.commandNotFound && (!commandName || commandName.trim() === ""))
					return await message.reply(
						utils.getText({ lang: langCode, head: "handlerEvents" }, "prefixOnly", prefix)
					);

				if (!hideNotiMessage.commandNotFound && commandName) {
					const input = commandName.toLowerCase();
					const allCommands = Array.from(GoatBot.commands.keys());

					function levenDist(a, b) {
						const m = a.length;
						const n = b.length;
						const dp = Array.from(
							{ length: m + 1 },
							(_, i) => Array.from({ length: n + 1 }, (_, j) => i || j)
						);

						for (let i = 1; i <= m; i++) {
							for (let j = 1; j <= n; j++) {
								dp[i][j] = a[i - 1] === b[j - 1]
									? dp[i - 1][j - 1]
									: 1 + Math.min(
										dp[i][j - 1],
										dp[i - 1][j],
										dp[i - 1][j - 1]
									);
							}
						}

						return dp[m][n];
					}

					const scored = allCommands.map(cmd => {
						const c = cmd.toLowerCase();
						const substringBonus =
							input.includes(c) || c.includes(input) ? -100 : 0;

						return {
							cmd,
							score: levenDist(input, c) + substringBonus
						};
					});

					scored.sort((a, b) => a.score - b.score);

					const bestScore = scored[0]?.score ?? 999;
					const top = scored
						.filter(s => s.score <= bestScore + 1)
						.slice(0, 3)
						.map(s => `› ${prefix}${s.cmd}`);

					return await message.reply(
						utils.getText(
							{ lang: langCode, head: "handlerEvents" },
							"commandNotFoundSuggestion",
							top.join("\n"),
							prefix
						)
					);
				}
				else {
					return true;
				}
			}

			const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
			const needRole = roleConfig.onStart;

			if (needRole > role) {
				if (!hideNotiMessage.needRoleToUseCmd) {
					if (needRole == 1)
						return await message.reply(
							utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdmin", commandName)
						);
					else if (needRole == 2)
						return await message.reply(
							utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2", commandName)
						);
				}
				else {
					return true;
				}
			}

			if (!client.countDown[commandName])
				client.countDown[commandName] = {};

			const timestamps = client.countDown[commandName];
			let getCoolDown = command.config.countDown;

			if (!getCoolDown && getCoolDown != 0 || isNaN(getCoolDown))
				getCoolDown = 1;

			const cooldownCommand = getCoolDown * 1000;

			if (timestamps[senderID]) {
				const expirationTime = timestamps[senderID] + cooldownCommand;

				if (dateNow < expirationTime) {
					return await message.reply(
						utils.getText(
							{ lang: langCode, head: "handlerEvents" },
							"waitingForCommand",
							((expirationTime - dateNow) / 1000).toString().slice(0, 3)
						)
					);
				}
			}

			const time = getTime("DD/MM/YYYY HH:mm:ss");
			isUserCallCommand = true;

			try {
				(async () => {
					const analytics = await globalData.get("analytics", "data", {});
					if (!analytics[commandName])
						analytics[commandName] = 0;

					analytics[commandName]++;
					await globalData.set("analytics", analytics, "data");
				})();

				createMessageSyntaxError(commandName);

				const getText2 = createGetText2(
					langCode,
					`${process.cwd()}/languages/cmds/${langCode}.js`,
					prefix,
					command
				);

				await command.onStart({
					...parameters,
					args,
					commandName,
					getLang: getText2,
					removeCommandNameFromBody
				});

				timestamps[senderID] = dateNow;

				log.info(
					"CALL COMMAND",
					`${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`
				);
			}
			catch (err) {
				log.err("CALL COMMAND", `An error occurred when calling command ${commandName}`, err);

				return await message.reply(
					utils.getText(
						{ lang: langCode, head: "handlerEvents" },
						"errorOccurred",
						time,
						commandName,
						removeHomeDir(
							err.stack
								? err.stack.split("\n").slice(0, 5).join("\n")
								: JSON.stringify(err, null, 2)
						)
					)
				);
			}
		}

		// =====================================================
		// ON CHAT
		// =====================================================
		async function onChat() {
			const allOnChat = GoatBot.onChat || [];
			const args = body ? body.split(/ +/) : [];

			for (const key of allOnChat) {
				const command = GoatBot.commands.get(key);
				if (!command) continue;

				const commandName = command.config.name;
				const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);

				if (roleConfig.onChat > role)
					continue;

				const getText2 = createGetText2(
					langCode,
					`${process.cwd()}/languages/cmds/${langCode}.js`,
					prefix,
					command
				);

				const time = getTime("DD/MM/YYYY HH:mm:ss");
				createMessageSyntaxError(commandName);

				if (typeof command.onChat != "function") {
					if (!global.GoatBot._onChatBrokenLogged)
						global.GoatBot._onChatBrokenLogged = new Set();

					if (!global.GoatBot._onChatBrokenLogged.has(commandName)) {
						global.GoatBot._onChatBrokenLogged.add(commandName);
						log.err("ON CHAT", `Command "${commandName}" has no onChat function.`);
					}

					continue;
				}

				const defaultOnChat = command.onChat;
				command.onChat = async function () {
					return defaultOnChat(...arguments);
				};

				command.onChat({
					...parameters,
					isUserCallCommand,
					args,
					commandName,
					getLang: getText2
				})
					.then(async handler => {
						if (typeof handler == "function") {
							if (
								isBannedOrOnlyAdmin(
									userData,
									threadData,
									senderID,
									threadID,
									isGroup,
									commandName,
									message,
									langCode
								)
							) return;

							try {
								await handler();
								log.info(
									"onChat",
									`${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`
								);
							}
							catch (err) {
								await message.reply(
									utils.getText(
										{ lang: langCode, head: "handlerEvents" },
										"errorOccurred2",
										time,
										commandName,
										removeHomeDir(
											err.stack
												? err.stack.split("\n").slice(0, 5).join("\n")
												: JSON.stringify(err, null, 2)
										)
									)
								);
							}
						}
					})
					.catch(err => {
						log.err("onChat", `Error in onChat command ${commandName}`, err);
					});
			}
		}

		// =====================================================
		// ON ANY EVENT
		// =====================================================
		async function onAnyEvent() {
			const allOnAnyEvent = GoatBot.onAnyEvent || [];
			let args = [];

			if (typeof event.body == "string" && event.body.startsWith(prefix))
				args = event.body.split(/ +/);

			for (const key of allOnAnyEvent) {
				if (typeof key !== "string") continue;

				const command = GoatBot.commands.get(key);
				if (!command) continue;

				const commandName = command.config.name;
				const time = getTime("DD/MM/YYYY HH:mm:ss");
				createMessageSyntaxError(commandName);

				const getText2 = createGetText2(
					langCode,
					`${process.cwd()}/languages/events/${langCode}.js`,
					prefix,
					command
				);

				const defaultOnAnyEvent = command.onAnyEvent;
				command.onAnyEvent = async function () {
					return defaultOnAnyEvent(...arguments);
				};

				command.onAnyEvent({
					...parameters,
					args,
					commandName,
					getLang: getText2
				})
					.then(async handler => {
						if (typeof handler == "function") {
							try {
								await handler();
								log.info(
									"onAnyEvent",
									`${commandName} | ${senderID} | ${userData.name} | ${threadID}`
								);
							}
							catch (err) {
								message.reply(
									utils.getText(
										{ lang: langCode, head: "handlerEvents" },
										"errorOccurred7",
										time,
										commandName,
										removeHomeDir(
											err.stack
												? err.stack.split("\n").slice(0, 5).join("\n")
												: JSON.stringify(err, null, 2)
										)
									)
								);

								log.err("onAnyEvent", `Error in onAnyEvent command ${commandName}`, err);
							}
						}
					})
					.catch(err => {
						log.err("onAnyEvent", `Error in onAnyEvent command ${commandName}`, err);
					});
			}
		}

		// =====================================================
		// ON FIRST CHAT
		// =====================================================
		async function onFirstChat() {
			const allOnFirstChat = GoatBot.onFirstChat || [];
			const args = body ? body.split(/ +/) : [];

			for (const itemOnFirstChat of allOnFirstChat) {
				const { commandName, threadIDsChattedFirstTime } = itemOnFirstChat;
				if (threadIDsChattedFirstTime.includes(threadID))
					continue;

				const command = GoatBot.commands.get(commandName);
				if (!command) continue;

				itemOnFirstChat.threadIDsChattedFirstTime.push(threadID);

				const getText2 = createGetText2(
					langCode,
					`${process.cwd()}/languages/cmds/${langCode}.js`,
					prefix,
					command
				);

				const time = getTime("DD/MM/YYYY HH:mm:ss");
				createMessageSyntaxError(commandName);

				const defaultOnFirstChat = command.onFirstChat;
				command.onFirstChat = async function () {
					return defaultOnFirstChat(...arguments);
				};

				command.onFirstChat({
					...parameters,
					isUserCallCommand,
					args,
					commandName,
					getLang: getText2
				})
					.then(async handler => {
						if (typeof handler == "function") {
							if (
								isBannedOrOnlyAdmin(
									userData,
									threadData,
									senderID,
									threadID,
									isGroup,
									commandName,
									message,
									langCode
								)
							) return;

							try {
								await handler();
								log.info(
									"onFirstChat",
									`${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`
								);
							}
							catch (err) {
								await message.reply(
									utils.getText(
										{ lang: langCode, head: "handlerEvents" },
										"errorOccurred2",
										time,
										commandName,
										removeHomeDir(
											err.stack
												? err.stack.split("\n").slice(0, 5).join("\n")
												: JSON.stringify(err, null, 2)
										)
									)
								);
							}
						}
					})
					.catch(err => {
						log.err("onFirstChat", `Error in onFirstChat command ${commandName}`, err);
					});
			}
		}

		// =====================================================
		// ON REPLY
		// =====================================================
		async function onReply() {
			if (!event.messageReply) return;

			const { onReply } = GoatBot;
			const Reply = onReply.get(event.messageReply.messageID);
			if (!Reply) return;

			Reply.delete = () => onReply.delete(messageID);

			const commandName = Reply.commandName;

			if (!commandName) {
				message.reply(
					utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommandName")
				);
				return log.err("onReply", "Can't find command name to execute this reply!", Reply);
			}

			const command = GoatBot.commands.get(commandName);

			if (!command) {
				message.reply(
					utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommand", commandName)
				);
				return log.err("onReply", `Command "${commandName}" not found`, Reply);
			}

			const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
			const needRole = roleConfig.onReply;

			if (needRole > role) {
				if (!hideNotiMessage.needRoleToUseCmdOnReply) {
					if (needRole == 1)
						return await message.reply(
							utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminToUseOnReply", commandName)
						);
					else if (needRole == 2)
						return await message.reply(
							utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2ToUseOnReply", commandName)
						);
				}
				else {
					return true;
				}
			}

			const getText2 = createGetText2(
				langCode,
				`${process.cwd()}/languages/cmds/${langCode}.js`,
				prefix,
				command
			);

			const time = getTime("DD/MM/YYYY HH:mm:ss");

			try {
				const args = body ? body.split(/ +/) : [];
				createMessageSyntaxError(commandName);

				if (
					isBannedOrOnlyAdmin(
						userData,
						threadData,
						senderID,
						threadID,
						isGroup,
						commandName,
						message,
						langCode
					)
				) return;

				await command.onReply({
					...parameters,
					Reply,
					args,
					commandName,
					getLang: getText2
				});

				log.info(
					"onReply",
					`${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`
				);
			}
			catch (err) {
				log.err("onReply", `Error in onReply command ${commandName}`, err);

				await message.reply(
					utils.getText(
						{ lang: langCode, head: "handlerEvents" },
						"errorOccurred3",
						time,
						commandName,
						removeHomeDir(
							err.stack
								? err.stack.split("\n").slice(0, 5).join("\n")
								: JSON.stringify(err, null, 2)
						)
					)
				);
			}
		}

		// =====================================================
		// ON REACTION
		// =====================================================
		async function onReaction() {
			const { onReaction } = GoatBot;
			const Reaction = onReaction.get(messageID);
			if (!Reaction) return;

			Reaction.delete = () => onReaction.delete(messageID);

			const commandName = Reaction.commandName;

			if (!commandName) {
				message.reply(
					utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommandName")
				);
				return log.err("onReaction", "Can't find command name to execute this reaction!", Reaction);
			}

			const command = GoatBot.commands.get(commandName);

			if (!command) {
				message.reply(
					utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommand", commandName)
				);
				return log.err("onReaction", `Command "${commandName}" not found`, Reaction);
			}

			const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
			const needRole = roleConfig.onReaction;

			if (needRole > role) {
				if (!hideNotiMessage.needRoleToUseOnReaction) {
					if (needRole == 1)
						return await message.reply(
							utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminToUseOnReaction", commandName)
						);
					else if (needRole == 2)
						return await message.reply(
							utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2ToUseOnReaction", commandName)
						);
				}
				else {
					return true;
				}
			}

			const time = getTime("DD/MM/YYYY HH:mm:ss");

			try {
				const getText2 = createGetText2(
					langCode,
					`${process.cwd()}/languages/cmds/${langCode}.js`,
					prefix,
					command
				);

				const args = [];
				createMessageSyntaxError(commandName);

				if (
					isBannedOrOnlyAdmin(
						userData,
						threadData,
						senderID,
						threadID,
						isGroup,
						commandName,
						message,
						langCode
					)
				) return;

				await command.onReaction({
					...parameters,
					Reaction,
					args,
					commandName,
					getLang: getText2
				});

				log.info(
					"onReaction",
					`${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${event.reaction}`
				);
			}
			catch (err) {
				log.err("onReaction", `Error in onReaction command ${commandName}`, err);

				await message.reply(
					utils.getText(
						{ lang: langCode, head: "handlerEvents" },
						"errorOccurred4",
						time,
						commandName,
						removeHomeDir(
							err.stack
								? err.stack.split("\n").slice(0, 5).join("\n")
								: JSON.stringify(err, null, 2)
						)
					)
				);
			}
		}

		// =====================================================
		// EVENT COMMAND
		// =====================================================
		async function handlerEvent() {
			const { author } = event;
			const allEventCommand = GoatBot.eventCommands.entries();

			for (const [key] of allEventCommand) {
				const getEvent = GoatBot.eventCommands.get(key);
				if (!getEvent) continue;

				const commandName = getEvent.config.name;

				const getText2 = createGetText2(
					langCode,
					`${process.cwd()}/languages/events/${langCode}.js`,
					prefix,
					getEvent
				);

				const time = getTime("DD/MM/YYYY HH:mm:ss");

				try {
					const handler = await getEvent.onStart({
						...parameters,
						commandName,
						getLang: getText2
					});

					if (typeof handler == "function") {
						await handler();

						log.info(
							"EVENT COMMAND",
							`Event: ${commandName} | ${author} | ${userData.name} | ${threadID}`
						);
					}
				}
				catch (err) {
					log.err("EVENT COMMAND", `Error in event command ${commandName}`, err);

					await message.reply(
						utils.getText(
							{ lang: langCode, head: "handlerEvents" },
							"errorOccurred5",
							time,
							commandName,
							removeHomeDir(
								err.stack
									? err.stack.split("\n").slice(0, 5).join("\n")
									: JSON.stringify(err, null, 2)
							)
						)
					);
				}
			}
		}

		// =====================================================
		// ON EVENT
		// =====================================================
		async function onEvent() {
			const allOnEvent = GoatBot.onEvent || [];
			const args = [];
			const { author } = event;

			for (const key of allOnEvent) {
				if (typeof key !== "string") continue;

				const command = GoatBot.commands.get(key);
				if (!command) continue;

				const commandName = command.config.name;
				const time = getTime("DD/MM/YYYY HH:mm:ss");

				createMessageSyntaxError(commandName);

				const getText2 = createGetText2(
					langCode,
					`${process.cwd()}/languages/events/${langCode}.js`,
					prefix,
					command
				);

				const defaultOnEvent = command.onEvent;
				command.onEvent = async function () {
					return defaultOnEvent(...arguments);
				};

				command.onEvent({
					...parameters,
					args,
					commandName,
					getLang: getText2
				})
					.then(async handler => {
						if (typeof handler == "function") {
							try {
								await handler();

								log.info(
									"onEvent",
									`${commandName} | ${author} | ${userData.name} | ${threadID}`
								);
							}
							catch (err) {
								message.reply(
									utils.getText(
										{ lang: langCode, head: "handlerEvents" },
										"errorOccurred6",
										time,
										commandName,
										removeHomeDir(
											err.stack
												? err.stack.split("\n").slice(0, 5).join("\n")
												: JSON.stringify(err, null, 2)
										)
									)
								);

								log.err("onEvent", `Error in onEvent command ${commandName}`, err);
							}
						}
					})
					.catch(err => {
						log.err("onEvent", `Error in onEvent command ${commandName}`, err);
					});
			}
		}

		// =====================================================
		// PRESENCE
		// =====================================================
		async function presence() {
			// Add presence handling here if needed.
		}

		// =====================================================
		// READ RECEIPT
		// =====================================================
		async function read_receipt() {
			// Add read receipt handling here if needed.
		}

		// =====================================================
		// TYPING INDICATOR
		// =====================================================
		async function typ() {
			// Add typing handling here if needed.
		}

		return {
			onAnyEvent,
			onFirstChat,
			onChat,
			onStart,
			onReaction,
			onReply,
			onEvent,
			handlerEvent,
			presence,
			read_receipt,
			typ
		};
	};
};
