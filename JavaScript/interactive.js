/* =========================================================
   INTERACTIVE CONTENT
   Makes the page's own content respond: filter and search the
   projects, preview them on hover, jump from a skill to the
   projects that use it, and more. Everything is read from the
   markup at load, so it keeps working as the dashboard edits
   index.html. Styles live in CSS/interactive.css.
   Loaded after script.js (which builds the tags, the
   See More collapsing and the project popup).
========================================================= */

;(() => {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches
    const clamp = (v, min, max) => Math.min(Math.max(v, min), max)
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

    /* =========================
       PROJECT DATA
    ========================= */

    const listOf = value => (value || '').split(',').map(item => item.trim().toLowerCase()).filter(Boolean)

    const projectsSection = document.getElementById('projects')
    const categories = [...document.querySelectorAll('.project-category')]

    const projects = [...document.querySelectorAll('.project')].map(card => {
        const btn = card.querySelector('.see-more')
        const title = card.querySelector('h4, h3')?.textContent.trim() || ''
        const tags = [...card.querySelectorAll('.tag')].map(tag => tag.textContent.trim())
        const data = btn?.dataset || {}
        const text = [title, data.title, tags.join(', '), data.summary, data.features].filter(Boolean).join('\n')
        const category = card.closest('.project-category')
        const heading = category?.querySelector('.category-title')
        const categoryName = heading
            ? [...heading.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim()
            : ''
        return {
            card,
            btn,
            title,
            tags,
            text,
            lower: text.toLowerCase(),
            category,
            categoryName,
            cover: card.querySelector('.project-thumb img')?.getAttribute('src') || '',
            // Set by hand in the dashboard: the skills this project uses and the search-bar filters it belongs to
            skills: listOf(btn?.dataset.skills),
            filters: listOf(btn?.dataset.filters)
        }
    })

    const openProject = project => project.btn?.click()

    /* =========================
       PROJECT FILTERS + SEARCH
    ========================= */

    const filter = { chip: null, query: '', only: null, onlyLabel: '' }
    let applyFilter = () => {}

    function projectFilters() {
        if (!projectsSection || !projects.length || !categories.length) return

        // The filters and which projects belong to each are chosen in the dashboard
        const chips = listOf(document.querySelector('.project-filters')?.dataset.filters)
            .map((key, i) => ({
                key,
                label: document.querySelector('.project-filters').dataset.filters.split(',').map(t => t.trim()).filter(Boolean)[i],
                count: projects.filter(p => p.filters.includes(key)).length
            }))

        const toolbar = document.createElement('div')
        toolbar.className = 'project-toolbar'
        toolbar.innerHTML = `
            <label class="project-search">
                <i class="ri-search-line" aria-hidden="true"></i>
                <span class="sr-only">Search projects</span>
                <input type="search" placeholder="Search projects, tech or features" data-short="Search projects" autocomplete="off" spellcheck="false">
                <kbd aria-hidden="true">/</kbd>
            </label>
            <div class="project-chips" role="group" aria-label="Filter projects"></div>
            <p class="project-results" aria-live="polite"></p>`
        categories[0].before(toolbar)

        const input = toolbar.querySelector('input')
        const chipBox = toolbar.querySelector('.project-chips')
        const results = toolbar.querySelector('.project-results')

        const makeChip = (label, count, value) => {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'filter-chip'
            button.setAttribute('aria-pressed', 'false')
            button.textContent = label
            if (count) {
                const badge = document.createElement('span')
                badge.textContent = count
                button.append(badge)
            }
            button.addEventListener('click', () => {
                filter.chip = filter.chip === value ? null : value
                filter.only = null
                applyFilter()
            })
            chipBox.append(button)
            return { button, value }
        }

        const chipButtons = [makeChip('All', projects.length, null), ...chips.map(chip => makeChip(chip.label, chip.count, chip))]

        // A pill for "projects using <skill>", set from the Skills section
        const onlyPill = document.createElement('button')
        onlyPill.type = 'button'
        onlyPill.className = 'filter-chip only-pill'
        onlyPill.hidden = true
        onlyPill.addEventListener('click', () => {
            filter.only = null
            applyFilter()
        })
        chipBox.append(onlyPill)

        const empty = document.createElement('div')
        empty.className = 'project-empty'
        empty.hidden = true
        empty.innerHTML = `
            <i class="ri-ghost-smile-line" aria-hidden="true"></i>
            <p>No projects match <strong></strong></p>
            <button type="button" class="btn btn-outline">Clear filters</button>`
        categories[categories.length - 1].after(empty)
        empty.querySelector('button').addEventListener('click', () => {
            clearFilters()
            input.focus()
        })

        const originalCounts = new Map(categories.map(cat => [cat, cat.querySelector('.category-count')?.textContent || '']))

        function clearFilters() {
            filter.chip = null
            filter.query = ''
            filter.only = null
            input.value = ''
            applyFilter()
        }

        applyFilter = () => {
            const tokens = filter.query.toLowerCase().split(/\s+/).filter(Boolean)
            const active = Boolean(filter.chip || tokens.length || filter.only)
            projectsSection.classList.toggle('is-filtering', active)

            let shown = 0
            let order = 0
            projects.forEach(p => {
                const match = (!filter.chip || p.filters.includes(filter.chip.key))
                    && (!filter.only || filter.only.has(p))
                    && tokens.every(token => p.lower.includes(token))
                const hidden = active && !match
                const wasHidden = p.card.classList.contains('filtered-out')
                p.card.classList.toggle('filtered-out', hidden)
                if (!hidden) shown++

                // Cards that come into view slide in one after another
                if (!hidden && (wasHidden || active) && !reduceMotion && p.card.classList.contains('show')) {
                    p.card.animate(
                        [{ opacity: 0, transform: 'translateY(1.6rem) scale(0.97)' }, { opacity: 1, transform: 'none' }],
                        { duration: 450, delay: order++ * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
                    )
                }
            })

            categories.forEach(cat => {
                const visible = projects.filter(p => p.category === cat && !p.card.classList.contains('filtered-out')).length
                cat.classList.toggle('filtered-out', active && !visible)
                const count = cat.querySelector('.category-count')
                if (count) count.textContent = active ? visible : originalCounts.get(cat)
            })

            chipButtons.forEach(({ button, value }) => {
                const pressed = value === null ? !filter.chip && !filter.only : filter.chip === value
                button.setAttribute('aria-pressed', String(pressed))
            })

            onlyPill.hidden = !filter.only
            // With no filters set up in the dashboard, the chip row only appears for a "Using <skill>" filter
            chipBox.hidden = !chips.length && !filter.only
            if (filter.only) {
                onlyPill.innerHTML = '<i class="ri-links-line" aria-hidden="true"></i>'
                onlyPill.append(`Using ${filter.onlyLabel}`)
                onlyPill.insertAdjacentHTML('beforeend', '<i class="ri-close-line" aria-hidden="true"></i>')
                onlyPill.setAttribute('aria-label', `Showing projects using ${filter.onlyLabel}. Remove this filter`)
            }

            results.textContent = active
                ? `Showing ${shown} of ${plural(projects.length, 'project')}`
                : plural(projects.length, 'project')

            empty.hidden = !(active && shown === 0)
            if (!empty.hidden) {
                empty.querySelector('strong').textContent = filter.query
                    ? `“${filter.query}”`
                    : filter.only ? filter.onlyLabel : filter.chip?.label || 'these filters'
            }
        }

        let typing = null
        input.addEventListener('input', () => {
            clearTimeout(typing)
            typing = setTimeout(() => {
                filter.query = input.value.trim()
                applyFilter()
            }, 120)
        })
        input.addEventListener('keydown', e => {
            if (e.key === 'Escape' && input.value) {
                e.stopPropagation()
                clearFilters()
            }
        })

        // "/" jumps to the search box from anywhere on the page, like on GitHub
        document.addEventListener('keydown', e => {
            if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
            if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
            if (document.body.classList.contains('no-scroll')) return
            e.preventDefault()
            toolbar.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
            input.focus({ preventScroll: true })
        })

        applyFilter()
    }

    function showProjectsUsing(label, matches) {
        filter.chip = null
        filter.query = ''
        filter.only = new Set(matches)
        filter.onlyLabel = label
        const input = document.querySelector('.project-search input')
        if (input) input.value = ''
        applyFilter()
        const toolbar = document.querySelector('.project-toolbar')
        if (toolbar) {
            const header = document.querySelector('.header')?.offsetHeight || 0
            scrollTo({ top: toolbar.getBoundingClientRect().top + scrollY - header - 24, behavior: reduceMotion ? 'auto' : 'smooth' })
        }
    }

    /* =========================
       PROJECT HOVER PREVIEWS
    ========================= */

    function projectPreviews() {
        // Autoplaying video is for mouse users who asked for motion; touch visitors keep their data
        if (!finePointer || reduceMotion) return

        projects.forEach(p => {
            const thumb = p.card.querySelector('.project-thumb')
            if (!thumb || !p.btn) return

            const video = (p.btn.dataset.video || '').trim()
            const isGif = /\.gif(\?|$)/i.test(video)
            const images = (p.btn.dataset.images || '').split(',').map(src => src.trim()).filter(Boolean)
            if (!video && images.length < 2) return

            p.card.classList.add('has-preview')

            const badge = document.createElement('span')
            badge.className = 'preview-badge'
            badge.setAttribute('aria-hidden', 'true')
            badge.innerHTML = video
                ? '<i class="ri-play-fill"></i>Preview'
                : `<i class="ri-gallery-line"></i>${images.length} shots`
            const bar = document.createElement('span')
            bar.className = 'preview-bar'
            bar.setAttribute('aria-hidden', 'true')
            const fill = document.createElement('span')
            bar.append(fill)
            thumb.append(badge, bar)

            let startTimer = null
            let slideTimer = null
            let media = null
            let layers = null
            let slide = 0

            function playVideo() {
                if (!media) {
                    media = document.createElement('video')
                    media.className = 'thumb-preview'
                    media.muted = true
                    media.loop = true
                    media.playsInline = true
                    media.preload = 'auto'
                    media.setAttribute('aria-hidden', 'true')
                    media.src = video
                    media.addEventListener('playing', () => media.classList.add('visible'))
                    media.addEventListener('timeupdate', () => {
                        if (media.duration) fill.style.transform = `scaleX(${media.currentTime / media.duration})`
                    })
                    thumb.insertBefore(media, badge)
                }
                media.play().catch(() => {})
                if (!media.paused && media.readyState > 2) media.classList.add('visible')
            }

            function showLayer(src) {
                if (!layers) {
                    layers = [0, 1].map(() => {
                        const img = document.createElement('img')
                        img.className = 'thumb-preview'
                        img.alt = ''
                        img.decoding = 'async'
                        img.setAttribute('aria-hidden', 'true')
                        thumb.insertBefore(img, badge)
                        return img
                    })
                }
                const [front, back] = layers
                back.onload = () => {
                    if (!p.card.classList.contains('previewing')) return
                    back.classList.add('visible')
                    front.classList.remove('visible')
                    layers.reverse()
                }
                back.src = src
            }

            function nextSlide() {
                slide = (slide + 1) % images.length
                showLayer(images[slide])
                fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1400, easing: 'linear' })
            }

            function start() {
                p.card.classList.add('previewing')
                if (video && !isGif) {
                    playVideo()
                } else if (isGif) {
                    showLayer(video)
                } else {
                    nextSlide()
                    slideTimer = setInterval(nextSlide, 1400)
                }
            }

            function stop() {
                clearTimeout(startTimer)
                clearInterval(slideTimer)
                p.card.classList.remove('previewing')
                media?.classList.remove('visible')
                layers?.forEach(layer => layer.classList.remove('visible'))
                if (media) {
                    setTimeout(() => {
                        if (!p.card.classList.contains('previewing')) media.pause()
                    }, 350)
                }
            }

            p.card.addEventListener('pointerenter', () => {
                clearTimeout(startTimer)
                startTimer = setTimeout(start, 220)
            })
            p.card.addEventListener('pointerleave', stop)

            // Opening the popup takes over; stop the card's preview so two videos never play
            p.card.addEventListener('click', stop)
        })
    }

    /* =========================
       PROJECT POPUP: ZOOMABLE SCREENS, CLICKABLE TAGS
    ========================= */

    function projectPopup() {
        const modal = document.getElementById('projectModal')
        const stage = document.getElementById('mediaContainer')
        const fsContent = document.getElementById('fsContent')
        const tagsEl = document.getElementById('modalTags')
        const features = document.getElementById('modalFeatures')
        if (!modal) return

        // In the popup, a screenshot leans toward the cursor so you can look around it
        if (stage && finePointer && !reduceMotion) {
            stage.addEventListener('pointermove', e => {
                const img = e.target.closest('img.media-item')
                if (!img) return
                const rect = img.getBoundingClientRect()
                img.style.transformOrigin = `${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`
                img.classList.add('is-peeking')
            })
            stage.addEventListener('pointerout', e => {
                const img = e.target.closest?.('img.media-item')
                if (img && !img.contains(e.relatedTarget)) img.classList.remove('is-peeking')
            })
        }

        // Full screen: click to zoom in where you clicked, move to pan, scroll to zoom further
        if (fsContent) {
            const state = new WeakMap()

            const apply = (img, zoom, x, y) => {
                state.set(img, { zoom, x, y })
                img.style.transformOrigin = `${x}% ${y}%`
                img.style.transform = zoom > 1 ? `scale(${zoom})` : ''
                img.classList.toggle('is-zoomed', zoom > 1)
            }
            const pointOf = (img, e) => {
                // getBoundingClientRect includes the zoom, so measure the unzoomed picture from its layout box
                const parent = img.offsetParent || document.body
                const base = parent.getBoundingClientRect()
                const left = base.left + parent.clientLeft + img.offsetLeft
                const top = base.top + parent.clientTop + img.offsetTop
                return {
                    x: clamp(((e.clientX - left) / img.offsetWidth) * 100, 0, 100),
                    y: clamp(((e.clientY - top) / img.offsetHeight) * 100, 0, 100)
                }
            }

            fsContent.addEventListener('click', e => {
                const img = e.target.closest('img')
                if (!img) return
                const current = state.get(img)?.zoom || 1
                const { x, y } = pointOf(img, e)
                apply(img, current > 1 ? 1 : 2.4, x, y)
            })
            fsContent.addEventListener('pointermove', e => {
                const img = e.target.closest('img')
                const s = img && state.get(img)
                if (!s || s.zoom <= 1 || e.pointerType !== 'mouse') return
                const { x, y } = pointOf(img, e)
                apply(img, s.zoom, x, y)
            })
            fsContent.addEventListener('wheel', e => {
                const img = e.target.closest('img')
                if (!img) return
                e.preventDefault()
                const s = state.get(img) || { zoom: 1, x: 50, y: 50 }
                const zoom = clamp(s.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 1, 5)
                const { x, y } = pointOf(img, e)
                apply(img, zoom < 1.05 ? 1 : zoom, x, y)
            }, { passive: false })

            // A hint the first time a full-screen picture appears
            const hint = document.createElement('p')
            hint.className = 'fs-hint'
            hint.innerHTML = '<i class="ri-zoom-in-line" aria-hidden="true"></i>Click to zoom · scroll to zoom more · move to look around'
            fsContent.after(hint)
        }

        // Tags in the popup filter the project list
        if (tagsEl) {
            const decorate = () => tagsEl.querySelectorAll('span').forEach(tag => {
                tag.tabIndex = 0
                tag.setAttribute('role', 'button')
                tag.title = `Show every project tagged ${tag.textContent}`
            })
            new MutationObserver(decorate).observe(tagsEl, { childList: true })
            const go = tag => {
                const text = tag.textContent.trim()
                document.getElementById('closeModal')?.click()
                setTimeout(() => {
                    const input = document.querySelector('.project-search input')
                    if (!input) return
                    filter.chip = null
                    filter.only = null
                    filter.query = text
                    input.value = text
                    applyFilter()
                    const toolbar = document.querySelector('.project-toolbar')
                    const header = document.querySelector('.header')?.offsetHeight || 0
                    scrollTo({ top: toolbar.getBoundingClientRect().top + scrollY - header - 24, behavior: reduceMotion ? 'auto' : 'smooth' })
                }, 360) // after closing, which briefly holds the old scroll spot
            }
            tagsEl.addEventListener('click', e => {
                const tag = e.target.closest('span')
                if (tag) go(tag)
            })
            tagsEl.addEventListener('keydown', e => {
                const tag = e.target.closest('span')
                if (tag && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    go(tag)
                }
            })
        }

        // Features deal in one by one whenever a project opens
        if (features && !reduceMotion) {
            new MutationObserver(() => {
                ;[...features.children].forEach((li, i) => li.animate(
                    [{ opacity: 0, transform: 'translateX(-1rem)' }, { opacity: 1, transform: 'none' }],
                    { duration: 380, delay: 120 + Math.min(i, 12) * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
                ))
            }).observe(features, { childList: true })
        }

        popupDetails(modal)
    }

    /* =========================
       PROJECT POPUP: LAYOUT HELPERS
    ========================= */

    function popupDetails(modal) {
        const content = modal.querySelector('.modal-content')
        const header = modal.querySelector('.modal-header')
        const body = modal.querySelector('.modal-body')
        const columns = [modal.querySelector('.modal-gallery'), modal.querySelector('.modal-info')]
        const title = document.getElementById('modalTitle')
        if (!content || !body || !title) return

        const current = () => projects.find(p => p.title === title.textContent.trim())

        /* Each project tints the popup with its own colour, taken from its cover image */
        const accents = new Map()

        function accentOf(src) {
            if (accents.has(src)) return Promise.resolve(accents.get(src))
            return new Promise(resolve => {
                const img = new Image()
                img.onload = () => {
                    let color = null
                    try {
                        const size = 32
                        const canvas = document.createElement('canvas')
                        canvas.width = canvas.height = size
                        const ctx = canvas.getContext('2d', { willReadFrequently: true })
                        ctx.drawImage(img, 0, 0, size, size)
                        const data = ctx.getImageData(0, 0, size, size).data
                        // Average the pixels, weighting vivid ones most, so the colour isn't a muddy grey
                        let r = 0, g = 0, b = 0, total = 0
                        for (let i = 0; i < data.length; i += 4) {
                            const max = Math.max(data[i], data[i + 1], data[i + 2])
                            const min = Math.min(data[i], data[i + 1], data[i + 2])
                            const weight = (max ? (max - min) / max : 0) ** 2 * (max / 255) + 0.002
                            r += data[i] * weight
                            g += data[i + 1] * weight
                            b += data[i + 2] * weight
                            total += weight
                        }
                        r /= total; g /= total; b /= total
                        // Keep the hue, but make it bright and saturated enough to read as an accent
                        const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255
                        let h = 0
                        if (max !== min) {
                            const d = max - min
                            if (max === r / 255) h = ((g - b) / 255 / d) % 6
                            else if (max === g / 255) h = (b - r) / 255 / d + 2
                            else h = (r - g) / 255 / d + 4
                            h = Math.round(h * 60 + 360) % 360
                            color = `hsl(${h} 85% 62%)`
                        }
                    } catch {
                        // An image the browser won't let us read (e.g. opened from file://) keeps the default colour
                    }
                    accents.set(src, color)
                    resolve(color)
                }
                img.onerror = () => resolve(null)
                img.src = src
            })
        }

        async function updateTheme() {
            const project = current()
            const cover = project?.cover
            // An absolute URL: a relative url() in a custom property resolves against the stylesheet's folder
            content.style.setProperty('--cover', cover ? `url("${new URL(cover, location.href).href}")` : 'none')
            const color = cover ? await accentOf(cover) : null
            if (current() !== project) return
            if (color) content.style.setProperty('--pc', color)
            else content.style.removeProperty('--pc')
        }

        /* Copy a direct link to this project (index.html#project=…) */
        const copyBtn = document.createElement('button')
        copyBtn.type = 'button'
        copyBtn.className = 'modal-icon-btn copy-link'
        copyBtn.title = 'Copy link to this project'
        copyBtn.setAttribute('aria-label', 'Copy link to this project')
        copyBtn.innerHTML = '<i class="ri-link" aria-hidden="true"></i>'
        modal.querySelector('.modal-actions')?.prepend(copyBtn)
        let copyTimer = null
        copyBtn.addEventListener('click', async () => {
            const slug = current()?.btn?.dataset.slug
            if (!slug) return
            const url = `${location.origin}${location.pathname}#project=${slug}`
            try {
                await navigator.clipboard.writeText(url)
            } catch {
                return
            }
            copyBtn.classList.add('is-done')
            copyBtn.innerHTML = '<i class="ri-check-line" aria-hidden="true"></i>'
            copyBtn.setAttribute('aria-label', 'Link copied')
            clearTimeout(copyTimer)
            copyTimer = setTimeout(() => {
                copyBtn.classList.remove('is-done')
                copyBtn.innerHTML = '<i class="ri-link" aria-hidden="true"></i>'
                copyBtn.setAttribute('aria-label', 'Copy link to this project')
            }, 1800)
        })

        /* Reading progress under the header, and a slimmer header once you scroll */
        const progress = document.createElement('span')
        progress.className = 'modal-progress'
        progress.setAttribute('aria-hidden', 'true')
        header?.append(progress)

        body.addEventListener('scroll', () => {
            const max = body.scrollHeight - body.clientHeight
            progress.style.transform = `scaleX(${max > 0 ? body.scrollTop / max : 0})`
            content.classList.toggle('is-compact', body.scrollTop > 30)
        }, { passive: true })

        /* Previous / next buttons show the neighbouring project's cover */
        const steps = [...modal.querySelectorAll('.project-step')]
        steps.forEach(step => {
            const img = document.createElement('img')
            img.className = 'step-thumb'
            img.alt = ''
            img.loading = 'lazy'
            step.querySelector('span')?.before(img)
            step.thumb = img
        })
        let direction = 0
        steps.forEach(step => step.addEventListener('click', () => { direction = step.classList.contains('next') ? 1 : -1 }))

        function updateSteps() {
            steps.forEach(step => {
                const name = step.querySelector('strong')?.textContent.trim()
                const project = projects.find(p => p.title === name)
                if (project?.cover) step.thumb.src = project.cover
                step.thumb.hidden = !project?.cover
            })
        }

        /* Every time a project opens (or the popup moves to another one) */
        let wasOpen = false
        const refresh = () => {
            const open = modal.classList.contains('active')
            // Runs after script.js has filled in the rest of the popup (a timer, so it also runs in a background tab)
            setTimeout(() => {
                updateSteps()
                updateTheme()
                progress.style.transform = 'scaleX(0)'
                content.classList.remove('is-compact')

                // Moving between projects slides the new one in from the side you went
                if (wasOpen && open && direction && !reduceMotion) {
                    columns.forEach(el => el?.animate(
                        [{ opacity: 0, transform: `translateX(${direction * 2.4}rem)` }, { opacity: 1, transform: 'none' }],
                        { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
                    ))
                }
                direction = 0
                wasOpen = open
            })
        }
        new MutationObserver(refresh).observe(title, { childList: true, characterData: true, subtree: true })
        // A #project= link opens the popup before this script runs, so catch up once
        if (modal.classList.contains('active')) refresh()

        new MutationObserver(() => {
            if (!modal.classList.contains('active')) wasOpen = false
        }).observe(modal, { attributes: true, attributeFilter: ['class'] })
    }

    /* =========================
       SKILLS → PROJECTS
    ========================= */

    function skillLinks() {
        const chips = [...document.querySelectorAll('#skills .skill')]
        if (!chips.length || !projects.length) return

        let popover = null
        let owner = null

        function close(returnFocus) {
            if (!popover) return
            popover.remove()
            popover = null
            owner?.setAttribute('aria-expanded', 'false')
            owner?.classList.remove('is-open')
            if (returnFocus) owner?.focus()
            owner = null
        }

        function place(chip) {
            const rect = chip.getBoundingClientRect()
            const width = popover.offsetWidth
            const height = popover.offsetHeight
            const left = clamp(rect.left + rect.width / 2 - width / 2, 12, innerWidth - width - 12)
            const below = rect.bottom + 10 + height < innerHeight || rect.top < height + 20
            popover.style.left = `${left + scrollX}px`
            popover.style.top = `${(below ? rect.bottom + 10 : rect.top - height - 10) + scrollY}px`
            popover.style.setProperty('--arrow', `${rect.left + rect.width / 2 - left}px`)
            popover.classList.toggle('above', !below)
        }

        function open(chip, name, matches) {
            close()
            owner = chip
            chip.setAttribute('aria-expanded', 'true')
            chip.classList.add('is-open')

            popover = document.createElement('div')
            popover.className = 'skill-popover'
            popover.setAttribute('role', 'dialog')
            popover.setAttribute('aria-label', `Projects using ${name}`)
            popover.innerHTML = `
                <p class="skill-popover-title"><i class="ri-links-line" aria-hidden="true"></i><span></span></p>
                <ul></ul>
                <button type="button" class="skill-popover-all">Show them in Projects <i class="ri-arrow-right-line" aria-hidden="true"></i></button>`
            popover.querySelector('.skill-popover-title span').textContent = `${name} · used in ${plural(matches.length, 'project')}`

            const list = popover.querySelector('ul')
            matches.forEach(p => {
                const li = document.createElement('li')
                const button = document.createElement('button')
                button.type = 'button'
                button.className = 'skill-project'
                if (p.cover) {
                    const img = document.createElement('img')
                    img.src = p.cover
                    img.alt = ''
                    img.loading = 'lazy'
                    button.append(img)
                }
                const label = document.createElement('span')
                const strong = document.createElement('strong')
                strong.textContent = p.title
                const small = document.createElement('small')
                small.textContent = p.categoryName ? `${p.categoryName} project` : 'Project'
                label.append(strong, small)
                button.append(label)
                button.insertAdjacentHTML('beforeend', '<i class="ri-arrow-right-up-line" aria-hidden="true"></i>')
                button.addEventListener('click', () => {
                    close()
                    openProject(p)
                })
                li.append(button)
                list.append(li)
            })

            popover.querySelector('.skill-popover-all').addEventListener('click', () => {
                close()
                showProjectsUsing(name, matches)
            })

            popover.addEventListener('keydown', e => {
                if (e.key === 'Escape') {
                    e.stopPropagation()
                    close(true)
                }
            })

            document.body.append(popover)
            place(chip)
            popover.querySelector('button')?.focus({ preventScroll: true })
        }

        chips.forEach(chip => {
            const name = chip.textContent.trim()
            const key = name.toLowerCase()
            const matches = projects.filter(p => p.skills.includes(key))
            if (!matches.length) return

            chip.classList.add('has-projects')
            chip.tabIndex = 0
            chip.setAttribute('role', 'button')
            chip.setAttribute('aria-haspopup', 'dialog')
            chip.setAttribute('aria-expanded', 'false')
            chip.setAttribute('aria-label', `${name}, used in ${plural(matches.length, 'project')}`)
            chip.title = `Used in ${plural(matches.length, 'project')}`

            const count = document.createElement('span')
            count.className = 'skill-count'
            count.setAttribute('aria-hidden', 'true')
            count.textContent = matches.length
            chip.append(count)

            const toggle = () => (owner === chip ? close() : open(chip, name, matches))
            chip.addEventListener('click', toggle)
            chip.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggle()
                }
            })
        })

        // A small hint under the heading so visitors know the chips do something
        const grid = document.querySelector('#skills .skills-grid')
        if (grid && document.querySelector('#skills .skill.has-projects')) {
            const hint = document.createElement('p')
            hint.className = 'skills-hint'
            hint.innerHTML = '<i class="ri-cursor-line" aria-hidden="true"></i>Highlighted skills show the projects that use them'
            grid.before(hint)
        }

        document.addEventListener('pointerdown', e => {
            if (popover && !popover.contains(e.target) && !owner?.contains(e.target)) close()
        })
        addEventListener('resize', () => close())
    }

    /* =========================
       SKILLS: COUNTS + SEARCH
    ========================= */

    function skillsPanel() {
        const section = document.getElementById('skills')
        const grid = section?.querySelector('.skills-grid')
        if (!grid) return

        const nameOf = chip => (chip.firstChild?.textContent || chip.textContent).trim()
        // Each group gets its own accent colour, like character classes in a game menu: the one picked in the
        // dashboard (data-color), or else one from this palette by position (the dashboard's presets, same order)
        const COLORS = ['#38bdf8', '#a879ff', '#2f8cff', '#ff8a30', '#34c77b', '#f472b6', '#f2c14e', '#22d3ee']
        const colorOf = (group, i) => (/^#[0-9a-f]{3,8}$/i.test(group.dataset.color || '') ? group.dataset.color : COLORS[i % COLORS.length])
        const cards = [...grid.querySelectorAll('.skill-group')]

        const groups = cards.map((group, i) => {
            const chips = [...group.querySelectorAll('.skill')]
            group.style.setProperty('--g', colorOf(group, i))

            // A level-style count beside the name
            const count = document.createElement('span')
            count.className = 'group-count'
            count.setAttribute('aria-hidden', 'true')
            count.innerHTML = `${chips.length}<small>${chips.length === 1 ? 'SKILL' : 'SKILLS'}</small>`
            group.querySelector('h3')?.append(count)

            return { group, chips: chips.map(chip => ({ chip, text: nameOf(chip).toLowerCase() })) }
        })
        const total = groups.reduce((n, g) => n + g.chips.length, 0)
        if (total < 8) return

        const search = document.createElement('label')
        search.className = 'skills-search'
        search.innerHTML = `
            <i class="ri-search-line" aria-hidden="true"></i>
            <span class="sr-only">Find a skill</span>
            <input type="search" placeholder="Find a skill, e.g. Netcode, VR, Addressables" data-short="Find a skill" autocomplete="off" spellcheck="false">
            <small aria-live="polite"></small>`
        grid.before(search)
        const input = search.querySelector('input')
        const status = search.querySelector('small')
        status.textContent = `${total} skills`

        function run() {
            const query = input.value.trim().toLowerCase()
            section.classList.toggle('is-searching', Boolean(query))
            let matches = 0
            groups.forEach(({ group, chips }) => {
                let inGroup = 0
                chips.forEach(({ chip, text }) => {
                    const hit = Boolean(query) && text.includes(query)
                    chip.classList.toggle('is-match', hit)
                    if (hit) inGroup++
                })
                group.classList.toggle('no-match', Boolean(query) && !inGroup)
                matches += inGroup
            })
            status.textContent = query ? (matches ? `${matches} ${matches === 1 ? 'match' : 'matches'}` : 'No matches') : `${total} skills`
        }

        input.addEventListener('input', run)
        input.addEventListener('keydown', e => {
            if (e.key === 'Escape' && input.value) {
                input.value = ''
                run()
            }
        })
    }

    /* =========================
       ABOUT
    ========================= */

    function aboutText() {
        // "FORGE" in the about text links to its section
        const paragraph = document.querySelector('.about-content p')
        const forge = document.getElementById('forge')
        if (paragraph && forge) {
            const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT)
            while (walker.nextNode()) {
                const node = walker.currentNode
                const index = node.textContent.search(/\bFORGE\b/)
                if (index < 0) continue
                const word = node.splitText(index)
                word.splitText(5)
                const link = document.createElement('a')
                link.href = '#forge'
                link.className = 'kw-link'
                link.textContent = 'FORGE'
                word.replaceWith(link)
                break
            }
        }

        // Each stat jumps to the section that backs it up
        const targets = [
            [/year|experience/i, '#experience'],
            [/project/i, '#projects'],
            [/engine|skill/i, '#skills']
        ]
        // data-target (set in the dashboard) names the section; an empty one links nowhere. Without it, the label decides.
        document.querySelectorAll('.about-stats li').forEach(li => {
            const label = li.querySelector('span')?.textContent || ''
            const target = li.hasAttribute('data-target') ? li.dataset.target : targets.find(([test]) => test.test(label))?.[1]
            if (!target || !target.startsWith('#') || !document.querySelector(target)) return
            li.classList.add('stat-link')
            li.tabIndex = 0
            li.setAttribute('role', 'link')
            li.setAttribute('aria-label', `${li.querySelector('strong')?.textContent.trim() || ''} ${label.trim()}, go to ${target.slice(1)}`)
            const go = () => document.querySelector(target).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
            li.addEventListener('click', go)
            li.addEventListener('keydown', e => {
                if (e.key === 'Enter') go()
            })
        })
    }

    /* =========================
       TIMELINE: LIVE DURATIONS
    ========================= */

    const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

    function parseMonth(text) {
        const match = text.match(/([A-Za-z]+)\s+(\d{4})/)
        if (!match) return null
        const month = MONTHS.indexOf(match[1].slice(0, 3).toLowerCase())
        return month < 0 ? null : { year: Number(match[2]), month }
    }

    function formatSpan(months) {
        const years = Math.floor(months / 12)
        const rest = months % 12
        return [years && `${years} yr${years > 1 ? 's' : ''}`, rest && `${rest} mo${rest > 1 ? 's' : ''}`].filter(Boolean).join(' ') || '1 mo'
    }

    function durations() {
        const now = new Date()
        document.querySelectorAll('.timeline .card').forEach(card => {
            const text = card.querySelector('p')?.textContent || ''
            // <br> leaves no space in textContent ("SciencesSeptember 2021"), so look for month names directly
            const month = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+\\d{4}'
            const range = text.match(new RegExp(`(${month})\\s*[-–—]\\s*(present|now|current|${month})`, 'i'))
            if (!range) return
            const start = parseMonth(range[1])
            const ongoing = /present|now|current/i.test(range[2])
            const end = ongoing ? { year: now.getFullYear(), month: now.getMonth() } : parseMonth(range[2])
            if (!start || !end) return
            const months = (end.year - start.year) * 12 + end.month - start.month + 1
            if (months < 1) return

            // Degrees read better in whole years ("4 years" rather than "3 yrs 10 mos")
            const inEducation = Boolean(card.closest('#education'))
            const years = Math.max(1, Math.round(months / 12))
            const label = inEducation && !ongoing ? `${years} year${years > 1 ? 's' : ''}` : formatSpan(months)

            const badge = document.createElement('span')
            badge.className = `duration${ongoing ? ' live' : ''}`
            badge.textContent = ongoing ? `Now · ${label}` : label
            badge.title = ongoing ? `${label} so far` : `${label} in total`
            card.prepend(badge)
        })
    }

    /* =========================
       CONTACT: LIVE FORM FEEDBACK
    ========================= */

    function contactForm() {
        const form = document.querySelector('.contact form')
        if (!form) return
        const fields = [...form.querySelectorAll('input, textarea')]
        const submit = form.querySelector('button[type="submit"]')
        const message = form.querySelector('textarea')

        const progress = document.createElement('div')
        progress.className = 'form-progress'
        progress.setAttribute('aria-hidden', 'true')
        progress.innerHTML = '<span></span><small></small>'
        form.prepend(progress)

        let counter = null
        if (message) {
            counter = document.createElement('p')
            counter.className = 'char-count'
            counter.setAttribute('aria-hidden', 'true')
            message.after(counter)
        }

        function update() {
            const ready = fields.filter(field => field.value.trim() && field.checkValidity()).length
            const ratio = ready / fields.length
            progress.style.setProperty('--p', ratio)
            progress.querySelector('small').textContent = ready === fields.length
                ? 'Ready to send'
                : `${ready} of ${fields.length} fields done`
            progress.classList.toggle('complete', ready === fields.length)
            submit?.classList.toggle('ready', ready === fields.length)
            fields.forEach(field => field.classList.toggle('is-valid', Boolean(field.value.trim()) && field.checkValidity()))
            if (counter) {
                const words = message.value.trim().split(/\s+/).filter(Boolean).length
                counter.textContent = message.value ? `${plural(words, 'word')} · ${plural(message.value.length, 'character')}` : ''
            }
        }

        form.addEventListener('input', update)
        form.addEventListener('reset', () => setTimeout(update))
        update()
    }

    /* =========================
       FORGE: SYSTEM EXPLORER
    ========================= */

    function forgeExplorer() {
        const explorer = document.querySelector('.forge-explorer')
        const tabList = explorer?.querySelector('.forge-tabs')
        if (!explorer || !tabList) return

        const tabs = [...tabList.querySelectorAll('[role="tab"]')]
        const panels = [...explorer.querySelectorAll('.forge-panel')]
        const tabFor = panel => tabs.find(tab => tab.getAttribute('aria-controls') === panel.id)

        // A pill slides behind the selected tab
        const pill = document.createElement('span')
        pill.className = 'forge-tab-pill'
        pill.setAttribute('aria-hidden', 'true')
        tabList.prepend(pill)
        tabList.classList.add('has-pill')
        let placed = false

        function placePill() {
            const tab = tabs.find(t => t.getAttribute('aria-selected') === 'true')
            if (!tab || !tab.offsetWidth) return
            if (!placed) pill.style.transition = 'none'
            pill.style.width = `${tab.offsetWidth}px`
            pill.style.height = `${tab.offsetHeight}px`
            pill.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`
            if (!placed) {
                pill.offsetWidth
                pill.style.transition = ''
                placed = true
            }
        }

        const tabWatcher = new MutationObserver(placePill)
        tabs.forEach(tab => tabWatcher.observe(tab, { attributes: true, attributeFilter: ['aria-selected'] }))
        addEventListener('resize', placePill)
        document.fonts?.ready.then(placePill)
        new ResizeObserver(placePill).observe(tabList)
        placePill()

        // Cards deal in one after another whenever a panel opens
        const dealIn = panel => {
            if (reduceMotion) return
            panel.querySelectorAll('.forge-card:not(.is-filtered), .forge-chips > *').forEach((card, i) => {
                card.animate(
                    [{ opacity: 0, transform: 'translateY(1.4rem) scale(0.96)' }, { opacity: 1, transform: 'none' }],
                    { duration: 420, delay: Math.min(i, 16) * 28, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
                )
            })
        }
        const panelWatcher = new MutationObserver(records => {
            records.forEach(record => {
                if (!record.target.hidden) dealIn(record.target)
            })
        })
        panels.forEach(panel => panelWatcher.observe(panel, { attributes: true, attributeFilter: ['hidden'] }))

        // Every system card, by name (the Validation panel lists features, not systems)
        const cards = [...explorer.querySelectorAll('.forge-card')].map(card => ({
            card,
            name: card.querySelector('h4')?.textContent.trim() || '',
            text: card.querySelector('p')?.textContent || '',
            panel: card.closest('.forge-panel')
        }))
        const systems = cards.filter(c => c.panel?.id !== 'forge-validation' && c.name)
        const byName = new Map(systems.map(c => [c.name, c]))

        function select(panel) {
            const tab = tabFor(panel)
            if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click()
        }

        let selectSystem = () => {}

        function jumpTo(target) {
            select(target.panel)
            selectSystem(target)
            target.card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
            target.card.classList.remove('is-pinged')
            target.card.offsetWidth
            target.card.classList.add('is-pinged')
            setTimeout(() => target.card.classList.remove('is-pinged'), 1600)
        }

        const linkButton = (target, icon) => {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'forge-link'
            button.innerHTML = `<i class="${icon}" aria-hidden="true"></i>`
            button.append(target.name)
            button.setAttribute('aria-label', `Go to ${target.name}`)
            button.addEventListener('click', e => {
                e.stopPropagation()
                jumpTo(target)
            })
            return button
        }

        // Each card lists the systems it depends on (data-links, edited in the dashboard); "used by" is the reverse
        systems.forEach(system => {
            system.uses = (system.card.dataset.links || '').split(',')
                .map(name => byName.get(name.trim()))
                .filter(target => target && target !== system)
        })
        systems.forEach(system => {
            system.usedBy = systems.filter(other => other.uses.includes(system))
        })

        // The bridge chips in the Multiplayer tab jump to the system they wrap
        explorer.querySelectorAll('.forge-bridges .forge-chips > span').forEach(chip => {
            const target = byName.get(chip.textContent.trim())
            if (!target) return
            chip.classList.add('forge-chip-link')
            chip.tabIndex = 0
            chip.setAttribute('role', 'link')
            chip.setAttribute('aria-label', `${target.name}: go to the system`)
            const go = () => jumpTo(target)
            chip.addEventListener('click', go)
            chip.addEventListener('keydown', e => {
                if (e.key === 'Enter') go()
            })
        })

        // "Depends on" lists the systems this one uses; "Used by" counts the ones that use it
        systems.forEach(system => {
            if (system.uses.length) {
                const row = document.createElement('div')
                row.className = 'forge-links'
                const label = document.createElement('small')
                label.textContent = 'Depends on'
                row.append(label)
                system.uses.forEach(target => row.append(linkButton(target, 'ri-arrow-right-down-line')))
                system.card.append(row)
            }
            if (system.usedBy.length) {
                const used = document.createElement('div')
                used.className = 'forge-used-by'
                used.innerHTML = '<i class="ri-arrow-left-up-line" aria-hidden="true"></i>'
                used.append(`Used by ${system.usedBy.length} system${system.usedBy.length === 1 ? '' : 's'}`)
                used.title = system.usedBy.map(other => other.name).join(', ')
                system.card.append(used)
            }
        })

        // Click a card to select it: what it depends on lights up blue, what depends on it violet, the rest fade.
        // Click it again, an empty spot or another system to clear or move the selection. Hover previews while nothing is selected.
        let selected = null
        let hovered = null

        function paint() {
            const active = selected || hovered
            systems.forEach(s => {
                s.card.classList.remove('is-focus', 'is-related', 'is-dependent', 'is-selected')
                s.card.setAttribute('aria-pressed', String(s === selected))
            })
            explorer.querySelectorAll('.forge-grid.has-focus').forEach(grid => grid.classList.remove('has-focus'))
            if (!active) return
            active.card.closest('.forge-grid')?.classList.add('has-focus')
            active.card.classList.add('is-focus')
            if (active === selected) active.card.classList.add('is-selected')
            active.uses.forEach(r => r.card.classList.add('is-related'))
            active.usedBy.forEach(r => r.card.classList.add('is-dependent'))
        }

        selectSystem = system => {
            selected = system
            hovered = null
            paint()
        }

        systems.forEach(system => {
            const card = system.card
            card.classList.add('forge-system')
            card.tabIndex = 0
            card.setAttribute('role', 'button')
            card.setAttribute('aria-pressed', 'false')
            card.setAttribute('aria-label', `${system.name}: select to show what it depends on and what uses it`)

            card.addEventListener('pointerenter', () => {
                if (selected) return
                hovered = system
                paint()
            })
            card.addEventListener('pointerleave', () => {
                if (hovered !== system) return
                hovered = null
                paint()
            })
            card.addEventListener('click', e => {
                if (e.target.closest('.forge-link')) return
                selectSystem(selected === system ? null : system)
            })
            card.addEventListener('keydown', e => {
                if (e.target !== card) return
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    selectSystem(selected === system ? null : system)
                }
            })
        })

        // A click anywhere that isn't a system card clears the selection, and so does Escape
        document.addEventListener('click', e => {
            if (selected && !e.target.closest('.forge-system, .forge-link')) selectSystem(null)
        })
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && selected) selectSystem(null)
        })

        // Find a system across every tab
        const search = document.createElement('label')
        search.className = 'forge-search'
        search.innerHTML = `
            <i class="ri-search-line" aria-hidden="true"></i>
            <span class="sr-only">Find a FORGE system</span>
            <input type="search" placeholder="Find a system, e.g. save, lobby, quest" data-short="Find a system" autocomplete="off" spellcheck="false">
            <small aria-live="polite"></small>`
        tabList.before(search)
        const input = search.querySelector('input')
        const status = search.querySelector('small')
        const counts = new Map(tabs.map(tab => [tab, tab.querySelector('span')?.textContent ?? null]))

        function runSearch() {
            const tokens = input.value.toLowerCase().split(/\s+/).filter(Boolean)
            explorer.classList.toggle('is-searching', tokens.length > 0)
            const perPanel = new Map(panels.map(p => [p, 0]))

            cards.forEach(c => {
                const hay = `${c.name} ${c.text}`.toLowerCase()
                const match = tokens.every(t => hay.includes(t))
                c.card.classList.toggle('is-filtered', tokens.length > 0 && !match)
                if (match) perPanel.set(c.panel, perPanel.get(c.panel) + 1)
            })

            tabs.forEach(tab => {
                const panel = panels.find(p => p.id === tab.getAttribute('aria-controls'))
                const badge = tab.querySelector('span')
                const n = perPanel.get(panel) || 0
                tab.classList.toggle('no-match', tokens.length > 0 && n === 0)
                if (badge) badge.textContent = tokens.length ? n : counts.get(tab)
            })

            if (!tokens.length) {
                status.textContent = ''
                return
            }
            const total = [...perPanel.values()].reduce((a, b) => a + b, 0)
            status.textContent = total ? `${total} ${total === 1 ? 'match' : 'matches'}` : 'No matches'
            // Stay on this tab if it has matches, otherwise move to the first one that does
            const current = panels.find(p => !p.hidden)
            if (total && !perPanel.get(current)) {
                const first = panels.find(p => perPanel.get(p))
                if (first) select(first)
            }
        }

        let timer = null
        input.addEventListener('input', () => {
            clearTimeout(timer)
            timer = setTimeout(runSearch, 100)
        })
        input.addEventListener('keydown', e => {
            if (e.key === 'Escape' && input.value) {
                input.value = ''
                runSearch()
            }
        })
    }

    /* =========================
       SEARCH HINTS ON SMALL SCREENS
    ========================= */

    // Long example hints get cut off on phones, so narrow screens show the short version
    function shortPlaceholders() {
        const inputs = [...document.querySelectorAll('input[data-short]')]
        inputs.forEach(input => { input.dataset.long = input.placeholder })
        const narrow = matchMedia('(max-width: 600px)')
        const apply = () => inputs.forEach(input => {
            input.placeholder = narrow.matches ? input.dataset.short : input.dataset.long
        })
        narrow.addEventListener('change', apply)
        apply()
    }

    /* =========================
       START
    ========================= */

    projectFilters()
    projectPreviews()
    projectPopup()
    skillLinks()
    skillsPanel()
    aboutText()
    durations()
    contactForm()
    forgeExplorer()
    shortPlaceholders()
})()
