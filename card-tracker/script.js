// --- DISCORD AUTH LOGIC ---
const WORKER_URL = 'https://mega-tools-auth.contact-cheapones.workers.dev/login';

function loginWithDiscord() {
    window.location.href = WORKER_URL;
}

window.addEventListener('load', () => {
    if (window.location.hash === '#discord_success') {
        sessionStorage.setItem('isLoggedIn', 'true');
        window.history.replaceState(null, null, window.location.pathname);
        unlockApp();
    } else if (sessionStorage.getItem('isLoggedIn') === 'true') {
        unlockApp();
    }
});

function unlockApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-content').style.display = 'block';
    initTracker();
}
// ---------------------------

// --- CARD TRACKER LOGIC ---
function initTracker() {
    const standardBoard = document.getElementById('standardBoard');
    const pinkBoard = document.getElementById('pinkBoard');
    const pinkSection = document.getElementById('pinkSection');
    const specialSection = document.getElementById('specialSection');
    const specialToggle = document.getElementById('specialToggle');
    const labelNormal = document.getElementById('labelNormal');
    const labelSpecial = document.getElementById('labelSpecial');
    const resetBtn = document.getElementById('resetBtn');

    const standardColors = ['red', 'blue', 'gold'];

    function generateCards() {
        standardColors.forEach(color => {
            const row = document.createElement('div');
            row.className = 'card-row';
            for (let i = 1; i <= 9; i++) {
                const card = document.createElement('div');
                card.className = `card ${color}`;
                card.textContent = i;
                card.onclick = () => card.classList.toggle('used');
                row.appendChild(card);
            }
            standardBoard.appendChild(row);
        });

        for (let i = 1; i <= 9; i++) {
            const card = document.createElement('div');
            card.className = `card pink`;
            card.textContent = i;
            card.onclick = () => card.classList.toggle('used');
            pinkBoard.appendChild(card);
        }
    }

    specialToggle.addEventListener('change', (e) => {
        if (e.target.checked) {
            labelSpecial.classList.add('active');
            labelNormal.classList.remove('active');
            pinkSection.classList.remove('collapsed');
            specialSection.classList.remove('collapsed');
        } else {
            labelNormal.classList.add('active');
            labelSpecial.classList.remove('active');
            pinkSection.classList.add('collapsed');
            specialSection.classList.add('collapsed');
            
            setTimeout(() => {
                document.querySelectorAll('.action-card').forEach(c => c.classList.remove('used'));
            }, 400);
        }
    });

    resetBtn.addEventListener('click', () => {
        document.querySelectorAll('.card').forEach(c => c.classList.remove('used'));
        document.querySelectorAll('.action-card').forEach(c => c.classList.remove('used'));
    });

    generateCards();
}
