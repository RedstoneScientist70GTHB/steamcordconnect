require('dotenv').config();
const readline = require('readline');
const SteamUser = require('steam-user');
const { Client, GatewayIntentBits } = require('discord.js');

const { DISCORD_TOKEN, DISCORD_CHANNEL_ID, STEAM_USER, STEAM_PASS, STEAM_FRIEND_ID } = process.env;

const steam = new SteamUser();
const discord = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

steam.logOn({ accountName: STEAM_USER, password: STEAM_PASS });

steam.on('steamGuard', (domain, callback) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question('Steam Guard code: ', (code) => { rl.close(); callback(code.trim()); });
});

steam.on('loggedOn', () => {
  console.log('Steam: logged in');
  steam.setPersona(SteamUser.EPersonaState.Online);
});
steam.on('error', (err) => console.error('Steam error:', err));

steam.on('friendMessage', async (steamID, message) => {
  if (steamID.getSteamID64() !== STEAM_FRIEND_ID) return;
  try {
    const channel = await discord.channels.fetch(DISCORD_CHANNEL_ID);
    await channel.send({ content: `**[Steam]** ${message}`.slice(0, 2000), allowedMentions: { parse: [] } });
  } catch (e) { console.error('Discord send failed:', e); }
});

discord.once('ready', () => console.log(`Discord: logged in as ${discord.user.tag}`));
discord.on('messageCreate', (msg) => {
  if (msg.author.bot || msg.channelId !== DISCORD_CHANNEL_ID || !msg.content) return;
  const name = msg.member?.displayName ?? msg.author.username;
  steam.chat.sendFriendMessage(STEAM_FRIEND_ID, `[Discord] ${name}: ${msg.content}`.slice(0, 2000))
    .catch((e) => console.error('Steam send failed:', e));
});
discord.login(DISCORD_TOKEN);
