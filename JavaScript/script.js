document.documentElement.classList.add('js')

// Projects archived from the dashboard stay in the markup but never reach the page,
// so counts, See More, popups and #project links all ignore them
document.querySelectorAll('.project[data-archived]').forEach(project => project.remove())

const root = document.documentElement
const header = document.querySelector('.header')
const menuBtn = document.querySelector('#menu-icon')
const menuIcon = menuBtn.querySelector('i')
const navbar = document.querySelector('.navbar')
const navLinks = document.querySelectorAll('.navbar a')
const themeToggle = document.querySelector('#theme-toggle')
const backToTop = document.querySelector('#backToTop')
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

/* =========================
   THEME
========================= */

const THEME_COLORS = { dark: '#070d1a', light: '#d9dfe8' }
const systemLight = matchMedia('(prefers-color-scheme: light)')

function getStoredTheme() {
    try {
        return localStorage.getItem('theme')
    } catch {
        return null
    }
}

function applyTheme(theme, animate) {
    if (animate) {
        root.classList.add('theme-transition')
        setTimeout(() => root.classList.remove('theme-transition'), 450)
    }

    root.dataset.theme = theme
    themeToggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`)
    document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
        meta.content = THEME_COLORS[theme]
    })
}

applyTheme(root.dataset.theme || (systemLight.matches ? 'light' : 'dark'), false)

themeToggle.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
    applyTheme(next, true)
    try {
        localStorage.setItem('theme', next)
    } catch {}
})

// Follow the OS setting until the visitor picks a theme themselves
systemLight.addEventListener('change', e => {
    if (!getStoredTheme()) applyTheme(e.matches ? 'light' : 'dark', true)
})

/* =========================
   MOBILE MENU
========================= */

function setMenu(open) {
    navbar.classList.toggle('active', open)
    menuIcon.className = open ? 'ri-close-line' : 'ri-menu-4-fill'
    menuBtn.setAttribute('aria-expanded', open)
    menuBtn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
}

menuBtn.addEventListener('click', () => setMenu(!navbar.classList.contains('active')))
navLinks.forEach(link => link.addEventListener('click', () => setMenu(false)))

document.addEventListener('click', e => {
    if (!header.contains(e.target)) setMenu(false)
})

document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navbar.classList.contains('active')) {
        setMenu(false)
        menuBtn.focus()
    }
})

/* =========================
   SCROLL: HEADER, ACTIVE LINK, PROGRESS
========================= */

const sections = [...navLinks]
    .map(link => document.querySelector(link.getAttribute('href')))
    .filter(Boolean)

function onScroll() {
    const scrollY = window.scrollY
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight

    header.classList.toggle('scrolled', scrollY > 20)
    header.style.setProperty('--progress', maxScroll > 0 ? Math.min(scrollY / maxScroll, 1) : 0)
    backToTop.classList.toggle('visible', scrollY > window.innerHeight * 0.8)

    const probe = scrollY + window.innerHeight * 0.35
    let current = sections[0]
    sections.forEach(section => {
        if (section.offsetTop <= probe) current = section
    })
    if (scrollY >= maxScroll - 2) {
        current = sections[sections.length - 1]
    }

    navLinks.forEach(link => {
        const active = link.getAttribute('href') === `#${current.id}`
        link.classList.toggle('active', active)
        if (active) link.setAttribute('aria-current', 'true')
        else link.removeAttribute('aria-current')
    })
}

let scrollTicking = false
window.addEventListener('scroll', () => {
    if (scrollTicking) return
    scrollTicking = true
    requestAnimationFrame(() => {
        onScroll()
        scrollTicking = false
    })
}, { passive: true })
window.addEventListener('resize', onScroll)
onScroll()

backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
})

/* =========================
   SCROLL REVEAL
========================= */

const revealTargets = document.querySelectorAll(
    '.home-content, .home-img, .section-title, .section-subtitle, .about-img, .about-content, .card, .skill-group, .forge-intro, .forge-stack, .forge-stats li, .forge-heading, .forge-lead, .forge-tabs, .forge-zero li, .code-window, .category-title, .project, .contact form'
)

