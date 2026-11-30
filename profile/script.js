const WORKER_API = 'https://mega-tools-auth.contact-cheapones.workers.dev/api/user'; // Replace with your Worker URL
let currentUserId = null;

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

// Load Data from Cloudflare KV
async function loadCloudStats() {
    try {
        const res = await fetch(`${WORKER_API}?userId=${currentUserId}`);
        const data = await res.json();
        
        if (data.ign) document.getElementById('ign-input').value = data.ign;
        
        const stats = data.stats || { bosses: 0 };
        document.getElementById('stat-bosses').textContent = stats.bosses;
        
        // Keep Twitch Stats local, or move them to the API if you prefer
        const localStats = JSON.parse(localStorage.getItem('mega_stats')) || { triggers: 0, spam: 0 };
        document.getElementById('stat-triggers').textContent = localStats.triggers;
        document.getElementById('stat-spam').textContent = localStats.spam;

    } catch (e) { console.error("Error loading stats", e); }
}

// Save IGN to Cloudflare KV
async function saveIGN() {
    const ign = document.getElementById('ign-input').value.trim();
    try {
        await fetch(WORKER_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUserId, data: { ign: ign } })
        });
        alert("Character name saved! The scraper will now track your kills automatically.");
    } catch (e) { alert("Error saving to database."); }
}

loadCloudStats();
