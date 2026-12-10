/* ==========================================================================
   main.js — spatial hero, ko'z kuzatish, maxsus kursor, sahifa o'tishlari
   Hech qanday kutubxonasiz. Har bir modul o'z elementi bo'lmasa jim o'tadi.
   ========================================================================== */
(function () {
    'use strict';

    var doc = document;
    var root = doc.documentElement;
    var $ = function (s, c) { return (c || doc).querySelector(s); };
    var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // Ramka tezligidan qat'i nazar bir xil silliqlik beruvchi lerp
    function damp(cur, target, k, dt) { return cur + (target - cur) * (1 - Math.pow(1 - k, dt * 60)); }

    function safeStorage(fn) { try { return fn(); } catch (e) { return null; } }

    /* ---------- Global sichqoncha holati ---------- */
    var mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false, last: 0 };

    var wake = [];   // sichqoncha qimirlaganda uyg'otiladigan sikllar (tinch turganda ular to'xtaydi)
    function poke() { for (var i = 0; i < wake.length; i++) wake[i](); }
    window.addEventListener('pointermove', function (e) {
        mouse.x = e.clientX; mouse.y = e.clientY;
        mouse.active = true; mouse.last = performance.now();
        poke();
    }, { passive: true });
    doc.addEventListener('pointerleave', function () { mouse.active = false; });
    // telefonda barmoq: teginish/surish nuqtasi ham boshni o'ziga qaratadi (sensor ruxsati bo'lmasa ham ishlaydi)
    function onTouch(e) {
        var t = e.touches && e.touches[0]; if (!t) return;
        mouse.x = t.clientX; mouse.y = t.clientY; mouse.active = true; mouse.last = performance.now();
        poke();
    }
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });

    /* ======================================================================
       1. Mavzu, menyu, header
       ====================================================================== */
    function initTheme() {
        var btn = $('#theme-button');
        if (!btn) return;
        btn.addEventListener('click', function () {
            var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            safeStorage(function () { localStorage.setItem('selected-theme', next); });
        });
    }

    function initNav() {
        var menu = $('#nav-menu'), open = $('#nav-toggle'), close = $('#nav-close');
        if (!menu) return;
        if (open) open.addEventListener('click', function (e) { e.stopPropagation(); menu.classList.add('show-menu'); });
        if (close) close.addEventListener('click', function () { menu.classList.remove('show-menu'); });
        $$('.nav__link', menu).forEach(function (l) { l.addEventListener('click', function () { menu.classList.remove('show-menu'); }); });
        doc.addEventListener('click', function (e) {
            if (!menu.contains(e.target) && (!open || !open.contains(e.target))) menu.classList.remove('show-menu');
        });
        doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu.classList.remove('show-menu'); });
    }

    function initHeader() {
        var header = $('#header');
        if (!header) return;
        var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 20); };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
    }

    function initToasts() {
        $$('.toast').forEach(function (t, i) {
            var kill = function () { t.classList.add('is-out'); setTimeout(function () { t.remove(); }, 450); };
            var b = $('.toast__close', t);
            if (b) b.addEventListener('click', kill);
            setTimeout(kill, 5000 + i * 600);
        });
    }

    /* ======================================================================
       2. Reveal (scrollda paydo bo'lish)
       ====================================================================== */
    function initReveal() {
        var items = $$('.reveal');
        if (!items.length) return;
        if (!('IntersectionObserver' in window) || reduceMotion) {
            items.forEach(function (el) { el.classList.add('is-in'); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                var el = en.target;
                var sibs = el.parentElement ? $$(':scope > .reveal', el.parentElement) : [el];
                el.style.setProperty('--delay', (Math.max(0, sibs.indexOf(el)) % 6) * 0.08 + 's');
                el.classList.add('is-in');
                io.unobserve(el);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        items.forEach(function (el) { io.observe(el); });
    }

    /* ======================================================================
       3. Matn effektlari: typed, terminal, marquee
       ====================================================================== */
    function initTyped() {
        var el = $('#typed');
        if (!el) return;
        var seen = {};
        var words = (el.getAttribute('data-words') || '').split('|')
            .map(function (w) { return w.trim(); })
            .filter(function (w) { if (!w || seen[w]) return false; seen[w] = 1; return true; });
        if (!words.length) return;
        if (reduceMotion || words.length === 1) { el.textContent = words[0]; return; }

        var wi = 0, ci = 0, deleting = false;
        (function tick() {
            var w = words[wi];
            ci += deleting ? -1 : 1;
            el.textContent = w.slice(0, ci);
            var delay = deleting ? 38 : 85;
            if (!deleting && ci === w.length) { deleting = true; delay = 1800; }
            else if (deleting && ci === 0) { deleting = false; wi = (wi + 1) % words.length; delay = 350; }
            setTimeout(tick, delay);
        })();
    }

    function initHeroTerminal() {
        var box = $('#hero-terminal');
        if (!box) return;
        var lines;
        try { lines = JSON.parse(box.getAttribute('data-lines') || '[]'); } catch (e) { lines = []; }
        if (!lines.length) return;
        box.innerHTML = '';

        var caret = doc.createElement('span');
        caret.className = 't-caret';

        function row(html) { var d = doc.createElement('div'); d.innerHTML = html; box.appendChild(d); return d; }
        function esc(s) { var d = doc.createElement('div'); d.textContent = s; return d.innerHTML; }

        if (reduceMotion) {
            lines.forEach(function (l) {
                row('<span class="c-teal">➜</span> <span class="c-amber">~</span> ' + esc(l[0]));
                row('<span class="t-out">' + esc(l[1]) + '</span>');
            });
            return;
        }

        var li = 0;
        function nextLine() {
            if (li >= lines.length) {
                var last = row('<span class="c-teal">➜</span> <span class="c-amber">~</span> ');
                last.appendChild(caret);
                return;
            }
            var cmd = lines[li][0], out = lines[li][1];
            var r = row('<span class="c-teal">➜</span> <span class="c-amber">~</span> <span class="cmd"></span>');
            var span = $('.cmd', r);
            r.appendChild(caret);
            var i = 0;
            (function type() {
                span.textContent = cmd.slice(0, ++i);
                if (i < cmd.length) return setTimeout(type, 45 + Math.random() * 60);
                setTimeout(function () {
                    row('<span class="t-out">' + esc(out) + '</span>');
                    li++;
                    setTimeout(nextLine, 450);
                }, 260);
            })();
        }
        setTimeout(nextLine, 900);
    }

    function initMarquee() {
        var track = $('#marquee');
        if (!track) return;
        var seen = {};
        var items = (track.getAttribute('data-items') || '').split(/[,;|\/·]+/)
            .map(function (s) { return s.trim(); })
            .filter(function (s) { var k = s.toLowerCase(); if (!s || seen[k]) return false; seen[k] = 1; return true; });
        if (!items.length) { track.parentElement.style.display = 'none'; return; }
        while (items.length < 8) items = items.concat(items);
        var html = items.map(function (s) { var d = doc.createElement('span'); d.textContent = s; return d.outerHTML; }).join('');
        track.innerHTML = html + html; // 2 marta — cheksiz aylanish uchun
    }

    /* ======================================================================
       4. Kichik ko'zlar (logo, bot, 404) — kursorga qaraydi va pirpiratadi
       ====================================================================== */
    function initSmallEyes() {
        var groups = $$('.eyes');
        if (!groups.length) return;
        var pupils = [];
        groups.forEach(function (g) { $$('.pupil', g).forEach(function (p) { pupils.push(p); }); });

        var scheduled = false;
        function update() {
            scheduled = false;
            // Avval hammasini o'qiymiz, keyin yozamiz (layout thrash bo'lmasligi uchun)
            var data = pupils.map(function (p) {
                var eye = p.parentElement;
                var r = eye.getBoundingClientRect();
                return { p: p, r: r };
            });
            data.forEach(function (d) {
                if (!d.r.width) return;
                var cx = d.r.left + d.r.width / 2, cy = d.r.top + d.r.height / 2;
                var dx = mouse.x - cx, dy = mouse.y - cy;
                var dist = Math.hypot(dx, dy) || 1;
                var max = d.r.width * 0.26;
                var k = Math.min(1, dist / 160) * max;
                d.p.style.setProperty('--px', (dx / dist * k).toFixed(2) + 'px');
                d.p.style.setProperty('--py', (dy / dist * k).toFixed(2) + 'px');
            });
        }
        function request() { if (!scheduled) { scheduled = true; requestAnimationFrame(update); } }
        window.addEventListener('pointermove', request, { passive: true });
        window.addEventListener('scroll', request, { passive: true });
        request();

        // Tasodifiy pirpiratish
        if (!reduceMotion) {
            (function blinkLoop() {
                setTimeout(function () {
                    groups.forEach(function (g) {
                        if (g.classList.contains('is-closed')) return;
                        g.classList.add('is-blink');
                        setTimeout(function () { g.classList.remove('is-blink'); }, 140);
                    });
                    blinkLoop();
                }, 2600 + Math.random() * 3200);
            })();
        }

        // "Xursand" ko'zlar: tugma/karta ustida
        doc.addEventListener('pointerover', function (e) {
            var on = !!(e.target.closest && e.target.closest('[data-happy]'));
            groups.forEach(function (g) { g.classList.toggle('is-happy', on); });
        });
    }

    /* ======================================================================
       5. SPATIAL SCENE — qatlamli 3D hero
          • sichqoncha / giroskop / avtomatik "nafas" harakati
          • bosh va ko'zlar silliq kuzatadi, tabiiy pirpiratish
       ====================================================================== */
    /* ----------------------------------------------------------------------
       ASCII portret: sichqoncha tinch turganda avatar mayda harf va raqamlardan
       iborat bo'laklardan puzzle kabi yig'iladi; qimirlasa bo'laklar tarqab,
       asl rasm qaytadi. Yig'ilgach faqat ozgina belgilar «tirik» almashib turadi
       (butun canvas qayta chizilmaydi — protsessor deyarli bo'sh).
       ---------------------------------------------------------------------- */
    function initAscii(scene) {
        var host = $('.layer--person', scene);
        var imgs = $$('.person__body, .person__head-img', scene);
        if (!host || imgs.length < 2 || reduceMotion) return null;
        var cv = doc.createElement('canvas');
        cv.className = 'ascii'; cv.setAttribute('aria-hidden', 'true');
        host.appendChild(cv);
        var ctx = cv.getContext('2d');
        // yorqinlik bo'yicha: siyrak → zich harf/raqamlar
        var LV = ['il1tj', 'rcvxz7', 'aeosnu235', 'kbdpqh469f', 'ADGOQSUXZ0', 'MWBNHRK8E'];
        var art = doc.createElement('canvas'), actx = art.getContext('2d');
        var cells = [], tiles = [], W = 0, H = 0, fs = 0, lh = 0, dpr = 1, font = '', built = false;
        var state = 'off', from = 0, start = 0, raf = 0, live = 0;   // from — 0 sochilgan … 1 yig'ilgan

        function ready() { return imgs.every(function (im) { return im.complete && im.naturalWidth; }); }
        function pick(lv) { var s = LV[lv]; return s[(Math.random() * s.length) | 0]; }

        function build() {
            var r = host.getBoundingClientRect();
            if (!r.width || !ready()) return false;
            dpr = Math.min(2, window.devicePixelRatio || 1);
            W = r.width; H = r.height;
            cv.width = art.width = Math.round(W * dpr); cv.height = art.height = Math.round(H * dpr);
            var cols = clamp(Math.round(W / (W < 380 ? 4.2 : 4.8)), 70, 170);
            fs = W / cols; lh = fs * 1.15;
            var rows = Math.ceil(H / lh);
            var off = doc.createElement('canvas'); off.width = cols; off.height = rows;
            var o = off.getContext('2d');
            imgs.forEach(function (im) { o.drawImage(im, 0, 0, cols, rows); });
            var d;
            try { d = o.getImageData(0, 0, cols, rows).data; } catch (e) { return false; }
            // qorong'i avatar (qora soch, kapyushon) fonda ko'rinsin: gamma bilan yorqinlashtiramiz
            var lift = function (v, w) { return Math.min(255, 255 * Math.pow(v / 255, 0.55) * w + 30 | 0); };
            font = '600 ' + (fs * 1.12).toFixed(2) + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
            actx.setTransform(dpr, 0, 0, dpr, 0, 0); actx.clearRect(0, 0, W, H);
            actx.font = font; actx.textBaseline = 'top';
            cells = [];
            var TW = Math.max(4, Math.round(30 / fs)), TH = Math.max(3, Math.round(26 / lh));   // bitta puzzle bo'lagi ~30×26 px
            var tmap = {};
            for (var y = 0; y < rows; y++) {
                for (var x = 0; x < cols; x++) {
                    var i = (y * cols + x) * 4;
                    if (d[i + 3] < 70) continue;
                    var lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
                    var lv = Math.min(LV.length - 1, (Math.pow(lum, 0.55) * LV.length) | 0);
                    var col = 'rgb(' + lift(d[i], 1.05) + ',' + lift(d[i + 1], 0.97) + ',' + lift(d[i + 2], 0.9) + ')';
                    var c = { x: x * fs, y: y * lh, lv: lv, ch: pick(lv), col: col };
                    cells.push(c);
                    actx.fillStyle = col; actx.fillText(c.ch, c.x, c.y);
                    var key = ((x / TW) | 0) + ',' + ((y / TH) | 0);
                    if (!tmap[key]) tmap[key] = { x: ((x / TW) | 0) * TW * fs, y: ((y / TH) | 0) * TH * lh, w: TW * fs, h: TH * lh };
                }
            }
            var R = Math.max(W, H);
            tiles = Object.keys(tmap).map(function (k) {
                var t = tmap[k], ang = Math.random() * Math.PI * 2, rad = (0.25 + Math.random() * 0.8) * R;
                t.sx = t.x + Math.cos(ang) * rad; t.sy = t.y + Math.sin(ang) * rad;
                t.rot = (Math.random() - 0.5) * Math.PI * 1.6;          // bo'lak aylanib kelib joyiga «chiq» etib tushadi
                t.d = Math.random() * 0.5 + (t.y / H) * 0.2;
                return t;
            });
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            built = true;
            return true;
        }

        function ease(t) { return 1 - Math.pow(1 - t, 3); }

        // p: 0 — hamma bo'lak sochilgan va ko'rinmas, 1 — portret to'liq yig'ilgan
        function draw(p) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, cv.width, cv.height);
            if (p <= 0) return;
            if (p >= 1) { ctx.drawImage(art, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return; }
            for (var n = 0; n < tiles.length; n++) {
                var t = tiles[n];
                var k = Math.max(0, Math.min(1, (p - t.d) / 0.3));
                if (k <= 0) continue;
                var e = ease(k), s = 0.55 + 0.45 * e;
                var cx = t.sx + (t.x - t.sx) * e + t.w / 2, cy = t.sy + (t.y - t.sy) * e + t.h / 2;
                var a = t.rot * (1 - e), cs = Math.cos(a) * s * dpr, sn = Math.sin(a) * s * dpr;
                ctx.setTransform(cs, sn, -sn, cs, cx * dpr, cy * dpr);
                ctx.globalAlpha = Math.min(1, k * 2);
                ctx.drawImage(art, t.x * dpr, t.y * dpr, t.w * dpr, t.h * dpr, -t.w / 2, -t.h / 2, t.w, t.h);
            }
            ctx.globalAlpha = 1;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        // yig'ilgandan keyin: har safar ozgina belgi yangisiga almashadi (faqat o'sha katakcha qayta chiziladi)
        function shimmer() {
            if (doc.hidden || !cells.length) return;
            ctx.font = font; ctx.textBaseline = 'top';
            var n = Math.max(6, (cells.length * 0.012) | 0);
            for (var i = 0; i < n; i++) {
                var c = cells[(Math.random() * cells.length) | 0];
                c.ch = pick(c.lv);
                ctx.clearRect(c.x, c.y, fs, lh);
                ctx.fillStyle = c.col; ctx.fillText(c.ch, c.x, c.y);
            }
        }
        function setLive(on) {
            if (on && !live) live = setInterval(shimmer, 110);
            else if (!on && live) { clearInterval(live); live = 0; }
        }

        function progress(now) {
            var t = Math.min(1, (now - start) / (state === 'on' ? 2200 : 600));
            return { t: t, p: state === 'on' ? from + (1 - from) * t : from * (1 - ease(t)) };
        }

        function tick(now) {
            raf = 0;
            var g = progress(now);
            draw(g.p);
            if (g.t < 1) raf = requestAnimationFrame(tick);
            else { from = state === 'on' ? 1 : 0; setLive(state === 'on'); }
        }

        function go(next) {
            if (state === next) return;
            if (next === 'on' && !built && !build()) return;
            setLive(false);
            // yarim yo'ldagi animatsiya joyidan davom etadi
            if (raf) { cancelAnimationFrame(raf); raf = 0; }
            if (start) from = progress(performance.now()).p;
            state = next; start = performance.now();
            scene.classList.toggle('is-ascii', next === 'on');
            raf = requestAnimationFrame(tick);
        }

        function rebuild() {
            built = false;
            if (state === 'on' && build() && !raf) draw(1);
        }
        if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(rebuild.t); rebuild.t = setTimeout(rebuild, 200); }).observe(host);
        imgs.forEach(function (im) { if (!im.complete) im.addEventListener('load', function () { built = false; }); });
        return { show: function () { go('on'); }, hide: function () { go('off'); }, on: function () { return state === 'on'; } };
    }

    function initScene() {
        var scene = $('#scene');
        if (!scene) return;
        var inner = $('#scene-inner', scene);
        var person = $('#person', scene);
        var head = $('#head', scene);
        var hint = $('#scene-hint');
        var hero = scene.closest('.hero');
        var glyphs = hero && $('.glyphs', hero);
        var layers = $$('.layer', scene).map(function (el) {
            return { el: el, depth: parseFloat(el.getAttribute('data-depth')) || 0, person: el.classList.contains('layer--person') };
        });
        var slots = $$('.eye-slot', scene).map(function (el) {
            return { el: el, cx: 0, cy: 0, w: 0, h: 0 };
        });

        // Holat: tilt (bosh/sahna) va gaze (ko'z) alohida silliqlanadi
        var tilt = { x: 0, y: 0, tx: 0, ty: 0 };
        var gaze = { x: 0, y: 0, tx: 0, ty: 0 };
        var gyro = { on: false, x: 0, y: 0, base: null };
        var rect = scene.getBoundingClientRect();
        var running = true, visible = true, rafId = 0, lastT = performance.now(), t0 = lastT;

        function measure() {
            rect = scene.getBoundingClientRect();
            // ko'z markazlarini sahna o'lchamidan hisoblaymiz (har kadrda layout o'qimaslik uchun)
            slots.forEach(function (s) {
                var l = parseFloat(getComputedStyle(s.el).left) || 0;
                var t = parseFloat(getComputedStyle(s.el).top) || 0;
                s.w = s.el.offsetWidth; s.h = s.el.offsetHeight;
                s.cx = l + s.w / 2; s.cy = t + s.h / 2;
            });
        }
        measure();
        window.addEventListener('resize', measure, { passive: true });
        window.addEventListener('scroll', function () { rect = scene.getBoundingClientRect(); }, { passive: true });
        if ('ResizeObserver' in window) new ResizeObserver(measure).observe(scene);

        // --- Giroskop (telefon): iOS ruxsat so'raydi, shuning uchun birinchi teginishda
        function onOrient(e) {
            if (e.gamma == null || e.beta == null) return;
            if (gyro.base == null) gyro.base = e.beta;
            gyro.x = clamp(e.gamma / 25, -1, 1);
            gyro.y = clamp((e.beta - gyro.base) / 25, -1, 1);
            // sensor tinch turganda ham to'xtovsiz hodisa yuboradi — faqat sezilarli burilishni «harakat» deb hisoblaymiz,
            // aks holda telefon stolda yotsa ham portret hech qachon harflardan yig'ilmaydi
            if (gyro.ax == null || Math.abs(e.gamma - gyro.ax) > 3 || Math.abs(e.beta - gyro.ay) > 3) {
                gyro.ax = e.gamma; gyro.ay = e.beta;
                gyro.on = true; gyro.t = performance.now(); poke();
            }
        }
        var gyroBound = false;
        function bindGyro() {
            if (gyroBound) return; gyroBound = true;
            window.addEventListener('deviceorientation', onOrient, { passive: true });
        }
        function askGyro() {
            var D = window.DeviceOrientationEvent;
            if (!D || gyroBound) return;
            if (typeof D.requestPermission !== 'function') { bindGyro(); return; }
            // iOS: faqat foydalanuvchi bosganda so'rash mumkin — ruxsat berilguncha har teginishda qayta urinamiz
            D.requestPermission().then(function (st) {
                if (st === 'granted') { bindGyro(); doc.removeEventListener('touchend', askGyro); doc.removeEventListener('click', askGyro); }
            }).catch(function () {});
        }
        if (!finePointer && window.DeviceOrientationEvent) {
            if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
                doc.addEventListener('touchend', askGyro, { passive: true });
                doc.addEventListener('click', askGyro);
            } else { bindGyro(); }
        }

        // --- Pirpiratish: tasodifiy oraliq, ba'zan ikki marta
        function blink(twice) {
            if (!person || reduceMotion) return;
            person.classList.add('is-blink');
            setTimeout(function () {
                person.classList.remove('is-blink');
                if (twice) setTimeout(function () { blink(false); }, 180);
            }, 120);
        }
        (function blinkLoop() {
            setTimeout(function () {
                if (running && visible) blink(Math.random() < 0.2);
                blinkLoop();
            }, 2200 + Math.random() * 3800);
        })();

        // Bosh keskin burilganda ham pirpiratadi (tabiiy ko'rinish)
        var lastBigTurn = 0;

        // --- Asosiy sikl
        function frame(now) {
            rafId = 0;
            var dt = Math.min(0.05, (now - lastT) / 1000) || 0.016;
            lastT = now;
            var idle = !mouse.active || (now - mouse.last > 3500);

            if (gyro.on && now - (gyro.t || 0) > 2000) gyro.on = false;
            if (gyro.on) {
                tilt.tx = gyro.x; tilt.ty = gyro.y;
                gaze.tx = gyro.x * 0.8; gaze.ty = gyro.y * 0.6;
            } else if (mouse.active) {
                // sichqonchaning sahna markaziga nisbatan joylashuvi (butun ekran bo'ylab ishlaydi)
                // sichqoncha to'xtasa ham shu nishon qoladi — bosh o'sha tomonga qarab turadi
                var cx = rect.left + rect.width / 2, cy = rect.top + rect.height * 0.32;
                var nx = (mouse.x - cx) / (window.innerWidth * 0.5);
                var ny = (mouse.y - cy) / (window.innerHeight * 0.5);
                tilt.tx = clamp(nx, -1, 1); tilt.ty = clamp(ny, -1, 1);
                gaze.tx = clamp(nx * 1.6, -1, 1); gaze.ty = clamp(ny * 1.6, -1, 1);
            }

            var prevX = tilt.x;
            tilt.x = damp(tilt.x, tilt.tx, 0.06, dt);
            tilt.y = damp(tilt.y, tilt.ty, 0.06, dt);
            gaze.x = damp(gaze.x, gaze.tx, 0.16, dt); // ko'z boshdan tezroq harakat qiladi
            gaze.y = damp(gaze.y, gaze.ty, 0.16, dt);

            if (Math.abs(tilt.x - prevX) > 0.035 && now - lastBigTurn > 4000) { lastBigTurn = now; blink(false); }

            var w = rect.width || 400;
            inner.style.transform = 'rotateY(' + (tilt.x * 7).toFixed(3) + 'deg) rotateX(' + (-tilt.y * 5).toFixed(3) + 'deg)';

            layers.forEach(function (L) {
                var k = (L.depth - 0.75) * w * 0.06; // odam markazda, fon teskari, old qatlam oldinga
                var tx = tilt.x * k, ty = tilt.y * k * 0.7;
                if (L.person) {
                    // odam pastdan "langar"langan: faqat ozgina gorizontal siljiydi
                    L.el.style.transform = 'translate3d(' + (tilt.x * w * 0.006).toFixed(2) + 'px,0,0)';
                } else {
                    L.el.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0)';
                }
            });

            if (head) {
                // bosh tanadan ajralib «ikki qavat» bo'lib ko'rinmasin: siljish kichik, burilish bo'yin atrofida
                var hx = tilt.x * w * 0.007, hy = tilt.y * w * 0.004;
                head.style.transform = 'translate3d(' + hx.toFixed(2) + 'px,' + hy.toFixed(2) + 'px,0) rotate(' + (tilt.x * 1.8).toFixed(3) + 'deg)';
            }

            slots.forEach(function (s) {
                var ix = gaze.x * s.w * 0.2;
                var iy = gaze.y * s.h * 0.16;
                s.el.style.setProperty('--ix', ix.toFixed(2) + 'px');
                s.el.style.setProperty('--iy', iy.toFixed(2) + 'px');
            });

            if (glyphs) {
                glyphs.style.setProperty('--mx', tilt.x.toFixed(3));
                glyphs.style.setProperty('--my', tilt.y.toFixed(3));
            }

            if (hint && !idle && !hint.classList.contains('is-hidden')) hint.classList.add('is-hidden');

            // hamma narsa joyiga yetdi va sichqoncha qimirlamayapti — siklni to'xtatamiz (sayt qotmasin)
            var settled = !gyro.on && Math.abs(tilt.x - tilt.tx) < 0.002 && Math.abs(tilt.y - tilt.ty) < 0.002 &&
                Math.abs(gaze.x - gaze.tx) < 0.002 && Math.abs(gaze.y - gaze.ty) < 0.002;
            if (running && visible && !settled) rafId = requestAnimationFrame(frame);
        }

        function start() {
            if (!rafId && running && visible) { lastT = performance.now(); rafId = requestAnimationFrame(frame); }
        }

        if (reduceMotion) { if (hint) hint.style.display = 'none'; return; }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (en) {
                visible = en[0].isIntersecting;
                if (visible) { rect = scene.getBoundingClientRect(); start(); }
            }).observe(scene);
        }
        doc.addEventListener('visibilitychange', function () {
            running = !doc.hidden;
            if (running) start();
        });
        if (!finePointer && hint) hint.remove(); // telefonda «qimirlating» yozuvi kerak emas
        wake.push(start);
        start();

        // ASCII: sichqoncha 2.5 s tinch tursa (yoki hali qimirlamagan bo'lsa) portret harflardan yig'iladi
        var ascii = initAscii(scene);
        if (ascii) {
            var IDLE_MS = 2500, bornAt = performance.now();
            var check = function () {
                var now = performance.now();
                var still = !mouse.active || now - mouse.last > IDLE_MS;
                if (gyro.t && now - gyro.t < IDLE_MS) still = false;
                if (still && visible && running && now - bornAt > 1700) ascii.show();
                else if (!still) ascii.hide();
            };
            setInterval(check, 200);
            wake.push(function () { if (ascii.on()) ascii.hide(); });
        }
    }

    /* ======================================================================
       6. Auth maskoti: login qilayotganda kiritishga qaraydi, parolda ko'zini yumadi
       ====================================================================== */
    function initAuthMascot() {
        var mascot = $('#auth-mascot');
        if (!mascot) return;
        var eyes = $('.eyes', mascot);
        $$('.auth input').forEach(function (inp) {
            var isPass = inp.type === 'password';
            inp.addEventListener('focus', function () { if (isPass && inp.type === 'password') eyes.classList.add('is-closed'); });
            inp.addEventListener('blur', function () { eyes.classList.remove('is-closed'); });
        });
        $$('[data-toggle-pass]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var inp = btn.parentElement.querySelector('input');
                if (!inp) return;
                var show = inp.type === 'password';
                inp.type = show ? 'text' : 'password';
                btn.textContent = show ? 'hide' : 'show';
                eyes.classList.toggle('is-closed', !show && doc.activeElement === inp);
                // parol ko'rinsa — maskot "qiziqib" qaraydi
                eyes.classList.toggle('is-happy', show);
                inp.focus();
            });
        });
    }

    /* ======================================================================
       7. Maxsus kursor (faqat sichqonchali qurilmalarda)
       ====================================================================== */
    function initCursor() {
        if (!finePointer || reduceMotion) return;
        var c = doc.createElement('div');
        c.className = 'cursor';
        c.setAttribute('aria-hidden', 'true');
        c.innerHTML = '<span class="cursor__ring"><span class="cursor__label"></span></span><span class="cursor__caret"></span>';
        doc.body.appendChild(c);
        doc.body.classList.add('has-cursor');
        var ring = $('.cursor__ring', c), caret = $('.cursor__caret', c), label = $('.cursor__label', c);
        var glow = $('.cursor-glow');

        var rx = mouse.x, ry = mouse.y, gx = mouse.x, gy = mouse.y, last = performance.now(), raf = 0;

        function loop(now) {
            raf = 0;
            var dt = Math.min(0.05, (now - last) / 1000) || 0.016; last = now;
            rx = damp(rx, mouse.x, 0.2, dt); ry = damp(ry, mouse.y, 0.2, dt);
            gx = damp(gx, mouse.x, 0.08, dt); gy = damp(gy, mouse.y, 0.08, dt);
            caret.style.transform = 'translate3d(' + mouse.x + 'px,' + mouse.y + 'px,0)';
            ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
            if (glow) { glow.style.setProperty('--gx', gx.toFixed(1) + 'px'); glow.style.setProperty('--gy', gy.toFixed(1) + 'px'); }
            if (Math.abs(rx - mouse.x) > 0.1 || Math.abs(ry - mouse.y) > 0.1 || Math.abs(gx - mouse.x) > 0.5) raf = requestAnimationFrame(loop);
        }
        function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

        window.addEventListener('pointermove', function (e) {
            if (e.pointerType !== 'mouse') return;
            c.classList.add('is-visible');
            kick();
        }, { passive: true });
        doc.addEventListener('mouseleave', function () { c.classList.remove('is-visible'); });
        doc.addEventListener('mouseenter', function () { c.classList.add('is-visible'); });
        window.addEventListener('pointerdown', function () { c.classList.add('is-down'); });
        window.addEventListener('pointerup', function () { c.classList.remove('is-down'); });

        function setState(state, text) {
            c.classList.remove('is-link', 'is-text', 'is-scene');
            if (state) c.classList.add(state);
            label.textContent = text || '';
        }

        doc.addEventListener('pointerover', function (e) {
            var t = e.target;
            if (!t.closest) return;
            var field = t.closest('input:not([type="submit"]):not([type="button"]):not([type="checkbox"]), textarea');
            if (field) return setState('is-text');
            var link = t.closest('a, button, label[for], .post-card, [data-cursor]');
            if (link) {
                var txt = link.getAttribute('data-cursor');
                if (!txt) {
                    if (link.classList.contains('post-card')) txt = 'read()';
                    else if (link.tagName === 'BUTTON') txt = 'run()';
                    else if (link.target === '_blank') txt = '↗';
                    else txt = 'cd →';
                }
                return setState('is-link', txt);
            }
            if (t.closest('.scene')) return setState('is-scene', '{ 3D }');
            setState(null);
        });
    }

    /* ======================================================================
       8. Sahifa o'tishi: terminal "cd" animatsiyasi
       ====================================================================== */
    function initPageTransitions() {
        if (reduceMotion) return;
        var sh = doc.createElement('div');
        sh.className = 'page-shutter';
        sh.setAttribute('aria-hidden', 'true');
        sh.innerHTML = '<div class="page-shutter__cmd"><span class="c-teal">➜</span> <span class="ps-text"></span><span class="t-caret"></span></div>';
        doc.body.appendChild(sh);
        var txt = $('.ps-text', sh);

        // Oldingi sahifadan kelgan bo'lsak — "parda" ochiladi
        var came = safeStorage(function () { return sessionStorage.getItem('pt'); });
        if (came) {
            safeStorage(function () { sessionStorage.removeItem('pt'); });
            txt.textContent = came;
            sh.style.transition = 'none';
            sh.classList.add('is-active');
            void sh.offsetWidth;
            sh.style.transition = '';
            requestAnimationFrame(function () {
                sh.classList.add('is-leaving');
                setTimeout(function () { sh.classList.remove('is-active', 'is-leaving'); }, 650);
            });
        }

        window.addEventListener('pageshow', function (e) {
            if (e.persisted) sh.classList.remove('is-active', 'is-leaving');
        });

        doc.addEventListener('click', function (e) {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            var a = e.target.closest && e.target.closest('a[href]');
            if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
            var url;
            try { url = new URL(a.href, location.href); } catch (err) { return; }
            if (url.origin !== location.origin) return;
            if (url.pathname === location.pathname && url.search === location.search) return; // faqat #anchor
            if (/\/admin\//.test(url.pathname) || /\.(pdf|zip|png|jpe?g|webp)$/i.test(url.pathname)) return;

            // sayt prefiks ostida ishlaydi (masalan /portfolio/): yo'l shu prefiksga nisbatan ko'rsatiladi, bosh sahifa — «~»
            var base = doc.body.getAttribute('data-base') || '/';
            if (url.pathname.indexOf(base) !== 0) return; // shu domendagi boshqa sayt — oddiy o'tish
            e.preventDefault();
            var rel = '/' + url.pathname.slice(base.length);
            // logo — «cd ~»; menyudagi «Asosiy» (bosh sahifa) — «cd /portfolio/home»; qolganlari — «cd /blog» kabi
            var cmd = a.classList.contains('logo') ? 'cd ~'
                : 'cd ' + (rel === '/' ? base.replace(/\/$/, '') + '/home' : rel.replace(/\/$/, ''));
            txt.textContent = cmd;
            safeStorage(function () { sessionStorage.setItem('pt', cmd); });
            sh.classList.remove('is-leaving');
            sh.classList.add('is-active');
            setTimeout(function () { location.href = url.href; }, 480);
        });
    }

    /* ======================================================================
       9. Mayda yordamchilar
       ====================================================================== */
    function initMisc() {
        // Nusxa olish
        $$('[data-copy]').forEach(function (b) {
            b.addEventListener('click', function () {
                var v = b.getAttribute('data-copy');
                var done = function () { var o = b.textContent; b.textContent = 'nusxalandi ✓'; setTimeout(function () { b.textContent = o; }, 1600); };
                if (navigator.clipboard) navigator.clipboard.writeText(v).then(done).catch(function () {});
            });
        });

        // O'qish progressi
        var bar = $('#read-progress');
        if (bar) {
            var upd = function () {
                var h = doc.documentElement.scrollHeight - window.innerHeight;
                bar.style.transform = 'scaleX(' + (h > 0 ? clamp(window.scrollY / h, 0, 1) : 0) + ')';
            };
            upd();
            window.addEventListener('scroll', upd, { passive: true });
        }

        // "/" — qidiruvga fokus
        var search = $('#blog-search');
        if (search) {
            doc.addEventListener('keydown', function (e) {
                if (e.key === '/' && doc.activeElement !== search && !/INPUT|TEXTAREA/.test(doc.activeElement.tagName)) {
                    e.preventDefault(); search.focus();
                }
            });
        }
    }

    /* ---------- Ishga tushirish ---------- */
    function boot() {
        [initTheme, initNav, initHeader, initToasts, initReveal, initTyped, initHeroTerminal,
            initMarquee, initSmallEyes, initScene, initAuthMascot, initCursor, initPageTransitions, initMisc]
            .forEach(function (fn) {
                try { fn(); } catch (err) { if (window.console) console.error('[main.js]', fn.name, err); }
            });
    }
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
    else boot();
})();

