let allMovies = [];
const THEMES = ['red', 'green', 'orange', 'gold'];

// ================= HELPERS =================
function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Used when a poster image can't load (e.g. no internet): draws a poster with the title
function posterFallback(title) {
    const words = String(title).split(' ');
    const lines = [];
    let cur = '';
    words.forEach(w => {
        if ((cur + ' ' + w).trim().length > 16) { lines.push(cur); cur = w; }
        else { cur = (cur + ' ' + w).trim(); }
    });
    if (cur) lines.push(cur);
    const startY = 225 - ((lines.length - 1) * 16);
    const text = lines.map((l, i) =>
        `<text x="150" y="${startY + i * 32}" fill="#fff" font-family="Arial" font-size="24" font-weight="700" text-anchor="middle">${esc(l)}</text>`
    ).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e50914"/><stop offset="1" stop-color="#111"/></linearGradient></defs><rect width="300" height="450" fill="url(#g)"/>${text}</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// ================= ACCOUNTS (stored in this browser) =================
function getUsers() { try { return JSON.parse(localStorage.getItem('streamverse_users')) || []; } catch (e) { return []; } }
function getUser() { try { return JSON.parse(localStorage.getItem('streamverse_session')); } catch (e) { return null; } }
function setSession(u) { localStorage.setItem('streamverse_session', JSON.stringify({ first: u.first, last: u.last, username: u.username, email: u.email })); }

function updateAuthUI() {
    const u = getUser();
    document.querySelectorAll('.modern-navbar a.btn[href="signin.html"]').forEach(a => {
        if (u) {
            const hi = document.createElement('span');
            hi.className = 'nav-hello';
            hi.textContent = 'Hi, ' + u.first;
            a.parentNode.insertBefore(hi, a);
            a.textContent = 'Sign Out';
            a.setAttribute('href', '#');
            a.classList.add('signout-btn');
        } else {
            a.textContent = 'Sign In';
        }
    });
}

// ================= VIDEO PLAYER (sign-in required) =================
let playerModal = null;

function buildPlayer() {
    playerModal = document.createElement('div');
    playerModal.id = 'playerModal';
    playerModal.innerHTML = `
        <div class="player-box">
            <div class="d-flex justify-content-between align-items-center mb-2">
                <strong id="playerTitle"></strong>
                <button class="btn btn-outline-light btn-sm" id="playerClose">Close</button>
            </div>
            <video id="playerVideo" controls playsinline></video>
            <p id="playerErr"></p>
        </div>`;
    document.body.appendChild(playerModal);
    playerModal.addEventListener('click', e => { if (e.target === playerModal) closePlayer(); });
    document.getElementById('playerClose').addEventListener('click', closePlayer);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closePlayer(); });
}

function openPlayer(id) {
    const movie = allMovies.find(m => String(m.id) === String(id));
    if (!movie) return;

    // Not signed in -> go to sign in page
    if (!getUser()) {
        const here = window.location.pathname.split('/').pop() || 'index.html';
        window.location.href = 'signin.html?next=' + encodeURIComponent(here) + '&locked=1';
        return;
    }

    if (!playerModal) buildPlayer();
    const video = document.getElementById('playerVideo');
    const err = document.getElementById('playerErr');
    err.style.display = 'none';
    document.getElementById('playerTitle').textContent = movie.title;
    video.onerror = () => {
        err.textContent = 'Video file not found: ' + movie.video + ' (put it in the videos folder).';
        err.style.display = 'block';
    };
    video.src = movie.video;
    playerModal.classList.add('open');
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
}

function closePlayer() {
    if (!playerModal) return;
    const video = document.getElementById('playerVideo');
    video.pause();
    video.removeAttribute('src');
    video.load();
    playerModal.classList.remove('open');
}

