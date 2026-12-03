// --- DISCORD AUTH & API CONFIG ---
const WORKER_URL = 'https://mega-tools-auth.contact-cheapones.workers.dev/login';
const WORKER_API = 'https://mega-tools-auth.contact-cheapones.workers.dev/api/user';

function loginWithDiscord() {
    window.location.href = WORKER_URL;
}

window.addEventListener('load', () => {
    if (localStorage.getItem('isLoggedIn') === 'true') {
        unlockApp();
    }
});

async function unlockApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-content').style.display = 'block';
    
    // --- LOAD SETTINGS FROM CLOUDFLARE KV ---
    const user = JSON.parse(localStorage.getItem('discord_user'));
    if (user) {
        try {
            const res = await fetch(`${WORKER_API}?userId=${user.id}`);
            const dbData = await res.json();
            
            if (dbData.twitch_settings) {
                const saved = dbData.twitch_settings;
                
                if (saved.username) document.getElementById('username').value = saved.username;
                if (saved.trigger) document.getElementById('trigger').value = saved.trigger;
                if (saved.channels) document.getElementById('channels').value = saved.channels;
                if (saved.ignoredChannels) document.getElementById('ignoredChannels').value = saved.ignoredChannels;
                if (saved.reply1) document.getElementById('reply1').value = saved.reply1;
                if (saved.soundAlert !== undefined) document.getElementById('soundAlert').checked = saved.soundAlert;
                
                if (saved.msgCount) {
                    const msgCountEl = document.getElementById('msgCount');
                    msgCountEl.value = saved.msgCount;
                    msgCountEl.dispatchEvent(new Event('input'));
                }
                
                if (saved.reply2) document.getElementById('reply2').value = saved.reply2;
                if (saved.delay2) document.getElementById('delay2').value = saved.delay2;
                if (saved.reply3) document.getElementById('reply3').value = saved.reply3;
                if (saved.delay3) document.getElementById('delay3').value = saved.delay3;
                if (saved.cooldown) document.getElementById('cooldown').value = saved.cooldown;
                if (saved.rateLimit) document.getElementById('rateLimit').value = saved.rateLimit;
            }
        } catch (e) {
            console.log("Could not load settings from cloud", e);
        }
    }

    initBot();
}
// ---------------------------

