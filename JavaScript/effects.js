/* =========================================================
   EFFECTS: motion and interactivity layered on script.js
   Loaded last (defer), so the reveal classes, spotlight and
   project cards that script.js sets up already exist.
   Styles live in CSS/effects.css.
========================================================= */

;(() => {
    const root = document.documentElement
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches
    const motion = !reduceMotion
    // Switches from the dashboard (Effects & Behaviour), read by script.js. Anything missing is on.
    const settings = window.siteSettings || {}
    const on = name => settings[name] !== false

    if (motion) root.classList.add('fx-motion')

    /* =========================
       SHARED STATE
    ========================= */

    const pointer = { x: -9999, y: -9999, inside: false }

    addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return
        pointer.x = e.clientX
        pointer.y = e.clientY
        pointer.inside = true
    }, { passive: true })
    root.addEventListener('mouseleave', () => { pointer.inside = false })

    // Theme colors as RGB triplets, re-read whenever the theme switches
    let palette

    // Any CSS colour (hex, rgb(), hsl(), a name) as [r, g, b], through the browser's own colour parser
    const probe = document.createElement('canvas').getContext('2d')
    function readRgb(name, fallback) {
        const value = getComputedStyle(root).getPropertyValue(name).trim()
        if (!value) return fallback
        probe.fillStyle = '#010203'
        probe.fillStyle = value
        const parsed = probe.fillStyle
        if (parsed === '#010203' && value.toLowerCase() !== '#010203') return fallback
        if (parsed.startsWith('#')) return [1, 3, 5].map(i => parseInt(parsed.slice(i, i + 2), 16))
        const parts = parsed.match(/[\d.]+/g)
        return parts ? parts.slice(0, 3).map(Number) : fallback
    }

    // The particles have their own theme colours (Theme & Colours in the dashboard)
    function readPalette() {
        palette = {
            primary: readRgb('--particle', readRgb('--primary', [56, 189, 248])),
            violet: readRgb('--particle-alt', readRgb('--violet', [129, 140, 248])),
            accent: readRgb('--particle-link', readRgb('--accent', [34, 211, 238])),
            light: root.dataset.theme === 'light'
        }
    }

    readPalette()
    new MutationObserver(readPalette).observe(root, { attributes: true, attributeFilter: ['data-theme'] })

    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`
    const clamp = (v, min, max) => Math.min(Math.max(v, min), max)

    // One rAF-throttled scroll handler for everything below
    const scrollJobs = []
    let scrollQueued = false

    function onScroll(job) {
        scrollJobs.push(job)
        job()
    }

    const runScrollJobs = () => {
        if (scrollQueued) return
        scrollQueued = true
        requestAnimationFrame(() => {
            scrollJobs.forEach(job => job())
            scrollQueued = false
        })
    }
    addEventListener('scroll', runScrollJobs, { passive: true })
    addEventListener('resize', runScrollJobs)

    /* =========================
       AMBIENT PARTICLE FIELD
    ========================= */

    function ambientField() {
        const canvas = document.createElement('canvas')
        canvas.className = 'ambient-canvas'
        canvas.setAttribute('aria-hidden', 'true')
        document.body.prepend(canvas)

        const ctx = canvas.getContext('2d')
        const LINK = 140
        const POINTER_LINK = 190
        const PUSH = 120
        let w = 0
        let h = 0
        let nodes = []
        let lastScroll = scrollY

        function makeNode() {
            const depth = 0.25 + Math.random() * 0.75
            return {
                x: Math.random() * w,
                y: Math.random() * h,
                vx: (Math.random() - 0.5) * 0.35,
                vy: (Math.random() - 0.5) * 0.35,
                depth,
                r: 0.7 + depth * 1.7,
                color: Math.random() < 0.3 ? 'violet' : 'primary',
                phase: Math.random() * Math.PI * 2
            }
        }

        function resize() {
            const dpr = Math.min(devicePixelRatio || 1, 1.5)
            w = innerWidth
            h = innerHeight
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

            const amount = clamp(Number(settings.particleAmount ?? 100) / 100, 0, 3)
            const target = Math.round(clamp(w * h / 15000, 26, w <= 768 ? 42 : 95) * amount)
            while (nodes.length < target) nodes.push(makeNode())
            nodes.length = target
        }

        function frame(now) {
            requestAnimationFrame(frame)
            // Nothing to see while the tab is hidden or a project popup covers the page
            if (document.hidden || document.body.classList.contains('no-scroll')) return

            ctx.clearRect(0, 0, w, h)

            const scrollDelta = scrollY - lastScroll
            lastScroll = scrollY
            // Fainter on the light theme, where dark lines would look like scratches
            const strength = palette.light ? 0.32 : 0.85
            const near = pointer.inside

            // A small, soft light that follows the cursor
            if (near && on('cursorGlow')) {
                const R = 120
                const glow = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, R)
                glow.addColorStop(0, rgba(palette.primary, palette.light ? 0.06 : 0.08))
                glow.addColorStop(1, rgba(palette.primary, 0))
                ctx.fillStyle = glow
                ctx.fillRect(pointer.x - R, pointer.y - R, R * 2, R * 2)
            }

            for (const n of nodes) {
                // Nearer particles drift and scroll faster, which reads as depth
                n.x += n.vx * n.depth
                n.y += n.vy * n.depth - scrollDelta * n.depth * 0.3

                if (near) {
                    const dx = n.x - pointer.x
                    const dy = n.y - pointer.y
                    const d2 = dx * dx + dy * dy
                    if (d2 < PUSH * PUSH && d2 > 0.01) {
                        const d = Math.sqrt(d2)
                        const force = (1 - d / PUSH) * 0.9
                        n.x += dx / d * force
                        n.y += dy / d * force
                    }
                }

                if (n.x < -20) n.x += w + 40
                else if (n.x > w + 20) n.x -= w + 40
                if (n.y < -20) n.y += h + 40
                else if (n.y > h + 20) n.y -= h + 40
            }

            ctx.lineWidth = 1
            for (let i = 0; i < nodes.length; i++) {
                const a = nodes[i]
                for (let j = i + 1; j < nodes.length; j++) {
                    const b = nodes[j]
                    const dx = a.x - b.x
                    const dy = a.y - b.y
                    const d2 = dx * dx + dy * dy
                    if (d2 > LINK * LINK) continue
                    const alpha = (1 - Math.sqrt(d2) / LINK) * 0.22 * strength * Math.min(a.depth, b.depth)
                    ctx.strokeStyle = rgba(palette.primary, alpha)
                    ctx.beginPath()
                    ctx.moveTo(a.x, a.y)
                    ctx.lineTo(b.x, b.y)
                    ctx.stroke()
                }

                // Particles near the cursor reach out to it
                if (near) {
                    const dx = a.x - pointer.x
                    const dy = a.y - pointer.y
                    const d2 = dx * dx + dy * dy
                    if (d2 < POINTER_LINK * POINTER_LINK) {
                        ctx.strokeStyle = rgba(palette.accent, (1 - Math.sqrt(d2) / POINTER_LINK) * 0.4 * strength)
                        ctx.beginPath()
                        ctx.moveTo(a.x, a.y)
                        ctx.lineTo(pointer.x, pointer.y)
                        ctx.stroke()
                    }
                }
            }

            for (const n of nodes) {
                const twinkle = 0.65 + 0.35 * Math.sin(now * 0.0016 + n.phase)
                const alpha = (0.3 + n.depth * 0.55) * twinkle * strength
                ctx.fillStyle = rgba(palette[n.color], alpha)
                ctx.beginPath()
                ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
                ctx.fill()
            }

        }

        resize()
        addEventListener('resize', resize)
        requestAnimationFrame(frame)
        requestAnimationFrame(() => canvas.classList.add('ready'))
    }

    /* =========================
       BUTTON RIPPLE
    ========================= */

    function ripples() {
        document.addEventListener('pointerdown', e => {
            const btn = e.target.closest('.btn')
            if (!btn || btn.disabled) return
            const rect = btn.getBoundingClientRect()
            const ripple = document.createElement('span')
            ripple.className = 'ripple'
            ripple.setAttribute('aria-hidden', 'true')
            ripple.style.left = `${e.clientX - rect.left}px`
            ripple.style.top = `${e.clientY - rect.top}px`
            // The ripple starts 1rem wide and grows to cover the whole button
            const base = parseFloat(getComputedStyle(root).fontSize) || 10
            ripple.style.setProperty('--ripple-scale', Math.ceil(Math.hypot(rect.width, rect.height) * 2 / base))
            ripple.addEventListener('animationend', () => ripple.remove())
            btn.append(ripple)
        })
    }

    /* =========================
       HERO: NAME, ROLE, PICTURE
    ========================= */

    function rotateRole() {
        const el = document.querySelector('.home-role .text-animate')
        if (!el) return

        // The roles and timings come from the markup (Home & Profile in the dashboard): data-roles lists
        // the roles separated by |, data-hold / data-type / data-erase / data-pause are milliseconds
        const first = el.textContent.trim()
        const listed = (el.dataset.roles || '').split('|').map(role => role.trim()).filter(Boolean)
        const roles = [...new Set([first, ...listed].filter(Boolean))]
        const ms = (name, fallback) => {
            const value = Number(el.dataset[name])
            return el.dataset[name] !== undefined && Number.isFinite(value) && value >= 0 ? value : fallback
        }
        const HOLD = ms('hold', 2600)
        const TYPE = ms('type', 90)
        const ERASE = ms('erase', 38)
        const PAUSE = ms('pause', 420)

        // The word and its caret share a no-wrap box, so the caret can never drop to a line of its own
        const wrap = document.createElement('span')
        wrap.className = 'role-wrap'
        wrap.setAttribute('aria-hidden', 'true')
        el.before(wrap)
        const caret = document.createElement('span')
        caret.className = 'role-caret'
        wrap.append(el, caret)

        // Screen readers get the role once instead of every keystroke
        const spoken = document.createElement('span')
        spoken.className = 'sr-only'
        spoken.textContent = first
        wrap.after(spoken)

        el.classList.add('is-typed')

        let heroVisible = true
        new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting })
            .observe(document.querySelector('.home'))

        const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
        const idle = async () => {
            while (document.hidden || !heroVisible) await wait(400)
        }

        // Type, hold, delete, type the next one. The caret stays solid while keys are "pressed" and blinks while idle.
        async function loop() {
            let index = 0
            for (;;) {
                await wait(HOLD)
                await idle()

                caret.classList.add('typing')
                let text = el.textContent
                while (text.length) {
                    text = text.slice(0, -1)
                    el.textContent = text
                    await wait(ERASE)
                }
                caret.classList.remove('typing')
                await wait(PAUSE)

                index = (index + 1) % roles.length
                const next = roles[index]
                caret.classList.add('typing')
                for (let i = 1; i <= next.length; i++) {
                    el.textContent = next.slice(0, i)
                    // A little uneven, like real typing: 60% to 140% of the set speed
                    await wait(TYPE * (0.6 + Math.random() * 0.8))
                }
                caret.classList.remove('typing')
            }
        }

        // A single role keeps its look and caret but has nothing to cycle through
        if (roles.length > 1) loop()
    }

    function heroPicture() {
        const box = document.querySelector('.home-img')
        const img = box?.querySelector('img')
        if (!img) return

        // A wrapper takes the tilt so the picture's own float animation keeps running
        const wrap = document.createElement('div')
        wrap.className = 'home-img-tilt'
        img.before(wrap)
        wrap.append(img)

        ;['hero-orbit', 'hero-orbit reverse'].forEach(className => {
            const orbit = document.createElement('span')
            orbit.className = className
            orbit.setAttribute('aria-hidden', 'true')
            box.append(orbit)
        })

        if (!motion || !finePointer || !on('heroMotion')) return

        let targetX = 0
        let targetY = 0
        let x = 0
        let y = 0
        let raf = null

        function step() {
            x += (targetX - x) * 0.08
            y += (targetY - y) * 0.08
            box.style.setProperty('--tx', x.toFixed(4))
            box.style.setProperty('--ty', y.toFixed(4))
            raf = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.001 ? requestAnimationFrame(step) : null
        }

        addEventListener('pointermove', e => {
            if (e.pointerType !== 'mouse' || scrollY > innerHeight) return
            targetX = clamp(e.clientX / innerWidth * 2 - 1, -1, 1)
            targetY = clamp(e.clientY / innerHeight * 2 - 1, -1, 1)
            if (!raf) raf = requestAnimationFrame(step)
        }, { passive: true })
    }

    function scrollCue() {
        const home = document.querySelector('.home')
        const next = document.querySelector('#about')
        if (!home || !next) return

        const cue = document.createElement('a')
        cue.className = 'scroll-cue'
        cue.href = '#about'
        cue.setAttribute('aria-label', 'Scroll to About')
        home.append(cue)

        onScroll(() => cue.classList.toggle('hidden', scrollY > 80))
    }

    /* =========================
       HEADER: SLIDING NAV INDICATOR
    ========================= */

    function navIndicator() {
        const nav = document.querySelector('.navbar')
        if (!nav) return
        const links = [...nav.querySelectorAll(':scope > a')]
        if (!links.length) return

        const indicator = document.createElement('span')
        indicator.className = 'nav-indicator'
        indicator.setAttribute('aria-hidden', 'true')
        nav.prepend(indicator)
        nav.classList.add('has-indicator')

        let hovered = null
        let placed = false

        function update() {
            const link = hovered || links.find(l => l.classList.contains('active'))
            if (!link || !link.offsetWidth) {
                indicator.classList.remove('visible')
                return
            }
            // The first placement jumps straight there instead of sliding in from the left
            if (!placed) indicator.style.transition = 'none'
            indicator.style.width = `${link.offsetWidth}px`
            indicator.style.transform = `translateX(${link.offsetLeft}px)`
            indicator.classList.add('visible')
            if (!placed) {
                indicator.offsetWidth
                indicator.style.transition = ''
                placed = true
            }
        }

        links.forEach(link => {
            link.addEventListener('pointerenter', () => {
                hovered = link
                update()
            })
        })
        nav.addEventListener('pointerleave', () => {
            hovered = null
            update()
        })

        // script.js moves the "active" class as the visitor scrolls
        const observer = new MutationObserver(update)
        links.forEach(link => observer.observe(link, { attributes: true, attributeFilter: ['class'] }))
        addEventListener('resize', update)
        document.fonts?.ready.then(update)
        update()
    }

    /* =========================
       MAGNETIC BUTTONS
    ========================= */

    function magnetic() {
        document.querySelectorAll('.btn, .icon-btn, .contact-links a, .footer-links a').forEach(el => {
            el.classList.add('magnetic')
            const pull = el.classList.contains('icon-btn') ? 0.35 : 0.22
            el.addEventListener('pointermove', e => {
                const rect = el.getBoundingClientRect()
                const x = (e.clientX - rect.left - rect.width / 2) * pull
                const y = (e.clientY - rect.top - rect.height / 2) * pull
                el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
            })
            el.addEventListener('pointerleave', () => { el.style.translate = '' })
        })
    }

    /* =========================
       CARD TILT
    ========================= */

    function tilt() {
        document.querySelectorAll('.project, .card, .forge-explorer .forge-card').forEach(el => {
            el.classList.add('tilt')
            const max = el.classList.contains('project') ? 7 : el.classList.contains('forge-card') ? 5 : 2.5

            el.addEventListener('pointermove', e => {
                const rect = el.getBoundingClientRect()
                const px = (e.clientX - rect.left) / rect.width - 0.5
                const py = (e.clientY - rect.top) / rect.height - 0.5
                el.style.setProperty('--ry', `${(px * max * 2).toFixed(2)}deg`)
                el.style.setProperty('--rx', `${(-py * max * 2).toFixed(2)}deg`)
                // Cards without script.js's spotlight still need the cursor position for the glowing edge
                if (!el.classList.contains('spotlight')) {
                    el.style.setProperty('--mx', `${e.clientX - rect.left}px`)
                    el.style.setProperty('--my', `${e.clientY - rect.top}px`)
                }
            })
            el.addEventListener('pointerleave', () => {
                el.style.removeProperty('--rx')
                el.style.removeProperty('--ry')
            })
        })
    }

    /* =========================
       REVEAL FOLLOW-UPS
    ========================= */

    function revealExtras() {
        // The stagger delay is only for the entrance; afterwards hover effects should respond at once
        document.addEventListener('transitionend', e => {
            const el = e.target
            if (e.propertyName === 'opacity' && el.classList?.contains('reveal') && el.classList.contains('show')) {
                el.style.setProperty('--delay', '0s')
            }
        })

        // Skill chips pop in one after another once their group has revealed
        document.querySelectorAll('.skill-group').forEach(group => {
            const groupDelay = parseFloat(group.style.getPropertyValue('--delay')) || 0
            group.querySelectorAll('.skill').forEach((chip, i) => {
                chip.style.animationDelay = `${(groupDelay + 0.25 + Math.min(i, 14) * 0.04).toFixed(2)}s`
            })
        })
    }

    /* =========================
       EXPERIENCE TIMELINE
    ========================= */

    function timeline() {
        const line = document.querySelector('#experience .timeline')
        if (!line) return
        const cards = [...line.querySelectorAll('.card')]

        // The line draws down to a point 65% of the way down the screen, lighting each role as it passes
        // All the measuring first, then all the writing, so the browser lays the page out once per frame
        onScroll(() => {
            const rect = line.getBoundingClientRect()
            const tops = cards.map(card => card.getBoundingClientRect().top)
            const probe = innerHeight * 0.65
            line.style.setProperty('--line', clamp((probe - rect.top) / rect.height, 0, 1).toFixed(3))
            cards.forEach((card, i) => card.classList.toggle('lit', tops[i] + 32 <= probe))
        })
    }

    /* =========================
       PAUSE WHAT IS OFF SCREEN
       Looping CSS animations (the FORGE diagram's tiles, the shimmering titles, the hero's orbits) keep the
       browser busy every frame even where nobody can see them, so they pause until their part scrolls back in.
    ========================= */

    function pauseOffscreen() {
        const parts = document.querySelectorAll('main > section, footer, .home-img, .forge-stack, .forge-overview, .forge-explorer, .forge-code, .forge-demos, .about-img')
        const watcher = new IntersectionObserver(entries => {
            entries.forEach(entry => entry.target.classList.toggle('fx-offscreen', !entry.isIntersecting))
        }, { rootMargin: '150px 0px' })
        parts.forEach(part => watcher.observe(part))
    }

    /* =========================
       START
    ========================= */

    heroPicture()
    if (on('navIndicator')) navIndicator()
    revealExtras()
    pauseOffscreen()

    if (motion) {
        if (on('particles')) ambientField()
        rotateRole()
        if (on('scrollCue')) scrollCue()
        if (on('timeline')) timeline()
        if (on('ripples')) ripples()

        if (finePointer) {
            if (on('magnetic')) magnetic()
            if (on('tilt')) tilt()
        }
    }
})()