// ================= RENDER CARDS =================
function buildMovieCard(movie, isRow = false) {
    const saved = isInMyList(movie.id);
    const wrapperClass = isRow ? "movie-card-wrapper" : "col-6 col-md-4 col-lg-3";
    const isMyListPage = window.location.pathname.includes("mylist.html");
    const locked = !getUser();
    
    let actionBtn = "";
    if (isMyListPage) {
        actionBtn = `<button class="card-action-btn remove-btn" data-id="${movie.id}" style="opacity:1; transform:scale(1); background:#dc3545;"><i class="bi bi-x-lg"></i></button>`;
    } else {
        actionBtn = `<button class="card-action-btn toggle-list-btn ${saved ? 'saved' : ''}" data-id="${movie.id}"><i class="bi bi-${saved ? 'check-lg' : 'plus-lg'}"></i></button>`;
    }

    return `
        <div class="${wrapperClass}">
            <article class="card-movie h-100 position-relative">
                ${movie.top10 ? '<div class="top10-badge">TOP 10</div>' : ''}
                <a href="#" class="play-link" data-play="${movie.id}" aria-label="Play ${esc(movie.title)}">
                    <img src="${movie.poster}" alt="${esc(movie.title)}" onerror="this.onerror=null;this.src=posterFallback(this.alt)">
                    <span class="play-overlay"><i class="bi ${locked ? 'bi-lock-fill' : 'bi-play-circle-fill'}"></i></span>
                </a>
                ${actionBtn}
                <div class="card-body">
                    <span class="text-success fw-bold small mb-1">${movie.match}% Match</span>
                    <h5>${esc(movie.title)}</h5>
                    <p class="meta mb-1">${movie.genre} • ${movie.year}</p>
                    <p class="meta mb-0">${movie.duration} • ${movie.type}</p>
                </div>
            </article>
        </div>
    `;
}

function renderMovies(containerId, movies, isRow = false) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (movies.length === 0) {
        container.innerHTML = `<div class="col-12 w-100"><p class="text-muted text-center py-4">No titles found.</p></div>`;
        return;
    }
    container.innerHTML = movies.map(m => buildMovieCard(m, isRow)).join('');
}

// ================= INITIALIZE PAGES =================
function initHomePage() {
    renderMovies("trendingRow", allMovies.slice(0, 8), true);
    renderMovies("newRow", allMovies.slice(4, 12), true);
    renderMovies("recommendedRow", allMovies.slice(2, 10), true);
}

function initBrowsePage() {
    populateGenreFilter();
    const q = new URLSearchParams(window.location.search).get('search');
    const input = document.getElementById("searchInput");
    if (q && input) input.value = q.replace(/[<>]/g, '').slice(0, 40);
    applyFilters();
    input?.addEventListener("input", applyFilters);
    document.getElementById("genreFilter")?.addEventListener("change", applyFilters);
    document.getElementById("typeFilter")?.addEventListener("change", applyFilters);
}

function populateGenreFilter() {
    const select = document.getElementById("genreFilter");
    if (!select) return;
    const genres = [...new Set(allMovies.map(m => m.genre))].sort();
    genres.forEach(g => select.innerHTML += `<option value="${g}" class="bg-dark">${g}</option>`);
}

function applyFilters() {
    const search = document.getElementById("searchInput")?.value.toLowerCase().trim() || "";
    const genre = document.getElementById("genreFilter")?.value || "all";
    const type = document.getElementById("typeFilter")?.value || "all";

    const results = allMovies.filter(m => {
        const matchSearch = m.title.toLowerCase().includes(search) || m.description.toLowerCase().includes(search);
        const matchGenre = genre === "all" || m.genre === genre;
        const matchType = type === "all" || m.type === type;
        return matchSearch && matchGenre && matchType;
    });

    renderMovies("browseGrid", results, false);
    const count = document.getElementById("resultCount");
    if (count) count.textContent = `${results.length} titles found`;
}