/* «Men haqimda» muharriri: about_me.py <-> skills.json tablari (skills.json — admin paneldagi ko'nikmalar va stekdan) */
(function () {
    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function init() {
        var tabs = document.querySelectorAll('[data-editor-tab]'), code = document.querySelector('.editor__code code'), src = document.getElementById('skills-data');
        if (!tabs.length || !code || !src) return;
        var d = {}; try { d = JSON.parse(src.textContent); } catch (e) { return; }
        var py = code.innerHTML, str = function (v) { return '<span class="c-green">"' + esc(v) + '"</span>'; };
        var stack = String(d.stack || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        var L = ['{', '  <span class="c-teal">"developer"</span>: ' + str(d.name) + ',', '  <span class="c-teal">"stack"</span>: ['];
        stack.forEach(function (x, i) { L.push('    ' + str(x) + (i < stack.length - 1 ? ',' : '')); });
        L.push('  ],');
        if ((d.skills || []).length) {
            L.push('  <span class="c-teal">"skills"</span>: [');
            d.skills.forEach(function (k, i) {
                L.push('    { <span class="c-teal">"name"</span>: ' + str((k.emoji ? k.emoji + ' ' : '') + k.name) + (k.about ? ', <span class="c-teal">"about"</span>: ' + str(k.about) : '') + ' }' + (i < d.skills.length - 1 ? ',' : ''));
            });
            L.push('  ],');
        }
        L.push('  <span class="c-teal">"projects"</span>: <span class="c-amber">' + (+d.projects || 0) + '</span>,');
        L.push('  <span class="c-teal">"open_to_work"</span>: <span class="c-violet">true</span>');
        L.push('}<span class="editor__caret"></span>');
        var json = L.map(function (l, i) { return '<span class="ln">' + (i + 1) + '</span>' + l; }).join('\n');
        var pre = code.parentNode;
        tabs.forEach(function (t) {
            t.addEventListener('click', function () {
                var k = t.getAttribute('data-editor-tab');
                tabs.forEach(function (x) {
                    var on = x === t; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
                    var dot = x.querySelector('.c-amber'); if (dot) dot.hidden = !on;
                });
                code.innerHTML = k === 'json' ? json : py;
                pre.classList.remove('is-swapping'); void pre.offsetWidth; pre.classList.add('is-swapping');
            });
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