// Stagger siblings that share a grid
revealTargets.forEach(el => {
    const key = el.classList[0]
    const siblings = [...el.parentElement.children].filter(c => key ? c.classList.contains(key) : c.tagName === el.tagName)
    el.style.setProperty('--delay', `${Math.min(siblings.indexOf(el), 5) * 0.08}s`)
    el.classList.add('reveal')
})

const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('show')
            revealObserver.unobserve(entry.target)
        }
    })
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })

revealTargets.forEach(el => revealObserver.observe(el))

/* =========================
   STAT COUNTERS
========================= */

// Featured projects stat always matches the number of project cards on the page
const projectCount = document.getElementById('projectCount')
if (projectCount) {
    projectCount.dataset.count = document.querySelectorAll('.project').length
    projectCount.textContent = projectCount.dataset.count
}

function countUp(el) {
    const target = Number(el.dataset.count)
    const suffix = el.dataset.suffix || ''
    const duration = 1200
    const start = performance.now()

    function frame(now) {
        const t = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - t, 3)
        el.textContent = Math.round(target * eased) + suffix
        if (t < 1) requestAnimationFrame(frame)
    }

    requestAnimationFrame(frame)
}

if (!reduceMotion) {
    const statObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                countUp(entry.target)
                statObserver.unobserve(entry.target)
            }
        })
    }, { threshold: 0.6 })

    document.querySelectorAll('[data-count]').forEach(el => statObserver.observe(el))
}

/* =========================
   CARD SPOTLIGHT
========================= */

if (canHover) {
    document.querySelectorAll('.card, .skill-group, .project, .about-content, .forge-card').forEach(el => {
        el.classList.add('spotlight')
        el.addEventListener('pointermove', e => {
            const rect = el.getBoundingClientRect()
            el.style.setProperty('--mx', `${e.clientX - rect.left}px`)
            el.style.setProperty('--my', `${e.clientY - rect.top}px`)
        })
        el.addEventListener('pointerleave', () => {
            el.style.removeProperty('--mx')
            el.style.removeProperty('--my')
        })
    })
}

/* =========================
   FORGE LAYER TABS
========================= */

const forgeTabs = [...document.querySelectorAll('.forge-tabs [role="tab"]')]
const forgeLayers = document.querySelectorAll('.forge-stack [data-tab]')

function selectForgeTab(panelId, focus, markLayer = true) {
    forgeTabs.forEach(tab => {
        const selected = tab.getAttribute('aria-controls') === panelId
        tab.setAttribute('aria-selected', selected)
        tab.tabIndex = selected ? 0 : -1
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected
        if (selected && focus) tab.focus()
    })
    forgeLayers.forEach(layer => layer.classList.toggle('active', markLayer && layer.dataset.tab === panelId))
}

forgeTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectForgeTab(tab.getAttribute('aria-controls')))
    tab.addEventListener('keydown', e => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
        if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault()
            const target = forgeTabs[e.key === 'Home' ? 0 : forgeTabs.length - 1]
            selectForgeTab(target.getAttribute('aria-controls'), true)
        } else if (step) {
            e.preventDefault()
            const target = forgeTabs[(i + step + forgeTabs.length) % forgeTabs.length]
            selectForgeTab(target.getAttribute('aria-controls'), true)
        }
    })
})

// Clicking a layer in the architecture diagram opens its tab; a layer with no tab of its own (Setup) opens nothing
forgeLayers.forEach(layer => {
    layer.addEventListener('click', () => {
        if (!forgeTabs.some(tab => tab.getAttribute('aria-controls') === layer.dataset.tab)) return
        selectForgeTab(layer.dataset.tab)
        document.querySelector('.forge-explorer').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
    })
})

// The first tab opens, but no layer in the architecture diagram starts out selected
if (forgeTabs.length) selectForgeTab(forgeTabs[0].getAttribute('aria-controls'), false, false)

/* =========================
   FORGE GALLERY
========================= */

// The markup is a plain list of figures; this turns it into a main image with a thumbnail strip
const forgeShots = document.querySelector('.forge-shots')

