const WORKER_API = 'https://mega-tools-auth.contact-cheapones.workers.dev/api/user'; 
let currentUserId = null;
let userCharacters = [];

if (localStorage.getItem('isLoggedIn') !== 'true') window.location.href = '../';

const user = JSON.parse(localStorage.getItem('discord_user'));
if (user) {
    currentUserId = user.id;
    document.getElementById('user-name').textContent = user.username;
    document.getElementById('user-id').textContent = user.id;
    
    if (user.avatar) {
        const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
        document.getElementById('user-avatar').src = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}`;
    } else {
        const defaultIndex = Number((BigInt(user.id) >> 22n) % 6n);
        document.getElementById('user-avatar').src = `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;
    }
}

// --- LOAD DATA FROM CLOUDFLARE KV ---
async function loadProfileData() {
    try {
        const res = await fetch(`${WORKER_API}?userId=${currentUserId}`);
        const data = await res.json();
        
        userCharacters = data.characters || [];
        renderCharacters();
        
        // Load global stats (from local storage or KV)
        const localStats = JSON.parse(localStorage.getItem('mega_stats')) || { triggers: 0, spam: 0 };
        document.getElementById('stat-triggers').textContent = localStats.triggers;
        document.getElementById('stat-spam').textContent = localStats.spam;

        // Total boss kills sum
        const totalKills = userCharacters.reduce((sum, char) => sum + (char.bosses || 0), 0);
        document.getElementById('stat-bosses').textContent = totalKills;

        // --- RENDER REWARDS ---
        const rewardsList = document.getElementById('rewards-list');
        rewardsList.innerHTML = '';
        
        if (data.rewards && data.rewards.length > 0) {
            // Show newest first
            const sortedRewards = data.rewards.sort((a, b) => new Date(b.date) - new Date(a.date));
            
    sortedRewards.forEach(reward => {
    const d = new Date(reward.date);
    const dateStr = d.toLocaleString();

    // Get Twitch username directly from Cloudflare Worker data
    const twitchUser = reward.twitchUser || "Unknown";
    const twitchUrl = reward.twitchUrl || null;

    const rawText = String(reward.text || "");

    // Remove the sender from the beginning of the original text
    // because we now get the sender from reward.twitchUser.
    let rewardText = rawText;

    if (twitchUser !== "Unknown") {
        const escapedUser = twitchUser.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        rewardText = rewardText.replace(
            new RegExp("^\\s*" + escapedUser + "\\s*", "i"),
            ""
        );
    }

    // Find the character associated with this reward
    let targetChar = "a character";

    const matchedChar = userCharacters.find(c =>
        rawText.toLowerCase().includes(c.name.toLowerCase())
    );

    if (matchedChar) {
        targetChar = matchedChar.name;
    }

    // Escape HTML
    const escapeHTML = value =>
        String(value).replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);

    // Highlight the character name
    let formattedText = escapeHTML(rewardText);

    if (targetChar !== "a character") {
        const escapedChar = escapeHTML(targetChar);
        const regex = new RegExp(
            escapedChar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
            'gi'
        );

        formattedText = formattedText.replace(
            regex,
            `<strong style="color: #fff;">${escapedChar}</strong>`
        );
    }

    const twitchNameHTML = twitchUrl
        ? `<a href="${escapeHTML(twitchUrl)}" target="_blank" rel="noopener noreferrer"
             style="color: #a970ff; text-decoration: none; font-weight: 600;">
             ${escapeHTML(twitchUser)}
           </a>`
        : `<strong style="color: #a970ff;">${escapeHTML(twitchUser)}</strong>`;

    // Build the Twitch-themed card
    rewardsList.innerHTML += `
        <div class="reward-item">
            <div class="twitch-icon">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="#9146FF">
                    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/>
                </svg>
            </div>

            <div class="reward-details">
                <div class="reward-title">
                    ${twitchNameHTML} — ${formattedText}
                </div>
                <div class="reward-date">${dateStr}</div>
            </div>
        </div>
    `;
});

    // Build the Twitch-themed card
    rewardsList.innerHTML += `
        <div class="reward-item">
            <div class="twitch-icon">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="#9146FF">
                    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/>
                </svg>
            </div>
            <div class="reward-details">
                <div class="reward-title">${formattedText}</div>
                <div class="reward-date">${dateStr}</div>
            </div>
        </div>
    `;
});
        } else {
            rewardsList.innerHTML = '<p style="color: #a1a1aa; font-size: 14px;">No rewards tracked yet.</p>';
        }

    } catch (e) { console.error("Error loading profile", e); }
}

// --- UI LOGIC FOR ADDING CHARACTERS ---
function toggleAddChar() {
    const container = document.getElementById('add-char-container');
    container.classList.toggle('collapsed');
    if (!container.classList.contains('collapsed')) {
        document.getElementById('new-char-name').focus();
    }
}