// ================= MY LIST (localStorage) =================
function getMyList() { return JSON.parse(localStorage.getItem("streamverse_mylist")) || []; }
function isInMyList(id) { return getMyList().includes(String(id)); }

function toggleMyList(id) {
    let list = getMyList();
    if (list.includes(String(id))) {
        list = list.filter(item => item !== String(id));
        showToast("Removed from My List");
    } else {
        list.push(String(id));
        showToast("Added to My List");
    }
    localStorage.setItem("streamverse_mylist", JSON.stringify(list));
}

function renderMyList() {
    const container = document.getElementById("myListGrid");
    if (!container) return;
    const listIds = getMyList();
    const myMovies = allMovies.filter(m => listIds.includes(String(m.id)));

    if (myMovies.length === 0) {
        container.innerHTML = `
            <div class="col-12 text-center py-5 fade-up visible">
                <i class="bi bi-bookmark-x text-muted" style="font-size: 4rem;"></i>
                <h3 class="mt-3">Your list is empty</h3>
                <a href="browse.html" class="btn btn-primary mt-3" style="background:var(--accent-color); border:none;">Browse Catalogue</a>
            </div>`;
        return;
    }
    renderMovies("myListGrid", myMovies, false);
}

document.addEventListener("click", (e) => {
    const playLink = e.target.closest("[data-play]");
    if (playLink) {
        e.preventDefault();
        openPlayer(playLink.dataset.play);
        return;
    }
    const signOut = e.target.closest(".signout-btn");
    if (signOut) {
        e.preventDefault();
        localStorage.removeItem('streamverse_session');
        window.location.href = 'index.html';
        return;
    }
    const toggleBtn = e.target.closest(".toggle-list-btn");
    if (toggleBtn) {
        const id = toggleBtn.dataset.id;
        toggleMyList(id);
        if (isInMyList(id)) {
            toggleBtn.classList.add("saved");
            toggleBtn.innerHTML = '<i class="bi bi-check-lg"></i>';
        } else {
            toggleBtn.classList.remove("saved");
            toggleBtn.innerHTML = '<i class="bi bi-plus-lg"></i>';
        }
    }
    const removeBtn = e.target.closest(".remove-btn");
    if (removeBtn) {
        const id = removeBtn.dataset.id;
        toggleMyList(id);
        removeBtn.closest(".col-6").remove();
        if (document.getElementById("myListGrid").children.length === 0) renderMyList();
    }
});

// ================= SETTINGS & UI (no purple, no blue) =================
function changeTheme(color) {
    if (!THEMES.includes(color)) color = 'red';
    document.body.className = document.body.className.replace(/theme-\w+/g, '').trim();
    if (color !== 'red') document.body.classList.add(`theme-${color}`);
    localStorage.setItem('streamverse_theme', color);
}

function changeFontSize(size) {
    let fs = size === 'small' ? '14px' : size === 'large' ? '18px' : '16px';
    document.documentElement.style.fontSize = fs;
    localStorage.setItem('streamverse_fontsize', size);
}

