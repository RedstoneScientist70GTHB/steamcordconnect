require('dotenv').config();
const readline = require('readline');
const SteamUser = require('steam-user');
const { Client, GatewayIntentBits } = require('discord.js');
const { DISCORD_TOKEN, DISCORD_CHANNEL_ID, STEAM_USER, STEAM_PASS, STEAM_CHAT_GROUP_ID, STEAM_CHAT_ID } = process.env;
const steam = new SteamUser();
const discord = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });
const names = new Map();
async function steamName(sid) {
const id = sid.getSteamID64();
if (names.has(id)) return names.get(id);
try { const r = await steam.getPersonas([id]); const n = r.personas[id]?.player_name || id; names.set(id, n); return n; } catch (e) { return id; }
}
steam.logOn({ accountName: STEAM_USER, password: STEAM_PASS });
steam.on('steamGuard', (d, cb) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question('Steam Guard code: ', (c) => { rl.close(); cb(c.trim()); }); });
steam.on('loggedOn', async () => {
console.log('Steam: logged in');
steam.setPersona(SteamUser.EPersonaState.Online);
try {
const res = await steam.chat.getGroups();
for (const g of Object.values(res.chat_room_groups)) {
const s = g.group_summary;
for (const room of s.chat_rooms) console.log(`Group "${s.chat_group_name}", room "${room.chat_name}": STEAM_CHAT_GROUP_ID=${s.chat_group_id} STEAM_CHAT_ID=${room.chat_id}`);
}
} catch (e) { console.error('Could not list groups:', e); }
});
steam.on('error', (e) => console.error('Steam error:', e));
steam.chat.on('chatRoomGroupSelfStateChange', (d) => {
const inv = SteamUser.EChatRoomMemberStateChange?.Invited;
if ((d.user_action === 'Invited' || d.user_action === inv) && d.group_summary) {
steam.chat.joinGroup(d.group_summary.chat_group_id).then(() => console.log('Joined group')).catch((e) => console.error('Join failed:', e));
}
});
steam.chat.on('chatMessage', async (m) => {
if (String(m.chat_group_id) !== STEAM_CHAT_GROUP_ID || String(m.chat_id) !== STEAM_CHAT_ID) return;
if (m.steamid_sender.getSteamID64() === steam.steamID.getSteamID64()) return;
const name = await steamName(m.steamid_sender);
try {
const ch = await discord.channels.fetch(DISCORD_CHANNEL_ID);
await ch.send({ content: `**[Steam] ${name}:** ${m.message_no_bbcode ?? m.message}`.slice(0, 2000), allowedMentions: { parse: [] } });
} catch (e) { console.error('Discord send failed:', e); }
});
discord.once('ready', () => console.log(`Discord: logged in as ${discord.user.tag}`));
discord.on('messageCreate', (msg) => {
if (msg.author.bot || msg.channelId !== DISCORD_CHANNEL_ID || !msg.content) return;
const name = msg.member?.displayName ?? msg.author.username;
steam.chat.sendChatMessage(STEAM_CHAT_GROUP_ID, STEAM_CHAT_ID, `[Discord] ${name}: ${msg.content}`.slice(0, 2000)).catch((e) => console.error('Steam send failed:', e));
});
discord.login(DISCORD_TOKEN);
