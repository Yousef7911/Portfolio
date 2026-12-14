'use strict'

/*
 * FORGE section, interactive parts:
 *  1. The architecture diagram drawn as an isometric stack of plates (one tile per system), using the layer buttons the
 *     dashboard writes as the labels, so the content stays editable there.
 *  2. Live copies of two FORGE Editor windows, Validation and Multiplayer Setup, that you can click through. Their markup
 *     lives outside the dashboard's region (it is product UI, not content), and is moved after the numbers row.
 * Messages, system names and rules mirror the FORGE code.
 */

;(() => {
    const forge = document.getElementById('forge')
    if (!forge) return

    const esc = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

    /* =========================
       1. ISOMETRIC STACK
    ========================= */

    const stack = forge.querySelector('.forge-stack')
    const stackBody = stack?.querySelector('.stack-body')
    const layerButtons = stack ? [...stack.querySelectorAll('.stack-layer')] : []

    if (stack && stackBody && layerButtons.length) {
        const ns = 'http://www.w3.org/2000/svg'
        const svg = document.createElementNS(ns, 'svg')
        svg.classList.add('stack-iso')
        svg.setAttribute('aria-hidden', 'true')
        stackBody.prepend(svg)
        stack.classList.add('is-iso')

        // The labels are placed beside their plates, so the project box joins the layers in the diagram's body
        const project = stack.querySelector('.stack-project')
        const side = stack.querySelector('.stack-validation')

        if (project) svg.after(project)

        // Validation spans every layer, so it becomes a bar under the stack
        if (side) {
            const sidePill = side.nextElementSibling?.classList.contains('layer-store') ? side.nextElementSibling : null
            const row = document.createElement('div')
            row.className = 'stack-side-row'
            stackBody.after(row)
            row.append(side)
            if (sidePill) row.append(sidePill)
        }

        // How many tiles a plate carries: the first number in its caption ("11 systems + 15 bridges" -> 11), else 5
        const tileCount = button => Math.min(16, Number((button.querySelector('.layer-meta')?.textContent.match(/\d+/) || [5])[0]))

        const hex = (color, alpha) => {
            const probe = document.createElement('span')
            probe.style.color = color
            document.body.append(probe)
            const [r, g, b] = getComputedStyle(probe).color.match(/\d+/g).map(Number)
            probe.remove()
            return `rgba(${r},${g},${b},${alpha})`
        }

        function draw() {
            const width = stackBody.clientWidth
            const narrow = width < 430
            // The smallest phones: smaller plates and icon-less labels, so a name like "Live Services" still fits
            const tiny = width < 300
            stack.classList.toggle('is-narrow', narrow)
            stack.classList.toggle('is-tiny', tiny)
            const labelWidth = narrow ? 150 : 196
            const a = Math.max(tiny ? 48 : 64, Math.min(118, (width - labelWidth - 34) / 2))
            const b = a / 2
            const t = Math.round(a * 0.09)
            const gap = Math.round(a * 0.86)
            const levels = layerButtons.length + (project ? 1 : 0)
            const pad = 14
            const W = 2 * a + pad * 2
            const H = pad * 2 + 2 * b + t + gap * (levels - 1)
            const cx = W / 2

            svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
            svg.style.width = `${W}px`
            svg.style.height = `${H}px`
            stackBody.style.setProperty('--iso-height', `${H}px`)
            stackBody.style.setProperty('--iso-width', `${W}px`)

            let defs = '<defs><filter id="isoGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12"/></filter></defs>'
            let body = ''

            // Bottom plate first, so upper plates cover the ones below
            const plates = layerButtons.map(button => ({
                button,
                color: getComputedStyle(button).getPropertyValue('--layer').trim() || '#38bdf8',
                count: tileCount(button)
            }))
            const items = project ? [{ ghost: true }, ...plates] : plates

            for (let i = items.length - 1; i >= 0; i--) {
                const item = items[i]
                const oy = pad + i * gap
                const top = `0,0 ${a},${b} 0,${2 * b} ${-a},${b}`

                if (item.ghost) {
                    body += `<g class="iso-plate iso-ghost" data-index="${i}" transform="translate(${cx} ${oy})">` +
                        `<polygon points="${top}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 6" opacity="0.55"/></g>`
                    continue
                }

                const c = item.color
                let g = `<g class="iso-plate" data-index="${i}" style="--plate:${c}" transform="translate(${cx} ${oy})"><g class="iso-lift">`
                g += `<polygon class="iso-glow" points="0,${t} ${a},${b + t} 0,${2 * b + t} ${-a},${b + t}" fill="${hex(c, 0.55)}" filter="url(#isoGlow)"/>`
                g += `<polygon points="${-a},${b} 0,${2 * b} 0,${2 * b + t} ${-a},${b + t}" fill="${hex(c, 0.42)}"/>`
                g += `<polygon points="0,${2 * b} ${a},${b} ${a},${b + t} 0,${2 * b + t}" fill="${hex(c, 0.6)}"/>`
                g += `<polygon points="${top}" fill="var(--iso-face)"/>`
                g += `<polygon class="iso-face" points="${top}" fill="${hex(c, 0.16)}" stroke="${hex(c, 0.9)}" stroke-width="1.3" stroke-linejoin="round"/>`

                // Tiles on a 4 x 4 grid, in the plate's own (u, v) space
                g += `<g transform="matrix(${a} ${b} ${-a} ${b} 0 0)">`
                const n = 4, p = 0.11, gp = 0.05, s = (1 - 2 * p - gp * (n - 1)) / n
                for (let k = 0; k < n * n; k++) {
                    const x = p + (k % n) * (s + gp), y = p + Math.floor(k / n) * (s + gp)
                    g += k < item.count
                        ? `<rect class="iso-tile" style="--d:${(k * 0.03).toFixed(2)}s" x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.18}" fill="${c}"/>`
                        : `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.18}" fill="none" stroke="${hex(c, 0.35)}" stroke-width="0.007" stroke-dasharray="0.02 0.018"/>`
                }
                g += '</g>'
                g += `<polyline points="${-a},${b} 0,${2 * b} ${a},${b}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`
                g += '</g></g>'
                body += g
            }

            svg.innerHTML = defs + body

            // Labels sit level with each plate's right corner
            const labels = project ? [project, ...layerButtons] : layerButtons
            labels.forEach((label, i) => {
                label.style.setProperty('--y', `${pad + i * gap + b + t / 2}px`)
                label.dataset.index = i

                // A layer's Store pill sits at the right end of its label
                const pill = label.nextElementSibling
                if (pill?.classList.contains('layer-store')) {
                    pill.style.setProperty('--y', label.style.getPropertyValue('--y'))
                    label.classList.add('has-store')
                }
            })
        }

        // Hovering a label lifts its plate, and the other way around; clicking a plate opens its tab like its label
        function highlight(index) {
            svg.querySelectorAll('.iso-plate').forEach(plate => plate.classList.toggle('is-lit', plate.dataset.index === String(index)))
            ;[project, ...layerButtons].forEach(label => label?.classList.toggle('is-lit', label?.dataset.index === String(index)))
        }

        ;[project, ...layerButtons].forEach(label => {
            if (!label) return
            label.addEventListener('pointerenter', () => highlight(label.dataset.index))
            label.addEventListener('pointerleave', () => highlight(-1))
            label.addEventListener('focus', () => highlight(label.dataset.index))
            label.addEventListener('blur', () => highlight(-1))
        })
        svg.addEventListener('pointerover', e => {
            const plate = e.target.closest('.iso-plate')
            highlight(plate ? plate.dataset.index : -1)
        })
        svg.addEventListener('pointerleave', () => highlight(-1))
        svg.addEventListener('click', e => {
            const plate = e.target.closest('.iso-plate')
            const label = plate && [project, ...layerButtons].find(l => l?.dataset.index === plate.dataset.index)
            if (label && label.tagName === 'BUTTON') label.click()
        })

        // The bar under the stack: Validation spans every layer; Complete is every product in one package
        const sideNote = { Validation: 'scans every layer', Complete: 'all four products in one package' }
        const sideLabel = side?.querySelector('span')
        if (sideLabel && sideNote[sideLabel.textContent.trim()]) sideLabel.insertAdjacentHTML('afterend', `<small>${sideNote[sideLabel.textContent.trim()]}</small>`)
        if (sideLabel?.textContent.trim() === 'Complete') side.style.setProperty('--side', 'var(--forge-complete)')

        draw()
        let resizeTimer
        new ResizeObserver(() => {
            clearTimeout(resizeTimer)
            resizeTimer = setTimeout(draw, 60)
        }).observe(stackBody)
        new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

        // Plates settle into place the first time the diagram scrolls into view
        if (!reduceMotion) {
            stack.classList.add('iso-waiting')
            new IntersectionObserver((entries, observer) => {
                if (!entries[0].isIntersecting) return
                stack.classList.remove('iso-waiting')
                observer.disconnect()
            }, { threshold: 0.3 }).observe(stack)
        }
    }

    /* =========================
       STORE LINKS
    ========================= */

    // Bridges, layers and FORGE itself link to their Asset Store pages (system cards don't). One that is not out yet
    // ('soon') goes blurry with the word Soon while its trigger is hovered, focused or tapped:
    //  - a bridge chip: only its store icon, so the name stays readable while you read it
    //  - a layer: its Store pill, which shows Soon on the layer
    //  - the FORGE button: the button itself
    const storeIcon = (cls, name) => name
        ? `<button type="button" class="${cls}" aria-label="${name} on the Unity Asset Store: coming soon"><i class="ri-store-2-line" aria-hidden="true"></i></button>`
        : `<i class="ri-store-2-line ${cls}" aria-hidden="true"></i>`

    forge.querySelectorAll('.forge-chips a').forEach(chip => chip.insertAdjacentHTML('beforeend', storeIcon('chip-store')))
    forge.querySelectorAll('.forge-chips [data-store="soon"]').forEach(chip => {
        chip.insertAdjacentHTML('beforeend', storeIcon('chip-store', chip.textContent.trim() || 'This bridge'))
    })

    forge.querySelectorAll('[data-store="soon"]').forEach(surface => {
        const isPill = surface.classList.contains('layer-store')
        const el = surface.querySelector(':scope > .store-mark, :scope > .chip-store') || surface
        if (isPill) surface = surface.previousElementSibling
        let timer

        // Bare text (a chip's name) goes in a span, so it blurs with the rest under the Soon overlay
        ;[...(surface?.childNodes || [])].forEach(node => {
            if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) return
            const span = document.createElement('span')
            node.replaceWith(span)
            span.append(node)
        })

        if (surface === el) el.insertAdjacentHTML('beforeend', '<span class="sr-only"> (coming soon to the Unity Asset Store)</span>')

        const on = () => {
            clearTimeout(timer)
            surface?.classList.add('is-soon')
            if (isPill) el.classList.add('is-soon-dim')
        }
        const off = () => {
            surface?.classList.remove('is-soon')
            el.classList.remove('is-soon-dim')
        }

        el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') on() })
        el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') off() })
        el.addEventListener('focus', on)
        el.addEventListener('blur', off)
        // A tap shows it for a moment, since touch screens have no hover
        el.addEventListener('click', e => {
            if (e.pointerType === 'mouse') return
            on()
            timer = setTimeout(off, 1600)
        })
    })

    /* =========================
       2. LIVE EDITOR WINDOWS
    ========================= */

    const mount = document.getElementById('forge-demos')
    if (!mount) return

    const anchor = forge.querySelector('.forge-stats') || forge.querySelector('.forge-overview')
    if (anchor) anchor.after(mount)
    mount.hidden = false

    // Names in single quotes and type names render like code, the way the Unity windows color them
    const code = text => esc(text)
        .replace(/(^|[\s(])&#39;([^&\n]+?)&#39;(?=[\s.,;:)]|$)/g, '$1<b class="ue-code">$2</b>')
        .replace(/\b(PlayerInputOwnership|PlayerInput|UnityTransport|NetworkObject|NetworkInventoryComponent|InventoryComponent|NetworkManager)\b/g, '<b class="ue-code">$1</b>')

    mount.innerHTML = `
        <h3 class="forge-heading">Try the tools</h3>
        <p class="forge-lead">Live copies of four FORGE Editor windows. Fix what Validation finds, trace an event channel, run a multiplayer setup one step at a time, and keep Remote Config in step with the Dashboard.</p>
        <div class="demo-switch" role="tablist" aria-label="FORGE tools">
            <button type="button" role="tab" id="demo-tab-validation" aria-controls="demo-validation" aria-selected="true"><i class="ri-shield-check-line" aria-hidden="true"></i>Validation</button>
            <button type="button" role="tab" id="demo-tab-events" aria-controls="demo-events" aria-selected="false" tabindex="-1"><i class="ri-broadcast-line" aria-hidden="true"></i>Events</button>
            <button type="button" role="tab" id="demo-tab-setup" aria-controls="demo-setup" aria-selected="false" tabindex="-1"><i class="ri-magic-line" aria-hidden="true"></i>Multiplayer Setup</button>
            <button type="button" role="tab" id="demo-tab-dashboard" aria-controls="demo-dashboard" aria-selected="false" tabindex="-1"><i class="ri-cloud-line" aria-hidden="true"></i>Dashboard</button>
        </div>
        <div class="demo-stage">
            <div class="ue-window" id="demo-validation" role="tabpanel" aria-labelledby="demo-tab-validation" tabindex="-1"></div>
            <div class="ue-window" id="demo-events" role="tabpanel" aria-labelledby="demo-tab-events" tabindex="-1" hidden></div>
            <div class="ue-window" id="demo-setup" role="tabpanel" aria-labelledby="demo-tab-setup" tabindex="0" hidden></div>
            <div class="ue-window" id="demo-dashboard" role="tabpanel" aria-labelledby="demo-tab-dashboard" tabindex="-1" hidden></div>
            <div class="ue-toast" role="status" aria-live="polite"></div>
        </div>
        <p class="demo-note"><i class="ri-cursor-line" aria-hidden="true"></i>Everything here is clickable. Messages and steps are the ones FORGE shows. <button type="button" class="demo-reset">Reset the demo</button></p>`

    const tabs = [...mount.querySelectorAll('.demo-switch [role="tab"]')]
    const panels = {
        validation: mount.querySelector('#demo-validation'), events: mount.querySelector('#demo-events'),
        setup: mount.querySelector('#demo-setup'), dashboard: mount.querySelector('#demo-dashboard')
    }
    const toastEl = mount.querySelector('.ue-toast')
    let toastTimer

    function toast(text) {
        toastEl.textContent = text
        toastEl.classList.add('show')
        clearTimeout(toastTimer)
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200)
    }

    function showDemo(id, focus) {
        tabs.forEach(tab => {
            const on = tab.getAttribute('aria-controls') === `demo-${id}`
            tab.setAttribute('aria-selected', on)
            tab.tabIndex = on ? 0 : -1
            if (on && focus) tab.focus()
        })
        Object.entries(panels).forEach(([key, panel]) => { panel.hidden = key !== id })
    }

    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => showDemo(tab.getAttribute('aria-controls').replace('demo-', '')))
        tab.addEventListener('keydown', e => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
            showDemo(next.getAttribute('aria-controls').replace('demo-', ''), true)
        })
    })

    const clock = () => new Date().toTimeString().slice(0, 5)
    const tabBar = (icon, title) => `<div class="ue-tabbar"><span class="ue-tab"><i class="${icon}" aria-hidden="true"></i>${title}</span><i class="ri-more-2-fill ue-more" aria-hidden="true"></i></div>`

    /* ---------- Validation ---------- */

    const RESULTS = [
        { id: 1, object: 'Network Player', type: 'PlayerInput', source: 'Prefabs', where: 'Assets/Prefabs/Network Player.prefab', severity: 'error', network: true,
          message: "PlayerInput on 'Network Player' is on a networked object without PlayerInputOwnership on the same GameObject, so every replica of the player would receive input.",
          fix: 'Add PlayerInputOwnership' },
        { id: 2, object: 'Network Player', type: 'NetworkPlayerManager', source: 'Prefabs', where: 'Assets/Prefabs/Network Player.prefab', severity: 'warning', network: true,
          message: "The player prefab 'Network Player' is saved active. Save it inactive (disabled), like any prefab created through dependency injection, so its [Inject] fields resolve before Awake runs." },
        { id: 3, object: 'NetworkManager', type: 'NetworkManager', source: 'Scenes', where: 'Assets/Scenes/Bootstrap.unity', closedScene: true, severity: 'error', network: true,
          message: "The NetworkManager on 'NetworkManager' has no transport, so it can't start a session. Add UnityTransport and assign it as the Network Transport.",
          fix: 'Add UnityTransport' },
        { id: 4, object: 'Enemy Spawner', type: 'SpawnerSO', source: 'Assets', where: 'Assets/Data/Enemy Spawner.asset', severity: 'error',
          message: 'A pool growth strategy reference is required.',
          fix: 'Create a default Pool Growth Strategy' },
        { id: 5, object: 'Treasure Chest', type: 'InventoryComponent', source: 'Scenes', where: 'Assets/Scenes/Level 1.unity > Props/Treasure Chest', closedScene: true, severity: 'warning', network: true,
          message: "'Treasure Chest' has a InventoryComponent and a NetworkObject but no NetworkInventoryComponent, so changes to it won't replicate to other participants. Add NetworkInventoryComponent, or ignore this if it is meant to stay local.",
          fix: 'Add NetworkInventoryComponent' },
        { id: 6, object: 'Leaderboard Config', type: 'LeaderboardConfigSO', source: 'Assets', where: 'Assets/FORGE/Leaderboard/Leaderboard Config.asset', severity: 'info', network: true,
          message: "Setup: the Dashboard's tiers must match the Rank Ladder: the same Tier Ids, in the same order, each Min Score equal to its tier's cutoff. Change both together." },
        { id: 7, object: 'Authentication Config', type: 'AuthenticationConfigSO', source: 'Assets', where: 'Assets/FORGE/Authentication/Authentication Config.asset', severity: 'info', network: true,
          message: 'Setup: link the project to a Unity Cloud project (Project Settings > Services) before signing in.' },
        { id: 8, object: 'Event Banner', type: 'RemoteStringSO', source: 'Assets', where: 'Assets/Game/Remote Config/Event Banner.asset', severity: 'warning', ugs: true,
          message: "The key 'event_banner' isn't in the Dashboard ('production'), so the game always reads the asset's value. Fix pushes it.",
          fix: "Push this key to the Dashboard ('production')" },
        { id: 9, object: 'Spawn Rate', type: 'RemoteFloatSO', source: 'Assets', where: 'Assets/Game/Remote Config/Spawn Rate.asset', severity: 'warning', ugs: true,
          message: "The key 'spawn_rate' is 1.5 here but 1.25 in the Dashboard ('production'), so players get the Dashboard's value. Fix pushes the asset's value; to keep the Dashboard's, use Pull in the Remote Config Config's Dashboard section.",
          fix: "Push this key to the Dashboard ('production')" }
    ]
    const SEVERITY = {
        error: { label: 'Error', plural: 'Errors', icon: 'ri-close-circle-fill', letter: 'E', rank: 0 },
        warning: { label: 'Warning', plural: 'Warnings', icon: 'ri-error-warning-fill', letter: 'W', rank: 1 },
        info: { label: 'Info', plural: 'Info', icon: 'ri-information-fill', letter: 'I', rank: 2 }
    }
    const GROUPS = ['Object', 'Type', 'Source', 'Severity', 'None']
    const SOURCES = ['All', 'Assets', 'Prefabs', 'Scenes']

    let v

    function resetValidation() {
        v = {
            fixed: new Set(), show: { error: true, warning: true, info: true }, search: '', group: 'Object', source: 'All',
            open: {}, options: false, auto: true, prefabs: true, multiplayer: true, ugs: true, run: clock(), seconds: '0.4', play: null
        }
    }

    const visible = () => RESULTS.filter(r => !v.fixed.has(r.id) && (v.multiplayer || !r.network) && (v.ugs || !r.ugs) && (v.prefabs || r.source !== 'Prefabs'))
    const count = severity => visible().filter(r => r.severity === severity).length

    function groupKey(r) {
        if (v.group === 'Type') return r.type
        if (v.group === 'Source') return r.source
        if (v.group === 'Severity') return SEVERITY[r.severity].plural
        return `${r.object}#${r.where}`
    }

    function renderValidation() {
        const errors = count('error'), warnings = count('warning'), infos = count('info')
        const all = visible()
        const worst = errors ? 'error' : warnings ? 'warning' : 'ok'
        const q = v.search.trim().toLowerCase()
        const shown = all
            .filter(r => v.show[r.severity] && (v.source === 'All' || r.source === v.source))
            .filter(r => !q || [r.message, r.object, r.type, r.where].some(s => s.toLowerCase().includes(q)))
            .sort((x, y) => SEVERITY[x.severity].rank - SEVERITY[y.severity].rank)

        let list
        let groupCount = 0
        if (!all.length) {
            list = `<div class="v-empty"><i class="ri-shield-check-fill" aria-hidden="true"></i><b>All clear</b><span>No problems were found.</span></div>`
        } else if (!shown.length) {
            list = '<p class="v-none">No results match the current filters.</p>'
        } else if (v.group === 'None') {
            list = shown.map(r => `<div class="v-card">${row(r, true)}</div>`).join('')
        } else {
            const groups = new Map()
            shown.forEach(r => {
                const key = groupKey(r)
                if (!groups.has(key)) groups.set(key, [])
                groups.get(key).push(r)
            })
            groupCount = groups.size
            list = [...groups.entries()]
                .sort(([, a], [, b]) => rank(a) - rank(b))
                .map(([key, rs]) => group(key, rs)).join('')
        }

        const chip = (sev, n, text) => `<button type="button" class="v-chip ${v.show[sev] ? '' : 'off'}" style="--c: var(--ue-${sev})" data-chip="${sev}" aria-pressed="${v.show[sev]}"><span></span>${n} ${text}</button>`
        const buttons = (items, current, attr) => items.map(item => `<button type="button" class="ue-btn ${item === current ? 'lit' : ''}" data-${attr}="${item}">${item}</button>`).join('')

        panels.validation.innerHTML = tabBar('ri-shield-line', 'FORGE Validation') + `
            <div class="ue-body v-body">
                <div class="v-banner">
                    <div class="v-title"><i class="ri-shield-check-fill" aria-hidden="true"></i>FORGE Validation</div>
                    <div class="v-status"><span class="v-dot ${worst}"></span>Last run ${v.run} · ${v.seconds} s · ${all.length} ${all.length === 1 ? 'result' : 'results'}</div>
                    <div class="v-actions">
                        <button type="button" class="ue-btn ${v.options ? 'lit' : ''}" data-act="options" aria-expanded="${v.options}"><i class="ri-equalizer-line" aria-hidden="true"></i>Options</button>
                        <button type="button" class="ue-btn go" data-act="validate"><i class="ri-refresh-line" aria-hidden="true"></i>Validate again</button>
                    </div>
                </div>
                <div class="v-scroll">
                    ${v.options ? optionsCard() : ''}
                    <div class="v-chips">${chip('error', errors, errors === 1 ? 'Error' : 'Errors')}${chip('warning', warnings, warnings === 1 ? 'Warning' : 'Warnings')}${chip('info', infos, 'Info')}</div>
                    <div class="v-toolbar">
                        <div class="v-row">
                            <label class="ue-search"><i class="ri-search-line" aria-hidden="true"></i><input type="search" placeholder="Search messages, objects and locations" value="${esc(v.search)}" aria-label="Search results"></label>
                            <button type="button" class="ue-btn" data-act="copy-shown">Copy Shown</button>
                        </div>
                        <div class="v-row v-controls">
                            <span class="v-label">Group</span><div class="v-set">${buttons(GROUPS, v.group, 'group')}</div>
                            <span class="v-label">Source</span><div class="v-set">${buttons(SOURCES, v.source, 'source')}</div>
                            <div class="v-set v-fold"><button type="button" class="ue-btn" data-act="expand" ${v.group === 'None' ? 'disabled' : ''}>Expand</button><button type="button" class="ue-btn" data-act="collapse" ${v.group === 'None' ? 'disabled' : ''}>Collapse</button></div>
                        </div>
                    </div>
                    <p class="v-showing">Showing ${shown.length} of ${all.length} results${groupCount ? ` in ${groupCount} ${groupCount === 1 ? 'group' : 'groups'}` : ''}</p>
                    <div class="v-list">${list}</div>
                </div>
                ${playBar(errors)}
            </div>`

        const input = panels.validation.querySelector('.ue-search input')
        input.addEventListener('input', () => {
            const at = input.selectionStart
            v.search = input.value
            renderValidation()
            const again = panels.validation.querySelector('.ue-search input')
            again.focus()
            again.setSelectionRange(at, at)
        })
    }

    const rank = rs => Math.min(...rs.map(r => SEVERITY[r.severity].rank))

    function optionsCard() {
        const opt = (key, title, on, off) => `
            <button type="button" class="v-option" data-option="${key}" aria-pressed="${v[key]}">
                <span><b>${title}</b><small class="${v[key] ? '' : 'caution'}">${v[key] ? on : off}</small></span>
                <span class="ue-switch ${v[key] ? 'on' : ''}"></span>
            </button>`
        return `<div class="v-options">
            <div class="v-options-head"><b>Options</b><small>Saved on this machine, not in the project</small></div>
            ${opt('auto', 'Auto-Validate on Play Mode Enter', 'Play Mode is blocked while any Error exists.', 'Off: Play Mode can start with unresolved Errors. Run Validate yourself before a build.')}
            ${opt('prefabs', 'Include Prefab Assets in Validation', 'Also checks the components of every prefab asset under Assets/, such as a Player Prefab.', 'Off: prefabs are skipped, the Player Prefab included.')}
            ${opt('multiplayer', 'Multiplayer Validation', 'Also checks the network bridges, the NetworkManager, the player manager and scripts that skip a bridge.', 'Off: no multiplayer check runs, including the ones that need a NetworkObject.')}
            ${opt('ugs', 'UGS Validation', 'Also checks the Unity Gaming Services setup: Cloud Code endpoints, and Remote Config keys, overrides, triggers, products and campaigns against the live Dashboard.', 'Off: no Unity Gaming Services check runs.')}
        </div>`
    }

    function group(key, rs) {
        const first = rs[0]
        const isObject = v.group === 'Object'
        const open = v.open[`${v.group}|${key}`] ?? rs.some(r => r.severity !== 'info')
        const counts = ['error', 'warning', 'info']
            .map(s => [s, rs.filter(r => r.severity === s).length])
            .filter(([, n]) => n)
            .map(([s, n]) => `<span class="ue-badge" style="--c: var(--ue-${s})">${SEVERITY[s].letter} ${n}</span>`).join('')
        const title = isObject ? first.object : key
        const subtitle = isObject ? `${first.type} · ${first.where}` : ''
        return `<div class="v-card ${open ? 'open' : ''}">
            <div class="v-head" data-toggle="${esc(`${v.group}|${key}`)}" role="button" tabindex="0" aria-expanded="${open}">
                <i class="ri-arrow-${open ? 'down' : 'right'}-s-fill v-caret" aria-hidden="true"></i>
                <b class="v-name">${esc(title)}</b>${subtitle ? `<span class="v-where">${esc(subtitle)}</span>` : ''}${counts}
                <span class="v-acts">${isObject ? locate(first) : ''}<button type="button" class="ue-btn sm" data-copy-group="${esc(key)}">Copy</button></span>
            </div>
            ${open ? rs.map(r => row(r, !isObject)).join('') : ''}
        </div>`
    }

    function locate(r) {
        return r.closedScene
            ? `<button type="button" class="ue-btn sm wide" data-open="${r.id}">Open Scene</button>`
            : `<button type="button" class="ue-btn sm" data-select="${r.id}">Select</button><button type="button" class="ue-btn sm" data-ping="${r.id}">Ping</button>`
    }

    function row(r, showTarget) {
        const s = SEVERITY[r.severity]
        return `<div class="v-result" data-result="${r.id}">
            <i class="${s.icon} v-icon" style="--c: var(--ue-${r.severity})" aria-label="${s.label}"></i>
            <div class="v-msg"><p>${code(r.message)}</p>${showTarget ? `<small>${esc(r.object)} · ${esc(r.where)}</small>` : ''}</div>
            <span class="v-acts">
                ${r.fix ? `<button type="button" class="ue-btn sm go" data-fix="${r.id}" title="${esc(r.fix)}"><i class="ri-hammer-line" aria-hidden="true"></i>Fix</button>` : ''}
                ${showTarget ? locate(r) : ''}
                <button type="button" class="ue-btn sm" data-copy="${r.id}">Copy</button>
            </span>
        </div>`
    }

    function playBar(errors) {
        const blocked = v.auto && errors > 0
        const state = v.play === 'entered' ? 'ok' : blocked ? 'blocked' : 'ok'
        const text = v.play === 'entered' ? '<b>Entering Play Mode.</b> Validation passed.'
            : blocked ? `<b>Play Mode blocked:</b> ${errors} ${errors === 1 ? 'error' : 'errors'}. Press Fix, or open FORGE &gt; Validation.`
            : !v.auto && errors ? '<b>Auto-Validate is off:</b> Play Mode would start with unresolved errors.'
            : '<b>Ready for Play Mode.</b> No errors block it.'
        return `<div class="v-playbar ${state} ${v.play === 'denied' ? 'shake' : ''}">
            <button type="button" class="ue-play" data-act="play" aria-label="Enter Play Mode"><i class="ri-play-fill" aria-hidden="true"></i></button>
            <span>${text}</span>
        </div>`
    }

    const resultText = r => `[${r.severity.toUpperCase()}] ${r.message}\n  Object: ${r.object} (${r.type})\n  ${r.closedScene ? 'Scene' : 'Asset'}: ${r.where}`

    function copy(text, message) {
        navigator.clipboard?.writeText(text).catch(() => {})
        toast(message)
    }

    panels.validation.addEventListener('click', e => {
        const t = e.target.closest('button, [data-toggle]')
        if (!t) return
        const d = t.dataset
        const find = id => RESULTS.find(r => r.id === Number(id))

        if (d.act === 'options') v.options = !v.options
        else if (d.act === 'validate') {
            v.run = clock()
            v.seconds = (0.3 + Math.random() * 0.3).toFixed(1)
            v.play = null
            toast(`Validated: ${visible().length} ${visible().length === 1 ? 'result' : 'results'}`)
        }
        else if (d.act === 'play') {
            const blocked = v.auto && count('error') > 0
            v.play = blocked ? 'denied' : 'entered'
            if (blocked) toast('Play Mode blocked until the errors are fixed')
        }
        else if (d.act === 'copy-shown') return copy(visible().map(resultText).join('\n\n'), `Copied ${visible().length} results`)
        else if (d.act === 'expand' || d.act === 'collapse') {
            visible().forEach(r => { v.open[`${v.group}|${groupKey(r)}`] = d.act === 'expand' })
        }
        else if (d.chip) v.show[d.chip] = !v.show[d.chip]
        else if (d.group) v.group = d.group
        else if (d.source) v.source = d.source
        else if (d.option) v[d.option] = !v[d.option]
        else if (d.copy) return copy(resultText(find(d.copy)), 'Copied 1 result')
        else if (d.copyGroup) {
            const rs = visible().filter(r => groupKey(r) === d.copyGroup || r.object === d.copyGroup)
            return copy(rs.map(resultText).join('\n\n'), `Copied ${rs.length} ${rs.length === 1 ? 'result' : 'results'}`)
        }
        else if (d.select) return toast(`Selected '${find(d.select).object}'`)
        else if (d.ping) return toast(`Pinged '${find(d.ping).object}' in the Project window`)
        else if (d.open) return toast(`Opens ${find(d.open).where.split(' > ')[0].split('/').pop()} and selects the object`)
        else if (d.fix) {
            const r = find(d.fix)
            const el = t.closest('.v-result')
            el?.classList.add('fixing')
            setTimeout(() => {
                v.fixed.add(r.id)
                v.run = clock()
                v.play = null
                toast(`Fixed: ${r.fix}`)
                renderValidation()
            }, reduceMotion ? 0 : 380)
            return
        }
        else if (d.toggle) {
            const key = d.toggle
            const current = t.getAttribute('aria-expanded') === 'true'
            v.open[key] = !current
        }
        renderValidation()
    })

    panels.validation.addEventListener('keydown', e => {
        const head = e.target.closest('[data-toggle]')
        if (head && (e.key === 'Enter' || e.key === ' ') && e.target === head) {
            e.preventDefault()
            head.click()
        }
    })

    /* ---------- Multiplayer Setup ---------- */

    const SYSTEMS = [
        { name: 'Session', summary: 'NetworkManager', requires: [] },
        { name: 'Authentication', summary: 'config', requires: [] },
        { name: 'Player Management', summary: 'manager, prefab', requires: ['Session', 'Authentication'] },
        { name: 'State Sync', summary: 'late joiners', requires: ['Session'] },
        { name: 'Lobby', summary: 'config', requires: ['Session', 'Authentication', 'Player Management'] },
        { name: 'Matchmaking', summary: 'config', requires: ['Lobby'] },
        { name: 'Friends', summary: 'config', requires: ['Lobby'] },
        { name: 'Party', summary: 'config', requires: ['Lobby', 'Friends', 'Matchmaking'] },
        { name: 'Chat', summary: 'config, manager', requires: ['Player Management'] },
        { name: 'Leaderboard', summary: 'config, ladder', requires: ['Authentication'] },
        { name: 'Cloud Save', summary: 'account data', requires: ['Authentication'] },
        { name: 'Gameplay bridges', summary: 'bridges', requires: ['State Sync'] },
        { name: 'Player objects', summary: 'ownership gates', requires: ['Player Management'] },
        { name: 'Scene loading', summary: 'session scenes', requires: ['Session'] }
    ]
    const TOPOLOGIES = ['Dedicated Server', 'Listen Server', 'Distributed Authority']

    // What each system asks (ask) and reports (done), or only notes. The text is FORGE's own.
    const config = (label, folder, owner = 'Multiplayer Module') => ({ ask: `Create a ${label} under Assets/FORGE/${folder}/ and assign it to the ${owner}?`, done: `Created a ${label} under Assets/FORGE/${folder}/ and assigned it to the ${owner}.` })
    const STEPS = {
        Session: () => [
            config('Session Topology Config', 'Session'),
            { ask: "Add a NetworkManager with UnityTransport to the scene 'Bootstrap'? The scene is left open and unsaved, so you can review it and Edit > Undo undoes it.", done: "A NetworkManager with UnityTransport in 'Bootstrap'." }
        ],
        Authentication: () => [config('Authentication Config', 'Authentication', 'Online Module'), { note: 'Google, Google Play Games, Facebook and Steam sign-in each have to be set up under Authentication in the Unity Dashboard before they work.' }],
        'Player Management': () => [
            { ask: "Add a Player Manager (a NetworkObject and a NetworkPlayerManager, with its join, leave and ready events) to the scene 'Bootstrap'? The scene is left open and unsaved.", done: "A Player Manager (NetworkObject and NetworkPlayerManager) in 'Bootstrap'." },
            { ask: "Create a default network player prefab 'Assets/FORGE/Player Management/Network Player.prefab' (a capsule with a NetworkObject, saved inactive)? You can replace it later by picking your own Player Prefab.", done: "A default player prefab 'Network Player', saved inactive, with its network prefab asset assigned to the Player Manager." }
        ],
        'State Sync': () => [{ note: 'State Sync has nothing to add: the Gameplay bridges derive from it and sync late joiners themselves.' }],
        Lobby: () => [config('Lobby Config', 'Lobby')],
        Matchmaking: () => [config('Matchmaking Config', 'Matchmaking'), { note: 'A queue search needs the queue named in the Matchmaking Config created in the Unity Dashboard (Matchmaker); a quick match needs none.' }],
        Friends: () => [config('Friends Config', 'Friends')],
        Party: () => [config('Party Config', 'Party')],
        Chat: () => [config('Chat Config', 'Chat'), { ask: "Add a Chat Manager (a NetworkObject and a NetworkChatManager, with the Chat Config) to the scene 'Bootstrap'? The scene is left open and unsaved.", done: "A Chat Manager in 'Bootstrap' with 'Chat Config' as its Chat Config." }],
        Leaderboard: () => [{ ...config('Leaderboard Config', 'Leaderboard'), extra: "A starter Rank Ladder 'Rank Ladder' (Bronze 0, Silver 100, Gold 200) for it." }],
        'Cloud Save': () => [{ note: 'Cloud Save has nothing to add. It needs the project linked to a Unity Cloud project (Project Settings > Services).' }],
        'Gameplay bridges': () => [{ ask: "Add 3 bridge(s) next to the Gameplay components in the scene 'Level 1', with a NetworkObject on each object that has none and the item or quest database? The scene is left open and unsaved. Skip it for objects meant to stay local.", done: "Scene 'Level 1' (Gameplay components): added 3 bridges and 2 NetworkObjects. The scene is open and unsaved." }],
        'Player objects': () => [{ ask: "Gate 2 input or interaction component(s) on networked objects to their owner in the scene 'Level 1'? Each gets its ownership gate and starts disabled; the gate enables it for the owner. The scene is left open and unsaved.", done: "Scene 'Level 1' (input and interaction): added 2 ownership gates. The scene is open and unsaved." }],
        'Scene loading': () => [{ note: 'Scene loading has nothing to add. Load a scene for the whole session with the network scene loader, and only from the scene authority.' }]
    }

    let s

    function resetSetup() {
        s = { selected: new Set(['Session', 'Authentication', 'Player Management', 'Lobby', 'Chat']), topology: 2, menu: false, running: false, queue: [], step: 0, asked: 0, lines: [], ran: null }
    }

    function tick(name) {
        if (s.selected.has(name)) {
            const remove = n => {
                if (!s.selected.delete(n)) return
                SYSTEMS.filter(x => x.requires.includes(n)).forEach(x => remove(x.name))
            }
            remove(name)
        } else {
            const add = n => {
                if (s.selected.has(n)) return
                s.selected.add(n)
                SYSTEMS.find(x => x.name === n).requires.forEach(add)
            }
            add(name)
        }
    }

    function start() {
        s.queue = [
            { section: 'Project', ask: 'Create an Online Module under Assets/FORGE/Modules/ and list it on ProjectInstaller? It signs the player in and installs Cloud Save.', done: 'Created the Online Module under Assets/FORGE/Modules/ and listed it on ProjectInstaller.' },
            { section: 'Project', ask: 'Create a Multiplayer Module under Assets/FORGE/Modules/ and list it on ProjectInstaller? It installs the multiplayer systems when the game starts.', done: 'Created the Multiplayer Module under Assets/FORGE/Modules/ and listed it on ProjectInstaller.' }
        ]
        SYSTEMS.filter(x => s.selected.has(x.name)).forEach(x => STEPS[x.name](s).forEach(step => s.queue.push({ section: x.name, ...step })))
        s.queue.push({ section: 'Project', ask: 'Turn on Multiplayer Validation in FORGE > Validation > Options? It is off by default; on, Validate checks the multiplayer setup and offers a Fix button for most problems.', done: 'Turned on Multiplayer Validation in FORGE > Validation > Options.' })
        s.running = true
        s.lines = []
        s.asked = 0
        s.step = -1
        advance()
    }

    // Notes are reported at once; the run stops at each step that asks
    function advance() {
        s.step++
        while (s.step < s.queue.length && s.queue[s.step].note) {
            s.lines.push({ kind: 'note', text: s.queue[s.step].note })
            s.step++
        }
        if (s.step >= s.queue.length) {
            s.running = false
            s.ran = clock()
            const added = s.lines.filter(l => l.kind === 'added').length
            const skipped = s.lines.filter(l => l.kind === 'skipped').length
            toast(`${added} added, ${skipped} skipped`)
        } else {
            s.asked++
        }
        renderSetup()
    }

    function answer(choice) {
        if (!s.running) return
        const step = s.queue[s.step]
        if (choice === 'do') {
            s.lines.push({ kind: 'added', text: step.done })
            if (step.extra) s.lines.push({ kind: 'added', text: step.extra })
        } else if (choice === 'skip') {
            s.lines.push({ kind: 'skipped', text: `Skipped: ${step.ask}` })
        } else {
            s.lines.push({ kind: 'note', text: 'You stopped the setup here. The steps after it were not done.' })
            s.step = s.queue.length - 1
        }
        advance()
    }

    const TAGS = { added: ['ADDED', 'success'], existing: ['ALREADY THERE', 'muted'], note: ['NOTE', 'info'], skipped: ['SKIPPED', 'warning'], failed: ['FAILED', 'error'] }

    function renderSetup() {
        const step = s.running ? s.queue[s.step] : null
        const added = s.lines.filter(l => l.kind === 'added').length
        const skipped = s.lines.filter(l => l.kind === 'skipped').length

        const list = SYSTEMS.map((x, i) => `
            <button type="button" class="s-row ${i % 2 ? '' : 'stripe'}" data-tick="${esc(x.name)}" role="checkbox" aria-checked="${s.selected.has(x.name)}" ${s.running ? 'disabled' : ''}>
                <span class="ue-check ${s.selected.has(x.name) ? 'on' : ''}"><i class="ri-check-line" aria-hidden="true"></i></span>
                <span class="s-name">${esc(x.name)}</span><small>${esc(x.summary)}</small>
            </button>`).join('')

        let card
        if (step) {
            card = `<div class="s-step">
                <small>STEP ${s.asked} · ${esc(step.section.toUpperCase())}</small>
                <p>${code(step.ask)}</p>
                <div class="s-step-actions">
                    <button type="button" class="ue-btn go" data-answer="do"><i class="ri-check-line" aria-hidden="true"></i>Do it</button>
                    <button type="button" class="ue-btn" data-answer="skip">Skip</button>
                    <button type="button" class="ue-btn stop" data-answer="stop">Stop</button>
                    <span class="s-keys">Enter: Do it · Esc: Skip</span>
                </div>
            </div>`
        } else {
            card = ''
        }

        let summary
        if (s.running || s.ran) {
            summary = `<div class="s-card">
                <div class="s-card-head"><b>${s.running ? 'Setup in progress' : `Last run, ${s.ran}`}</b><small>${added} added · ${skipped} skipped${s.running ? ' so far' : ''}.</small></div>
                ${s.lines.map(l => `<div class="s-line"><span class="ue-tag" style="--c: var(--ue-${TAGS[l.kind][1]})">${TAGS[l.kind][0]}</span><span>${code(l.text)}</span></div>`).join('')}
            </div>`
        } else {
            const chosen = SYSTEMS.filter(x => s.selected.has(x.name))
            summary = `<div class="s-card">
                <div class="s-card-head"><b>${chosen.length ? 'Start setup will offer, one step at a time' : 'Nothing ticked yet'}</b><small>${chosen.length ? 'Each step asks first, right here: Do it, Skip or Stop.' : 'Tick the systems you want on the left.'}</small></div>
                ${chosen.map(x => `<div class="s-line"><b class="s-sys">${esc(x.name)}</b><span>${esc(x.summary)}</span></div>`).join('')}
            </div>`
        }

        const status = step ? 'Waiting for your answer to the step above.'
            : s.selected.size ? `${s.selected.size} ${s.selected.size === 1 ? 'system' : 'systems'} · ${TOPOLOGIES[s.topology]}. Adds what is missing and leaves what is there alone.`
            : 'Tick the systems you want on the left.'

        panels.setup.innerHTML = tabBar('ri-magic-line', 'Multiplayer Setup') + `
            <div class="ue-body s-body">
                <div class="s-list">
                    <div class="s-list-head"><b>Systems</b><span><button type="button" class="ue-btn sm" data-bulk="all" ${s.running ? 'disabled' : ''}>All</button><button type="button" class="ue-btn sm" data-bulk="none" ${s.running ? 'disabled' : ''}>None</button></span></div>
                    <small class="s-count">${s.selected.size} of ${SYSTEMS.length} ticked. Ticking a system ticks what it needs.</small>
                    <div class="s-rows">${list}</div>
                </div>
                <div class="s-pane">
                    <div class="s-scroll">
                        <label class="s-label">Topology</label>
                        <div class="s-dropdown">
                            <button type="button" class="ue-field" data-act="menu" aria-haspopup="listbox" aria-expanded="${s.menu}" ${s.running ? 'disabled' : ''}><i class="ri-share-line" aria-hidden="true"></i><span>${TOPOLOGIES[s.topology]}</span><i class="ri-arrow-down-s-fill" aria-hidden="true"></i></button>
                            ${s.menu ? `<div class="s-menu" role="listbox">${TOPOLOGIES.map((t, i) => `<button type="button" role="option" aria-selected="${i === s.topology}" data-topology="${i}">${i === s.topology ? '<i class="ri-check-line"></i>' : '<i></i>'}${t}</button>`).join('')}</div>` : ''}
                        </div>
                        <label class="s-label">Bootstrap Scene</label>
                        <div class="ue-field"><i class="ri-landscape-line" aria-hidden="true"></i><span>Bootstrap</span><i class="ri-focus-3-line" aria-hidden="true"></i></div>
                        <label class="s-label">Player Prefab</label>
                        <div class="ue-field empty"><i class="ri-user-3-line" aria-hidden="true"></i><span>None: a simple default player is created</span><i class="ri-focus-3-line" aria-hidden="true"></i></div>
                        <small class="s-hint">Anything already in the project is reused, never duplicated.</small>
                        ${card}
                        ${summary}
                    </div>
                    <div class="s-footer">
                        <span class="${step ? 'waiting' : ''}">${status}</span>
                        ${!s.running && s.ran ? '<button type="button" class="ue-btn" data-act="copy-result">Copy result</button><button type="button" class="ue-btn" data-act="to-validation"><i class="ri-shield-line" aria-hidden="true"></i>Validate</button>' : ''}
                        <button type="button" class="ue-btn go" data-act="start" ${s.running || !s.selected.size ? 'disabled' : ''}><i class="ri-play-fill" aria-hidden="true"></i>${s.running ? 'Running' : 'Start setup'}</button>
                    </div>
                </div>
            </div>`

        if (step) panels.setup.querySelector('.s-step')?.scrollIntoView({ block: 'nearest' })
    }

    panels.setup.addEventListener('click', e => {
        const t = e.target.closest('button')
        if (!t || t.disabled) return
        const d = t.dataset
        if (d.tick) tick(d.tick)
        else if (d.bulk === 'all') SYSTEMS.forEach(x => s.selected.add(x.name))
        else if (d.bulk === 'none') s.selected.clear()
        else if (d.act === 'menu') s.menu = !s.menu
        else if (d.topology) { s.topology = Number(d.topology); s.menu = false }
        else if (d.act === 'start') { s.menu = false; s.ran = null; start(); return }
        else if (d.answer) { answer(d.answer); return }
        else if (d.act === 'copy-result') return copy(s.lines.map(l => `[${TAGS[l.kind][0]}] ${l.text}`).join('\n'), 'Copied the result')
        else if (d.act === 'to-validation') { showDemo('validation'); v.run = clock(); renderValidation(); toast('Opened FORGE > Validation'); return }
        renderSetup()
    })

    panels.setup.addEventListener('keydown', e => {
        if (!s.running) return
        if (e.key === 'Enter' && !e.target.closest('button:not([data-answer])')) { e.preventDefault(); answer('do') }
        else if (e.key === 'Escape') { e.preventDefault(); answer('skip') }
    })

    document.addEventListener('click', e => {
        if (s.menu && !e.target.closest('.s-dropdown')) { s.menu = false; renderSetup() }
    })

    /* ---------- Event channel inspector ---------- */

    // Three channels, one in each state the inspector reports
    const CHANNELS = [
        { name: 'Player Died', type: 'UnitEventChannelSO',
          levels: [
              [{ name: 'Player Health', icon: 'ri-heart-pulse-line', path: 'Assets/Game/Stats/Player Health.asset' },
               { name: 'Respawn Timer', icon: 'ri-timer-line', path: 'Assets/Game/Timers/Respawn Timer.asset' },
               { name: 'Game Over Screen', icon: 'ri-layout-line', path: 'Assets/Game/UI/Game Over Screen.prefab' },
               { name: 'Death Sound', icon: 'ri-volume-up-line', path: 'Assets/Game/Audio/Death Sound.asset' }],
              [{ name: 'Player', icon: 'ri-user-3-line', path: 'Assets/Game/Prefabs/Player.prefab' },
               { name: 'UI Hierarchy', icon: 'ri-node-tree', path: 'Assets/Game/UI/UI Hierarchy.asset' },
               { name: 'Level 1', icon: 'ri-landscape-line', path: 'Assets/Game/Scenes/Level 1.unity' }]
          ],
          subscribers: [{ object: 'Game Over UI', method: 'GameOverScreen.Show', on: 'GameOverScreen on Game Over UI' },
                        { object: 'Respawner', method: 'PlayerRespawner.OnPlayerDied', on: 'PlayerRespawner on Respawner' }] },
        { name: 'Score Changed', type: 'IntEventChannelSO',
          levels: [
              [],
              [{ name: 'Score Tracker', icon: 'ri-trophy-line', path: 'Assets/Game/Prefabs/Score Tracker.prefab' },
               { name: 'HUD', icon: 'ri-layout-line', path: 'Assets/Game/UI/HUD.prefab' }]
          ],
          subscribers: [{ object: 'HUD', method: 'ScoreLabel.OnScoreChanged', on: 'ScoreLabel on HUD' }] },
        { name: 'Tutorial Finished', type: 'UnitEventChannelSO', levels: [], subscribers: [] }
    ]
    const nicify = type => type.replace(/SO$/, ' SO').replace(/([a-z])([A-Z])/g, '$1 $2')

    let ev

    function resetEvents() {
        ev = { channel: 0, playing: false, open: {}, ms: null }
    }

    function channelState(c) {
        const direct = (c.levels[0] || []).length
        const total = c.levels.reduce((sum, level) => sum + level.length, 0)
        if (direct) return { direct, total, label: 'Referenced', tone: 'success', icon: 'ri-check-line', message: 'Referenced by serialized project assets.' }
        if (total) return { direct, total, label: 'Referenced indirectly only', tone: 'warning', icon: 'ri-error-warning-line', message: 'Referenced indirectly only. No asset directly references this channel.' }
        return { direct, total, label: 'Not referenced', tone: 'error', icon: 'ri-close-line', message: 'This event channel has no serialized references in the project.' }
    }

    function renderEvents() {
        const c = CHANNELS[ev.channel]
        const st = channelState(c)
        const live = c.subscribers.length
        const tile = (n, label, tone) => `<div class="e-count"><b style="color: var(--ue-${tone})">${n}</b><span>${label}</span></div>`
        const refRow = r => `<div class="e-ref"><i class="${r.icon}" aria-hidden="true"></i><div><b>${esc(r.name)}</b><small>${esc(r.path)}</small></div>
            <span class="e-acts"><button type="button" class="ue-btn sm" data-select="${esc(r.name)}">Select</button><button type="button" class="ue-btn sm" data-ping="${esc(r.name)}">Ping</button></span></div>`
        const levels = c.levels.map((rs, depth) => {
            if (!rs.length) return ''
            const key = `${ev.channel}|${depth}`
            const open = ev.open[key] ?? depth === 0
            return `<div class="e-card">
                <button type="button" class="e-head ${open ? 'open' : ''}" data-level="${key}" aria-expanded="${open}"><i class="ri-arrow-${open ? 'down' : 'right'}-s-fill" aria-hidden="true"></i><b>${depth ? `Indirect, level ${depth + 1}` : 'Direct references'}</b>
                <span class="ue-badge" style="--c: var(--ue-${depth ? 'info' : 'success'})">${rs.length}</span></button>
                ${open ? rs.map(refRow).join('') : ''}
            </div>`
        }).join('')
        const subs = !ev.playing ? '<p class="e-empty">Only available while the application is playing.</p>'
            : !live ? `<div class="e-status" style="--c: var(--ue-warning)"><span class="e-sicon"><i class="ri-error-warning-line" aria-hidden="true"></i></span>No objects are currently subscribed to this event channel.</div>`
            : `<div class="e-card">${c.subscribers.map(x => `<div class="e-ref"><i class="ri-checkbox-blank-line" aria-hidden="true"></i><div><b>${esc(x.object)}</b><small class="ue-code">${esc(x.method)}</small><small>${esc(x.on)}</small></div>
                <span class="e-acts"><button type="button" class="ue-btn sm" data-select="${esc(x.object)}">Select</button><button type="button" class="ue-btn sm" data-ping="${esc(x.object)}">Ping</button></span></div>`).join('')}</div>`

        panels.events.innerHTML = tabBar('ri-information-line', 'Inspector') + `
            <div class="ue-body e-body">
                <div class="e-project">
                    <div class="e-project-head"><b>Project</b><button type="button" class="ue-btn sm ${ev.playing ? 'lit' : ''}" data-act="play" aria-pressed="${ev.playing}"><i class="ri-${ev.playing ? 'stop' : 'play'}-fill" aria-hidden="true"></i>${ev.playing ? 'Stop' : 'Play'}</button></div>
                    <small class="e-folder"><i class="ri-folder-3-line" aria-hidden="true"></i>Assets/Game/Events</small>
                    ${CHANNELS.map((x, i) => `<button type="button" class="e-asset ${i === ev.channel ? 'on' : ''}" data-channel="${i}" aria-pressed="${i === ev.channel}"><i class="ri-broadcast-line" aria-hidden="true"></i>${esc(x.name)}</button>`).join('')}
                    <p class="e-tip">Pick a channel, then press Play to see who listens.</p>
                </div>
                <div class="e-inspector">
                    <div class="e-title"><span><i class="ri-broadcast-line" aria-hidden="true"></i></span><div><b>${esc(c.name)}</b><small>${nicify(c.type)}</small></div></div>
                    <div class="e-scroll">
                        <div class="e-prop"><span>Script</span><div class="ue-field"><i class="ri-file-code-line" aria-hidden="true"></i><span>${c.type}</span></div></div>
                        <div class="e-banner">
                            <div class="e-banner-title"><i class="ri-hammer-fill" aria-hidden="true"></i>Event Channel Diagnostics</div>
                            <div class="e-banner-state"><span style="background: var(--ue-${st.tone})"></span>${c.type} · ${st.label}</div>
                            <div class="e-banner-actions"><button type="button" class="ue-btn sm" data-act="refresh"><i class="ri-refresh-line" aria-hidden="true"></i>Refresh</button><button type="button" class="ue-btn sm" data-select="${esc(c.name)}">Select</button><button type="button" class="ue-btn sm" data-act="report">Copy Report</button></div>
                        </div>
                        <div class="e-counts ${ev.playing ? 'three' : ''}">
                            ${tile(st.direct, 'Direct references', st.direct ? 'success' : 'error')}
                            ${tile(st.total, 'Total references', st.total ? 'info' : 'error')}
                            ${ev.playing ? tile(live, 'Live subscribers', live ? 'success' : 'warning') : ''}
                        </div>
                        <div class="e-status" style="--c: var(--ue-${st.tone})"><span class="e-sicon"><i class="${st.icon}" aria-hidden="true"></i></span>${st.message}</div>
                        <p class="e-section">SERIALIZED REFERENCES</p>
                        ${levels || '<p class="e-empty">Nothing references this channel yet.</p>'}
                        <p class="e-section">RUNTIME SUBSCRIBERS</p>
                        ${subs}
                        <p class="e-foot">${ev.ms ? `Project scanned in ${ev.ms} ms.` : 'Using the cached project scan. Press Refresh to rescan.'}</p>
                    </div>
                </div>
            </div>`
    }

    panels.events.addEventListener('click', e => {
        const t = e.target.closest('button')
        if (!t) return
        const d = t.dataset
        const c = CHANNELS[ev.channel]
        if (d.channel) ev.channel = Number(d.channel)
        else if (d.act === 'play') {
            ev.playing = !ev.playing
            toast(ev.playing ? 'Entered Play Mode' : 'Exited Play Mode')
        }
        else if (d.act === 'refresh') {
            ev.ms = 140 + Math.floor(Math.random() * 90)
            toast(`Project scanned in ${ev.ms} ms`)
        }
        else if (d.act === 'report') {
            const st = channelState(c)
            const lines = [`Event Channel Diagnostics: ${c.name} (${c.type})`, `State: ${st.label}`, `Direct references: ${st.direct}`, `Total references: ${st.total}`]
            c.levels.forEach((rs, depth) => rs.forEach(r => lines.push(`  ${depth ? `Indirect, level ${depth + 1}` : 'Direct'}: ${r.name} (${r.path})`)))
            return copy(lines.join('\n'), 'Copied the report')
        }
        else if (d.level) ev.open[d.level] = t.getAttribute('aria-expanded') !== 'true'
        else if (d.select) return toast(`Selected '${d.select}'`)
        else if (d.ping) return toast(`Pinged '${d.ping}' in the Project window`)
        renderEvents()
    })

    /* ---------- Remote Config Dashboard ---------- */

    const KEYS = [
        { key: 'double_xp', type: 'BOOL', asset: 'Double XP', value: 'true' },
        { key: 'event_banner', type: 'STRING', asset: 'Event Banner', value: 'Winter Festival' },
        { key: 'max_lives', type: 'INT', asset: 'Max Lives', value: '3' },
        { key: 'shop_layout', type: 'JSON', asset: null, value: null },
        { key: 'spawn_rate', type: 'FLOAT', asset: 'Spawn Rate', value: '1.5' }
    ]
    const ENVIRONMENTS = ['production', 'development']
    const DASHBOARDS = {
        production: { double_xp: 'true', max_lives: '3', shop_layout: '{"rows":2,"featured":"sword"}', spawn_rate: '1.25' },
        development: { double_xp: 'false', event_banner: 'Winter Festival', max_lives: '5', spawn_rate: '1.5' }
    }
    const STATE = {
        sync: ['IN SYNC', 'success'], differs: ['VALUE DIFFERS', 'warning'], missing: ['NOT IN DASHBOARD', 'info'], orphan: ['NO ASSET', 'info']
    }
    const time = () => new Date().toTimeString().slice(0, 8)

    let rc

    function resetDashboard() {
        rc = {
            env: 'production', menu: false, fetch: true,
            assets: Object.fromEntries(KEYS.map(k => [k.key, k.asset ? { name: k.asset, value: k.value } : null])),
            dash: JSON.parse(JSON.stringify(DASHBOARDS)),
            status: null
        }
        rc.status = { text: `Read ${Object.keys(rc.dash.production).length} key(s) from 'production' at ${time()}.`, tone: 'muted' }
    }

    function keyState(k) {
        const asset = rc.assets[k.key]
        const dash = rc.dash[rc.env][k.key]
        if (!asset) return 'orphan'
        if (dash === undefined) return 'missing'
        return dash === asset.value ? 'sync' : 'differs'
    }

    const toPush = () => KEYS.filter(k => ['missing', 'differs'].includes(keyState(k)))
    const keyName = name => name.replace(/(^|_)(\w)/g, (_, sep, ch) => (sep ? ' ' : '') + ch.toUpperCase())

    function renderDashboard() {
        const rows = KEYS.filter(k => rc.assets[k.key] || rc.dash[rc.env][k.key] !== undefined).map(k => {
            const st = keyState(k)
            const asset = rc.assets[k.key]
            const dash = rc.dash[rc.env][k.key]
            const can = { pull: st === 'differs' || st === 'orphan', push: st === 'differs' || st === 'missing', del: dash !== undefined }
            return `<div class="d-key">
                <div class="d-line"><b>${k.key}</b><span class="ue-badge" style="--c: var(--ue-accent)">${k.type}</span><span class="ue-badge d-state" style="--c: var(--ue-${STATE[st][1]})">${STATE[st][0]}</span></div>
                <div class="d-values"><span><small>Asset</small><code>${asset ? esc(asset.value) : '—'}</code></span><span><small>Dashboard</small><code>${dash !== undefined ? esc(dash) : '—'}</code></span></div>
                <div class="d-actions">
                    <button type="button" class="ue-btn sm" data-pull="${k.key}" ${can.pull ? '' : 'disabled'}>Pull</button>
                    <button type="button" class="ue-btn sm go" data-push="${k.key}" ${can.push ? '' : 'disabled'}>Push</button>
                    <button type="button" class="ue-btn sm stop" data-delete="${k.key}" ${can.del ? '' : 'disabled'}>Delete</button>
                    <span class="d-gap"></span>
                    <button type="button" class="ue-btn sm" data-select="${k.key}" ${asset ? '' : 'disabled'}>Select</button>
                    <button type="button" class="ue-btn sm" data-ping="${k.key}" ${asset ? '' : 'disabled'}>Ping</button>
                </div>
            </div>`
        }).join('')
        const pending = toPush().length
        const note = rc.env === 'production'
            ? '<p class="d-note">The game reads this environment (the Authentication Config\'s Environment).</p>'
            : '<p class="d-note warn">The game reads \'production\' (the Authentication Config\'s Environment), not this one.</p>'

        panels.dashboard.innerHTML = tabBar('ri-information-line', 'Inspector') + `
            <div class="ue-body d-body">
                <div class="e-title"><span><i class="ri-toggle-line" aria-hidden="true"></i></span><div><b>Remote Config Config</b><small>Remote Config SO</small></div></div>
                <div class="e-scroll">
                    <p class="e-section">FETCHING:</p>
                    <button type="button" class="d-check" data-act="fetch" role="checkbox" aria-checked="${rc.fetch}"><span class="ue-check ${rc.fetch ? 'on' : ''}"><i class="ri-check-line" aria-hidden="true"></i></span>Fetch On Sign In</button>
                    <p class="e-section">EVENTS:</p>
                    <div class="e-prop"><span>On Fetched</span><div class="ue-field"><i class="ri-broadcast-line" aria-hidden="true"></i><span>Remote Config Fetched</span></div></div>
                    <div class="e-prop"><span>On Fetch Failed</span><div class="ue-field"><i class="ri-broadcast-line" aria-hidden="true"></i><span>Remote Config Fetch Failed</span></div></div>
                    <h4 class="d-title">Dashboard</h4>
                    <p class="d-desc">Every key in the Dashboard next to the key assets. Values are changed on the key assets: Push sends an asset's type and value to the Dashboard, Pull brings the Dashboard's value into the asset, Delete removes a key from the Dashboard.</p>
                    <div class="d-toolbar">
                        <div class="s-dropdown d-env">
                            <button type="button" class="ue-field" data-act="env-menu" aria-haspopup="listbox" aria-expanded="${rc.menu}"><span>Environment: ${rc.env}</span><i class="ri-arrow-down-s-fill" aria-hidden="true"></i></button>
                            ${rc.menu ? `<div class="s-menu" role="listbox">${ENVIRONMENTS.map(env => `<button type="button" role="option" aria-selected="${env === rc.env}" data-env="${env}">${env === rc.env ? '<i class="ri-check-line"></i>' : '<i></i>'}${env}${env === 'production' ? ' (default)' : ''}</button>`).join('')}</div>` : ''}
                        </div>
                        <button type="button" class="ue-btn" data-act="refresh"><i class="ri-refresh-line" aria-hidden="true"></i>Refresh</button>
                        <button type="button" class="ue-btn go" data-act="push-all" ${pending ? '' : 'disabled'}>${pending ? `Push All (${pending})` : 'Push All'}</button>
                    </div>
                    <p class="d-status ${rc.status.tone}">${code(rc.status.text)}</p>
                    ${note}
                    <div class="d-keys">${rows}</div>
                </div>
            </div>`
    }

    function push(k) {
        rc.dash[rc.env][k.key] = rc.assets[k.key].value
    }

    panels.dashboard.addEventListener('click', e => {
        const t = e.target.closest('button')
        if (!t || t.disabled) return
        const d = t.dataset
        const find = key => KEYS.find(k => k.key === key)
        if (d.act === 'fetch') rc.fetch = !rc.fetch
        else if (d.act === 'env-menu') rc.menu = !rc.menu
        else if (d.env) {
            rc.env = d.env
            rc.menu = false
            rc.status = { text: `Read ${Object.keys(rc.dash[rc.env]).length} key(s) from '${rc.env}' at ${time()}.`, tone: 'muted' }
        }
        else if (d.act === 'refresh') {
            rc.status = { text: `Read ${Object.keys(rc.dash[rc.env]).length} key(s) from '${rc.env}' at ${time()}.`, tone: 'muted' }
            toast(`Read the '${rc.env}' Dashboard`)
        }
        else if (d.act === 'push-all') {
            const keys = toPush()
            keys.forEach(push)
            rc.status = { text: `Pushed ${keys.length} key(s) to '${rc.env}'.`, tone: 'muted' }
            toast(`Pushed ${keys.length} ${keys.length === 1 ? 'key' : 'keys'}`)
        }
        else if (d.push) {
            push(find(d.push))
            rc.status = { text: `Pushed '${d.push}' to '${rc.env}'.`, tone: 'muted' }
        }
        else if (d.pull) {
            const k = find(d.pull)
            const value = rc.dash[rc.env][k.key]
            if (rc.assets[k.key]) {
                rc.assets[k.key].value = value
                rc.status = { text: `Pulled '${k.key}' into '${rc.assets[k.key].name}'.`, tone: 'muted' }
            } else {
                rc.assets[k.key] = { name: keyName(k.key), value }
                rc.status = { text: `Created '${keyName(k.key)}' for '${k.key}' from the Dashboard.`, tone: 'muted' }
            }
        }
        else if (d.delete) {
            delete rc.dash[rc.env][d.delete]
            rc.status = { text: `Deleted '${d.delete}' from '${rc.env}'.`, tone: 'muted' }
        }
        else if (d.select) return toast(`Selected '${rc.assets[d.select].name}'`)
        else if (d.ping) return toast(`Pinged '${rc.assets[d.ping].name}' in the Project window`)
        renderDashboard()
    })

    document.addEventListener('click', e => {
        if (rc.menu && !e.target.closest('.d-env')) { rc.menu = false; renderDashboard() }
    })

    mount.querySelector('.demo-reset').addEventListener('click', () => {
        resetValidation()
        resetEvents()
        resetSetup()
        resetDashboard()
        renderValidation()
        renderEvents()
        renderSetup()
        renderDashboard()
        toast('The demo was reset')
    })

    resetValidation()
    resetEvents()
    resetSetup()
    resetDashboard()
    renderValidation()
    renderEvents()
    renderSetup()
    renderDashboard()
})()

