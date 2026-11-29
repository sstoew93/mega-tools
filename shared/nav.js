document.addEventListener('DOMContentLoaded', () => {
    // --- 1. PARSE DISCORD LOGIN HASH FIRST ---
    if (window.location.hash.startsWith('#discord_success')) {
        localStorage.setItem('isLoggedIn', 'true');
        try {
            const hashParts = window.location.hash.split('&user=');
            if (hashParts.length > 1) {
                const userData = JSON.parse(decodeURIComponent(hashParts[1]));
                localStorage.setItem('discord_user', JSON.stringify(userData));
            }
        } catch (e) {
            console.error("Could not parse user data", e);
        }
        // Clean URL immediately
        window.history.replaceState(null, null, window.location.pathname);
    }

    // --- 2. RENDER NAVBAR ---
    const path = window.location.pathname;
    
    const isBossTimer = path === '/mega-tools/' || path === '/mega-tools/index.html' || path === '/mega-tools';
    const isHuntCalc = path.includes('/mega-tools/hunt-calculator/');
    const isCardTracker = path.includes('/mega-tools/card-tracker/');
    const isTwitchBot = path.includes('/mega-tools/twitch-bot/');
    const isProfile = path.includes('/mega-tools/profile/');

    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const userData = JSON.parse(localStorage.getItem('discord_user'));

    let authHTML = '';

    if (isLoggedIn) {
        let avatarUrl = 'https://cdn.discordapp.com/embed/avatars/0.png'; // Default
        let username = "User";
        
        if (userData) {
            username = userData.username;
            // If the user has a custom avatar, construct the CDN URL
            if (userData.avatar) {
                avatarUrl = `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png`;
            }
        }

        authHTML = `
            <div class="user-profile">
                <img src="${avatarUrl}" alt="Profile" class="nav-avatar" title="${username}">
                <div class="profile-dropdown">
                    <a href="/mega-tools/profile/" class="${isProfile ? 'active' : ''}">👤 My Profile</a>
                    <a href="#" onclick="logoutUser(); return false;" class="logout-link">🚪 Logout</a>
                </div>
            </div>
        `;
    }

    const navHTML = `
        <header class="app-header">
            <div class="nav-logo">MEGA TOOLS</div>
            <div class="nav-right-group">
                <nav class="nav-links">
                    <a href="/mega-tools/" class="${isBossTimer ? 'active' : ''}">Boss Timer</a>
                    <a href="/mega-tools/hunt-calculator/" class="${isHuntCalc ? 'active' : ''}">Hunt Calculator</a>
                    <a href="/mega-tools/card-tracker/" class="${isCardTracker ? 'active' : ''}">Card Tracker</a>
                    <a href="/mega-tools/twitch-bot/" class="${isTwitchBot ? 'active' : ''}">Twitch Bot</a>
                </nav>
                <div class="nav-auth">
                    ${authHTML}
                </div>
            </div>
        </header>
    `;

    document.body.insertAdjacentHTML('afterbegin', navHTML);
});

function logoutUser() {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('discord_user');
    window.location.href = '/mega-tools/';
}