function showToast(msg) {
    const old = document.querySelector('.custom-toast');
    if (old) old.remove();
    const toast = document.createElement('div');
    toast.className = 'custom-toast';
    toast.innerHTML = `<i class="bi bi-info-circle-fill me-2"></i> ${msg}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 300); }, 3000);
}

// ================= SIGN IN / SIGN UP + FORM VALIDATION =================
const CLEAN = {
    letters: /[^\p{L}]/gu,
    alnum: /[^A-Za-z0-9_]/g,
    email: /[^A-Za-z0-9._%+@\-]/g,
    nospace: /\s/g
};
const CLEAN_MSG = {
    letters: 'Letters only (no numbers, spaces or symbols)',
    alnum: 'Letters, numbers and _ only',
    email: 'That character is not allowed in an email',
    nospace: 'Spaces are not allowed'
};
const nameRule = v => !v ? 'Required' : !/^\p{L}+$/u.test(v) ? 'Letters only' : v.length < 2 ? 'At least 2 letters' : '';
const RULES = {
    first: nameRule,
    last: nameRule,
    username: v => !v ? 'Required' : !/^[A-Za-z]/.test(v) ? 'Must start with a letter' : !/^[A-Za-z0-9_]+$/.test(v) ? 'Letters, numbers and _ only' : v.length < 3 ? 'At least 3 characters' : '',
    email: v => !v ? 'Required' : !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v) ? 'Enter a valid email like name@example.com' : '',
    password: v => !v ? 'Required' : v.length < 8 ? 'At least 8 characters' : !/[a-z]/.test(v) ? 'Add a lowercase letter' : !/[A-Z]/.test(v) ? 'Add an uppercase letter' : !/[0-9]/.test(v) ? 'Add a number' : !/[^A-Za-z0-9]/.test(v) ? 'Add a special character (!@#$%...)' : '',
    loginPassword: v => v ? '' : 'Required'
};

function setFieldUI(input, err) {
    input.classList.toggle('bad', !!err);
    input.classList.toggle('good', !err && input.value !== '');
    const box = input.closest('.mb-3')?.querySelector('.field-err');
    if (box) box.textContent = err || '';
    return !err;
}

function validateField(input, form) {
    const rule = input.dataset.rule;
    const v = input.value;
    if (rule === 'confirm') {
        const pass = form.querySelector('[data-rule="password"]').value;
        return setFieldUI(input, !v ? 'Required' : v !== pass ? 'Passwords do not match' : '');
    }
    const isPass = rule === 'password' || rule === 'loginPassword';
    return setFieldUI(input, RULES[rule](isPass ? v : v.trim()));
}

function formMsg(text, type) {
    const m = document.getElementById('formMessage');
    if (!m) return;
    if (!text) { m.className = 'd-none'; m.textContent = ''; return; }
    m.className = 'alert alert-' + (type === 'good' ? 'success' : 'danger') + ' mt-3 py-2 text-center fw-bold';
    m.textContent = text;
}

function wireForm(form) {
    form.querySelectorAll('input[data-rule]').forEach(input => {
        input.addEventListener('input', () => {
            const kind = input.dataset.allow;
            let stripped = false;
            if (kind && CLEAN[kind]) {
                const cleaned = input.value.replace(CLEAN[kind], '');
                if (cleaned !== input.value) { input.value = cleaned; stripped = true; }
            }
            formMsg('');
            if (stripped) setFieldUI(input, CLEAN_MSG[kind]);
            else if (input.dataset.touched) validateField(input, form);
        });
        input.addEventListener('blur', () => { input.dataset.touched = '1'; validateField(input, form); });
    });
}

function validateAll(form) {
    let ok = true, firstBad = null;
    form.querySelectorAll('input[data-rule]').forEach(input => {
        input.dataset.touched = '1';
        if (!validateField(input, form)) { ok = false; if (!firstBad) firstBad = input; }
    });
    if (firstBad) firstBad.focus();
    return ok;
}

function resetForm(form) {
    form.reset();
    form.querySelectorAll('input[data-rule]').forEach(i => {
        i.classList.remove('bad', 'good');
        delete i.dataset.touched;
    });
    form.querySelectorAll('.field-err').forEach(e => { e.textContent = ''; });
}

function goNext() {
    const n = new URLSearchParams(window.location.search).get('next');
    window.location.href = (n && /^[a-z]+\.html$/.test(n)) ? n : 'index.html';
}

// ================= LOGIN ANIMATION (shown after a successful sign in) =================
const AUTH_FX_CSS = `
.auth-form.active{animation:fxFormIn .4s ease}
@keyframes fxFormIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.auth-card.fx-shake{animation:fxShake .5s}
@keyframes fxShake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-8px)}40%,60%{transform:translateX(8px)}}