/* =========================
   3. THE CODE SWITCH
========================= */

// The "Multiplayer without writing multiplayer" window flips between the single-player and the multiplayer call. Its rows
// stay the dashboard's content; this only changes how they are shown.
;(() => {
    const win = document.querySelector('#forge .code-window')
    if (!win) return
    const rows = [...win.querySelectorAll('.code-row')]
    if (!rows.length) return

    const bar = win.querySelector('.code-window-bar')
    bar.insertAdjacentHTML('beforeend', `
        <div class="code-switch" role="radiogroup" aria-label="Show the call for">
            <button type="button" role="radio" data-mode="single" aria-checked="true">Single player</button>
            <button type="button" role="radio" data-mode="multi" aria-checked="false">Multiplayer</button>
        </div>`)

    // The call that changes is highlighted. data-mark (edited in the dashboard) names the text to highlight,
    // and an empty one highlights nothing; without it, the method and the Rpc that replaces it are found
    const highlight = (code, guess) => {
        const text = code.textContent
        const mark = code.hasAttribute('data-mark') ? code.dataset.mark : (text.match(guess) || [])[1] || ''
        const at = mark ? text.indexOf(mark) : -1
        // On a narrow screen long calls wrap after a dot or an opening bracket, not in the middle of a name
        const part = value => {
            const span = document.createElement('span')
            span.textContent = value
            return span.innerHTML.replace(/([.(])/g, '$1<wbr>')
        }
        code.innerHTML = at < 0 ? part(text) : `${part(text.slice(0, at))}<mark>${part(mark)}</mark>${part(text.slice(at + mark.length))}`
    }
    rows.forEach(row => {
        const [single, multi] = row.querySelectorAll('code')
        if (!single || !multi) return
        highlight(multi, /(\w+Rpc)(?=\()/)
        highlight(single, /\.(\w+)(?=\()/)
    })

    win.classList.add('is-live')
    const buttons = [...bar.querySelectorAll('.code-switch button')]
    let mode = 'single'
    let auto = null

    function show(next) {
        mode = next
        win.dataset.mode = mode
        buttons.forEach(b => b.setAttribute('aria-checked', String(b.dataset.mode === mode)))
    }

    function stopAuto() {
        clearInterval(auto)
        auto = null
    }

    buttons.forEach(b => b.addEventListener('click', () => { stopAuto(); show(b.dataset.mode) }))
    show('single')

    // It flips by itself while on screen, until it is clicked
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && auto === null && !win.dataset.touched) auto = setInterval(() => show(mode === 'single' ? 'multi' : 'single'), 2600)
            else if (!entries[0].isIntersecting) stopAuto()
        }, { threshold: 0.4 }).observe(win)
        win.addEventListener('pointerdown', () => { win.dataset.touched = '1'; stopAuto() })
    }
})()