if (forgeShots && forgeShots.querySelector('figure')) {
    const shots = [...forgeShots.querySelectorAll('figure')].map(figure => {
        const img = figure.querySelector('img')
        const strong = figure.querySelector('figcaption strong')
        const caption = figure.querySelector('figcaption')
        const title = strong ? strong.textContent.trim() : ''
        return {
            src: img.getAttribute('src'),
            alt: img.alt,
            title,
            text: caption ? caption.textContent.trim().slice(title.length).trim() : ''
        }
    })
    let current = 0

    const iconButton = (className, icon, label) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = `shot-arrow ${className}`
        button.setAttribute('aria-label', label)
        button.innerHTML = `<i class="${icon}" aria-hidden="true"></i>`
        return button
    }

    const setCaption = (el, shot) => {
        el.replaceChildren()
        if (shot.title) {
            const strong = document.createElement('strong')
            strong.textContent = shot.title
            el.append(strong)
        }
        el.append(shot.text)
    }

    // Main image, arrows, caption and counter
    const stage = document.createElement('div')
    stage.className = 'shot-stage'
    const main = document.createElement('button')
    main.type = 'button'
    main.className = 'shot-main'
    main.setAttribute('aria-label', 'Open the image full size')
    const mainImg = document.createElement('img')
    mainImg.width = 1920
    mainImg.height = 1080
    mainImg.loading = 'lazy'
    mainImg.decoding = 'async'
    const unfade = () => mainImg.classList.remove('is-swapping')
    mainImg.addEventListener('load', unfade)
    mainImg.addEventListener('error', unfade)
    main.append(mainImg)
    const prev = iconButton('prev', 'ri-arrow-left-s-line', 'Previous image')
    const next = iconButton('next', 'ri-arrow-right-s-line', 'Next image')
    stage.append(main, prev, next)

    const bar = document.createElement('div')
    bar.className = 'shot-bar'
    const caption = document.createElement('p')
    caption.className = 'shot-caption'
    caption.setAttribute('aria-live', 'polite')
    const count = document.createElement('span')
    count.className = 'shot-count'
    bar.append(caption, count)
    forgeShots.before(stage, bar)

    // Each figure becomes a thumbnail button
    forgeShots.classList.add('is-thumbs')
    forgeShots.setAttribute('aria-label', 'FORGE images')
    const thumbs = [...forgeShots.querySelectorAll('figure')].map((figure, i) => {
        const img = figure.querySelector('img')
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'shot-thumb'
        button.setAttribute('aria-label', `Show image ${i + 1}: ${shots[i].title || shots[i].alt}`)
        img.alt = ''
        const label = document.createElement('span')
        label.textContent = shots[i].title
        button.append(img, label)
        figure.replaceWith(button)
        button.addEventListener('click', () => show(i))
        return button
    })

    // Full-size view
    const lightbox = document.createElement('dialog')
    lightbox.className = 'shot-lightbox'
    lightbox.setAttribute('aria-label', 'FORGE image')
    const lbImg = document.createElement('img')
    const lbCaption = document.createElement('p')
    const lbClose = iconButton('shot-close', 'ri-close-line', 'Close')
    const lbPrev = iconButton('prev', 'ri-arrow-left-s-line', 'Previous image')
    const lbNext = iconButton('next', 'ri-arrow-right-s-line', 'Next image')
    lightbox.append(lbImg, lbCaption, lbClose, lbPrev, lbNext)
    document.body.append(lightbox)

    function fillLightbox() {
        lbImg.src = shots[current].src
        lbImg.alt = shots[current].alt
        setCaption(lbCaption, shots[current])
    }

    function show(index) {
        current = (index + shots.length) % shots.length
        const shot = shots[current]
        if (mainImg.getAttribute('src') !== shot.src) {
            if (mainImg.getAttribute('src')) mainImg.classList.add('is-swapping')
            mainImg.src = shot.src
        }
        mainImg.alt = shot.alt
        setCaption(caption, shot)
        count.textContent = `${current + 1} / ${shots.length}`
        thumbs.forEach((thumb, i) => thumb.setAttribute('aria-current', String(i === current)))
        if (lightbox.open) fillLightbox()
    }

    prev.addEventListener('click', () => show(current - 1))
    next.addEventListener('click', () => show(current + 1))
    lbPrev.addEventListener('click', () => show(current - 1))
    lbNext.addEventListener('click', () => show(current + 1))

    main.addEventListener('click', () => {
        fillLightbox()
        lightbox.showModal()
        document.documentElement.style.overflow = 'hidden'
    })
    lbClose.addEventListener('click', () => lightbox.close())
    // Escape fires "cancel", and some browsers skip "close" after it, so close explicitly
    lightbox.addEventListener('cancel', e => {
        e.preventDefault()
        lightbox.close()
    })
    lightbox.addEventListener('close', () => {
        document.documentElement.style.overflow = ''
        main.focus()
    })
    // A click outside the image lands on the dialog itself
    lightbox.addEventListener('click', e => {
        if (e.target === lightbox) lightbox.close()
    })

    const arrowKeys = e => {
        if (e.key === 'ArrowLeft') show(current - 1)
        else if (e.key === 'ArrowRight') show(current + 1)
        else return
        e.preventDefault()
    }
    stage.addEventListener('keydown', arrowKeys)
    lightbox.addEventListener('keydown', arrowKeys)

    // Swipe on touch screens
    let touchX = null
    stage.addEventListener('touchstart', e => { touchX = e.touches[0].clientX }, { passive: true })
    stage.addEventListener('touchend', e => {
        if (touchX === null) return
        const dx = e.changedTouches[0].clientX - touchX
        touchX = null
        if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1))
    })

    show(0)
}

