document.addEventListener('DOMContentLoaded', () => {

    const ease = 'cubic-bezier(0.4, 0, 0.2, 1)';
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ── Top bar: mobile menu + solid background after scroll ── */
    const nav = document.getElementById('siteNav');
    const navToggle = document.getElementById('navToggle');
    const navList = document.getElementById('navList');
    if (navToggle && navList) {
        const setOpen = (open) => {
            navList.classList.toggle('open', open);
            navToggle.setAttribute('aria-expanded', String(open));
            navToggle.innerHTML = open ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
            document.body.style.overflow = open ? 'hidden' : '';
        };
        navToggle.addEventListener('click', () => setOpen(!navList.classList.contains('open')));
        navList.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setOpen(false)));
    }
    if (nav) {
        const here = location.pathname.replace(/\/$/, '') || '/';
        nav.querySelectorAll('.nav-list a').forEach(a => {
            if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
        });
        const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 40);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
    }

    /* ── Home hero: scroll darkens the burger and hands over to the menu ── */
    const hero = document.getElementById('hero');
    if (hero && !prefersReduced) {
        let ticking = false;
        const update = () => {
            const p = Math.min(Math.max(window.scrollY / (hero.offsetHeight * 0.85), 0), 1);
            hero.style.setProperty('--p', p.toFixed(3));
            ticking = false;
        };
        window.addEventListener('scroll', () => {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        update();
    }

    /* ── Open / closed status from the published hours (Kyiv time) ── */
    const statusEl = document.getElementById('heroStatus');
    if (statusEl) {
        const HOURS = { weekday: [16, 23], weekend: [14, 24] };
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Kyiv', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false
        }).formatToParts(new Date());
        const get = (t) => parts.find(p => p.type === t).value;
        const day = get('weekday');
        const minutes = (parseInt(get('hour'), 10) % 24) * 60 + parseInt(get('minute'), 10);
        const range = (d) => (d === 'Sat' || d === 'Sun') ? HOURS.weekend : HOURS.weekday;
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const [open, close] = range(day);
        const pad = (n) => String(n % 24).padStart(2, '0') + ':00';
        let text, closed = false;
        if (minutes >= open * 60 && minutes < close * 60) {
            text = 'Зараз відчинено, працюємо до ' + pad(close);
        } else {
            closed = true;
            if (minutes < open * 60) {
                text = 'Зараз зачинено, відчинимось сьогодні о ' + pad(open);
            } else {
                const next = days[(days.indexOf(day) + 1) % 7];
                text = 'Зараз зачинено, відчинимось завтра о ' + pad(range(next)[0]);
            }
        }
        document.getElementById('heroStatusText').textContent = text;
        statusEl.classList.toggle('is-closed', closed);
        statusEl.hidden = false;
    }

    /* ── Mobile quick-action dock: on the home page it appears after the hero ── */
    const dock = document.getElementById('dock');
    if (dock) {
        const showDock = () => dock.classList.toggle('is-visible', !hero || window.scrollY > window.innerHeight * 0.6);
        showDock();
        window.addEventListener('scroll', showDock, { passive: true });
    }

    const backToTop = document.getElementById('back-to-top');
    if (backToTop) {
        window.addEventListener('scroll', () => {
            backToTop.style.display = window.scrollY > 300 ? 'block' : 'none';
        }, { passive: true });
        backToTop.addEventListener('click', (e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
        });
    }

    const menuSearch = document.getElementById('menu-search');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const menuCards = document.querySelectorAll('.menu-card');

    if (menuSearch) {
        menuSearch.addEventListener('keyup', () => {
            const active = document.querySelector('.filter-btn.active');
            filterMenu(menuSearch.value.toLowerCase(), active ? active.dataset.filter : 'all');
        });
    }

    filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const category = btn.dataset.filter;
            
            // Перевірка віку для категорії "Алкоголь"
            if (category === 'Алкоголь' && !localStorage.getItem('age_confirmed')) {
                e.preventDefault();
                showAgeVerification(() => {
                    // Якщо підтвердив вік
                    const current = document.querySelector('.filter-btn.active');
                    if (current) current.classList.remove('active');
                    btn.classList.add('active');
                    const search = document.getElementById('menu-search');
                    filterMenu(search ? search.value.toLowerCase() : '', btn.dataset.filter);
                });
                return;
            }
            
            const current = document.querySelector('.filter-btn.active');
            if (current) current.classList.remove('active');
            btn.classList.add('active');
            const search = document.getElementById('menu-search');
            filterMenu(search ? search.value.toLowerCase() : '', btn.dataset.filter);
        });
    });

    function filterMenu(searchTerm, filterTerm) {
        let shown = 0;
        menuCards.forEach(card => {
            const title = card.querySelector('h4');
            if (!title) return;
            const match = title.textContent.toLowerCase().includes(searchTerm);
            const catMatch = filterTerm === 'all' || card.dataset.category === filterTerm;
            if (match && catMatch) {
                shown++;
                card.style.display = '';
                if (!prefersReduced) card.style.animation = `revealUp 0.35s ${ease} forwards`;
            } else {
                card.style.display = 'none';
            }
        });
        const empty = document.getElementById('menu-empty');
        if (empty) empty.hidden = shown > 0;
    }

    // Модальне вікно для підтвердження віку 18+
    function showAgeVerification(onConfirm) {
        const modal = document.createElement('div');
        modal.id = 'ageVerificationModal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,0.95);' +
            'backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);display:flex;' +
            'align-items:center;justify-content:center;animation:fadeIn 0.3s ease;';
        
        modal.innerHTML = `
            <div style="background:var(--bg-card);border-radius:var(--radius-lg);padding:2.5rem;
                border:2px solid rgba(192,57,43,0.4);box-shadow:0 20px 60px rgba(0,0,0,0.8);
                max-width:500px;width:calc(100% - 2rem);text-align:center;animation:scaleIn 0.3s ease;">
                <div style="font-size:3rem;margin-bottom:1rem;">🔞</div>
                <h2 style="font-family:'Space Grotesk',sans-serif;font-size:1.6rem;font-weight:700;
                    color:var(--crimson-light);margin:0 0 1rem;">Підтвердження віку</h2>
                <p style="color:var(--text-secondary);font-size:0.95rem;line-height:1.6;margin:0 0 2rem;">
                    Ця категорія містить алкогольні напої.<br>
                    Відповідно до законодавства України, доступ до алкогольної продукції
                    дозволений лише особам, які досягли <strong style="color:var(--gold);">18 років</strong>.
                </p>
                <div style="background:rgba(192,57,43,0.1);border:1px solid rgba(192,57,43,0.3);
                    border-radius:var(--radius);padding:1rem;margin-bottom:2rem;">
                    <p style="color:var(--text);font-size:0.88rem;margin:0;line-height:1.5;">
                        ⚠️ Надання недостовірної інформації про вік може призвести до відповідальності
                        згідно з чинним законодавством України.
                    </p>
                </div>
                <div style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap;">
                    <button id="ageConfirmYes" style="padding:12px 32px;background:var(--gradient-btn);
                        color:var(--bg-deep);border:none;border-radius:var(--radius-pill);font-weight:700;
                        font-size:0.95rem;cursor:pointer;transition:all 0.25s ease;font-family:'Space Grotesk',sans-serif;"
                        onmouseover="this.style.transform='translateY(-2px)';this.style.boxShadow='0 6px 20px rgba(198,167,94,0.4)';"
                        onmouseout="this.style.transform='translateY(0)';this.style.boxShadow='none';">
                        ✓ Мені є 18 років
                    </button>
                    <button id="ageConfirmNo" style="padding:12px 32px;background:rgba(192,57,43,0.2);
                        color:var(--crimson-light);border:1px solid rgba(192,57,43,0.4);border-radius:var(--radius-pill);
                        font-weight:600;font-size:0.95rem;cursor:pointer;transition:all 0.25s ease;"
                        onmouseover="this.style.background='rgba(192,57,43,0.3)';"
                        onmouseout="this.style.background='rgba(192,57,43,0.2)';">
                        ✗ Мені немає 18
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';
        
        const yesBtn = modal.querySelector('#ageConfirmYes');
        const noBtn = modal.querySelector('#ageConfirmNo');
        
        yesBtn.addEventListener('click', () => {
            localStorage.setItem('age_confirmed', '1');
            modal.style.animation = 'fadeOut 0.2s ease';
            setTimeout(() => {
                modal.remove();
                document.body.style.overflow = '';
                if (onConfirm) onConfirm();
            }, 200);
        });
        
        noBtn.addEventListener('click', () => {
            modal.style.animation = 'fadeOut 0.2s ease';
            setTimeout(() => {
                modal.remove();
                document.body.style.overflow = '';
                // Повертаємо на категорію "Всі"
                const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
                if (allBtn) allBtn.click();
            }, 200);
        });
    }


    document.querySelectorAll('.flash-messages .alert').forEach(alert => {
        setTimeout(() => {
            alert.style.transition = `opacity 0.4s ${ease}, transform 0.4s ${ease}`;
            alert.style.opacity = '0';
            alert.style.transform = 'translateY(-10px)';
            setTimeout(() => alert.remove(), 400);
        }, 5000);
    });



    (function() {
        const toggle = document.getElementById('chatToggle');
        const panel = document.getElementById('chatPanel');
        const closeBtn = document.getElementById('chatClose');
        const input = document.getElementById('chatInput');
        const sendBtn = document.getElementById('chatSend');
        const messagesDiv = document.getElementById('chatMessages');
        const userListDiv = document.getElementById('chatUserList');
        const inputRow = document.getElementById('chatInputRow');
        const badge = document.getElementById('chatBadge');
        const chatTitle = document.getElementById('chatTitle');
        const backBtn = document.getElementById('chatBack');
        const closeChatBtn = document.getElementById('chatCloseChat');
        const isAdmin = window.__IS_ADMIN__ || false;
        const myUserId = window.__USER_ID__ || 0;

        if (!toggle || !panel) return;

        let activeUserId = isAdmin ? null : myUserId;
        let activeName = '';
        let lastMsgId = 0;
        let _csrfToken = '';

        function escapeHtml(str) {
            const d = document.createElement('div');
            d.textContent = str;
            return d.innerHTML;
        }

        function ensureCsrf() {
            if (_csrfToken) return Promise.resolve(_csrfToken);
            return fetch('/api/csrf', {credentials:'same-origin'}).then(r=>r.json()).then(d=>{ _csrfToken=d.csrfToken; return _csrfToken; });
        }

        toggle.addEventListener('click', () => {
            panel.classList.toggle('open');
            if (panel.classList.contains('open')) {
                lastMsgId = 0;
                if (isAdmin) { loadUserList(); } else { loadMessages(myUserId); }
            }
        });
        closeBtn.addEventListener('click', () => { panel.classList.remove('open'); });

        function apiHeaders() {
            return {};
        }

        function checkUnread() {
            fetch('/api/chat/unread', { headers: apiHeaders(), credentials: 'same-origin' })
            .then(r => r.json())
            .then(d => {
                if (d.count > 0) { badge.textContent = d.count > 9 ? '9+' : d.count; badge.style.display = 'flex'; }
                else { badge.style.display = 'none'; }
            }).catch(() => {});
        }
        checkUnread();
        setInterval(checkUnread, 8000);

        function loadUserList() {
            fetch('/api/chat/users', { headers: apiHeaders(), credentials: 'same-origin' })
            .then(r => r.json())
            .then(users => {
                userListDiv.innerHTML = '';
                if (!Array.isArray(users) || users.length === 0) {
                    userListDiv.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:0.85rem;">Активних чатів немає</div>';
                    return;
                }
                users.forEach(u => {
                    const item = document.createElement('div');
                    item.className = 'chat-user-item';
                    item.innerHTML = '<strong>' + escapeHtml(u.nickname) + '</strong>' +
                        (u.unread > 0 ? '<span class="chat-user-badge">' + parseInt(u.unread) + '</span>' : '') +
                        '<span class="chat-user-time">' + escapeHtml(u.last_msg) + '</span>';
                    item.addEventListener('click', () => openUserChat(u.user_id, u.nickname));
                    userListDiv.appendChild(item);
                });
            }).catch(() => {});
        }

        function openUserChat(userId, nickname) {
            activeUserId = userId; activeName = nickname;
            lastMsgId = 0;
            userListDiv.style.display = 'none';
            messagesDiv.style.display = 'flex';
            inputRow.style.display = 'flex';
            chatTitle.innerHTML = '<i class="fa-solid fa-user"></i> ' + escapeHtml(nickname);
            if (backBtn) backBtn.style.display = '';
            if (closeChatBtn) closeChatBtn.style.display = '';
            loadMessages(userId, true);
            input.focus();
        }

        if (backBtn) {
            backBtn.addEventListener('click', () => {
                activeUserId = null;
                messagesDiv.style.display = 'none';
                inputRow.style.display = 'none';
                userListDiv.style.display = '';
                chatTitle.innerHTML = '<i class="fa-solid fa-headset"></i> Чати';
                backBtn.style.display = 'none';
                if (closeChatBtn) closeChatBtn.style.display = 'none';
                loadUserList();
            });
        }

        if (closeChatBtn) {
            closeChatBtn.addEventListener('click', () => {
                if (!activeUserId) return;
                if (!confirm('Закрити чат з ' + activeName + '?')) return;
                ensureCsrf().then(csrf => {
                    fetch('/api/chat/' + activeUserId + '/close', {
                        method: 'POST', headers: {'X-CSRF-Token': csrf}, credentials: 'same-origin'
                    }).then(() => { if (backBtn) backBtn.click(); }).catch(() => {});
                });
            });
        }

        function loadMessages(userId, forceRefresh) {
            if (!userId) return;
            fetch('/api/chat/' + userId, { headers: apiHeaders(), credentials: 'same-origin' })
            .then(r => {
                if (!r.ok) console.error('Chat load failed:', r.status);
                return r.json();
            })
            .then(msgs => {
                if (!Array.isArray(msgs)) { console.error('Chat msgs not array:', msgs); return; }
                if (forceRefresh || lastMsgId === 0) {
                    messagesDiv.innerHTML = '';
                    lastMsgId = 0;
                }
                let added = false;
                msgs.forEach(m => {
                    if (m.id > lastMsgId) {
                        appendMessage(m);
                        lastMsgId = m.id;
                        added = true;
                    }
                });
                if (msgs.length === 0 && messagesDiv.children.length === 0) {
                    messagesDiv.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:0.85rem;">Почніть розмову</div>';
                }
                if (added || forceRefresh) messagesDiv.scrollTop = messagesDiv.scrollHeight;
            }).catch(() => {});
        }

        function appendMessage(m) {
            const placeholder = messagesDiv.querySelector('[style*="text-align:center"]');
            if (placeholder) placeholder.remove();
            const div = document.createElement('div');
            const isMine = isAdmin ? m.is_admin : !m.is_admin;
            div.className = 'chat-msg ' + (isMine ? 'user' : 'admin');
            let html = '';
            if (isAdmin && !isMine) html += '<span class="msg-sender">' + escapeHtml(activeName || 'Користувач') + '</span>';
            else if (isAdmin && isMine) html += '<span class="msg-sender">Ви</span>';
            html += escapeHtml(m.text) + '<span class="msg-time">' + escapeHtml(m.created_at) + '</span>';
            div.innerHTML = html;
            messagesDiv.appendChild(div);
        }

        function sendMessage() {
            const text = input.value.trim();
            const targetId = isAdmin ? activeUserId : myUserId;
            if (!text || !targetId) return;
            input.value = '';
            ensureCsrf().then(csrf => {
                const hdrs = { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf };
                fetch('/api/chat/' + targetId, {
                    method: 'POST', headers: hdrs, credentials: 'same-origin',
                    body: JSON.stringify({ text: text })
                })
                .then(r => {
                    if (!r.ok) { console.error('Chat send failed:', r.status); return null; }
                    return r.json();
                })
                .then(m => {
                    if (m && m.id) {
                        appendMessage(m);
                        if (m.id > lastMsgId) lastMsgId = m.id;
                        messagesDiv.scrollTop = messagesDiv.scrollHeight;
                    }
                })
                .catch(e => console.error('Chat send error:', e));
            });
        }

        sendBtn.addEventListener('click', sendMessage);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });

        setInterval(() => {
            if (!panel.classList.contains('open')) return;
            if (isAdmin && !activeUserId) loadUserList();
            else if (activeUserId) loadMessages(activeUserId);
        }, 4000);
    })();

    // ══════ REVIEWS ══════
    (function() {
        const starRating = document.getElementById('starRating');
        const reviewText = document.getElementById('reviewText');
        const submitBtn = document.getElementById('submitReview');
        const errorDiv = document.getElementById('reviewError');

        if (!starRating || !submitBtn) return;

        let selectedStars = 0;
        let _rvCsrf = '';
        const stars = starRating.querySelectorAll('span');

        function getCsrf() {
            if (_rvCsrf) return Promise.resolve(_rvCsrf);
            return fetch('/api/csrf', {credentials:'same-origin'}).then(r=>r.json()).then(d=>{ _rvCsrf=d.csrfToken; return _rvCsrf; });
        }

        stars.forEach(star => {
            star.addEventListener('click', () => { selectedStars = parseInt(star.dataset.star); updateStars(); });
            star.addEventListener('mouseenter', () => { highlightStars(parseInt(star.dataset.star)); });
        });
        starRating.addEventListener('mouseleave', () => { updateStars(); });

        function highlightStars(n) { stars.forEach(s => { s.classList.toggle('active', parseInt(s.dataset.star) <= n); }); }
        function updateStars() { highlightStars(selectedStars); }

        submitBtn.addEventListener('click', () => {
            errorDiv.textContent = '';
            const text = reviewText.value.trim();
            if (!selectedStars) { errorDiv.textContent = 'Оберіть оцінку'; return; }
            if (!text) { errorDiv.textContent = 'Напишіть відгук'; return; }
            submitBtn.disabled = true;
            submitBtn.textContent = 'Надсилання...';

            getCsrf().then(csrf => {
                fetch('/api/reviews', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
                    credentials: 'same-origin',
                    body: JSON.stringify({ text: text, stars: selectedStars })
                })
                .then(r => {
                    if (r.status === 409) { errorDiv.textContent = 'Ви вже залишали відгук'; submitBtn.disabled = false; submitBtn.textContent = 'Надіслати'; return null; }
                    if (!r.ok) throw new Error('Status ' + r.status);
                    return r.json();
                })
                .then(data => { if (data && data.id) window.location.reload(); })
                .catch((err) => { errorDiv.textContent = 'Помилка: ' + err.message; submitBtn.disabled = false; submitBtn.textContent = 'Надіслати'; });
            });
        });
    })();

    // ══════ ADMIN: Delete reviews ══════
    (function() {
        let _delCsrf = '';
        function getCsrf() {
            if (_delCsrf) return Promise.resolve(_delCsrf);
            return fetch('/api/csrf', {credentials:'same-origin'}).then(r=>r.json()).then(d=>{ _delCsrf=d.csrfToken; return _delCsrf; });
        }
        document.querySelectorAll('.review-delete-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const reviewId = btn.dataset.reviewId;
                if (!reviewId || !confirm('Видалити цей відгук?')) return;
                btn.disabled = true; btn.textContent = '...';
                getCsrf().then(csrf => {
                    fetch('/api/reviews/' + reviewId, { method: 'DELETE', headers: {'X-CSRF-Token': csrf}, credentials: 'same-origin' })
                    .then(r => {
                        if (r.ok) {
                            const card = btn.closest('.review-card');
                            if (card) { card.style.transition = 'opacity 0.3s ease, transform 0.3s ease'; card.style.opacity = '0'; card.style.transform = 'translateX(20px)'; setTimeout(() => card.remove(), 300); }
                        } else { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-trash"></i> Видалити'; }
                    }).catch(() => { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-trash"></i> Видалити'; });
                });
            });
        });
    })();

});