async function saveCharacter() {
    const name = document.getElementById('new-char-name').value.trim();
    if (!name) return;

    // Check duplicates
    if (userCharacters.find(c => c.name.toLowerCase() === name.toLowerCase())) {
        alert("Character already added.");
        return;
    }

    userCharacters.push({ name: name, bosses: 0 });
    await syncCharactersToKV();
    
    document.getElementById('new-char-name').value = '';
    toggleAddChar();
    renderCharacters();
}

async function deleteCharacter(index) {
    if (!confirm(`Remove ${userCharacters[index].name}?`)) return;
    userCharacters.splice(index, 1);
    await syncCharactersToKV();
    renderCharacters();
}

async function syncCharactersToKV() {
    try {
        await fetch(WORKER_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUserId, data: { characters: userCharacters } })
        });
    } catch (e) { alert("Error saving to database."); }
}

// --- RENDER CHARACTERS ---
function renderCharacters() {
    const list = document.getElementById('characters-list');
    list.innerHTML = '';

    if (userCharacters.length === 0) {
        list.innerHTML = '<p style="color: #a1a1aa; font-size: 14px;">No characters added yet.</p>';
        return;
    }

    userCharacters.forEach((char, index) => {
        const card = document.createElement('div');
        card.className = 'character-card';
        
        // Toggle expanded state when clicking anywhere on the card
        card.onclick = (e) => {
            // Don't toggle if clicking the delete button
            if (e.target.closest('.btn-remove-char')) return;
            card.classList.toggle('expanded');
        };

        card.innerHTML = `
            <div class="char-header">
                <span class="char-name">${char.name}</span>
                <span class="dropdown-arrow">▼</span>
            </div>
            <div class="char-details">
                <!-- This inner div holds the API data -->
                <div id="details-${index}">
                    <div class="char-stat-row"><span>Loading API data...</span></div>
                </div>
                
                <!-- The remove button is now inside the details section -->
                <button class="btn-remove-char" onclick="deleteCharacter(${index})">(X) Remove Character</button>
            </div>
        `;
        list.appendChild(card);

        // Fetch external API data and populate the inner div
        fetchCharacterAPI(char.name, `details-${index}`, char.bosses);
    });
}

// --- FETCH EXTERNAL API ---
// --- FETCH EXTERNAL API (Via Cloudflare Proxy) ---
async function fetchCharacterAPI(charName, containerId, kills) {
    const container = document.getElementById(containerId);
    
    // Create the proxy URL. (WORKER_API is your worker url ending in /api/user)
    const proxyUrl = WORKER_API.replace('/api/user', '/api/char') + `?name=${encodeURIComponent(charName)}`;

    try {
        const res = await fetch(proxyUrl);
        const data = await res.json();
        
        if (data.error) throw new Error(data.error);

        const text = data.text;
        
        // Regex to parse: [Name] Level(Resets), HuntLevel: Hunt
        const match = text.match(/\[(.*?)\]\s*(\d+)\((\d+)rr\),\s*HuntLevel:\s*(\d+)/);
        
        if (match) {
            const level = match[2];
            const resets = match[3];
            const huntLevel = match[4];

            container.innerHTML = `
                <div class="char-stat-row"><span>Level:</span> <span>${level}</span></div>
                <div class="char-stat-row"><span>Resets:</span> <span>${resets}</span></div>
                <div class="char-stat-row"><span>Hunt Level:</span> <span>${huntLevel}</span></div>
                <div class="char-stat-row"><span>Boss Kills Tracked:</span> <span>${kills}</span></div>
            `;
        } else if (text.toLowerCase().includes('not found') || text.trim() === '') {
            // Character doesn't exist
            container.innerHTML = `
                <div class="char-stat-row"><span style="color: #ef4444;">Character not found on MEGAMU.</span></div>
                <div class="char-stat-row"><span>Boss Kills Tracked:</span> <span>${kills}</span></div>
            `;
        } else {
            // Fallback if the API format changed
            container.innerHTML = `
                <div class="char-stat-row"><span>Raw Data:</span> <span>${text}</span></div>
                <div class="char-stat-row"><span>Boss Kills Tracked:</span> <span>${kills}</span></div>
            `;
        }
    } catch (e) {
        console.error("API Error:", e);
        container.innerHTML = `
            <div class="char-stat-row"><span style="color: #ef4444;">Could not load stats.</span></div>
            <div class="char-stat-row"><span>Boss Kills Tracked:</span> <span>${kills}</span></div>
        `;
    }
}

function resetStats() {
    if (confirm("Reset global stats? (Character list remains)")) {
        localStorage.setItem('mega_stats', JSON.stringify({ triggers: 0, spam: 0 }));
        userCharacters.forEach(c => c.bosses = 0);
        syncCharactersToKV().then(loadProfileData);
    }
}

loadProfileData();