/* =========================
   PROJECT TAGS
========================= */

document.querySelectorAll('.project p').forEach(p => {
    const tags = p.textContent.split(',').map(t => t.trim()).filter(Boolean)
    p.textContent = ''
    tags.forEach(tag => {
        const span = document.createElement('span')
        span.className = 'tag'
        span.textContent = tag
        p.appendChild(span)
    })
})

/* =========================
   PROJECT CATEGORIES (SHOW MORE / LESS)
========================= */

const MAX_VISIBLE_PROJECTS = 3

document.querySelectorAll('.project-category').forEach(category => {
    const projects = [...category.querySelectorAll('.project')]
    const extras = projects.slice(MAX_VISIBLE_PROJECTS)
    const toggle = category.querySelector('.projects-toggle')

    category.querySelector('.category-count').textContent = projects.length

    if (!extras.length) return

    let expanded = false

    function render() {
        extras.forEach(project => project.classList.toggle('is-collapsed', !expanded))
        toggle.innerHTML = expanded
            ? `Show Less <i class="ri-arrow-up-s-line" aria-hidden="true"></i>`
            : `See More (${extras.length}) <i class="ri-arrow-down-s-line" aria-hidden="true"></i>`
        toggle.setAttribute('aria-expanded', expanded)
    }

    toggle.hidden = false
    render()

    toggle.addEventListener('click', () => {
        expanded = !expanded
        render()

        if (expanded) {
            extras[0].querySelector('.see-more').focus({ preventScroll: true })
        } else if (category.getBoundingClientRect().top < 0) {
            // Collapsing can leave the visitor below the section, so bring its heading back into view
            category.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
        }
    })
})

/* =========================
   PROJECT MODAL
========================= */

const modal = document.getElementById('projectModal')
const modalContent = modal.querySelector('.modal-content')
const modalBody = modal.querySelector('.modal-body')
const titleEl = document.getElementById('modalTitle')
const shortEl = document.getElementById('modalShort')
const categoryEl = document.getElementById('modalCategory')
const tagsEl = document.getElementById('modalTags')
const stage = document.getElementById('mediaStage')
const mediaContainer = document.getElementById('mediaContainer')
const mediaType = document.getElementById('mediaType')
const thumbs = document.getElementById('mediaThumbs')
const summaryEl = document.getElementById('modalSummary')
const featuresEl = document.getElementById('modalFeatures')
const featureCount = document.getElementById('featureCount')
const prevBtn = document.getElementById('mediaPrev')
const nextBtn = document.getElementById('mediaNext')
const expandBtn = document.getElementById('mediaExpand')
const counter = document.getElementById('mediaCounter')
const closeBtn = document.getElementById('closeModal')
const prevProjectBtn = document.getElementById('prevProject')
const nextProjectBtn = document.getElementById('nextProject')

