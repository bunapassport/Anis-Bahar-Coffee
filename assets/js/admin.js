(function () {
  'use strict';

  const CMS_CACHE_KEY = 'anis_cms_cache';
  const PENDING_SYNC_KEY = 'anis_admin_pending_sync';

  const yearEl = document.getElementById('cms-year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  let siteData = null;
  let activeGrading = 'Bahar Tan & Smoke';

  const $ = (id) => document.getElementById(id);

  function apiUrl(endpoint) {
    if (window.location.port === '5500') {
      return 'http://localhost:3000' + endpoint;
    }
    return endpoint;
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
      console.warn('Service Worker registration skipped:', err);
    });
  }

  function setStatus(text, isError) {
    const el = $('save-status-text');
    const badge = $('connection-badge');
    if (el) el.textContent = text;
    if (badge) {
      if (isError || !navigator.onLine) {
        badge.className =
          'inline-flex items-center gap-1.5 ml-3 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-medium';
        badge.innerHTML =
          '<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> Offline Cache Mode';
      } else {
        badge.className =
          'inline-flex items-center gap-1.5 ml-3 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium';
        badge.innerHTML =
          '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Live API Connected';
      }
    }
  }

  function escapeHtml(str) {
    return String(str || '').replace(
      /[&<>"']/g,
      (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]
    );
  }

  function saveLocalCache(data) {
    try {
      localStorage.setItem(CMS_CACHE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function queuePendingSync(partialPayload) {
    try {
      const existing = JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || '{}');
      const merged = Object.assign({}, existing, partialPayload);
      localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(merged));
    } catch (_) {}
  }

  async function flushPendingSync() {
    if (!navigator.onLine) return;
    let pending = null;
    try {
      pending = JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || 'null');
    } catch (_) {
      pending = null;
    }
    if (!pending || Object.keys(pending).length === 0) return;

    try {
      const res = await fetch(apiUrl('/api/content'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending)
      });
      if (res.ok) {
        localStorage.removeItem(PENDING_SYNC_KEY);
        setStatus('Synced offline CMS edits at ' + new Date().toLocaleTimeString());
      }
    } catch (_) {}
  }

  // --- TABS ---
  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    const targetPanel = $('tab-' + tabName);
    if (targetPanel) targetPanel.classList.add('active');

    document.querySelectorAll('.cms-tab-btn').forEach((btn) => {
      const isMatch = btn.dataset.tab === tabName;
      btn.className = isMatch
        ? 'cms-tab-btn border-b-2 border-primary text-primary font-medium px-3.5 py-3 text-xs sm:text-sm tracking-wide flex items-center gap-2 transition-colors whitespace-nowrap'
        : 'cms-tab-btn border-b-2 border-transparent text-muted-gray hover:text-on-surface font-normal px-3.5 py-3 text-xs sm:text-sm tracking-wide flex items-center gap-2 transition-colors whitespace-nowrap';
    });

    document.querySelectorAll('.jumper-btn').forEach((btn) => {
      const isMatch = btn.dataset.tab === tabName;
      btn.className = isMatch
        ? 'jumper-btn w-full flex items-center justify-between p-2 rounded-lg bg-surface-container text-primary font-medium border border-primary/20 text-left'
        : 'jumper-btn w-full flex items-center justify-between p-2 rounded-lg hover:bg-surface-container text-on-surface-variant text-left';
    });
  }

  document.querySelectorAll('.cms-tab-btn, .jumper-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // --- PREVIEW SYNC ---
  function updatePreview() {
    $('preview-eyebrow').textContent = $('hero-eyebrow').value;
    $('preview-headline').innerHTML = `${escapeHtml(
      $('hero-headline-lead').value
    )}<br/><span class="italic text-primary font-normal">${escapeHtml(
      $('hero-headline-accent').value
    )}</span>`;
    $('preview-narrative').textContent = $('hero-narrative').value;
    $('hero-narrative-count').textContent = $('hero-narrative').value.length + ' chars';
    $('preview-cta-1').textContent = $('hero-primary-cta-text').value || 'EXPLORE LOTS';
    $('preview-cta-2').textContent = $('hero-secondary-cta-text').value || 'OUR STORY';
    if ($('hero-bg-url').value) {
      $('hero-bg-thumb').src = $('hero-bg-url').value;
      $('preview-bg').style.backgroundImage = `url('${$('hero-bg-url').value}')`;
    }
    if (siteData && siteData.hero && Array.isArray(siteData.hero.badges)) {
      $('preview-badges-strip').innerHTML = siteData.hero.badges
        .slice(0, 3)
        .map(
          (b, i) =>
            `<span class="${i === 0 ? 'text-primary font-medium' : ''}">${escapeHtml(
              b.title
            )}</span>`
        )
        .join('<span>•</span>');
    }
  }

  [
    'hero-eyebrow',
    'hero-headline-lead',
    'hero-headline-accent',
    'hero-narrative',
    'hero-primary-cta-text',
    'hero-secondary-cta-text',
    'hero-bg-url'
  ].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener('input', updatePreview);
  });

  $('hero-mist-density').addEventListener('input', function () {
    $('mist-density-readout').textContent = this.value + '%';
  });
  $('hero-drift-speed').addEventListener('input', function () {
    $('drift-speed-readout').textContent = parseFloat(this.value).toFixed(2) + 'x';
  });
  $('hero-shader-live').addEventListener('change', function () {
    $('shader-live-label').textContent = this.checked ? 'Shader Live' : 'Shader Paused';
  });

  function setGradingUI(name) {
    activeGrading = name;
    document.querySelectorAll('.grading-btn').forEach((btn) => {
      const match = btn.dataset.grading === name;
      btn.className = match
        ? 'grading-btn flex items-center gap-3 p-3.5 rounded-xl bg-surface-container border-2 border-primary/70 text-left transition-all'
        : 'grading-btn flex items-center gap-3 p-3.5 rounded-xl bg-surface-container/50 border border-white/[0.08] text-left transition-all';
    });
  }
  document.querySelectorAll('.grading-btn').forEach((btn) => {
    btn.addEventListener('click', () => setGradingUI(btn.dataset.grading));
  });

  // --- BADGES ---
  function renderBadges() {
    const badges = (siteData && siteData.hero && siteData.hero.badges) || [];
    $('badges-list').innerHTML = badges
      .map(
        (b, idx) => `
      <div class="flex items-center justify-between p-4 rounded-xl bg-surface-container/70 border border-white/[0.06]">
        <div class="flex items-center gap-3.5">
          <span class="material-symbols-outlined text-primary text-xl">${escapeHtml(
            b.icon || 'verified'
          )}</span>
          <div>
            <span class="block text-sm font-medium text-on-surface">${escapeHtml(b.title)}</span>
            <span class="block text-xs text-muted-gray">${escapeHtml(b.subtitle || '')}</span>
          </div>
        </div>
        <div class="flex items-center gap-1">
          <button type="button" onclick="window.openBadgeModal(${idx})" class="text-muted-gray hover:text-primary p-2"><span class="material-symbols-outlined text-base">edit</span></button>
          <button type="button" onclick="window.deleteBadge(${idx})" class="text-muted-gray hover:text-red-400 p-2"><span class="material-symbols-outlined text-base">delete</span></button>
        </div>
      </div>
    `
      )
      .join('');
    updatePreview();
  }

  window.openBadgeModal = function (idx) {
    const isNew = idx === -1;
    $('badge-modal-title').textContent = isNew ? 'Add Provenance Badge' : 'Edit Badge';
    $('badge-edit-index').value = idx;
    if (isNew) {
      $('badge-label').value = 'Origin Standard';
      $('badge-title').value = '';
      $('badge-subtitle').value = '';
      $('badge-icon').value = 'verified';
    } else {
      const b = siteData.hero.badges[idx];
      $('badge-label').value = b.label || '';
      $('badge-title').value = b.title || '';
      $('badge-subtitle').value = b.subtitle || '';
      $('badge-icon').value = b.icon || 'verified';
    }
    $('badge-modal').classList.remove('hidden');
  };

  window.deleteBadge = async function (idx) {
    siteData.hero.badges.splice(idx, 1);
    renderBadges();
    saveLocalCache(siteData);
    try {
      await fetch(apiUrl('/api/content/hero/badges'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ badges: siteData.hero.badges })
      });
      setStatus('Badge removed');
    } catch (_) {
      queuePendingSync({ hero: siteData.hero });
      setStatus('Badge removed offline (queued for sync)', true);
    }
  };

  $('add-badge-btn').addEventListener('click', () => window.openBadgeModal(-1));
  $('close-badge-modal').addEventListener('click', () => $('badge-modal').classList.add('hidden'));
  $('cancel-badge-modal').addEventListener('click', () => $('badge-modal').classList.add('hidden'));
  $('save-badge-modal').addEventListener('click', async () => {
    const idx = parseInt($('badge-edit-index').value, 10);
    const badge = {
      label: $('badge-label').value.trim() || 'Export Spec',
      title: $('badge-title').value.trim(),
      subtitle: $('badge-subtitle').value.trim(),
      icon: $('badge-icon').value.trim() || 'verified'
    };
    if (!badge.title) return;
    if (idx === -1) siteData.hero.badges.push(badge);
    else siteData.hero.badges[idx] = badge;
    $('badge-modal').classList.add('hidden');
    renderBadges();
    saveLocalCache(siteData);
    try {
      await fetch(apiUrl('/api/content/hero/badges'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ badges: siteData.hero.badges })
      });
      setStatus('Badges saved');
    } catch (_) {
      queuePendingSync({ hero: siteData.hero });
      setStatus('Badge cached offline (queued for sync)', true);
    }
  });

  // --- DYNAMIC SECTION EDITORS ---
  function renderDynamicSubEditors() {
    const pillars = (siteData.company && siteData.company.pillars) || [];
    $('company-pillars-editor').innerHTML = pillars
      .map(
        (p, i) => `
      <div class="p-4 rounded-xl bg-surface-container/60 border border-white/[0.06] space-y-3">
        <div class="text-xs font-mono text-primary uppercase">Pillar ${i + 1}</div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input data-pillar-badge="${i}" value="${escapeHtml(p.badge)}" placeholder="Badge" class="bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface"/>
          <input data-pillar-title="${i}" value="${escapeHtml(p.title)}" placeholder="Title" class="bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs font-semibold text-warm-ivory"/>
          <input data-pillar-cta="${i}" value="${escapeHtml(p.ctaText)}" placeholder="CTA Text" class="bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface"/>
          <input data-pillar-image="${i}" value="${escapeHtml(p.image)}" placeholder="Image URL" class="bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs font-mono text-muted-gray"/>
          <textarea data-pillar-desc="${i}" rows="2" class="md:col-span-2 bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface">${escapeHtml(p.description)}</textarea>
        </div>
      </div>
    `
      )
      .join('');

    const steps = (siteData.journey && siteData.journey.steps) || [];
    $('journey-steps-editor').innerHTML = steps
      .map(
        (s, i) => `
      <div class="p-4 rounded-xl bg-surface-container/60 border border-white/[0.06] space-y-2">
        <div class="text-xs font-mono text-primary">Step ${escapeHtml(s.num)}</div>
        <input data-step-title="${i}" value="${escapeHtml(s.title)}" class="w-full bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs font-semibold text-warm-ivory"/>
        <textarea data-step-desc="${i}" rows="2" class="w-full bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface">${escapeHtml(s.description)}</textarea>
      </div>
    `
      )
      .join('');

    const methods = (siteData.processing && siteData.processing.methods) || [];
    $('processing-methods-editor').innerHTML = methods
      .map(
        (m, i) => `
      <div class="p-4 rounded-xl bg-surface-container/60 border border-white/[0.06] space-y-2">
        <div class="text-xs font-mono text-primary">Method 0${i + 1}</div>
        <input data-method-title="${i}" value="${escapeHtml(m.title)}" class="w-full bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs font-semibold text-warm-ivory"/>
        <textarea data-method-desc="${i}" rows="3" class="w-full bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface">${escapeHtml(m.description)}</textarea>
      </div>
    `
      )
      .join('');

    const stages = (siteData.cupping && siteData.cupping.stages) || [];
    $('cupping-stages-editor').innerHTML = stages
      .map(
        (st, i) => `
      <div class="p-4 rounded-xl bg-surface-container/60 border border-white/[0.06] space-y-2">
        <span class="text-xs font-mono text-primary">${escapeHtml(st.stage)}</span>
        <input data-stage-title="${i}" value="${escapeHtml(st.title)}" class="w-full bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs font-semibold text-warm-ivory"/>
        <textarea data-stage-desc="${i}" rows="2" class="w-full bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface">${escapeHtml(st.description)}</textarea>
      </div>
    `
      )
      .join('');

    const entries = (siteData.journal && siteData.journal.entries) || [];
    $('journal-entries-editor').innerHTML = entries
      .map(
        (en, i) => `
      <div class="p-4 rounded-xl bg-surface-container/60 border border-white/[0.06] space-y-3">
        <div class="text-xs font-mono text-primary uppercase">Dispatch 0${i + 1}</div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input data-journal-tag="${i}" value="${escapeHtml(en.tag)}" placeholder="Tag" class="bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-primary"/>
          <input data-journal-title="${i}" value="${escapeHtml(en.title)}" placeholder="Title" class="bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs font-semibold text-warm-ivory"/>
          <input data-journal-image="${i}" value="${escapeHtml(en.image)}" placeholder="Image URL" class="md:col-span-2 bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs font-mono text-muted-gray"/>
          <textarea data-journal-summary="${i}" rows="2" placeholder="Card Summary" class="md:col-span-2 bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface">${escapeHtml(en.summary)}</textarea>
          <textarea data-journal-content="${i}" rows="3" placeholder="Full Article Content" class="md:col-span-2 bg-surface-container px-3 py-2 rounded-lg border border-white/[0.08] text-xs text-on-surface-variant">${escapeHtml(en.content)}</textarea>
        </div>
      </div>
    `
      )
      .join('');
  }

  // --- LOTS CRUD ---
  function renderLots() {
    const lots = (siteData && siteData.lots) || [];
    $('stat-lots-count').textContent = lots.length + ' Active';
    const container = $('admin-lots-list');
    if (lots.length === 0) {
      container.innerHTML =
        '<div class="p-8 text-center rounded-2xl bg-surface-container-low border border-white/[0.06] text-muted-gray text-sm">No export lots yet. Click "Add New Lot" to create one.</div>';
      return;
    }
    container.innerHTML = lots
      .map(
        (lot) => `
      <div class="bg-surface-container-low rounded-2xl border border-white/[0.08] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-20 h-16 rounded-xl bg-surface-container overflow-hidden shrink-0 border border-white/[0.08]">
            <img src="${escapeHtml(lot.image)}" alt="${escapeHtml(lot.name)}" class="w-full h-full object-cover"/>
          </div>
          <div class="space-y-1">
            <div class="flex items-center gap-2.5">
              <span class="text-xs font-mono text-primary uppercase">${escapeHtml(lot.ref || lot.id)}</span>
              <span class="px-2 py-0.5 text-[10px] uppercase rounded bg-primary/15 text-primary">${escapeHtml(lot.status)}</span>
            </div>
            <h3 class="font-headline text-xl text-warm-ivory">${escapeHtml(lot.name)}</h3>
            <p class="text-xs text-muted-gray">${escapeHtml(lot.details)} • ${escapeHtml(lot.process)} • ${escapeHtml(lot.spec)}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 self-end sm:self-center">
          <button type="button" onclick="window.editLot('${escapeHtml(lot.id)}')" class="px-3.5 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high border border-white/[0.08] text-xs text-on-surface flex items-center gap-1.5">
            <span class="material-symbols-outlined text-sm">edit</span> Edit
          </button>
          <button type="button" onclick="window.deleteLot('${escapeHtml(lot.id)}')" class="px-3 py-2 rounded-lg bg-surface-container hover:bg-red-500/20 border border-white/[0.08] text-xs text-red-400 flex items-center gap-1">
            <span class="material-symbols-outlined text-sm">delete</span>
          </button>
        </div>
      </div>
    `
      )
      .join('');
  }

  function showLotForm(lot) {
    $('lot-form-card').classList.remove('hidden');
    if (lot) {
      $('lot-form-title').textContent = 'Edit Lot: ' + lot.id;
      $('lot-edit-id').value = lot.id;
      $('lot-name').value = lot.name || '';
      $('lot-status').value = lot.status || 'Sample Ready';
      $('lot-details').value = lot.details || '';
      $('lot-process').value = lot.process || '';
      $('lot-crop').value = lot.crop || '';
      $('lot-packaging').value = lot.packaging || '';
      $('lot-spec').value = lot.spec || '';
      $('lot-image').value = lot.image || '';
    } else {
      $('lot-form-title').textContent = 'Create New Export Lot';
      $('lot-edit-id').value = '';
      $('lot-name').value = '';
      $('lot-status').value = 'Sample Ready';
      $('lot-details').value = 'Indigenous Heirloom • 2,000 – 2,200 MASL';
      $('lot-process').value = 'Fully Washed / Raised Beds';
      $('lot-crop').value = '2026 / 2027 Crop';
      $('lot-packaging').value = '60kg / 30kg GrainPro + Jute';
      $('lot-spec').value = 'Moisture 10.9% | Screen 15+';
      $('lot-image').value =
        'https://lh3.googleusercontent.com/aida-public/AB6AXuCQx4RLz_0Ep8zQqOM4rgMwGraoaZzmdpOmAlTrswtupgFzMKYAo5Ebs3MwCeHiGnVKdLPFYVjZByjN-vNrxl_OqqhjJpaNq1XDJOERIh-8AROEVOdzJVYYuBiNs_EWHzT1kPurSdAQnwoMjjRbwK_p1fBSpk8yDQEflGgjsh-RjMjn1Y7DBY9IfzAVkQ6GPP6Th3IQq4Z1uWwAEB9G4zruHRbpgjPIlJc74SIixq-0';
    }
    $('lot-form-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  window.editLot = function (id) {
    const lot = (siteData.lots || []).find((l) => l.id === id);
    if (lot) showLotForm(lot);
  };

  window.deleteLot = async function (id) {
    if (!confirm('Remove lot ' + id + ' from live catalogue?')) return;
    try {
      const res = await fetch(apiUrl('/api/lots/' + encodeURIComponent(id)), {
        method: 'DELETE'
      });
      if (res.ok) {
        siteData.lots = siteData.lots.filter((l) => l.id !== id);
        saveLocalCache(siteData);
        renderLots();
        setStatus('Deleted lot ' + id);
      }
    } catch (_) {
      setStatus('Cannot delete lot while offline', true);
    }
  };

  $('open-new-lot-btn').addEventListener('click', () => showLotForm(null));
  $('cancel-lot-form-btn').addEventListener('click', () =>
    $('lot-form-card').classList.add('hidden')
  );
  $('cancel-lot-form-btn-2').addEventListener('click', () =>
    $('lot-form-card').classList.add('hidden')
  );

  $('save-lot-btn').addEventListener('click', async () => {
    const editId = $('lot-edit-id').value;
    const payload = {
      name: $('lot-name').value.trim(),
      status: $('lot-status').value,
      details: $('lot-details').value.trim(),
      process: $('lot-process').value.trim(),
      crop: $('lot-crop').value.trim(),
      packaging: $('lot-packaging').value.trim(),
      spec: $('lot-spec').value.trim(),
      image: $('lot-image').value.trim()
    };
    if (!payload.name) return alert('Lot Name is required');

    try {
      if (editId) {
        const res = await fetch(apiUrl('/api/lots/' + encodeURIComponent(editId)), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const updated = await res.json();
          const idx = siteData.lots.findIndex((l) => l.id === editId);
          if (idx > -1) siteData.lots[idx] = updated;
          $('lot-form-card').classList.add('hidden');
          saveLocalCache(siteData);
          renderLots();
          setStatus('Updated lot ' + editId);
        }
      } else {
        const res = await fetch(apiUrl('/api/lots'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const created = await res.json();
          siteData.lots.push(created);
          $('lot-form-card').classList.add('hidden');
          saveLocalCache(siteData);
          renderLots();
          setStatus('Created lot ' + created.id);
        }
      }
    } catch (_) {
      setStatus('Cannot modify lots while offline', true);
    }
  });

  // --- INQUIRIES ---
  function renderInquiries() {
    const list = (siteData && siteData.inquiries) || [];
    $('stat-inquiries-count').textContent = list.length + ' Recorded';
    const pill = $('inquiries-count-pill');
    if (list.length > 0) {
      pill.textContent = list.length;
      pill.classList.remove('hidden');
    } else {
      pill.classList.add('hidden');
    }

    const container = $('inquiries-list');
    if (list.length === 0) {
      container.innerHTML =
        '<div class="p-6 text-center rounded-xl bg-surface-container/50 border border-white/[0.06] text-xs text-muted-gray">No B2B inquiries submitted yet. Requests submitted on the live site appear here automatically.</div>';
      return;
    }

    container.innerHTML = list
      .map(
        (inq) => `
      <div class="p-5 rounded-xl bg-surface-container/70 border border-white/[0.06] flex flex-col sm:flex-row justify-between gap-4">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 rounded text-[10px] uppercase font-mono bg-primary/15 text-primary">${escapeHtml(inq.type)}</span>
            <span class="text-xs font-mono text-soft-sand">${escapeHtml(inq.lotRef)}</span>
            <span class="text-[11px] text-muted-gray">• ${new Date(inq.timestamp).toLocaleString()}</span>
          </div>
          <div class="text-sm font-semibold text-warm-ivory">${escapeHtml(inq.name)} ${inq.company ? '— ' + escapeHtml(inq.company) : ''}</div>
          <div class="text-xs text-primary"><a href="mailto:${escapeHtml(inq.email)}">${escapeHtml(inq.email)}</a></div>
          ${inq.message ? `<p class="text-xs text-on-surface-variant pt-1">${escapeHtml(inq.message)}</p>` : ''}
        </div>
        <button type="button" onclick="window.deleteInquiry('${escapeHtml(inq.id)}')" class="self-start text-muted-gray hover:text-red-400 p-1.5">
          <span class="material-symbols-outlined text-base">delete</span>
        </button>
      </div>
    `
      )
      .join('');
  }

  window.deleteInquiry = async function (id) {
    try {
      const res = await fetch(apiUrl('/api/inquiries/' + encodeURIComponent(id)), {
        method: 'DELETE'
      });
      if (res.ok) {
        siteData.inquiries = siteData.inquiries.filter((i) => i.id !== id);
        saveLocalCache(siteData);
        renderInquiries();
        setStatus('Inquiry removed');
      }
    } catch (_) {
      setStatus('Cannot remove inquiry offline', true);
    }
  };

  async function refreshInquiries() {
    if (!navigator.onLine) return;
    try {
      const res = await fetch(apiUrl('/api/inquiries'));
      if (res.ok && siteData) {
        siteData.inquiries = await res.json();
        saveLocalCache(siteData);
        renderInquiries();
      }
    } catch (_) {}
  }

  $('refresh-inquiries-btn').addEventListener('click', async () => {
    await refreshInquiries();
    setStatus('Inquiries refreshed');
  });

  // --- PAYLOAD COLLECTORS ---
  function getHeroPayload() {
    const existingBadges = (siteData && siteData.hero && siteData.hero.badges) || [];
    return {
      eyebrow: $('hero-eyebrow').value,
      headlineLead: $('hero-headline-lead').value,
      headlineAccent: $('hero-headline-accent').value,
      narrative: $('hero-narrative').value,
      primaryCtaText: $('hero-primary-cta-text').value,
      primaryCtaLink: $('hero-primary-cta-link').value,
      secondaryCtaText: $('hero-secondary-cta-text').value,
      secondaryCtaLink: $('hero-secondary-cta-link').value,
      shaderLive: $('hero-shader-live').checked,
      mistDensity: parseInt($('hero-mist-density').value, 10),
      driftSpeed: parseFloat($('hero-drift-speed').value),
      colorGrading: activeGrading,
      backgroundImage: $('hero-bg-url').value,
      badges: existingBadges
    };
  }

  function getCompanyPayload() {
    const existing = (siteData.company && siteData.company.pillars) || [];
    const pillars = existing.map((p, i) => ({
      ...p,
      badge: document.querySelector(`[data-pillar-badge="${i}"]`)?.value ?? p.badge,
      title: document.querySelector(`[data-pillar-title="${i}"]`)?.value ?? p.title,
      ctaText: document.querySelector(`[data-pillar-cta="${i}"]`)?.value ?? p.ctaText,
      image: document.querySelector(`[data-pillar-image="${i}"]`)?.value ?? p.image,
      description: document.querySelector(`[data-pillar-desc="${i}"]`)?.value ?? p.description
    }));
    return {
      eyebrow: $('company-eyebrow').value,
      headlineLead: $('company-headline-lead').value,
      headlineAccent: $('company-headline-accent').value,
      introText: $('company-intro-text').value,
      pillars
    };
  }

  function getJourneyPayload() {
    const existing = (siteData.journey && siteData.journey.steps) || [];
    const steps = existing.map((s, i) => ({
      ...s,
      title: document.querySelector(`[data-step-title="${i}"]`)?.value ?? s.title,
      description: document.querySelector(`[data-step-desc="${i}"]`)?.value ?? s.description
    }));
    return {
      eyebrow: $('journey-eyebrow').value,
      title: $('journey-title').value,
      subtitle: $('journey-subtitle').value,
      steps
    };
  }

  function getFarmPayload() {
    return {
      eyebrow: $('farm-eyebrow').value,
      title: $('farm-title').value,
      description: $('farm-description').value,
      traceabilityText: $('farm-traceability').value,
      image: $('farm-image').value,
      location: $('farm-location').value,
      terroir: $('farm-terroir').value,
      varieties: $('farm-varieties').value,
      harvestProtocol: $('farm-harvest-protocol').value,
      ctaText: $('farm-cta').value
    };
  }

  function getProcessingPayload() {
    const existing = (siteData.processing && siteData.processing.methods) || [];
    const methods = existing.map((m, i) => ({
      ...m,
      title: document.querySelector(`[data-method-title="${i}"]`)?.value ?? m.title,
      description: document.querySelector(`[data-method-desc="${i}"]`)?.value ?? m.description
    }));
    return {
      eyebrow: $('processing-eyebrow').value,
      title: $('processing-title').value,
      subtitle: $('processing-subtitle').value,
      methods
    };
  }

  function getQualityPayload() {
    return {
      title: $('quality-title').value,
      description: $('quality-description').value,
      moistureTarget: parseFloat($('quality-moisture').value) || 10.8,
      waterActivity: $('quality-aw').value,
      screenCalibration: $('quality-screen').value,
      sampleId: $('quality-sample-id').value,
      sampleOrigin: $('quality-sample-origin').value,
      primaryDefects: $('quality-primary-defects').value,
      secondaryDefects: $('quality-secondary-defects').value,
      density: $('quality-density').value,
      odorColor: $('quality-odor').value,
      image: $('quality-image').value
    };
  }

  function getCuppingPayload() {
    const existing = (siteData.cupping && siteData.cupping.stages) || [];
    const stages = existing.map((st, i) => ({
      ...st,
      title: document.querySelector(`[data-stage-title="${i}"]`)?.value ?? st.title,
      description: document.querySelector(`[data-stage-desc="${i}"]`)?.value ?? st.description
    }));
    return {
      eyebrow: $('cupping-eyebrow').value,
      title: $('cupping-title').value,
      description: $('cupping-description').value,
      noticeText: $('cupping-notice').value,
      image: $('cupping-image').value,
      stages
    };
  }

  function getLotsSectionPayload() {
    return {
      eyebrow: $('lots-eyebrow').value,
      titleLead: $('lots-title-lead').value,
      titleAccent: $('lots-title-accent').value,
      description: $('lots-description').value
    };
  }

  function getJournalPayload() {
    const existing = (siteData.journal && siteData.journal.entries) || [];
    const entries = existing.map((en, i) => ({
      ...en,
      tag: document.querySelector(`[data-journal-tag="${i}"]`)?.value ?? en.tag,
      title: document.querySelector(`[data-journal-title="${i}"]`)?.value ?? en.title,
      image: document.querySelector(`[data-journal-image="${i}"]`)?.value ?? en.image,
      summary: document.querySelector(`[data-journal-summary="${i}"]`)?.value ?? en.summary,
      content: document.querySelector(`[data-journal-content="${i}"]`)?.value ?? en.content
    }));
    return {
      eyebrow: $('journal-eyebrow').value,
      title: $('journal-title').value,
      subtitle: $('journal-subtitle').value,
      entries
    };
  }

  function getCtaPayload() {
    return {
      eyebrow: $('cta-eyebrow').value,
      title: $('cta-title').value,
      description: $('cta-description').value,
      primaryBtnText: $('cta-primary-btn').value,
      secondaryBtnText: $('cta-secondary-btn').value,
      contactBtnText: $('cta-contact-btn').value,
      assurances: $('cta-assurances')
        .value.split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    };
  }

  function getTradePayload() {
    return {
      eyebrow: $('trade-eyebrow').value,
      titleLead: $('trade-title-lead').value,
      description: $('trade-description').value,
      address: $('trade-address').value,
      mapsUrl: $('trade-maps-url').value,
      email: $('trade-email').value,
      whatsapp: $('trade-whatsapp').value,
      originsStrip: $('trade-origins').value,
      contractTerms: $('trade-terms').value,
      footerTagline: $('trade-footer-tagline').value,
      footerDescription: $('trade-footer-desc').value
    };
  }

  const SECTION_GETTERS = {
    hero: getHeroPayload,
    company: getCompanyPayload,
    journey: getJourneyPayload,
    farm: getFarmPayload,
    processing: getProcessingPayload,
    quality: getQualityPayload,
    cupping: getCuppingPayload,
    lotsSection: getLotsSectionPayload,
    journal: getJournalPayload,
    cta: getCtaPayload,
    trade: getTradePayload
  };

  window.saveSection = async function (section) {
    const getter = SECTION_GETTERS[section];
    if (!getter) return;
    const payload = getter();
    if (siteData) {
      siteData[section] = payload;
      saveLocalCache(siteData);
    }

    setStatus('Saving ' + section + '...');
    try {
      if (!navigator.onLine) throw new Error('offline');
      const res = await fetch(apiUrl('/api/content/' + section), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Save failed');
      setStatus('Saved ' + section + ' at ' + new Date().toLocaleTimeString());
    } catch (err) {
      queuePendingSync({ [section]: payload });
      setStatus('Saved ' + section + ' to offline queue (auto-syncs when online)', true);
    }
  };

  // --- PUBLISH ALL SECTIONS ---
  const publishBtn = $('publish-btn');
  publishBtn.addEventListener('click', async () => {
    const originalHtml = publishBtn.innerHTML;
    publishBtn.disabled = true;
    publishBtn.innerHTML =
      '<span class="material-symbols-outlined text-base animate-spin">sync</span><span>Publishing...</span>';

    const fullPayload = {};
    for (const [key, getter] of Object.entries(SECTION_GETTERS)) {
      fullPayload[key] = getter();
      if (siteData) siteData[key] = fullPayload[key];
    }
    if (siteData) saveLocalCache(siteData);

    try {
      if (!navigator.onLine) throw new Error('offline');
      const res = await fetch(apiUrl('/api/content'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullPayload)
      });
      if (!res.ok) throw new Error('Publish failed');

      localStorage.removeItem(PENDING_SYNC_KEY);
      publishBtn.innerHTML =
        '<span class="material-symbols-outlined text-base">check</span><span>Published Live!</span>';
      publishBtn.classList.remove('bg-primary-container', 'hover:bg-primary');
      publishBtn.classList.add('bg-emerald-500', 'text-white');
      setStatus('Published all sections at ' + new Date().toLocaleTimeString());

      setTimeout(() => {
        publishBtn.innerHTML = originalHtml;
        publishBtn.disabled = false;
        publishBtn.classList.remove('bg-emerald-500', 'text-white');
        publishBtn.classList.add('bg-primary-container', 'hover:bg-primary');
      }, 2000);
    } catch (err) {
      queuePendingSync(fullPayload);
      publishBtn.innerHTML = originalHtml;
      publishBtn.disabled = false;
      setStatus('Cached offline — will auto-publish on reconnect', true);
    }
  });

  function populateFormFromSiteData(loadedData) {
    siteData = loadedData;

    const h = siteData.hero || {};
    $('hero-eyebrow').value = h.eyebrow || '';
    $('hero-headline-lead').value = h.headlineLead || '';
    $('hero-headline-accent').value = h.headlineAccent || '';
    $('hero-narrative').value = h.narrative || '';
    $('hero-primary-cta-text').value = h.primaryCtaText || '';
    $('hero-primary-cta-link').value = h.primaryCtaLink || '#export-lots';
    $('hero-secondary-cta-text').value = h.secondaryCtaText || '';
    $('hero-secondary-cta-link').value = h.secondaryCtaLink || '#company-intro';
    $('hero-shader-live').checked = h.shaderLive !== false;
    $('shader-live-label').textContent = h.shaderLive !== false ? 'Shader Live' : 'Shader Paused';
    $('hero-mist-density').value = h.mistDensity || 65;
    $('mist-density-readout').textContent = (h.mistDensity || 65) + '%';
    $('hero-drift-speed').value = h.driftSpeed || 0.12;
    $('drift-speed-readout').textContent = parseFloat(h.driftSpeed || 0.12).toFixed(2) + 'x';
    $('hero-bg-url').value = h.backgroundImage || '';
    setGradingUI(h.colorGrading || 'Bahar Tan & Smoke');
    renderBadges();

    const c = siteData.company || {};
    $('company-eyebrow').value = c.eyebrow || '';
    $('company-headline-lead').value = c.headlineLead || '';
    $('company-headline-accent').value = c.headlineAccent || '';
    $('company-intro-text').value = c.introText || '';

    const j = siteData.journey || {};
    $('journey-eyebrow').value = j.eyebrow || '';
    $('journey-title').value = j.title || '';
    $('journey-subtitle').value = j.subtitle || '';

    const f = siteData.farm || {};
    $('farm-eyebrow').value = f.eyebrow || '';
    $('farm-title').value = f.title || '';
    $('farm-description').value = f.description || '';
    $('farm-traceability').value = f.traceabilityText || '';
    $('farm-image').value = f.image || '';
    $('farm-location').value = f.location || '';
    $('farm-terroir').value = f.terroir || '';
    $('farm-varieties').value = f.varieties || '';
    $('farm-harvest-protocol').value = f.harvestProtocol || '';
    $('farm-cta').value = f.ctaText || '';

    const pr = siteData.processing || {};
    $('processing-eyebrow').value = pr.eyebrow || '';
    $('processing-title').value = pr.title || '';
    $('processing-subtitle').value = pr.subtitle || '';

    const q = siteData.quality || {};
    $('quality-title').value = q.title || '';
    $('quality-description').value = q.description || '';
    $('quality-moisture').value = q.moistureTarget ?? 10.8;
    $('quality-aw').value = q.waterActivity || '';
    $('quality-screen').value = q.screenCalibration || '';
    $('quality-sample-id').value = q.sampleId || '';
    $('quality-sample-origin').value = q.sampleOrigin || '';
    $('quality-primary-defects').value = q.primaryDefects || '';
    $('quality-secondary-defects').value = q.secondaryDefects || '';
    $('quality-density').value = q.density || '';
    $('quality-odor').value = q.odorColor || '';
    $('quality-image').value = q.image || '';

    const cp = siteData.cupping || {};
    $('cupping-eyebrow').value = cp.eyebrow || '';
    $('cupping-title').value = cp.title || '';
    $('cupping-description').value = cp.description || '';
    $('cupping-notice').value = cp.noticeText || '';
    $('cupping-image').value = cp.image || '';

    const ls = siteData.lotsSection || {};
    $('lots-eyebrow').value = ls.eyebrow || '';
    $('lots-title-lead').value = ls.titleLead || '';
    $('lots-title-accent').value = ls.titleAccent || '';
    $('lots-description').value = ls.description || '';

    const jr = siteData.journal || {};
    $('journal-eyebrow').value = jr.eyebrow || '';
    $('journal-title').value = jr.title || '';
    $('journal-subtitle').value = jr.subtitle || '';

    const cta = siteData.cta || {};
    $('cta-eyebrow').value = cta.eyebrow || '';
    $('cta-title').value = cta.title || '';
    $('cta-description').value = cta.description || '';
    $('cta-primary-btn').value = cta.primaryBtnText || '';
    $('cta-secondary-btn').value = cta.secondaryBtnText || '';
    $('cta-contact-btn').value = cta.contactBtnText || '';
    $('cta-assurances').value = Array.isArray(cta.assurances) ? cta.assurances.join(', ') : '';

    const t = siteData.trade || {};
    $('trade-eyebrow').value = t.eyebrow || '';
    $('trade-title-lead').value = t.titleLead || '';
    $('trade-description').value = t.description || '';
    $('trade-address').value = t.address || '';
    $('trade-maps-url').value = t.mapsUrl || 'https://maps.app.goo.gl/RGVC87J7JkkwQqcj7';
    $('trade-email').value = t.email || '';
    $('trade-whatsapp').value = t.whatsapp || '';
    $('trade-origins').value = t.originsStrip || '';
    $('trade-terms').value = t.contractTerms || '';
    $('trade-footer-tagline').value = t.footerTagline || '';
    $('trade-footer-desc').value = t.footerDescription || '';

    renderDynamicSubEditors();
    renderLots();
    renderInquiries();
    updatePreview();
  }

  // --- HYDRATE ALL SECTIONS FROM DATABASE (WITH OFFLINE FALLBACK) ---
  async function loadContent() {
    try {
      const res = await fetch(apiUrl('/api/content'));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      saveLocalCache(data);
      populateFormFromSiteData(data);
      setStatus('Live data loaded');
      await flushPendingSync();
      return;
    } catch (err) {
      console.warn('Live API unreachable, checking offline cache:', err);
    }

    try {
      const cached = localStorage.getItem(CMS_CACHE_KEY);
      if (cached) {
        populateFormFromSiteData(JSON.parse(cached));
        setStatus('Loaded from offline cache', true);
        return;
      }
    } catch (_) {}

    try {
      const staticRes = await fetch('/data/site-data.json');
      if (staticRes.ok) {
        const staticData = await staticRes.json();
        populateFormFromSiteData(staticData);
        setStatus('Loaded baseline data (offline)', true);
        return;
      }
    } catch (_) {}

    setStatus('API offline — no cached CMS snapshot found', true);
  }

  window.addEventListener('online', async () => {
    setStatus('Connection restored — syncing...');
    await flushPendingSync();
    await loadContent();
  });

  window.addEventListener('offline', () => {
    setStatus('Offline mode active — edits saved to local queue', true);
  });

  registerServiceWorker();
  loadContent();
  setInterval(refreshInquiries, 15000);
})();