html.fx-lock,html.fx-lock body{overflow:hidden}
#loginFx{position:fixed;inset:0;z-index:200000;background:#0a0a0a;display:flex;align-items:center;justify-content:center;overflow:hidden;opacity:0;animation:fxIn .45s ease forwards}
@keyframes fxIn{to{opacity:1}}
#loginFx::after{content:'';position:absolute;inset:0;background:radial-gradient(circle,transparent 40%,rgba(0,0,0,.65));pointer-events:none;z-index:3}

#loginFx .fx-glow{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--accent-color) 38%,transparent) 0,transparent 55%);opacity:0;transform:scale(.3);animation:fxGlow 3.2s ease-out .1s forwards}
@keyframes fxGlow{to{opacity:1;transform:scale(1.25)}}
#loginFx.leave .fx-glow{animation:fxFlash .6s ease forwards}
@keyframes fxFlash{from{opacity:1;transform:scale(1.25)}to{opacity:1;transform:scale(2.6)}}

#loginFx .fx-rings{position:absolute;inset:0;z-index:1}
#loginFx .fx-rings i{position:absolute;left:50%;top:50%;width:140px;height:140px;margin:-70px 0 0 -70px;border:2px solid var(--accent-color);border-radius:50%;opacity:0;animation:fxRipple 2.4s ease-out infinite}
#loginFx .fx-rings i:nth-child(2){animation-delay:.6s}
#loginFx .fx-rings i:nth-child(3){animation-delay:1.2s}
@keyframes fxRipple{0%{transform:scale(.6);opacity:.7}100%{transform:scale(6);opacity:0}}

#loginFx .fx-particles{position:absolute;inset:0;z-index:1;pointer-events:none}
#loginFx .fx-particles b{position:absolute;bottom:-12px;border-radius:50%;background:var(--accent-color);box-shadow:0 0 10px var(--accent-color);opacity:0;animation:fxRise var(--dur) ease-in var(--delay) forwards}
@keyframes fxRise{0%{transform:translate(0,0);opacity:0}15%{opacity:.9}100%{transform:translate(var(--dx),-108vh);opacity:0}}

#loginFx .fx-center{position:relative;z-index:2;text-align:center;padding:20px;max-width:92vw}
#loginFx.leave .fx-center{animation:fxLeave .6s ease forwards}
@keyframes fxLeave{to{opacity:0;transform:scale(1.15)}}

#loginFx .fx-brand{font-size:.95rem;font-weight:800;letter-spacing:.45em;text-transform:uppercase;color:#d8d8d8;margin-bottom:22px;padding-left:.45em}
#loginFx .fx-l{display:inline-block;opacity:0;animation:fxLetter .55s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes fxLetter{from{opacity:0;transform:translateY(22px) scale(.9);filter:blur(6px)}to{opacity:1;transform:none;filter:blur(0)}}

#loginFx .fx-ring{width:130px;height:130px;display:block;margin:0 auto 22px;overflow:visible;animation:fxPop .6s ease 1.9s}
@keyframes fxPop{0%{transform:scale(1)}45%{transform:scale(1.18)}100%{transform:scale(1)}}
#loginFx .fx-track{fill:none;stroke:rgba(255,255,255,.1);stroke-width:5}
#loginFx .fx-arc{fill:none;stroke:var(--accent-color);stroke-width:5;stroke-linecap:round;stroke-dasharray:327;stroke-dashoffset:327;transform:rotate(-90deg);transform-origin:60px 60px;filter:drop-shadow(0 0 8px var(--accent-color));animation:fxArc 1.6s cubic-bezier(.65,0,.35,1) .3s forwards}
@keyframes fxArc{to{stroke-dashoffset:0}}
#loginFx .fx-fill{fill:var(--accent-color);opacity:0;transform:scale(.6);transform-origin:60px 60px;animation:fxFill .4s ease 1.85s forwards}
@keyframes fxFill{to{opacity:1;transform:scale(1)}}
#loginFx .fx-check{fill:none;stroke:#fff;stroke-width:6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:70;stroke-dashoffset:70;animation:fxCheck .5s ease 1.95s forwards}
@keyframes fxCheck{to{stroke-dashoffset:0}}