// --- TWITCH BOT LOGIC ---
function initBot() {
    let chatSocket = null;
    let replyTimestamps = [];
    let botConfig = {};
    let isSequenceRunning = false; 
    let activeChatChannel = null; 

    let commandTracker = {}; 
    let commandCooldowns = {}; 

    const startBtn = document.getElementById('startBtn');
    const stopBtn = document.getElementById('stopBtn');
    const statusDiv = document.getElementById('status');
    const logDiv = document.getElementById('log');

    const chatMessagesDiv = document.getElementById('embed-chat-messages');
    const chatInput = document.getElementById('embed-chat-input');
    const chatSendBtn = document.getElementById('embed-chat-send');
    const chatChannelName = document.getElementById('active-chat-channel');

    function playSound() {
        if (!botConfig.soundAlert) return;
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gain.gain.setValueAtTime(1, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.5);
        } catch(e) { console.log("Audio blocked"); }
    }

    function addChatMessage(user, text, isSystem = false) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'chat-msg-line';
        
        if (isSystem) {
            msgDiv.innerHTML = `<span class="chat-msg-system">${text}</span>`;
        } else {
            const colors = ['#ff7b72', '#79c0ff', '#d2a8ff', '#ffa657', '#a5d6ff', '#7ee787'];
            const color = colors[user.length % colors.length];
            msgDiv.innerHTML = `<span class="chat-msg-user" style="color: ${color};">${user}:</span> <span style="color: #e4e4e7;">${text}</span>`;
        }
        
        chatMessagesDiv.appendChild(msgDiv);
        chatMessagesDiv.scrollTop = chatMessagesDiv.scrollHeight;
    }

    chatSendBtn.addEventListener('click', () => {
        const msg = chatInput.value.trim();
        if (msg && activeChatChannel && chatSocket && chatSocket.readyState === WebSocket.OPEN) {
            chatSocket.send(`PRIVMSG #${activeChatChannel} :${msg}`);
            addChatMessage("You", msg);
            chatInput.value = '';
        }
    });
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') chatSendBtn.click();
    });

    const clearLogBtn = document.getElementById('clearLogBtn');
    clearLogBtn.addEventListener('click', () => {
        logDiv.innerHTML = '[System] Log cleared.';
    });

    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    function parseMessageOptions(inputStr) {
        if (!inputStr) return [];
        if (inputStr.includes('"') || inputStr.includes("'")) {
            const matches = inputStr.match(/(["'])(.*?)\1/g);
            if (matches) return matches.map(m => m.slice(1, -1).trim()).filter(m => m.length > 0);
        }
        return inputStr.split(',').map(t => t.trim()).filter(t => t.length > 0);
    }

    function getRandom(arr) {
        if (!arr || arr.length === 0) return "";
        return arr[Math.floor(Math.random() * arr.length)];
    }

    setInterval(() => {
        commandTracker = {};
        commandCooldowns = {};
        log(`🔄 Command memory tracker reset (10m interval).`);
    }, 10 * 60 * 1000);

    const msgSlider = document.getElementById('msgCount');
    const msgCountVal = document.getElementById('msgCountVal');
    const msg2Row = document.getElementById('msg2-row');
    const msg3Row = document.getElementById('msg3-row');

    msgSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        msgCountVal.textContent = `${val} Message${val > 1 ? 's' : ''}`;
        
        if (val >= 2) msg2Row.classList.remove('collapsed');
        else msg2Row.classList.add('collapsed');
        
        if (val >= 3) msg3Row.classList.remove('collapsed');
        else msg3Row.classList.add('collapsed');

        document.getElementById('reply2').required = (val >= 2);
        document.getElementById('reply3').required = (val >= 3);
    });

    function log(message) {
        const time = new Date().toLocaleTimeString();
        logDiv.innerHTML += `<br>[${time}] ${message}`;
        logDiv.scrollTop = logDiv.scrollHeight;
    }

    function canSendMessage() {
        const now = Date.now();
        const windowMs = 60 * 1000; 
        replyTimestamps = replyTimestamps.filter(ts => now - ts < windowMs);
        return replyTimestamps.length < botConfig.rateLimit;
    }

    async function runMessageSequence(channel, sender, triggerText) {
        if (isSequenceRunning) return;
        isSequenceRunning = true;

        // --- SWITCH ACTIVE CHAT & PLAY SOUND ---
        if (activeChatChannel !== channel) {
            activeChatChannel = channel;
            chatMessagesDiv.innerHTML = ''; // Clear old chat
            chatChannelName.textContent = `#${channel}`;
        }
        
        // Show the triggering message (The winner message)
        addChatMessage(channel, triggerText);
        
        playSound();
        // ----------------------------------------

        try {
            const minDelay = 7;
            const maxDelay = 15;
            const initialDelay = Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay;
            
            log(`▶️ Sequence triggered by "${triggerText}" from ${sender} in #${channel}. First message in ${initialDelay}s...`);
            
            if (typeof addStat === 'function') addStat('triggers');
            
            await sleep(initialDelay * 1000);

            // SEND MESSAGE 1
            if (canSendMessage()) {
                let msgToSend = getRandom(botConfig.msg1); 
                if (botConfig.prefixMap[channel]) {
                    msgToSend = `${botConfig.prefixMap[channel]}${msgToSend}`;
                }
                
                chatSocket.send(`PRIVMSG #${channel} :${msgToSend}`);
                replyTimestamps.push(Date.now());
                log(`[1/3] Sent in #${channel}: "${msgToSend}"`);
                
                // ADD TO UI
                if (activeChatChannel === channel) addChatMessage(botConfig.username, msgToSend);

            } else {
                log(`⚠️ Rate limit hit. Skipped Message 1.`);
                isSequenceRunning = false;
                return;
            }

            // SEND MESSAGE 2
            if (botConfig.hasMsg2) {
                await sleep(botConfig.delay2 * 1000);
                if (!chatSocket || chatSocket.readyState !== WebSocket.OPEN) return;

                if (canSendMessage()) {
                    let msgToSend = getRandom(botConfig.msg2);
                    chatSocket.send(`PRIVMSG #${channel} :${msgToSend}`);
                    replyTimestamps.push(Date.now());
                    log(`[2/3] Sent in #${channel} after ${botConfig.delay2}s: "${msgToSend}"`);
                    
                    // ADD TO UI
                    if (activeChatChannel === channel) addChatMessage(botConfig.username, msgToSend);
                } else {
                    log(`⚠️ Rate limit hit. Skipped Message 2.`);
                }
            }

            // SEND MESSAGE 3
            if (botConfig.hasMsg3) {
                await sleep(botConfig.delay3 * 1000);
                if (!chatSocket || chatSocket.readyState !== WebSocket.OPEN) return;

                if (canSendMessage()) {
                    let msgToSend = getRandom(botConfig.msg3);
                    chatSocket.send(`PRIVMSG #${channel} :${msgToSend}`);
                    replyTimestamps.push(Date.now());
                    log(`[3/3] Sent in #${channel} after ${botConfig.delay3}s: "${msgToSend}"`);
                    
                    // ADD TO UI
                    if (activeChatChannel === channel) addChatMessage(botConfig.username, msgToSend);
                } else {
                    log(`⚠️ Rate limit hit. Skipped Message 3.`);
                }
            }

            if (botConfig.cooldown > 0) {
                log(`⏳ Sequence complete. Cooling down for ${botConfig.cooldown}s...`);
                await sleep(botConfig.cooldown * 1000);
            }
            
            log(`✅ Ready for next trigger.`);

        } catch (error) {
            console.error(error);
            log(`❌ Error during sequence.`);
        } finally {
            isSequenceRunning = false;
        }
    }

    document.getElementById('botForm').addEventListener('submit', (e) => {
        e.preventDefault();
        
        if (chatSocket) chatSocket.close();

        const msgCount = parseInt(msgSlider.value);
        const botUsername = document.getElementById('username').value.trim().toLowerCase();

        const settingsToSave = {
            username: document.getElementById('username').value.trim(),
            trigger: document.getElementById('trigger').value.trim(),
            channels: document.getElementById('channels').value.trim(),
            ignoredChannels: document.getElementById('ignoredChannels').value.trim(),
            reply1: document.getElementById('reply1').value.trim(),
            msgCount: msgSlider.value,
            reply2: document.getElementById('reply2').value.trim(),
            delay2: document.getElementById('delay2').value,
            reply3: document.getElementById('reply3').value.trim(),
            delay3: document.getElementById('delay3').value,
            cooldown: document.getElementById('cooldown').value,
            rateLimit: document.getElementById('rateLimit').value,
            soundAlert: document.getElementById('soundAlert').checked
        };
        
        const user = JSON.parse(localStorage.getItem('discord_user'));
        if (user) {
            fetch(WORKER_API, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id, data: { twitch_settings: settingsToSave } })
            }).catch(err => console.log("Could not save settings to cloud", err));
        }

        const rawChannels = document.getElementById('channels').value;
        let parsedChannels = [];
        let prefixMap = {}; 

        rawChannels.split(',').forEach(c => {
            let clean = c.trim().toLowerCase();
            if (!clean) return;

            let prefix = "";
            while (clean.startsWith('!') || clean.startsWith('#')) {
                prefix += clean[0];
                clean = clean.substring(1);
            }
            
            clean = clean.replace(/#/g, '');

            if (clean) {
                parsedChannels.push(clean);
                if (prefix) {
                    prefixMap[clean] = prefix;
                }
            }
        });

        const authorizedBots = ["cheaponess", "misskittyy777"];
        const protectedChannel = "sstoew93";

        if (!authorizedBots.includes(botUsername)) {
            if (parsedChannels.includes(protectedChannel)) {
                parsedChannels = parsedChannels.filter(ch => ch !== protectedChannel);
                log(`⚠️ RESTRICTION: "${protectedChannel}" channel removed.`);
                
                if (prefixMap[protectedChannel]) {
                    delete prefixMap[protectedChannel];
                }
            }
        }

        const rawIgnored = document.getElementById('ignoredChannels').value;
        let ignoredChannels = rawIgnored.split(',').map(c => c.trim().replace('#', '').toLowerCase()).filter(c => c);

        const rawTriggerInput = document.getElementById('trigger').value;
        let parsedTriggers = parseMessageOptions(rawTriggerInput);

        botConfig = {
            username: botUsername,
            token: document.getElementById('token').value.trim(),
            triggers: parsedTriggers, 
            msg1: parseMessageOptions(document.getElementById('reply1').value),
            hasMsg2: msgCount >= 2,
            msg2: parseMessageOptions(document.getElementById('reply2').value),
            delay2: parseInt(document.getElementById('delay2').value) || 0,
            hasMsg3: msgCount >= 3,
            msg3: parseMessageOptions(document.getElementById('reply3').value),
            delay3: parseInt(document.getElementById('delay3').value) || 0,
            cooldown: parseInt(document.getElementById('cooldown').value) || 0,
            channels: parsedChannels,          
            prefixMap: prefixMap,
            ignoredChannels: ignoredChannels,
            rateLimit: parseInt(document.getElementById('rateLimit').value, 10) || 10,
            soundAlert: document.getElementById('soundAlert').checked
        };

        if (!botConfig.token.startsWith('oauth:')) {
            botConfig.token = 'oauth:' + botConfig.token;
        }

        commandTracker = {};
        commandCooldowns = {};

        log(`Connecting to Twitch as ${botConfig.username}...`);
        
        statusDiv.className = 'status-box connecting';
        statusDiv.textContent = 'Status: Connecting...';
        startBtn.style.display = 'none';
        stopBtn.style.display = 'block';

        chatSocket = new WebSocket('wss://irc-ws.chat.twitch.tv:443');

        chatSocket.onopen = () => {
            log(`Connected. Authenticating...`);
            
            chatSocket.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
            chatSocket.send(`PASS ${botConfig.token}`);
            chatSocket.send(`NICK ${botConfig.username}`);
            
            botConfig.channels.forEach(channel => {
                chatSocket.send(`JOIN #${channel}`);
                log(`Joined channel: #${channel}`);
            });
            
            statusDiv.className = 'status-box online';
            statusDiv.textContent = 'Status: Online & Listening';
        };

        chatSocket.onmessage = (event) => {
            const rawMessages = String(event.data).split(/\r\n/).filter(Boolean);

            rawMessages.forEach((rawMessage) => {
                if (rawMessage.startsWith('PING')) {
                    chatSocket.send('PONG :tmi.twitch.tv');
                    return;
                }

                if (rawMessage.includes('CAP * ACK')) return;

                let tags = {};
                let actualMessagePart = rawMessage;

                if (rawMessage.startsWith('@')) {
                    const tagsEndIndex = rawMessage.indexOf(' ');
                    const rawTags = rawMessage.substring(1, tagsEndIndex);
                    actualMessagePart = rawMessage.substring(tagsEndIndex + 1);
                
                    rawTags.split(';').forEach(tag => {
                        const [key, value] = tag.split('=');
                        tags[key] = value;
                    });
                }

                if (tags['source-room-id'] && tags['source-room-id'] !== tags['room-id']) {
                    return; 
                }

                const match = actualMessagePart.match(/(?:PRIVMSG|USERNOTICE) #([^ ]+) :(.*)/);

                if (match) {
                    const channel = match[1].toLowerCase();
                    const text = match[2];
                    const lowerText = text.toLowerCase();
                
                    if (botConfig.ignoredChannels.includes(channel)) return;

                    const senderMatch = actualMessagePart.match(/^:([^!]+)!/);
                    const sender = senderMatch ? senderMatch[1].toLowerCase() : 'system';

                    if (sender === botConfig.username) {
                        // Prevent duplication if Twitch echoes our message back
                        return;
                    }

                    // --- EMBEDDED CHAT LISTENER ---
                    if (channel === activeChatChannel) {
                        addChatMessage(sender, text);
                    }
                    // ------------------------------

                    const isAnnouncement = actualMessagePart.includes('USERNOTICE') && tags['msg-id'] === 'announcement';
                    const badges = tags['badges'] || '';
                
                    const isBroadcasterByBadge = badges.includes('broadcaster/1');
                    const isBroadcasterById = tags['user-id'] && tags['room-id'] && (tags['user-id'] === tags['room-id']);
                
                    const isBroadcaster = isBroadcasterByBadge || isBroadcasterById;
                    const isModerator = badges.includes('moderator/1');
                
                    let isAuthorizedUser = isAnnouncement;

                    const customChannel = ["junyorrgames", "xspeeedz10", "tchulla96", "zmurilao"];
                    if (customChannel.includes(channel)) {
                        isAuthorizedUser = isBroadcaster || isModerator || isAnnouncement;
                    }

                    // --- SPAM TRACKER ---
                    const cleanText = text.trim();
                    if (cleanText.startsWith('!')) {
                        const command = cleanText.split(' ')[0].toLowerCase();
                        const now = Date.now();
                    
                        if (!commandTracker[channel]) commandTracker[channel] = {};
                        if (!commandCooldowns[channel]) commandCooldowns[channel] = {};
                    
                        if (!commandCooldowns[channel][command] || now > commandCooldowns[channel][command]) {
                            if (!commandTracker[channel][command]) commandTracker[channel][command] = [];
                        
                            // HOLD FOR 5 MINUTES: 5 minutes * 60 seconds * 1000 milliseconds = 300,000
                            commandTracker[channel][command] = commandTracker[channel][command].filter(ts => now - ts < 300000);
                            commandTracker[channel][command].push(now);
                            
                            // Debug log so you can see it counting
                            log(`[Tracker] ${channel} | ${command} | Count: ${commandTracker[channel][command].length}/5`);

                            if (commandTracker[channel][command].length >= 5) {
                                if (canSendMessage()) {
                                    chatSocket.send(`PRIVMSG #${channel} :${command}`);
                                    replyTimestamps.push(now);
                                
                                    // Cooldown after sending (keeps it at 1 minute so it doesn't spam itself)
                                    commandCooldowns[channel][command] = now + 60000; 
                                    commandTracker[channel][command] = []; 
                                
                                    log(`🚀 Echoed "${command}" in #${channel} (Spam detected)`);
                                    if (typeof addStat === 'function') addStat('spam');

                                } else {
                                    log(`⚠️ Rate limit hit. Could not echo "${command}" in #${channel}`);
                                }
                            }
                        }
                    }

                    if (isAuthorizedUser && !isSequenceRunning) {
                        const matchedTrigger = botConfig.triggers.find(t => lowerText.includes(t));
                    
                        if (matchedTrigger) {
                            // Pass 'text' so the embedded chat receives the full winner message
                            runMessageSequence(channel, sender, text); 
                        }
                    }
                }
            });
        };

        chatSocket.onclose = () => {
            log(`Disconnected from Twitch.`);
            statusDiv.className = 'status-box offline';
            statusDiv.textContent = 'Status: Offline';
            startBtn.style.display = 'block';
            stopBtn.style.display = 'none';
            chatSocket = null;
            isSequenceRunning = false;
        };

        chatSocket.onerror = (error) => {
            log(`❌ WebSocket Error. Check your token and internet connection.`);
            console.error(error);
        };
    });

    document.getElementById('stopBtn').addEventListener('click', () => {
        if (chatSocket) {
            log(`Manually stopping bot...`);
            chatSocket.close();
        }
    });
}
