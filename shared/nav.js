// shared/nav.js
document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    
    const isBossTimer = path === '/mega-tools/' || path === '/mega-tools/index.html' || path === '/mega-tools';
    const isHuntCalc = path.includes('/mega-tools/hunt-calculator/');
    const isCardTracker = path.includes('/mega-tools/card-tracker/');
    const isTwitchBot = path.includes('/mega-tools/twitch-bot/');
    const isProfile = path.includes('/mega-tools/profile/');

    // Check if user is logged in
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    
    let userData = null;
    try {
        userData = JSON.parse(localStorage.getItem('discord_user'));
    } catch(e) {}

    let authHTML = '';

    // If logged in, show the avatar and dropdown
    if (isLoggedIn) {
        // Use their avatar, or a default Discord avatar if it's missing
        const avatarUrl = (userData && userData.avatar) 
            ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png` 
            : 'https://cdn.discordapp.com/embed/avatars/0.png'; // Default Avatar

        const username = userData ? userData.username : "User";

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
            <nav class="nav-links">
                <a href="/mega-tools/" class="${isBossTimer ? 'active' : ''}">Boss Timer</a>
                <a href="/mega-tools/hunt-calculator/" class="${isHuntCalc ? 'active' : ''}">Hunt Calculator</a>
                <a href="/mega-tools/card-tracker/" class="${isCardTracker ? 'active' : ''}">Card Tracker</a>
                <a href="/mega-tools/twitch-bot/" class="${isTwitchBot ? 'active' : ''}">Twitch Bot</a>
            </nav>
            <div class="nav-auth">
                ${authHTML}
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