#loginFx .fx-hello{font-size:.85rem;letter-spacing:.35em;text-transform:uppercase;color:#bdbdbd;margin:0 0 6px;padding-left:.35em}
#loginFx .fx-name{font-size:clamp(2rem,6vw,3.4rem);font-weight:900;margin:0;color:var(--accent-color);text-shadow:0 0 28px color-mix(in srgb,var(--accent-color) 55%,transparent);word-break:break-word}

#loginFx .fx-status{position:relative;height:1.6em;margin-top:12px;color:#bdbdbd;font-size:.95rem}
#loginFx .fx-status span{position:absolute;left:0;right:0;opacity:0;animation:fxMsg 1s ease forwards}
#loginFx .fx-status span:nth-child(1){animation-delay:.2s}
#loginFx .fx-status span:nth-child(2){animation-delay:1.05s}
#loginFx .fx-status span:nth-child(3){animation-delay:1.9s;animation-name:fxMsgStay}
@keyframes fxMsg{0%{opacity:0;transform:translateY(8px)}20%{opacity:1;transform:none}80%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-8px)}}
@keyframes fxMsgStay{0%{opacity:0;transform:translateY(8px)}30%,100%{opacity:1;transform:none}}

#loginFx .fx-bar{width:min(320px,70vw);height:4px;border-radius:4px;background:rgba(255,255,255,.1);margin:22px auto 0;overflow:hidden}
#loginFx .fx-bar span{display:block;height:100%;width:100%;transform:scaleX(0);transform-origin:left;background:linear-gradient(90deg,var(--accent-color),#fff);animation:fxBar 2.7s cubic-bezier(.4,0,.2,1) .2s forwards}
@keyframes fxBar{to{transform:scaleX(1)}}