const fullscreen = document.getElementById('fullscreenMedia')
const fsContent = document.getElementById('fsContent')
const fsCaption = document.getElementById('fsCaption')
const fsPrev = document.getElementById('fsPrev')
const fsNext = document.getElementById('fsNext')
const fsClose = document.getElementById('fsClose')
const fsCounter = document.getElementById('fsCounter')

const projectButtons = [...document.querySelectorAll('.see-more')]

let mediaList = []
let currentIndex = 0
let currentProject = -1
let lastTrigger = null
let pushedHistory = false

// Where the page was scrolled when the popup opened. Closing it goes back there, even when
// the history step back lands on an old #section link the browser would otherwise jump to.
let scrollBeforeOpen = null
let heldY = null
let restoreUntil = 0

const holdScroll = () => {
    if (heldY !== null && performance.now() < restoreUntil) window.scrollTo({ top: heldY, behavior: 'instant' })
}

function restoreScroll() {
    if (scrollBeforeOpen === null) return
    heldY = scrollBeforeOpen
    scrollBeforeOpen = null
    // The browser may jump to the #fragment a moment after the history step, so hold the spot briefly
    restoreUntil = performance.now() + 700
    holdScroll()
    requestAnimationFrame(holdScroll)
    setTimeout(holdScroll, 120)
    setTimeout(holdScroll, 300)
}

window.addEventListener('hashchange', holdScroll)

const cardTitleOf = btn => btn.closest('.project').querySelector('h4, h3').textContent.trim()

