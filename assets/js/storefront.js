(function () {
  'use strict';

  var CMS_CACHE_KEY = 'anis_cms_cache';
  var INQUIRY_QUEUE_KEY = 'anis_offline_inquiries';

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, function (s) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s];
    });
  }

  function apiUrl(endpoint) {
    if (window.location.port === '5500') {
      return 'http://localhost:3000' + endpoint;
    }
    return endpoint;
  }

  var cachedLots = [];
  var cachedSiteData = null;

  // === OFFLINE SERVICE WORKER & SYNC ===
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function (err) {
      console.warn('Service Worker registration skipped:', err);
    });
  }

  function updateOfflineBanner(customText) {
    var banner = document.getElementById('offline-status-banner');
    if (!banner) return;
    if (customText) {
      banner.textContent = customText;
      banner.classList.remove('hidden');
      return;
    }
    if (!navigator.onLine) {
      banner.textContent = 'Offline Mode — Showing cached origin catalog';
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function getQueuedInquiries() {
    try {
      return JSON.parse(localStorage.getItem(INQUIRY_QUEUE_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveQueuedInquiries(list) {
    try {
      localStorage.setItem(INQUIRY_QUEUE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  async function flushOfflineInquiries() {
    if (!navigator.onLine) return;
    var queue = getQueuedInquiries();
    if (!queue.length) return;

    var remaining = [];
    var syncedCount = 0;

    for (var i = 0; i < queue.length; i++) {
      try {
        var res = await fetch(apiUrl('/api/inquiries'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(queue[i])
        });
        if (res.ok) {
          syncedCount++;
        } else {
          remaining.push(queue[i]);
        }
      } catch (err) {
        remaining.push(queue[i]);
      }
    }

    saveQueuedInquiries(remaining);
    if (syncedCount > 0) {
      updateOfflineBanner('Synced ' + syncedCount + ' queued trade inquiry(s)');
      setTimeout(function () {
        updateOfflineBanner();
      }, 3500);
    }
  }

  function setupOfflineListeners() {
    window.addEventListener('online', function () {
      updateOfflineBanner('Back online — Checking queued requests...');
      flushOfflineInquiries().then(function () {
        hydrateFromCMS();
        setTimeout(function () {
          updateOfflineBanner();
        }, 2500);
      });
    });
    window.addEventListener('offline', function () {
      updateOfflineBanner();
    });
    updateOfflineBanner();
    if (navigator.onLine) {
      flushOfflineInquiries();
    }
  }

  // === DETECT SPLIT-LAYOUT DIRECTION ===
  function getAnimDirection(el) {
    var cls = el.className || '';
    if (cls.indexOf('col-span-') > -1) {
      var parent = el.parentElement;
      var colSiblings = [];
      for (var i = 0; i < parent.children.length; i++) {
        if ((parent.children[i].className || '').indexOf('col-span-') > -1) {
          colSiblings.push(parent.children[i]);
        }
      }
      if (colSiblings.length === 2) {
        return colSiblings.indexOf(el) === 0 ? 'anim-fade-left' : 'anim-fade-right';
      }
    }
    return 'anim-fade-up';
  }

  // === AUTO-TAG ELEMENTS FOR SCROLL ANIMATION ===
  function setupScrollAnimations() {
    var sections = document.querySelectorAll('main section');
    for (var si = 0; si < sections.length; si++) {
      if (si === 0) continue;

      var wrapper = sections[si].children[0];
      if (!wrapper || wrapper.tagName !== 'DIV') {
        wrapper = sections[si].querySelector(':scope > div');
        if (!wrapper) continue;
      }

      var blockDelay = 0;
      for (var ci = 0; ci < wrapper.children.length; ci++) {
        var child = wrapper.children[ci];
        var isGrid = child.classList && child.classList.contains('grid');

        if (isGrid) {
          for (var gi = 0; gi < child.children.length; gi++) {
            var item = child.children[gi];
            var dir = getAnimDirection(item);
            item.classList.add('scroll-animate', dir);
            item.style.transitionDelay = gi * 120 + 'ms';
          }
        } else {
          var anim = getAnimDirection(child);
          child.classList.add('scroll-animate', anim);
          child.style.transitionDelay = blockDelay + 'ms';
          blockDelay += 150;
        }
      }
    }
  }

  // === INTERSECTION OBSERVER FOR REVEALS ===
  function setupObserver() {
    if (!('IntersectionObserver' in window)) {
      var fallback = document.querySelectorAll('.scroll-animate');
      for (var i = 0; i < fallback.length; i++) fallback[i].classList.add('is-visible');
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add('is-visible');
            observer.unobserve(entries[i].target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );

    var targets = document.querySelectorAll('.scroll-animate');
    for (var i = 0; i < targets.length; i++) observer.observe(targets[i]);
  }

  // === HERO ENTRANCE ===
  function setupHeroEntrance() {
    var heroSection = document.querySelector('main section:first-child');
    if (!heroSection) return;
    var content = heroSection.querySelector('.relative.z-10');
    if (!content) return;

    for (var i = 0; i < content.children.length; i++) {
      content.children[i].classList.add('hero-entrance');
      content.children[i].style.transitionDelay = 400 + i * 220 + 'ms';
    }

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        var items = content.querySelectorAll('.hero-entrance');
        for (var j = 0; j < items.length; j++) items[j].classList.add('is-visible');
      });
    });
  }

  // === HEADER SCROLL EFFECT ===
  function setupHeaderScroll() {
    var header = document.querySelector('header');
    if (!header) return;
    window.addEventListener(
      'scroll',
      function () {
        header.classList.toggle('is-scrolled', window.scrollY > 80);
      },
      { passive: true }
    );
  }

  // === HERO PARALLAX ===
  function setupHeroParallax() {
    var heroBg = document.querySelector('main section:first-child > div:first-child');
    if (!heroBg) return;
    window.addEventListener(
      'scroll',
      function () {
        if (window.scrollY < window.innerHeight * 1.2) {
          heroBg.style.transform = 'scale(1.05) translateY(' + window.scrollY * 0.12 + 'px)';
        }
      },
      { passive: true }
    );
  }

  // === SMOOTH SCROLL FOR ANCHORS ===
  function setupSmoothScroll() {
    document.addEventListener('click', function (e) {
      var link = e.target.closest('a[href^="#"]');
      if (!link) return;
      var href = link.getAttribute('href');
      if (!href || href === '#') return;
      try {
        var target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } catch (err) {}
    });
  }

  // === MOBILE MENU ===
  function setupMobileMenu() {
    var btn = document.getElementById('mobile-menu-btn');
    var closeBtn = document.getElementById('mobile-menu-close');
    var drawer = document.getElementById('mobile-menu-drawer');
    var overlay = document.getElementById('mobile-overlay');
    if (!btn || !drawer) return;

    function openMenu() {
      drawer.classList.add('is-open');
      if (overlay) overlay.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }
    function closeMenu() {
      drawer.classList.remove('is-open');
      if (overlay) overlay.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    btn.addEventListener('click', openMenu);
    if (closeBtn) closeBtn.addEventListener('click', closeMenu);
    if (overlay) overlay.addEventListener('click', closeMenu);
    var links = drawer.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) links[i].addEventListener('click', closeMenu);
  }

  // === COUNTER ANIMATION ===
  function setupCounter() {
    var el = document.querySelector('.font-display.text-4xl');
    if (!el) return;
    var targetVal = parseFloat(el.textContent);
    if (isNaN(targetVal)) return;

    var cObserver = new IntersectionObserver(
      function (entries) {
        if (entries[0].isIntersecting) {
          var start = performance.now();
          var duration = 2000;
          function tick(now) {
            var t = Math.min((now - start) / duration, 1);
            var ease = 1 - Math.pow(1 - t, 3);
            el.textContent = (targetVal * ease).toFixed(1);
            if (t < 1) requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
          cObserver.unobserve(el);
        }
      },
      { threshold: 0.5 }
    );
    cObserver.observe(el);
  }

  // === ACTIVE NAV SCROLLSPY ===
  function setActiveNavTab(targetId) {
    var desktopLinks = document.querySelectorAll('#desktop-nav a.nav-link');
    for (var i = 0; i < desktopLinks.length; i++) {
      var lnk = desktopLinks[i];
      var match = lnk.getAttribute('data-nav-target') === targetId;
      if (match) {
        lnk.classList.add('text-primary', 'border-b', 'border-primary/90');
        lnk.classList.remove('text-on-surface-variant');
      } else {
        lnk.classList.remove('text-primary', 'border-b', 'border-primary/90');
        lnk.classList.add('text-on-surface-variant');
      }
    }
    var mobileLinks = document.querySelectorAll('.mobile-nav-link');
    for (var j = 0; j < mobileLinks.length; j++) {
      var mLnk = mobileLinks[j];
      var mMatch = mLnk.getAttribute('data-nav-target') === targetId;
      if (mMatch) {
        mLnk.classList.add('text-primary');
        mLnk.classList.remove('text-on-surface-variant');
      } else {
        mLnk.classList.remove('text-primary');
        mLnk.classList.add('text-on-surface-variant');
      }
    }
  }

  function setupNavScrollSpy() {
    var sectionGroups = [
      { nav: 'company-intro', ids: ['company-intro'] },
      { nav: 'our-farm', ids: ['our-farm', 'processing-methods'] },
      { nav: 'quality-and-lab', ids: ['quality-and-lab', 'cupping'] },
      { nav: 'export-lots', ids: ['export-lots', 'global-trade', 'journal', 'request-quote'] }
    ];

    var allLinks = document.querySelectorAll('a[data-nav-target]');
    for (var i = 0; i < allLinks.length; i++) {
      allLinks[i].addEventListener('click', function () {
        setActiveNavTab(this.getAttribute('data-nav-target'));
      });
    }

    function onScrollSpy() {
      var scrollPos = window.scrollY + 180;
      var introEl = document.getElementById('company-intro');
      if (introEl && scrollPos < introEl.offsetTop) {
        setActiveNavTab(null);
        return;
      }

      var activeNav = null;
      for (var g = 0; g < sectionGroups.length; g++) {
        for (var k = 0; k < sectionGroups[g].ids.length; k++) {
          var sec = document.getElementById(sectionGroups[g].ids[k]);
          if (sec && sec.offsetTop <= scrollPos) {
            activeNav = sectionGroups[g].nav;
          }
        }
      }
      setActiveNavTab(activeNav);
    }

    window.addEventListener('scroll', onScrollSpy, { passive: true });
    onScrollSpy();
  }

  // === GO TO TOP BUTTON ===
  function setupGoToTop() {
    var btn = document.getElementById('go-to-top-btn');
    if (!btn) return;
    window.addEventListener(
      'scroll',
      function () {
        btn.classList.toggle('is-visible', window.scrollY > 400);
      },
      { passive: true }
    );
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // === THEMED DOCUMENT VIEWER ===
  window.openDocumentModal = function (docKey) {
    var modal = document.getElementById('document-modal');
    if (!modal) return;
    var eyebrowEl = document.getElementById('doc-modal-eyebrow');
    var titleEl = document.getElementById('doc-modal-title');
    var bodyEl = document.getElementById('doc-modal-body');
    var ctaEl = document.getElementById('doc-modal-cta');

    var t = (cachedSiteData && cachedSiteData.trade) || {};
    var f = (cachedSiteData && cachedSiteData.farm) || {};
    var q = (cachedSiteData && cachedSiteData.quality) || {};

    var addressText =
      t.address || 'Kirkos Sub city, Woreda 02, Bole Road, Bahar Building 6th floor Office No 601';
    var emailText = t.email || 'inquiries@anisbahar.com';
    var phoneText = t.whatsapp || '+251 93 598 6444';
    var phoneClean = phoneText.replace(/[^+\d]/g, '') || '+251935986444';
    var mapsUrl = t.mapsUrl || 'https://maps.app.goo.gl/RGVC87J7JkkwQqcj7';

    var docs = {
      provenance: {
        eyebrow: 'Dossier 01 • Origin & Chain of Custody',
        title: 'Ethiopian Origin Provenance & Traceability',
        ctaText: 'Request Lot Traceability Dossier',
        ctaType: 'quote',
        html:
          '<div class="p-4 bg-surface-container border-l-2 border-primary text-warm-ivory">' +
          '<p class="font-headline-sm text-headline-sm italic text-primary">“True specialty grade coffee cannot be brokered from a distance—it requires primary presence at origin.”</p>' +
          '</div>' +
          '<p>Anis Bahar Coffee maintains direct agricultural relationships across Ethiopia’s premier specialty growing regions, preserving single-origin identity from cherry reception through dry milling and export dispatch.</p>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
          '<div class="p-4 bg-surface-container space-y-1"><span class="font-label-sm text-label-sm uppercase text-primary font-mono">Primary Regions</span><p class="text-warm-ivory text-sm">Guji • Yirgacheffe • Sidama • Djimma • Keffa • Teppi</p></div>' +
          '<div class="p-4 bg-surface-container space-y-1"><span class="font-label-sm text-label-sm uppercase text-primary font-mono">Harvest Standard</span><p class="text-warm-ivory text-sm">' +
          escapeHtml(f.harvestProtocol || '100% Selective Hand-Picking') +
          '</p></div>' +
          '<div class="p-4 bg-surface-container space-y-1"><span class="font-label-sm text-label-sm uppercase text-primary font-mono">Elevation &amp; Terroir</span><p class="text-warm-ivory text-sm">' +
          escapeHtml(f.terroir || '1,900 – 2,600 MASL') +
          '</p></div>' +
          '<div class="p-4 bg-surface-container space-y-1"><span class="font-label-sm text-label-sm uppercase text-primary font-mono">Botanical Cultivars</span><p class="text-warm-ivory text-sm">' +
          escapeHtml(f.varieties || 'Indigenous Ethiopian Heirloom - 74110 | 74112') +
          '</p></div>' +
          '</div>' +
          '<div class="space-y-2"><h4 class="font-title-md text-warm-ivory uppercase tracking-wider text-xs">Chain of Custody Stages</h4>' +
          '<ul class="space-y-2 text-sm text-on-surface-variant list-disc pl-5">' +
          '<li><strong>Station Reception:</strong> Cherry maturity checked via Brix refractometer before washed or natural bed separation.</li>' +
          '<li><strong>Parchment Conditioning:</strong> 60–90 days resting in cool, dark highland storage before hulling and color-sorting.</li>' +
          '<li><strong>Export Certification:</strong> Official ICO Certificate of Origin, Phytosanitary Clearance, and Ethiopian Coffee &amp; Tea Authority export inspection.</li>' +
          '</ul>' +
          '</div>'
      },
      'trade-terms': {
        eyebrow: 'Dossier 02 • Commercial Export Protocol',
        title: 'Shipping, Contract & Trade Terms',
        ctaText: 'Request Proforma Invoice / Quote',
        ctaType: 'quote',
        html:
          '<p>All Anis Bahar green coffee contracts adhere to <strong>Incoterms® 2020</strong> and Ethiopian Coffee &amp; Tea Authority export regulations, providing transparent terms for global roasters and green importers.</p>' +
          '<div class="space-y-3">' +
          '<div class="p-4 bg-surface-container flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1"><span class="text-muted-gray text-sm">Contract Terms</span><span class="text-warm-ivory font-mono text-sm sm:text-right">' +
          escapeHtml(t.contractTerms || 'FOB Djibouti & LC.TT.CIF Contract Terms') +
          '</span></div>' +
          '<div class="p-4 bg-surface-container flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1"><span class="text-muted-gray text-sm">Payment Instruments</span><span class="text-warm-ivory font-mono text-sm sm:text-right">Irrevocable L/C at Sight • Telegraphic Transfer (TT) • CAD</span></div>' +
          '<div class="p-4 bg-surface-container flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1"><span class="text-muted-gray text-sm">Packaging Standard</span><span class="text-warm-ivory font-mono text-sm sm:text-right">60kg / 30kg Food-Grade Jute + GrainPro Hermetic Liner</span></div>' +
          '<div class="p-4 bg-surface-container flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1"><span class="text-muted-gray text-sm">Moisture &amp; Water Activity</span><span class="text-primary font-mono text-sm sm:text-right">' +
          escapeHtml(String(q.moistureTarget || 10.8)) +
          '% Moisture • ' +
          escapeHtml(q.waterActivity || '0.53 – 0.58 aW') +
          '</span></div>' +
          '<div class="p-4 bg-surface-container flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1"><span class="text-muted-gray text-sm">Maritime Port</span><span class="text-warm-ivory font-mono text-sm sm:text-right">Port of Djibouti (20ft FCL ≈ 300–320 bags / 18–19.2 MT)</span></div>' +
          '</div>' +
          '<div class="space-y-2"><h4 class="font-title-md text-warm-ivory uppercase tracking-wider text-xs">Included Export Documentation</h4>' +
          '<ul class="space-y-1.5 text-sm text-on-surface-variant list-disc pl-5">' +
          '<li>Bill of Lading (Original B/L) &amp; Commercial Invoice</li>' +
          '<li>ICO Certificate of Origin &amp; Packing List</li>' +
          '<li>Phytosanitary Certificate (Ethiopian Ministry of Agriculture)</li>' +
          '<li>Weight &amp; Quality Certificate + Pre-Shipment Sample Approval</li>' +
          '</ul>' +
          '</div>'
      },
      contact: {
        eyebrow: 'Dossier 03 • Direct Export Desk',
        title: 'Addis Ababa Trade Desk & Official Contact',
        ctaText: 'Open Direct Inquiry Form',
        ctaType: 'contact',
        html:
          '<p>Connect directly with our Addis Ababa export desk for pre-shipment evaluation samples, forward harvest allocations, and commercial pricing.</p>' +
          '<div class="grid grid-cols-1 gap-4">' +
          '<div class="p-5 bg-surface-container space-y-2">' +
          '<span class="font-label-sm text-label-sm uppercase text-primary font-mono">Headquarters &amp; Cupping Lab</span>' +
          '<p class="text-warm-ivory font-medium">Addis Ababa, Ethiopia</p>' +
          '<p class="text-sm text-on-surface-variant">' +
          escapeHtml(addressText) +
          '</p>' +
          '<a href="' +
          mapsUrl +
          '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs uppercase font-mono text-primary hover:underline pt-1"><span class="material-symbols-outlined text-[16px]">location_on</span> Open in Google Maps →</a>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
          '<div class="p-5 bg-surface-container space-y-2">' +
          '<span class="font-label-sm text-label-sm uppercase text-primary font-mono">Direct Telephone / WhatsApp</span>' +
          '<p class="text-warm-ivory font-mono text-base">' +
          escapeHtml(phoneText) +
          '</p>' +
          '<a href="tel:' +
          escapeHtml(phoneClean) +
          '" class="inline-flex items-center gap-1.5 text-xs uppercase font-mono text-primary hover:underline"><span class="material-symbols-outlined text-[16px]">call</span> Tap to Call Now →</a>' +
          '</div>' +
          '<div class="p-5 bg-surface-container space-y-2">' +
          '<span class="font-label-sm text-label-sm uppercase text-primary font-mono">Trade Desk Email</span>' +
          '<p class="text-warm-ivory font-mono text-sm">' +
          escapeHtml(emailText) +
          '</p>' +
          '<button type="button" onclick="window.openInquiryModal(\'contact\', \'Export Team Email\')" class="inline-flex items-center gap-1.5 text-xs uppercase font-mono text-primary hover:underline"><span class="material-symbols-outlined text-[16px]">mail</span> Open Contact Form →</button>' +
          '</div>' +
          '</div>' +
          '</div>'
      },
      sensory: {
        eyebrow: 'Laboratory Protocol • SCA Standards',
        title: 'Sensory Cupping & Evaluation Methodology',
        ctaText: 'Request 350g Evaluation Sample',
        ctaType: 'sample',
        html:
          '<p>Every export lot undergoes structured blind sensory evaluation in our Addis Ababa cupping room before release for shipment.</p>' +
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-4">' +
          '<div class="p-4 bg-surface-container space-y-1"><span class="text-xs font-mono text-primary">01 • Roast &amp; Grind</span><p class="text-sm text-warm-ivory">Agtron sample roast (8–12 min), rested 8–24 hrs, ground 15 min prior to infusion.</p></div>' +
          '<div class="p-4 bg-surface-container space-y-1"><span class="text-xs font-mono text-primary">02 • Water &amp; Ratio</span><p class="text-sm text-warm-ivory">8.25g coffee per 150ml purified water heated to 93°C; 4-minute crust steep.</p></div>' +
          '<div class="p-4 bg-surface-container space-y-1"><span class="text-xs font-mono text-primary">03 • Thermal Arc</span><p class="text-sm text-warm-ivory">Evaluated hot (70°C), warm (55°C), and cool (40°C) for sweetness &amp; clean cup.</p></div>' +
          '</div>' +
          '<p class="text-sm text-muted-gray">Physical parameters verified alongside sensory scoring: target moisture <strong>' +
          escapeHtml(String(q.moistureTarget || 10.8)) +
          '%</strong>, water activity <strong>' +
          escapeHtml(q.waterActivity || '0.53 – 0.58 aW') +
          '</strong>, and strict defect screening per 350g green sample.</p>'
      },
      'journal-1': {
        eyebrow: 'Origin Narrative • Field Note 01',
        title: 'The Rhythm of Ethiopian Harvest',
        ctaText: 'Inquire About Current Harvest Lots',
        ctaType: 'quote',
        html:
          '<p>Across Ethiopia’s southern and western highlands (1,900–2,600 MASL), cool nocturnal temperatures slow cherry maturation, extending carbohydrate and organic acid accumulation inside the seed.</p>' +
          '<p>Our selective hand-picking teams pass through shaded heirloom plots multiple times across the harvest window, measuring cherry Brix levels to ensure only deep crimson, peak-sugar fruit enters the wet mill or raised drying beds.</p>'
      },
      'journal-2': {
        eyebrow: 'Sensory & QC • Laboratory Note 02',
        title: 'Inside the Cupping Room: Moisture and Density',
        ctaText: 'Request Sample & Lab Sheet',
        ctaType: 'sample',
        html:
          '<p>Green coffee stability across weeks of maritime transit through the Red Sea and Suez or Indian Ocean corridors depends on cellular moisture equilibrium—not merely surface moisture readings.</p>' +
          '<p>By shading raised beds during peak solar intensity and conditioning parchment for 60–90 days prior to milling, we maintain water activity between 0.53 and 0.58 aW and bulk green density near 710 g/L, protecting vibrant florals and clean acidity on arrival.</p>'
      },
      'journal-3': {
        eyebrow: 'Supply Chain • Trade Dispatch 03',
        title: 'Building Traceability from Farm to Port',
        ctaText: 'Discuss Direct Export Allocation',
        ctaType: 'quote',
        html:
          '<p>Direct Ethiopian green coffee export demands seamless coordination between regional washing stations, dry milling lines in Addis Ababa, phytosanitary inspection teams, and container stuffing for the Djibouti corridor.</p>' +
          '<p>Each lot carries full lot-reference tagging from parchment intake through GrainPro hermetic bagging so international roasters receive consistent, auditable origin lots.</p>'
      },
      'journal-all': {
        eyebrow: 'Anis Bahar Journal • Field Archive',
        title: 'Origin Dispatches & Technical Notes',
        ctaText: 'Request Harvest Calendar & Samples',
        ctaType: 'sample',
        html:
          '<div class="space-y-4">' +
          '<div class="p-4 bg-surface-container space-y-1 cursor-pointer hover:border hover:border-primary/40" onclick="window.openDocumentModal(\'journal-1\')"><span class="text-xs font-mono text-primary">01 • ORIGIN NARRATIVE</span><h4 class="font-headline-sm text-warm-ivory">The Rhythm of Ethiopian Harvest</h4><p class="text-xs text-muted-gray">High elevation night temperatures and selective Brix cherry harvesting →</p></div>' +
          '<div class="p-4 bg-surface-container space-y-1 cursor-pointer hover:border hover:border-primary/40" onclick="window.openDocumentModal(\'journal-2\')"><span class="text-xs font-mono text-primary">02 • LABORATORY QC</span><h4 class="font-headline-sm text-warm-ivory">Inside the Cupping Room: Moisture and Density</h4><p class="text-xs text-muted-gray">Linear drying curves and water activity below 0.60 aW →</p></div>' +
          '<div class="p-4 bg-surface-container space-y-1 cursor-pointer hover:border hover:border-primary/40" onclick="window.openDocumentModal(\'journal-3\')"><span class="text-xs font-mono text-primary">03 • SUPPLY CHAIN</span><h4 class="font-headline-sm text-warm-ivory">Building Traceability from Farm to Port</h4><p class="text-xs text-muted-gray">Direct export licensing, dry milling, and Djibouti container dispatch →</p></div>' +
          '</div>'
      }
    };

    var doc = docs[docKey] || docs['provenance'];
    if (cachedSiteData && cachedSiteData.journal && Array.isArray(cachedSiteData.journal.entries)) {
      var entries = cachedSiteData.journal.entries;
      if (docKey === 'journal-all') {
        doc = {
          eyebrow: 'Anis Bahar Journal • Field Archive',
          title: cachedSiteData.journal.title || 'Origin Dispatches & Technical Notes',
          ctaText: 'Request Harvest Calendar & Samples',
          ctaType: 'sample',
          html:
            '<div class="space-y-4">' +
            entries
              .map(function (en, idx) {
                var k = en.id || 'journal-' + (idx + 1);
                return (
                  '<div class="p-4 bg-surface-container space-y-1 cursor-pointer hover:border hover:border-primary/40" onclick="window.openDocumentModal(\'' +
                  escapeHtml(k) +
                  '\')">' +
                  '<span class="text-xs font-mono text-primary">' +
                  escapeHtml(en.tag) +
                  '</span>' +
                  '<h4 class="font-headline-sm text-warm-ivory">' +
                  escapeHtml(en.title) +
                  '</h4>' +
                  '<p class="text-xs text-muted-gray">' +
                  escapeHtml(en.summary) +
                  ' →</p>' +
                  '</div>'
                );
              })
              .join('') +
            '</div>'
        };
      } else {
        var matchedEntry = entries.find(function (en, idx) {
          return (en.id || 'journal-' + (idx + 1)) === docKey;
        });
        if (matchedEntry) {
          doc = {
            eyebrow: matchedEntry.tag || 'Origin Dispatch',
            title: matchedEntry.title,
            ctaText: 'Request Harvest Samples & Specs',
            ctaType: 'sample',
            html:
              '<p class="text-warm-ivory font-medium">' +
              escapeHtml(matchedEntry.summary) +
              '</p><p>' +
              escapeHtml(matchedEntry.content) +
              '</p>'
          };
        }
      }
    }

    eyebrowEl.textContent = doc.eyebrow;
    titleEl.textContent = doc.title;
    bodyEl.innerHTML = doc.html;
    ctaEl.querySelector('span').textContent = doc.ctaText;
    ctaEl.onclick = function () {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
      window.openInquiryModal(doc.ctaType, doc.title);
    };

    modal.classList.remove('hidden');
    modal.scrollTop = 0;
    document.body.style.overflow = 'hidden';
  };

  function setupDocumentModal() {
    var modal = document.getElementById('document-modal');
    var closeBtn = document.getElementById('close-document-modal');
    var backBtn = document.getElementById('close-document-modal-back');
    if (!modal) return;
    function closeDoc() {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }
    if (closeBtn) closeBtn.addEventListener('click', closeDoc);
    if (backBtn) backBtn.addEventListener('click', closeDoc);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeDoc();
    });
  }

  // === INQUIRY MODAL & LOT DOWNLOAD ===
  window.openInquiryModal = function (type, lotRef) {
    var modal = document.getElementById('inquiry-modal');
    if (!modal) return;
    var resolvedType = type || 'quote';
    var titleMap = {
      quote: 'Request Export Price Quote',
      sample: 'Request 350g Evaluation Sample',
      contact: 'Contact Export Desk'
    };
    document.getElementById('inquiry-modal-title').textContent =
      titleMap[resolvedType] || 'Request Quote / Evaluation Sample';
    document.getElementById('inq-type').value = resolvedType;
    document.getElementById('inq-lot').value = lotRef || 'General';
    document.getElementById('inq-feedback').classList.add('hidden');
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  };

  window.downloadLotSpec = function (lotId) {
    var lot = cachedLots.find(function (l) {
      return l.id === lotId;
    });
    if (!lot) return;
    var text = [
      'ANIS BAHAR COFFEE — GREEN COFFEE LOT SPECIFICATION',
      '==================================================',
      'Lot Reference : ' + (lot.ref || lot.id),
      'Lot Name      : ' + lot.name,
      'Status        : ' + lot.status,
      'Origin/Alt    : ' + lot.details,
      'Process       : ' + lot.process,
      'Harvest Year  : ' + lot.crop,
      'Packaging     : ' + lot.packaging,
      'Physical Spec : ' + lot.spec,
      '',
      'Trade Inquiries: inquiries@anisbahar.com',
      'Direct Call    : +251 93 598 6444',
      'Addis Ababa, Ethiopia'
    ].join('\n');
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (lot.id || 'lot') + '-specification.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  function setupInquiryModal() {
    var modal = document.getElementById('inquiry-modal');
    var closeBtn = document.getElementById('close-inquiry-modal');
    var form = document.getElementById('inquiry-form');
    if (!modal || !form) return;

    function closeModal() {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = document.getElementById('inq-submit-btn');
      var fb = document.getElementById('inq-feedback');
      btn.disabled = true;
      btn.textContent = 'Submitting...';

      var payload = {
        type: document.getElementById('inq-type').value,
        lotRef: document.getElementById('inq-lot').value,
        name: document.getElementById('inq-name').value,
        email: document.getElementById('inq-email').value,
        company: document.getElementById('inq-company').value,
        message: document.getElementById('inq-message').value
      };

      try {
        if (!navigator.onLine) {
          throw new Error('offline');
        }
        var res = await fetch(apiUrl('/api/inquiries'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Request failed');
        fb.textContent = 'Request received. Our Addis Ababa Export Desk will respond shortly.';
        fb.classList.remove('hidden');
        form.reset();
        setTimeout(closeModal, 1800);
      } catch (err) {
        var queue = getQueuedInquiries();
        queue.push(Object.assign({}, payload, { queuedAt: new Date().toISOString() }));
        saveQueuedInquiries(queue);
        fb.textContent =
          'Offline mode: Request saved locally and will automatically sync when your internet connection returns.';
        fb.classList.remove('hidden');
        form.reset();
        setTimeout(closeModal, 2400);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Submit Trade Request';
      }
    });
  }

  // === CMS DATA FETCH (WITH LOCALSTORAGE + STATIC JSON OFFLINE FALLBACK) ===
  async function loadSiteData() {
    try {
      var res = await fetch(apiUrl('/api/content'));
      if (res.ok) {
        var fresh = await res.json();
        try {
          localStorage.setItem(CMS_CACHE_KEY, JSON.stringify(fresh));
        } catch (e) {}
        return fresh;
      }
    } catch (err) {}

    try {
      var cachedRaw = localStorage.getItem(CMS_CACHE_KEY);
      if (cachedRaw) {
        return JSON.parse(cachedRaw);
      }
    } catch (e) {}

    try {
      var staticRes = await fetch('/data/site-data.json');
      if (staticRes.ok) {
        return await staticRes.json();
      }
    } catch (e) {}

    return null;
  }

  function applyCMSData(data) {
    if (!data) return;
    cachedSiteData = data;

    // 1. Hero
    if (data.hero) {
      var h = data.hero;
      var eyebrowEl = document.getElementById('cms-hero-eyebrow');
      if (eyebrowEl && h.eyebrow) eyebrowEl.textContent = h.eyebrow;

      var headlineEl = document.getElementById('cms-hero-headline');
      if (headlineEl && (h.headlineLead || h.headlineAccent)) {
        headlineEl.innerHTML =
          escapeHtml(h.headlineLead) +
          ' <br class="hidden sm:inline"/><span class="italic text-primary-fixed-dim font-headline-lg">' +
          escapeHtml(h.headlineAccent) +
          '</span>';
      }

      var narrativeEl = document.getElementById('cms-hero-narrative');
      if (narrativeEl && h.narrative) narrativeEl.textContent = h.narrative;

      var cta1 = document.getElementById('cms-hero-cta-1');
      if (cta1 && h.primaryCtaText) {
        cta1.querySelector('span').textContent = h.primaryCtaText;
        if (h.primaryCtaLink) cta1.setAttribute('href', h.primaryCtaLink);
      }

      var cta2 = document.getElementById('cms-hero-cta-2');
      if (cta2 && h.secondaryCtaText) {
        cta2.querySelector('span').textContent = h.secondaryCtaText;
        if (h.secondaryCtaLink) cta2.setAttribute('href', h.secondaryCtaLink);
      }

      var bgEl = document.getElementById('cms-hero-bg');
      if (bgEl && h.backgroundImage) {
        bgEl.style.backgroundImage = "url('" + h.backgroundImage + "')";
      }

      if (window.__ANIS_SHADER__) {
        window.__ANIS_SHADER__.update({
          shaderLive: h.shaderLive,
          mistDensity: h.mistDensity,
          driftSpeed: h.driftSpeed,
          colorGrading: h.colorGrading
        });
      }

      var badgesWrap = document.getElementById('cms-hero-badges');
      if (badgesWrap && Array.isArray(h.badges) && h.badges.length > 0) {
        var badgeHtml = h.badges
          .slice(0, 3)
          .map(function (b, idx) {
            var colorClass = idx === 1 ? 'text-primary' : 'text-warm-ivory';
            return (
              '<div class="space-y-space-xs">' +
              '<span class="font-label-sm text-label-sm uppercase text-muted-gray block">' +
              escapeHtml(b.label || 'Export Standard') +
              '</span>' +
              '<span class="font-title-md text-title-md ' +
              colorClass +
              '">' +
              escapeHtml(b.title) +
              '</span>' +
              '</div>'
            );
          })
          .join('');
        badgeHtml +=
          '<div class="flex items-center justify-end"><a class="inline-flex items-center gap-space-xs font-label-sm text-label-sm uppercase text-muted-gray hover:text-primary transition-colors" href="#company-intro"><span>Scroll Journey</span><span class="material-symbols-outlined text-[16px] animate-bounce">arrow_downward</span></a></div>';
        badgesWrap.innerHTML = badgeHtml;
      }
    }

    // 2. Company Intro & 3 Pillars
    if (data.company) {
      var c = data.company;
      if (c.eyebrow) document.getElementById('cms-company-eyebrow').textContent = c.eyebrow;
      if (c.headlineLead || c.headlineAccent) {
        document.getElementById('cms-company-headline').innerHTML =
          escapeHtml(c.headlineLead) +
          ' <br/><span class="italic font-display font-light">' +
          escapeHtml(c.headlineAccent) +
          '</span>';
      }
      if (c.introText) document.getElementById('cms-company-intro-text').textContent = c.introText;
      if (Array.isArray(c.pillars)) {
        var pillarsEl = document.getElementById('cms-company-pillars');
        if (pillarsEl) {
          pillarsEl.innerHTML = c.pillars
            .map(function (p, idx) {
              return (
                '<a class="scroll-animate anim-fade-up is-visible group flex flex-col bg-pure-white p-space-lg shadow-sm hover:shadow-xl transition-all duration-300" style="transition-delay:' +
                idx * 100 +
                'ms" href="' +
                escapeHtml(p.link || '#our-farm') +
                '">' +
                '<div class="relative w-full h-64 overflow-hidden mb-space-md bg-surface-container">' +
                '<img class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" alt="' +
                escapeHtml(p.title) +
                '" src="' +
                escapeHtml(p.image) +
                '"/>' +
                '<span class="absolute top-space-sm left-space-sm bg-charcoal-dark/90 text-warm-ivory px-2 py-1 font-label-sm text-label-sm uppercase">' +
                escapeHtml(p.badge) +
                '</span>' +
                '</div>' +
                '<h3 class="font-headline-sm text-headline-sm text-charcoal-dark group-hover:text-primary-container transition-colors">' +
                escapeHtml(p.title) +
                '</h3>' +
                '<p class="font-body-sm text-body-sm text-on-secondary-fixed-variant mt-space-xs mb-space-md flex-1">' +
                escapeHtml(p.description) +
                '</p>' +
                '<div class="flex items-center gap-space-xs font-label-md text-label-md uppercase text-primary-container tracking-wider font-semibold">' +
                '<span>' +
                escapeHtml(p.ctaText) +
                '</span>' +
                '<span class="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-1">arrow_forward</span>' +
                '</div>' +
                '</a>'
              );
            })
            .join('');
        }
      }
    }

    // 3. Farm-to-Export Journey
    if (data.journey) {
      var j = data.journey;
      if (j.eyebrow) document.getElementById('cms-journey-eyebrow').textContent = j.eyebrow;
      if (j.title) document.getElementById('cms-journey-title').textContent = j.title;
      if (j.subtitle) document.getElementById('cms-journey-subtitle').textContent = j.subtitle;
      if (Array.isArray(j.steps)) {
        var stepsEl = document.getElementById('cms-journey-steps');
        if (stepsEl) {
          stepsEl.innerHTML = j.steps
            .map(function (s, idx) {
              return (
                '<div class="scroll-animate anim-fade-up is-visible flex flex-col bg-surface-container-low p-space-md space-y-space-sm hover:bg-surface-container transition-colors" style="transition-delay:' +
                idx * 80 +
                'ms">' +
                '<div class="flex items-center justify-between text-primary">' +
                '<span class="font-label-sm text-label-sm uppercase tracking-wider font-mono">' +
                escapeHtml(s.num) +
                '</span>' +
                '<span class="material-symbols-outlined text-[20px]">' +
                escapeHtml(s.icon) +
                '</span>' +
                '</div>' +
                '<div class="w-full h-1 bg-surface-variant relative"><div class="h-full bg-primary w-full"></div></div>' +
                '<h3 class="font-title-md text-title-md text-warm-ivory pt-space-xs">' +
                escapeHtml(s.title) +
                '</h3>' +
                '<p class="font-body-sm text-body-sm text-muted-gray">' +
                escapeHtml(s.description) +
                '</p>' +
                '</div>'
              );
            })
            .join('');
        }
      }
    }

    // 4. Farm
    if (data.farm) {
      var f = data.farm;
      if (f.eyebrow) document.getElementById('cms-farm-eyebrow').textContent = f.eyebrow;
      if (f.title) document.getElementById('cms-farm-title').textContent = f.title;
      if (f.description)
        document.getElementById('cms-farm-description').textContent = f.description;
      if (f.traceabilityText)
        document.getElementById('cms-farm-traceability').textContent = f.traceabilityText;
      if (f.image) document.getElementById('cms-farm-image').src = f.image;
      if (f.location) document.getElementById('cms-farm-location').textContent = f.location;
      if (f.terroir) document.getElementById('cms-farm-terroir').textContent = f.terroir;
      if (f.varieties) document.getElementById('cms-farm-varieties').textContent = f.varieties;
      if (f.harvestProtocol)
        document.getElementById('cms-farm-harvest').textContent = f.harvestProtocol;
    }

    // 5. Processing Methods
    if (data.processing) {
      var pr = data.processing;
      if (pr.eyebrow) document.getElementById('cms-processing-eyebrow').textContent = pr.eyebrow;
      if (pr.title) document.getElementById('cms-processing-title').textContent = pr.title;
      if (pr.subtitle) document.getElementById('cms-processing-subtitle').textContent = pr.subtitle;
      if (Array.isArray(pr.methods)) {
        var methEl = document.getElementById('cms-processing-methods');
        if (methEl) {
          methEl.innerHTML = pr.methods
            .map(function (m, idx) {
              return (
                '<div class="scroll-animate anim-fade-up is-visible bg-surface-container-low p-space-lg flex flex-col justify-between space-y-space-md hover:bg-surface-container transition-colors" style="transition-delay:' +
                idx * 80 +
                'ms">' +
                '<div class="space-y-space-sm">' +
                '<span class="material-symbols-outlined text-primary text-3xl">' +
                escapeHtml(m.icon) +
                '</span>' +
                '<h3 class="font-headline-sm text-headline-sm text-warm-ivory">' +
                escapeHtml(m.title) +
                '</h3>' +
                '<p class="font-body-sm text-body-sm text-muted-gray">' +
                escapeHtml(m.description) +
                '</p>' +
                '</div>' +
                '<div class="pt-space-sm text-label-sm font-label-sm uppercase text-primary font-mono">' +
                escapeHtml(m.note || '') +
                '</div>' +
                '</div>'
              );
            })
            .join('');
        }
      }
    }

    // 6. Quality & Lab
    if (data.quality) {
      var q = data.quality;
      if (q.title) document.getElementById('cms-quality-title').textContent = q.title;
      if (q.description) document.getElementById('cms-quality-desc').textContent = q.description;
      if (q.image) document.getElementById('cms-quality-image').src = q.image;
      if (q.moistureTarget !== undefined)
        document.getElementById('cms-quality-moisture').textContent = q.moistureTarget;
      if (q.screenCalibration)
        document.getElementById('cms-quality-screen').textContent = q.screenCalibration;
      if (q.waterActivity) document.getElementById('cms-quality-aw').textContent = q.waterActivity;
      if (q.sampleId) document.getElementById('cms-quality-sample-id').textContent = q.sampleId;
      if (q.sampleOrigin)
        document.getElementById('cms-quality-sample-origin').textContent = q.sampleOrigin;
      if (q.primaryDefects)
        document.getElementById('cms-quality-primary').textContent = q.primaryDefects;
      if (q.secondaryDefects)
        document.getElementById('cms-quality-secondary').textContent = q.secondaryDefects;
      if (q.density) document.getElementById('cms-quality-density').textContent = q.density;
      if (q.odorColor) document.getElementById('cms-quality-odor').textContent = q.odorColor;
    }

    // 7. Cupping
    if (data.cupping) {
      var cp = data.cupping;
      if (cp.eyebrow) document.getElementById('cms-cupping-eyebrow').textContent = cp.eyebrow;
      if (cp.title) document.getElementById('cms-cupping-title').textContent = cp.title;
      if (cp.description) document.getElementById('cms-cupping-desc').textContent = cp.description;
      if (cp.noticeText) document.getElementById('cms-cupping-notice').textContent = cp.noticeText;
      if (cp.image) document.getElementById('cms-cupping-image').src = cp.image;
      if (Array.isArray(cp.stages)) {
        var stagesEl = document.getElementById('cms-cupping-stages');
        if (stagesEl) {
          stagesEl.innerHTML = cp.stages
            .map(function (st) {
              return (
                '<div class="bg-surface-container-low p-space-sm space-y-1">' +
                '<span class="font-label-sm text-label-sm text-primary font-mono">' +
                escapeHtml(st.stage) +
                '</span>' +
                '<h4 class="font-title-md text-body-md text-warm-ivory">' +
                escapeHtml(st.title) +
                '</h4>' +
                '<p class="font-body-sm text-body-sm text-muted-gray">' +
                escapeHtml(st.description) +
                '</p>' +
                '</div>'
              );
            })
            .join('');
        }
      }
    }

    // 8. Export Lots Section + Cards
    if (data.lotsSection) {
      var ls = data.lotsSection;
      if (ls.eyebrow) document.getElementById('cms-lots-eyebrow').textContent = ls.eyebrow;
      if (ls.titleLead || ls.titleAccent) {
        document.getElementById('cms-lots-title').innerHTML =
          escapeHtml(ls.titleLead) + ' <br class="hidden sm:inline"/>' + escapeHtml(ls.titleAccent);
      }
      if (ls.description) document.getElementById('cms-lots-desc').textContent = ls.description;
    }
    if (Array.isArray(data.lots)) {
      cachedLots = data.lots;
      var lotsGrid = document.getElementById('cms-lots-grid');
      if (lotsGrid) {
        lotsGrid.innerHTML = data.lots
          .map(function (lot, idx) {
            var isReady = (lot.status || '').toLowerCase().indexOf('ready') > -1;
            var statusClass = isReady
              ? 'bg-primary/10 text-primary'
              : 'bg-surface-variant text-muted-gray';
            return (
              '<div class="scroll-animate anim-fade-up is-visible bg-surface-container-low flex flex-col justify-between p-space-lg hover:bg-surface-container-high transition-all shadow-md group" style="transition-delay:' +
              idx * 100 +
              'ms">' +
              '<div class="space-y-space-md">' +
              '<div class="flex items-center justify-between pb-space-xs">' +
              '<span class="font-label-sm text-label-sm uppercase text-primary font-mono">' +
              escapeHtml(lot.ref || 'LOT REF: ' + lot.id) +
              '</span>' +
              '<span class="' +
              statusClass +
              ' px-2 py-0.5 font-label-sm text-label-sm uppercase">' +
              escapeHtml(lot.status) +
              '</span>' +
              '</div>' +
              '<div class="w-full h-44 bg-surface-container overflow-hidden">' +
              '<img class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" alt="' +
              escapeHtml(lot.name) +
              '" src="' +
              escapeHtml(lot.image) +
              '"/>' +
              '</div>' +
              '<div class="space-y-space-xs">' +
              '<h3 class="font-headline-sm text-headline-sm text-warm-ivory">' +
              escapeHtml(lot.name) +
              '</h3>' +
              '<p class="font-body-sm text-body-sm text-muted-gray">' +
              escapeHtml(lot.details) +
              '</p>' +
              '</div>' +
              '<div class="space-y-1 text-sm pt-space-xs">' +
              '<div class="flex justify-between gap-3 py-1 text-body-sm text-muted-gray"><span class="shrink-0">Process</span><span class="text-warm-ivory font-medium text-right">' +
              escapeHtml(lot.process) +
              '</span></div>' +
              '<div class="flex justify-between gap-3 py-1 text-body-sm text-muted-gray"><span class="shrink-0">Harvest Year</span><span class="text-warm-ivory font-mono text-right">' +
              escapeHtml(lot.crop) +
              '</span></div>' +
              '<div class="flex justify-between gap-3 py-1 text-body-sm text-muted-gray"><span class="shrink-0">Packaging</span><span class="text-warm-ivory text-right">' +
              escapeHtml(lot.packaging) +
              '</span></div>' +
              '<div class="flex justify-between gap-3 py-1 text-body-sm text-muted-gray"><span class="shrink-0">Physical Spec</span><span class="text-primary font-mono text-right">' +
              escapeHtml(lot.spec) +
              '</span></div>' +
              '</div>' +
              '</div>' +
              '<div class="pt-space-md space-y-space-xs">' +
              '<button type="button" onclick="window.openInquiryModal(\'sample\', \'' +
              escapeHtml(lot.id) +
              ' — ' +
              escapeHtml(lot.name) +
              '\')" class="w-full inline-flex justify-center items-center py-2.5 bg-[#B68B60] text-surface-container-lowest font-semibold font-label-md text-label-md uppercase tracking-wider hover:bg-primary transition-colors">' +
              '<span>Request Sample / Quote</span>' +
              '</button>' +
              '<button type="button" onclick="window.downloadLotSpec(\'' +
              escapeHtml(lot.id) +
              '\')" class="w-full inline-flex justify-center items-center py-2 bg-surface-container text-muted-gray font-label-sm text-label-sm uppercase tracking-wider hover:text-warm-ivory transition-colors">' +
              '<span class="material-symbols-outlined text-[16px] mr-1">download</span> Download Lot Spec' +
              '</button>' +
              '</div>' +
              '</div>'
            );
          })
          .join('');
      }
    }

    // 9. Trade & Footer
    if (data.trade) {
      var t = data.trade;
      if (t.eyebrow) document.getElementById('cms-trade-eyebrow').textContent = t.eyebrow;
      if (t.titleLead) {
        document.getElementById('cms-trade-title').innerHTML =
          escapeHtml(t.titleLead) +
          ' <br class="hidden sm:inline"/>' +
          escapeHtml(t.titleAccent || 'to global destinations.');
      }
      if (t.description) document.getElementById('cms-trade-desc').textContent = t.description;
      if (t.address) document.getElementById('cms-trade-address').textContent = t.address;
      var addrLink = document.getElementById('cms-trade-address-link');
      if (addrLink) addrLink.href = t.mapsUrl || 'https://maps.app.goo.gl/RGVC87J7JkkwQqcj7';
      if (t.email) {
        var emailEl = document.getElementById('cms-trade-email');
        emailEl.textContent = t.email;
        if (emailEl.tagName === 'A') emailEl.href = 'mailto:' + t.email;
      }
      if (t.whatsapp) {
        var phoneEl = document.getElementById('cms-trade-whatsapp');
        var spanText = phoneEl.querySelector('span:last-child');
        if (spanText) spanText.textContent = t.whatsapp;
        else phoneEl.textContent = t.whatsapp;
        var cleaned = t.whatsapp.replace(/[^+\d]/g, '');
        if (cleaned) phoneEl.href = 'tel:' + cleaned;
      }
      if (t.originsStrip) document.getElementById('cms-trade-origins').textContent = t.originsStrip;
      if (t.contractTerms) document.getElementById('cms-trade-terms').textContent = t.contractTerms;
      if (t.footerTagline)
        document.getElementById('cms-footer-tagline').textContent = t.footerTagline;
      if (t.footerDescription)
        document.getElementById('cms-footer-desc').textContent = t.footerDescription;
    }

    // 10. Journal
    if (data.journal) {
      var jr = data.journal;
      if (jr.eyebrow) document.getElementById('cms-journal-eyebrow').textContent = jr.eyebrow;
      if (jr.title) document.getElementById('cms-journal-title').textContent = jr.title;
      if (jr.subtitle) document.getElementById('cms-journal-subtitle').textContent = jr.subtitle;
      if (Array.isArray(jr.entries)) {
        var jrGrid = document.getElementById('cms-journal-grid');
        if (jrGrid) {
          jrGrid.innerHTML = jr.entries
            .map(function (en, idx) {
              var key = en.id || 'journal-' + (idx + 1);
              return (
                '<a class="scroll-animate anim-fade-up is-visible group flex flex-col bg-surface-container-low p-space-md hover:bg-surface-container-high transition-colors" style="transition-delay:' +
                idx * 100 +
                'ms" href="#journal" onclick="window.openDocumentModal(\'' +
                escapeHtml(key) +
                '\'); return false;">' +
                '<div class="w-full h-56 bg-surface-container overflow-hidden mb-space-md">' +
                '<img class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" alt="' +
                escapeHtml(en.title) +
                '" src="' +
                escapeHtml(en.image) +
                '"/>' +
                '</div>' +
                '<span class="font-label-sm text-label-sm text-primary uppercase font-mono mb-1">' +
                escapeHtml(en.tag) +
                '</span>' +
                '<h3 class="font-headline-sm text-headline-sm text-warm-ivory group-hover:text-primary transition-colors">' +
                escapeHtml(en.title) +
                '</h3>' +
                '<p class="font-body-sm text-body-sm text-muted-gray mt-space-xs flex-1">' +
                escapeHtml(en.summary) +
                '</p>' +
                '<div class="pt-space-md text-label-sm font-label-sm uppercase text-muted-gray group-hover:text-warm-ivory transition-colors">Read Dispatch →</div>' +
                '</a>'
              );
            })
            .join('');
        }
      }
    }

    // 11. CTA
    if (data.cta) {
      var cta = data.cta;
      if (cta.eyebrow) document.getElementById('cms-cta-eyebrow').textContent = cta.eyebrow;
      if (cta.title) document.getElementById('cms-cta-title').textContent = cta.title;
      if (cta.description) document.getElementById('cms-cta-desc').textContent = cta.description;
      if (cta.primaryBtnText)
        document.getElementById('cms-cta-primary').querySelector('span').textContent =
          cta.primaryBtnText;
      if (cta.secondaryBtnText)
        document
          .getElementById('cms-cta-secondary')
          .querySelector('span:nth-child(2)').textContent = cta.secondaryBtnText;
      if (cta.contactBtnText)
        document.getElementById('cms-cta-contact').querySelector('span').textContent =
          cta.contactBtnText;
      if (Array.isArray(cta.assurances)) {
        document.getElementById('cms-cta-assurances').innerHTML = cta.assurances
          .map(function (a) {
            return (
              '<div class="flex items-center gap-space-xs"><span class="material-symbols-outlined text-primary text-[16px]">check_circle</span><span>' +
              escapeHtml(a) +
              '</span></div>'
            );
          })
          .join('');
      }
    }
  }

  async function hydrateFromCMS() {
    var data = await loadSiteData();
    if (data) {
      applyCMSData(data);
    } else {
      console.warn('No CMS API, localStorage cache, or static JSON available.');
    }
  }

  // === INIT ===
  function init() {
    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
    registerServiceWorker();
    setupOfflineListeners();
    setupScrollAnimations();
    setupObserver();
    setupHeroEntrance();
    setupHeaderScroll();
    setupHeroParallax();
    setupSmoothScroll();
    setupMobileMenu();
    setupCounter();
    setupNavScrollSpy();
    setupGoToTop();
    setupDocumentModal();
    setupInquiryModal();
    hydrateFromCMS();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