#loginFx.fx-reduce *{animation-duration:.01s !important;animation-delay:0s !important}
#loginFx.fx-reduce .fx-rings,#loginFx.fx-reduce .fx-particles{display:none}
#loginFx.fx-reduce .fx-status span:not(:last-child){display:none}
`;

function injectAuthFX() {
    if (document.getElementById('authFxStyle')) return;
    const s = document.createElement('style');
    s.id = 'authFxStyle';
    s.textContent = AUTH_FX_CSS;
    document.head.appendChild(s);
}

function fxLetters(text, startDelay, step) {
    return Array.from(String(text)).map((c, i) =>
        `<span class="fx-l" style="animation-delay:${(startDelay + i * step).toFixed(2)}s">${c === ' ' ? '&nbsp;' : esc(c)}</span>`
    ).join('');
}

function playLoginAnimation(user, done) {
    injectAuthFX();
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let particles = '';
    for (let i = 0; i < 30; i++) {
        const size = 3 + Math.random() * 5;
        const dx = (Math.random() * 160 - 80).toFixed(0) + 'px';
        const dur = (2.2 + Math.random() * 1.6).toFixed(2) + 's';
        const delay = (Math.random() * 1.4).toFixed(2) + 's';
        particles += `<b style="left:${(Math.random() * 100).toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--dx:${dx};--dur:${dur};--delay:${delay}"></b>`;
    }

    const fx = document.createElement('div');
    fx.id = 'loginFx';
    if (reduce) fx.classList.add('fx-reduce');
    fx.innerHTML = `
        <div class="fx-glow"></div>
        <div class="fx-rings"><i></i><i></i><i></i></div>
        <div class="fx-particles">${particles}</div>
        <div class="fx-center">
            <div class="fx-brand">${fxLetters('StreamVerse', 0.1, 0.05)}</div>
            <svg class="fx-ring" viewBox="0 0 120 120" aria-hidden="true">
                <circle class="fx-track" cx="60" cy="60" r="52"></circle>
                <circle class="fx-fill" cx="60" cy="60" r="46"></circle>
                <circle class="fx-arc" cx="60" cy="60" r="52"></circle>
                <path class="fx-check" d="M38 62 L54 77 L83 45"></path>
            </svg>
            <p class="fx-hello">${fxLetters('Welcome back', 0.5, 0.045)}</p>
            <h2 class="fx-name">${fxLetters(user.first, 0.95, 0.07)}</h2>
            <div class="fx-status">
                <span>Verifying your account...</span>
                <span>Loading your list...</span>
                <span>Starting your stream...</span>
            </div>
            <div class="fx-bar"><span></span></div>
        </div>`;

    document.documentElement.classList.add('fx-lock');
    document.body.appendChild(fx);

    const total = reduce ? 1400 : 3600;
    setTimeout(() => fx.classList.add('leave'), total - 600);
    setTimeout(done, total);
}

function shakeCard() {
    injectAuthFX();
    const card = document.querySelector('.auth-card');
    if (!card) return;
    card.classList.remove('fx-shake');
    void card.offsetWidth;
    card.classList.add('fx-shake');
}

function initAuth() {
    const inForm = document.getElementById('signinForm');
    const upForm = document.getElementById('signupForm');
    if (!inForm || !upForm) return;
    if (getUser()) { goNext(); return; }

    injectAuthFX();
    const tabs = document.querySelectorAll('.auth-tab');
    const switchLine = document.getElementById('switchLine');
    let busy = false;

    function show(which) {
        tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === which));
        inForm.classList.toggle('active', which === 'in');
        upForm.classList.toggle('active', which === 'up');
        document.getElementById('authTitle').textContent = which === 'in' ? 'Welcome Back' : 'Create Account';
        switchLine.innerHTML = which === 'in'
            ? 'Don\'t have an account? <a href="#" data-switch="up" style="color: var(--accent-color); font-weight: bold;">Sign Up</a>'
            : 'Already have an account? <a href="#" data-switch="in" style="color: var(--accent-color); font-weight: bold;">Sign In</a>';
        formMsg('');
    }

    tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.tab)));
    switchLine.addEventListener('click', e => {
        const s = e.target.closest('[data-switch]');
        if (s) { e.preventDefault(); show(s.dataset.switch); }
    });

    const params = new URLSearchParams(window.location.search);
    show(params.get('tab') === 'up' ? 'up' : 'in');
    if (params.get('locked')) formMsg('Please sign in to watch videos.', 'bad');

    wireForm(inForm);
    wireForm(upForm);

    // ---- SIGN IN: validate, then play the welcome animation ----
    inForm.addEventListener('submit', e => {
        e.preventDefault();
        if (busy) return;
        if (!validateAll(inForm)) { shakeCard(); return; }
        const email = document.getElementById('loginEmail').value.trim().toLowerCase();
        const pass = document.getElementById('loginPassword').value;
        const user = getUsers().find(u => u.email === email);
        if (!user) { formMsg('No account found with that email. Please sign up first.', 'bad'); shakeCard(); return; }
        if (user.password !== pass) { formMsg('Incorrect password.', 'bad'); shakeCard(); return; }
        busy = true;
        formMsg('');
        const btn = inForm.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        setSession(user);
        playLoginAnimation(user, goNext);
    });

    // ---- SIGN UP: save the account, then send the person to Sign In ----
    upForm.addEventListener('submit', e => {
        e.preventDefault();
        let ok = validateAll(upForm);
        if (!document.getElementById('terms').checked) { formMsg('You must accept the terms to continue.', 'bad'); ok = false; }
        if (!ok) { shakeCard(); return; }
        const email = document.getElementById('email').value.trim().toLowerCase();
        const username = document.getElementById('username').value.trim();
        const users = getUsers();
        if (users.some(u => u.email === email)) { formMsg('An account with this email already exists.', 'bad'); shakeCard(); return; }
        if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) { formMsg('That username is already taken.', 'bad'); shakeCard(); return; }
        const user = {
            first: document.getElementById('firstName').value.trim(),
            last: document.getElementById('lastName').value.trim(),
            username: username,
            email: email,
            password: document.getElementById('password').value
        };
        users.push(user);
        localStorage.setItem('streamverse_users', JSON.stringify(users));

        // No auto login: go to the Sign In tab with the email filled in
        resetForm(upForm);
        show('in');
        const loginEmail = document.getElementById('loginEmail');
        loginEmail.value = email;
        loginEmail.classList.add('good');
        formMsg('Account created successfully! Please sign in to continue.', 'good');
        showToast('Account created! Now sign in.');
        document.getElementById('loginPassword').focus();
    });
}

// ================= PAGE LOAD, PRELOADER & ANIMATIONS =================
window.addEventListener('load', () => {
    // 1. Cinematic intro: plays only ONCE when you enter the site (not on every page)
    const preloader = document.getElementById('cinematic-preloader');
    if (preloader) {
        let seen = false;
        try { seen = sessionStorage.getItem('sv_intro') === '1'; } catch (e) {}
        if (seen) {
            preloader.remove();
        } else {
            try { sessionStorage.setItem('sv_intro', '1'); } catch (e) {}
            setTimeout(() => preloader.classList.add('loaded'), 1600);
            setTimeout(() => preloader.remove(), 2600);
        }
    }

    // 2. Setup Scroll Animations
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: "0px 0px -50px 0px" });

    document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));

    // 3. Settings + data (works offline, data comes from js/data.js)
    const savedTheme = localStorage.getItem('streamverse_theme');
    changeTheme(THEMES.includes(savedTheme) ? savedTheme : 'red');
    const savedSize = localStorage.getItem('streamverse_fontsize');
    if (savedSize) changeFontSize(savedSize);

    allMovies = (typeof catalogue !== 'undefined') ? catalogue : [];
    updateAuthUI();
    if (document.getElementById('trendingRow')) initHomePage();
    if (document.getElementById('browseGrid')) initBrowsePage();
    if (document.getElementById('myListGrid')) renderMyList();
    initAuth();

    document.getElementById("homeSearch")?.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            const q = e.target.value.replace(/[<>]/g, '').trim();
            window.location.href = 'browse.html' + (q ? '?search=' + encodeURIComponent(q) : '');
        }
    });

    // 4. NEWSLETTER FORM SIMULATION (with validation)
    const newsletterForm = document.getElementById('newsletterForm');
    if (newsletterForm) {
        const input = document.getElementById('newsletterEmail');
        input.addEventListener('input', () => { input.value = input.value.replace(CLEAN.email, ''); });

        newsletterForm.addEventListener('submit', function(e) {
            e.preventDefault(); 
            if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(input.value)) {
                showToast("Please enter a valid email address.");
                return;
            }
            
            const btn = document.getElementById('subscribeBtn');

            btn.innerHTML = '<i class="bi bi-arrow-repeat spin-anim me-1"></i> Subscribing...';
            btn.disabled = true;
            btn.style.opacity = '0.8';

            setTimeout(() => {
                btn.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Subscribed';
                btn.style.backgroundColor = '#28a745';
                btn.style.borderColor = '#28a745';
                input.value = ''; 
                showToast("Successfully subscribed to StreamVerse updates!");

                setTimeout(() => {
                    btn.innerHTML = 'Subscribe';
                    btn.style.backgroundColor = 'var(--accent-color)';
                    btn.style.borderColor = 'var(--accent-color)';
                    btn.disabled = false;
                    btn.style.opacity = '1';
                }, 3000);
            }, 1500);
        });
    }
});