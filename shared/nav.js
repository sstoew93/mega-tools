// shared/nav.js
document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    
    // Determine which page is currently active
    const isBossTimer = path === '/mega-tools/' || path === '/mega-tools/index.html' || path === '/mega-tools';
    const isHuntCalc = path.includes('/mega-tools/hunt-calculator/');
    const isCardTracker = path.includes('/mega-tools/card-tracker/');
    const isTwitchBot = path.includes('/mega-tools/twitch-bot/');
    const isProfile = path.includes('/mega-tools/profile/');

    const navHTML = `
        <header class="app-header">
            <div class="nav-logo">MEGA TOOLS</div>
            <nav class="nav-links">
                <a href="/mega-tools/" class="${isBossTimer ? 'active' : ''}">Boss Timer</a>
                <a href="/mega-tools/hunt-calculator/" class="${isHuntCalc ? 'active' : ''}">Hunt Calculator</a>
                <a href="/mega-tools/card-tracker/" class="${isCardTracker ? 'active' : ''}">Card Tracker</a>
                <a href="/mega-tools/twitch-bot/" class="${isTwitchBot ? 'active' : ''}">Twitch Bot</a>
                <a href="/mega-tools/profile/" class="${isProfile ? 'active' : ''}" style="color: #5865F2;">👤 Profile</a>
                
                <!-- NEW LOGOUT BUTTON -->
                <a href="#" onclick="logoutUser(); return false;" style="color: #ef4444; font-weight: 700; margin-left: 10px;">Logout</a>
            </nav>
        </header>
    `;

    // Insert the nav at the very top of the body
    document.body.insertAdjacentHTML('afterbegin', navHTML);
});

// Global Logout Function
function logoutUser() {
    // 1. Remove the login status and user data from this browser
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('discord_user');
    
    // 2. Redirect the user back to the home page (Boss Timer / Login Screen)
    window.location.href = '/mega-tools/';
}