function slugify(text) {
    return text.toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

// Each project gets a stable link: index.html#project=<slug>
const usedSlugs = new Set()
projectButtons.forEach(btn => {
    let slug = slugify(cardTitleOf(btn)) || 'project'
    for (let n = 2; usedSlugs.has(slug); n++) slug = `${slugify(cardTitleOf(btn))}-${n}`
    usedSlugs.add(slug)
    btn.dataset.slug = slug
})

function setCategory(card) {
    categoryEl.innerHTML = ''
    const heading = card.closest('.project-category')?.querySelector('.category-title')
    if (!heading) return

    const name = [...heading.childNodes]
        .filter(node => node.nodeType === Node.TEXT_NODE)
        .map(node => node.textContent)
        .join('')
        .trim()
    const icon = heading.querySelector('i')
    if (icon) categoryEl.appendChild(icon.cloneNode())
    categoryEl.append(`${name} project`)
}

function openProject(index, { history: historyMode = 'push' } = {}) {
    const btn = projectButtons[index]
    if (!btn) return

    const card = btn.closest('.project')
    const wasOpen = modal.classList.contains('active')
    if (!wasOpen) {
        lastTrigger = btn
        scrollBeforeOpen = window.scrollY
    }
    currentProject = index

    // The heading is the project's full name; a shorter popup title (like "VR SR") shows beside it as a badge
    const fullTitle = cardTitleOf(btn)
    const shortTitle = (btn.dataset.title || '').trim()
    titleEl.textContent = fullTitle || shortTitle
    if (shortEl) {
        shortEl.textContent = shortTitle
        shortEl.hidden = !shortTitle || shortTitle === fullTitle
    }
    setCategory(card)

    tagsEl.innerHTML = ''
    card.querySelectorAll('.tag').forEach(tag => {
        const span = document.createElement('span')
        span.textContent = tag.textContent
        tagsEl.appendChild(span)
    })

    summaryEl.textContent = btn.dataset.summary

    const features = btn.dataset.features.split(',').map(f => f.trim()).filter(Boolean)
    featuresEl.innerHTML = ''
    features.forEach(feature => {
        const li = document.createElement('li')
        li.textContent = feature
        featuresEl.appendChild(li)
    })
    featureCount.textContent = features.length

    mediaList = []
    if (btn.dataset.video) mediaList.push({ type: 'video', src: btn.dataset.video })
    btn.dataset.images.split(',').map(src => src.trim()).filter(Boolean).forEach(src => {
        mediaList.push({ type: 'image', src })
    })

    currentIndex = 0
    stage.classList.toggle('single', mediaList.length < 2)
    renderThumbs()
    renderAll()
    updateProjectSteps()

    if (!wasOpen) {
        modal.classList.add('active')
        document.body.classList.add('no-scroll')
    }
    modalBody.scrollTop = 0
    if (!wasOpen) closeBtn.focus()

    // Embedded copies of the page (like the dashboard preview) can't change the address bar
    const hash = `#project=${btn.dataset.slug}`
    try {
        if (historyMode === 'push' && !wasOpen) {
            history.pushState({ project: btn.dataset.slug }, '', hash)
            pushedHistory = true
        } else if (historyMode !== 'none') {
            history.replaceState({ project: btn.dataset.slug }, '', hash)
        }
    } catch {}
}

function updateProjectSteps() {
    const total = projectButtons.length
    modal.querySelector('.modal-footer').hidden = total < 2
    if (total < 2) return

    const prev = projectButtons[(currentProject - 1 + total) % total]
    const next = projectButtons[(currentProject + 1) % total]
    prevProjectBtn.querySelector('strong').textContent = cardTitleOf(prev)
    nextProjectBtn.querySelector('strong').textContent = cardTitleOf(next)
    prevProjectBtn.setAttribute('aria-label', `Previous project: ${cardTitleOf(prev)}`)
    nextProjectBtn.setAttribute('aria-label', `Next project: ${cardTitleOf(next)}`)
}

function stepProject(step) {
    const total = projectButtons.length
    openProject((currentProject + step + total) % total)
    closeBtn.focus()
}

projectButtons.forEach((btn, i) => {
    btn.addEventListener('click', () => openProject(i))
})

// The whole card is clickable, not just the "See More" button
document.querySelectorAll('.project').forEach(project => {
    project.addEventListener('click', e => {
        if (!e.target.closest('.see-more')) openProject(projectButtons.indexOf(project.querySelector('.see-more')))
    })
})

prevProjectBtn.addEventListener('click', () => stepProject(-1))
nextProjectBtn.addEventListener('click', () => stepProject(1))

/* =========================
   CORE STATE NAVIGATION
========================= */

function goTo(index) {
    if (!mediaList.length) return
    currentIndex = (index + mediaList.length) % mediaList.length
    renderAll()
}

function mediaLabel(index) {
    const media = mediaList[index]
    if (media.type === 'video') return 'Gameplay video'
    const offset = mediaList[0].type === 'video' ? 0 : 1
    return `Screenshot ${index + offset}`
}

// A .gif can't play inside a <video> element, so a gif "video" renders as a looping <img> instead
function isGifVideo(media) {
    return media.type === 'video' && /\.gif(\?|$)/i.test(media.src)
}

function createMediaElement(media, autoplay) {
    let el

    if (media.type === 'video' && !isGifVideo(media)) {
        el = document.createElement('video')
        el.src = media.src
        el.controls = true
        el.playsInline = true
        el.preload = 'metadata'
        el.autoplay = autoplay
    } else {
        el = document.createElement('img')
        el.src = media.src
        el.alt = `${titleEl.textContent} ${mediaLabel(mediaList.indexOf(media)).toLowerCase()}`
    }

    return el
}

// Warm the cache for the next and previous images so switching feels instant
function preloadNeighbours() {
    ;[currentIndex - 1, currentIndex + 1].forEach(i => {
        const media = mediaList[(i + mediaList.length) % mediaList.length]
        if (media.type === 'image' || isGifVideo(media)) new Image().src = media.src
    })
}

/* =========================
   RENDER
========================= */

function renderMedia() {
    mediaContainer.innerHTML = ''

    const media = mediaList[currentIndex]
    const el = createMediaElement(media, false)
    el.className = 'media-item active'

    const isRealVideo = media.type === 'video' && !isGifVideo(media)
    const isImageLike = media.type === 'image' || isGifVideo(media)

    stage.classList.add('is-loading')
    stage.classList.remove('has-error')
    const loaded = () => stage.classList.remove('is-loading')
    el.addEventListener(isRealVideo ? 'loadedmetadata' : 'load', loaded, { once: true })
    el.addEventListener('error', () => {
        loaded()
        stage.classList.add('has-error')
    }, { once: true })
    if (isImageLike) el.addEventListener('click', openFullscreen)

    mediaContainer.appendChild(el)
    if (isImageLike && el.complete && el.naturalWidth) loaded()

    mediaType.innerHTML = `<i class="${media.type === 'video' ? 'ri-film-line' : 'ri-image-line'}" aria-hidden="true"></i>`
    mediaType.append(mediaLabel(currentIndex))
    counter.textContent = `${currentIndex + 1} of ${mediaList.length}`
}

function renderThumbs() {
    thumbs.innerHTML = ''

    mediaList.forEach((media, i) => {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.setAttribute('aria-label', `Show ${mediaLabel(i).toLowerCase()}`)

        if (media.type === 'video' && !isGifVideo(media)) {
            // A muted, paused video shows its first frame as the thumbnail
            const video = document.createElement('video')
            video.src = `${media.src}#t=0.5`
            video.muted = true
            video.playsInline = true
            video.preload = 'metadata'
            video.tabIndex = -1
            btn.appendChild(video)
            btn.insertAdjacentHTML('beforeend', '<span class="thumb-play"><i class="ri-play-fill" aria-hidden="true"></i></span>')
        } else if (isGifVideo(media)) {
            const img = document.createElement('img')
            img.src = media.src
            img.alt = ''
            img.loading = 'lazy'
            btn.appendChild(img)
            btn.insertAdjacentHTML('beforeend', '<span class="thumb-play"><i class="ri-play-fill" aria-hidden="true"></i></span>')
        } else {
            const img = document.createElement('img')
            img.src = media.src
            img.alt = ''
            img.loading = 'lazy'
            btn.appendChild(img)
        }

        btn.addEventListener('click', () => goTo(i))
        thumbs.appendChild(btn)
    })
}

function renderFullscreen() {
    if (!fullscreen.classList.contains('active')) return

    fsContent.innerHTML = ''
    fsContent.appendChild(createMediaElement(mediaList[currentIndex], true))
    fsCaption.textContent = `${titleEl.textContent} · ${mediaLabel(currentIndex)}`
    fsCounter.textContent = `${currentIndex + 1} / ${mediaList.length}`
}

function renderAll() {
    stage.hidden = !mediaList.length
    if (!mediaList.length) return
    renderMedia()
    renderFullscreen()
    preloadNeighbours()

    ;[...thumbs.children].forEach((btn, i) => {
        btn.classList.toggle('active', i === currentIndex)
        btn.setAttribute('aria-current', i === currentIndex)
    })
    const activeThumb = thumbs.children[currentIndex]
    if (activeThumb) {
        thumbs.scrollTo({
            left: activeThumb.offsetLeft - (thumbs.clientWidth - activeThumb.clientWidth) / 2,
            behavior: reduceMotion ? 'auto' : 'smooth'
        })
    }
}

/* =========================
   CONTROLS
========================= */

prevBtn.addEventListener('click', () => goTo(currentIndex - 1))
nextBtn.addEventListener('click', () => goTo(currentIndex + 1))
expandBtn.addEventListener('click', () => openFullscreen())

fsPrev.addEventListener('click', () => goTo(currentIndex - 1))
fsNext.addEventListener('click', () => goTo(currentIndex + 1))

function addSwipe(el) {
    let startX = null

    el.addEventListener('touchstart', e => {
        startX = e.touches[0].clientX
    }, { passive: true })

    el.addEventListener('touchend', e => {
        if (startX === null) return
        const dx = e.changedTouches[0].clientX - startX
        if (Math.abs(dx) > 50) goTo(currentIndex + (dx < 0 ? 1 : -1))
        startX = null
    })
}

addSwipe(mediaContainer)
addSwipe(fsContent)

/* =========================
   OPEN / CLOSE
========================= */

function openFullscreen() {
    mediaContainer.querySelector('video')?.pause()
    fullscreen.classList.add('active')
    renderFullscreen()
    fsClose.focus()
}

function closeFullscreen() {
    fullscreen.classList.remove('active')
    fsContent.innerHTML = ''
    closeBtn.focus()
}

function closeModal({ fromHistory = false } = {}) {
    if (!modal.classList.contains('active')) return
    if (fullscreen.classList.contains('active')) closeFullscreen()

    modal.classList.remove('active')
    document.body.classList.remove('no-scroll')
    mediaContainer.innerHTML = ''
    thumbs.innerHTML = ''
    currentProject = -1
    lastTrigger?.focus({ preventScroll: true })

    // Remove the #project link from the address bar
    if (!fromHistory) {
        try {
            if (pushedHistory) history.back()
            else history.replaceState(null, '', location.pathname + location.search)
        } catch {}
    }
    pushedHistory = false
    restoreScroll()
}

fsClose.addEventListener('click', closeFullscreen)
closeBtn.addEventListener('click', () => closeModal())

modal.addEventListener('click', e => {
    if (e.target === modal) closeModal()
})

fullscreen.addEventListener('click', e => {
    if (e.target === fullscreen || e.target === fsContent) closeFullscreen()
})

// Keep keyboard focus inside whichever dialog is on top
function trapFocus(e, container) {
    const focusable = [...container.querySelectorAll('button, [href], video[controls], [tabindex]:not([tabindex="-1"])')]
        .filter(el => el.offsetParent !== null)
    if (!focusable.length) return

    const first = focusable[0]
    const last = focusable[focusable.length - 1]

    if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
    }
}

