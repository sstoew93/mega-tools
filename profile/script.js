// Check auth
if (localStorage.getItem('isLoggedIn') !== 'true') {
    window.location.href = '../';
}

// Load User Data
const user = JSON.parse(localStorage.getItem('discord_user'));
if (user) {
    document.getElementById('user-name').textContent = user.username;
    document.getElementById('user-id').textContent = user.id;
    
    if (user.avatar) {
        const extension = user.avatar.startsWith('a_') ? 'gif' : 'png';
        document.getElementById('user-avatar').src = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${extension}`;
    } else {
        const defaultIndex = Number((BigInt(user.id) >> 22n) % 6n);
        document.getElementById('user-avatar').src = `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;
    }
}

// Load Stats
function loadStats() {
    const stats = JSON.parse(localStorage.getItem('mega_stats')) || { bosses: 0, triggers: 0, spam: 0 };
    document.getElementById('stat-bosses').textContent = stats.bosses;
    document.getElementById('stat-triggers').textContent = stats.triggers;
    document.getElementById('stat-spam').textContent = stats.spam;
}

// Reset Stats
function resetStats() {
    if (confirm("Are you sure you want to reset all your stats? This cannot be undone.")) {
        localStorage.setItem('mega_stats', JSON.stringify({ bosses: 0, triggers: 0, spam: 0 }));
        loadStats();
    }
}

loadStats();