document.addEventListener('keydown', e => {
    if (!modal.classList.contains('active')) return

    const fsOpen = fullscreen.classList.contains('active')
    // Arrow keys on a focused video seek it instead of changing media
    const onVideo = document.activeElement?.tagName === 'VIDEO'

    if (e.key === 'Escape') {
        fsOpen ? closeFullscreen() : closeModal()
    } else if (e.key === 'ArrowLeft' && !onVideo) {
        goTo(currentIndex - 1)
    } else if (e.key === 'ArrowRight' && !onVideo) {
        goTo(currentIndex + 1)
    } else if (e.key === 'Tab') {
        trapFocus(e, fsOpen ? fullscreen : modalContent)
    }
})

/* =========================
   PROJECT LINKS (#project=...)
========================= */

function projectFromHash() {
    const match = location.hash.match(/^#project=([a-z0-9-]+)$/)
    return match ? projectButtons.findIndex(btn => btn.dataset.slug === match[1]) : -1
}

// Back / forward buttons open and close the popup
window.addEventListener('popstate', () => {
    holdScroll()
    const index = projectFromHash()
    if (index >= 0) {
        openProject(index, { history: 'none' })
    } else if (modal.classList.contains('active')) {
        pushedHistory = false
        closeModal({ fromHistory: true })
    }
})

const linkedProject = projectFromHash()
if (linkedProject >= 0) openProject(linkedProject, { history: 'replace' })

/* =========================
   CONTACT FORM
========================= */

const form = document.querySelector('.contact form')
const formStatus = form.querySelector('.form-status')

form.addEventListener('submit', async e => {
    e.preventDefault()

    const submitBtn = form.querySelector('button[type="submit"]')
    submitBtn.disabled = true
    formStatus.className = 'form-status'
    formStatus.textContent = 'Sending...'

    try {
        const res = await fetch(form.action, {
            method: 'POST',
            body: new FormData(form),
            headers: { Accept: 'application/json' }
        })

        if (!res.ok) throw new Error(res.statusText)

        form.reset()
        formStatus.classList.add('success')
        formStatus.textContent = "Thanks! Your message has been sent. I'll get back to you soon."
    } catch {
        formStatus.classList.add('error')
        formStatus.textContent = 'Something went wrong. Please try again or reach me on LinkedIn.'
    } finally {
        submitBtn.disabled = false
    }
})

/* =========================
   FOOTER YEAR
========================= */

document.getElementById('year').textContent = new Date().getFullYear()
