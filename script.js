/* CEO custom JS (Sneat)
 *
 * Fitur:
 * 1) Footer year otomatis.
 * 2) Tombol Aksi (Lihat / Edit / Hapus) berfungsi untuk demo statis (tanpa backend):
 *    - Lihat: buka modal detail (khusus link yang href="#")
 *    - Edit: buka modal form, simpan akan update row
 *    - Hapus: konfirmasi lalu hapus row dan re-number kolom "#"
 * 3) Tombol Tambah berfungsi (button ditulis di HTML).
 * 4) Mini Calendar (khusus halaman Kalender) tetap jalan.
 */
(function () {
  'use strict';

  // ==============================================================
  // Theme (Light / Dark) - custom for Sneat FREE
  // - FREE version doesn't ship dark theme css, so we override via our style.css
  // - Persist selection in localStorage
  // ==============================================================
  const THEME_KEY = 'ceoTheme';
  const htmlEl = document.documentElement;

  function getSystemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function getSavedTheme() {
    const t = (localStorage.getItem(THEME_KEY) || '').trim();
    return (t === 'dark' || t === 'light') ? t : '';
  }

  function applyTheme(theme) {
    const t = (theme === 'dark') ? 'dark' : 'light';
    htmlEl.setAttribute('data-ceo-theme', t);

    // optional: keep Sneat's own class for compatibility (even if free css is light-only)
    htmlEl.classList.toggle('dark-style', t === 'dark');
    htmlEl.classList.toggle('light-style', t !== 'dark');

    const btn = document.getElementById('ceoThemeToggle');
    if (btn) {
      btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', t === 'dark' ? 'Light mode' : 'Dark mode');
      const icon = btn.querySelector('i');
      if (icon) icon.className = t === 'dark' ? 'bx bx-sun' : 'bx bx-moon';
    }
  }

  function ensureThemeToggle() {
    // Sneat navbar right area
    const ul = document.querySelector('.navbar-nav.flex-row.align-items-center.ms-auto');
    if (!ul) return;
    if (document.getElementById('ceoThemeToggle')) return;

    const li = document.createElement('li');
    li.className = 'nav-item me-2';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'ceoThemeToggle';
    btn.className = 'btn btn-icon btn-outline-secondary btn-sm';
    btn.innerHTML = '<i class="bx bx-moon"></i>';
    btn.addEventListener('click', () => {
      const current = htmlEl.getAttribute('data-ceo-theme') === 'dark' ? 'dark' : 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });

    li.appendChild(btn);
    // inject before user dropdown (last item usually avatar)
    ul.insertBefore(li, ul.firstElementChild);
  }

  // init theme ASAP (before heavy init)
  const savedTheme = getSavedTheme();
  applyTheme(savedTheme || getSystemTheme());
  ensureThemeToggle();

  // If user never chooses manually, follow system changes
  if (!savedTheme && window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener?.('change', () => applyTheme(getSystemTheme()));
  }

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ==============================================================
  // Footer year
  // ==============================================================
  const yn = $('#yearNow');
  if (yn) yn.textContent = String(new Date().getFullYear());


  // ==============================================================
  // Sidebar Toggle (Hamburger)
  // IMPORTANT:
  // - Sneat sudah punya menu.js + main.js yang meng-handle `.layout-menu-toggle`.
  // - Jika kita toggle lagi via custom JS, klik hamburger bisa DOUBLE-trigger
  //   (efeknya: layout "geser ke samping" aneh lalu balik).
  // - Jadi di sini kita HANYA:
  //   (a) restore state collapse desktop dari localStorage,
  //   (b) listen pasca-click untuk menyimpan state terbaru.
  // ==============================================================
  const MENU_KEY = 'ceoMenuCollapsed';

  function isDesktop() {
    return window.innerWidth >= 1200; // Bootstrap xl breakpoint
  }

  function applyMenuCollapsed(collapsed) {
    htmlEl.classList.toggle('layout-menu-collapsed', !!collapsed);
  }

  // restore saved state (desktop only)
  const savedMenu = localStorage.getItem(MENU_KEY);
  if (savedMenu === '1' && isDesktop()) applyMenuCollapsed(true);

  // After Sneat handles the toggle, persist the result.
  document.addEventListener(
    'click',
    (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (!t.closest('a.layout-menu-toggle, .layout-menu-toggle a, .layout-menu-toggle')) return;

      // delay: wait Sneat's handler to finish first
      window.setTimeout(() => {
        if (!isDesktop()) return;
        const collapsed = htmlEl.classList.contains('layout-menu-collapsed');
        localStorage.setItem(MENU_KEY, collapsed ? '1' : '0');
      }, 0);
    },
    true // capture phase
  );

  // keep state sane when resizing
  window.addEventListener('resize', () => {
    if (!isDesktop()) {
      htmlEl.classList.remove('layout-menu-collapsed');
    } else if (localStorage.getItem(MENU_KEY) === '1') {
      applyMenuCollapsed(true);
    }
  });

  // ==============================================================
  // Navbar Search (search menu items in sidebar)
  // ==============================================================
  function buildMenuIndex() {
    return $$('#layout-menu a.menu-link[href]').map((a) => {
      const title = (a.querySelector('div')?.textContent || a.textContent || '').trim();
      const href = (a.getAttribute('href') || '').trim();
      const icon = a.querySelector('i')?.className || 'bx bx-right-arrow-alt';
      return {
        title,
        href,
        icon,
        hay: (title + ' ' + href).toLowerCase(),
      };
    }).filter((x) => x.title && x.href && !x.href.startsWith('javascript'));
  }

  const MENU_INDEX = buildMenuIndex();

  function initNavbarSearch() {
    const input = $('#ceoNavSearch');
    if (!input) return;

    const menuEl = input.parentElement?.querySelector('.ceo-search-menu');
    if (!menuEl) return;

    let activeIndex = -1;
    let currentResults = [];

    function close() {
      menuEl.classList.remove('show');
      menuEl.innerHTML = '';
      activeIndex = -1;
      currentResults = [];
    }

    function open(results) {
      currentResults = results;
      menuEl.innerHTML = results.map((r, i) => `
        <a class="dropdown-item d-flex align-items-center gap-2 ${i === 0 ? 'active' : ''}" href="${r.href}" data-idx="${i}">
          <i class="${r.icon}"></i>
          <span class="flex-grow-1">${r.title}</span>
        </a>
      `).join('');

      activeIndex = results.length ? 0 : -1;
      if (results.length) menuEl.classList.add('show');
      else close();
    }

    function setActive(next) {
      const items = $$('a.dropdown-item', menuEl);
      if (!items.length) return;
      activeIndex = Math.max(0, Math.min(items.length - 1, next));
      items.forEach((it, idx) => it.classList.toggle('active', idx === activeIndex));
      items[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) return close();
      const results = MENU_INDEX
        .filter((m) => m.hay.includes(q))
        .slice(0, 8);
      open(results);
    });

    input.addEventListener('keydown', (e) => {
      if (!menuEl.classList.contains('show')) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(activeIndex - 1);
      } else if (e.key === 'Enter') {
        const pick = currentResults[activeIndex] || currentResults[0];
        if (pick) {
          e.preventDefault();
          window.location.href = pick.href;
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    });

    // click on suggestion
    menuEl.addEventListener('click', (e) => {
      const a = e.target.closest('a.dropdown-item');
      if (!a) return;
      // normal navigation will happen
      close();
    });

    // close when clicking outside
    document.addEventListener('click', (e) => {
      if (e.target === input) return;
      if (menuEl.contains(e.target)) return;
      close();
    });

    // close on blur (after click)
    input.addEventListener('blur', () => setTimeout(close, 120));
  }

  initNavbarSearch();

  // ==============================================================
  // CRUD Tables (Static demo)
  // ==============================================================
  function getTableMeta(table) {
    const ths = $$('.table thead th', table).map((th) => th.textContent.trim());
    const aksiIdx = ths.findIndex((t) => t.toLowerCase() === 'aksi');
    return { ths, aksiIdx };
  }

  function getCardTitleFromTable(table) {
    const card = table.closest('.card');
    const header = card ? card.querySelector('.card-header') : null;
    const title = header ? header.textContent.trim() : '';
    return title || 'Data';
  }

  function ensureCrudModal() {
    let el = $('#crudModal');
    if (el) return el;

    el = document.createElement('div');
    el.className = 'modal fade';
    el.id = 'crudModal';
    el.tabIndex = -1;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `
      <div class="modal-dialog modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title" id="crudModalTitle">Detail</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body" id="crudModalBody"></div>
          <div class="modal-footer" id="crudModalFooter">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Tutup</button>
            <button type="button" class="btn btn-primary" id="crudModalSaveBtn">Simpan</button>
          </div>
        </div>
      </div>
    `.trim();
    document.body.appendChild(el);
    return el;
  }

  function openModal({ mode, title, fields, onSave }) {
    const modalEl = ensureCrudModal();
    const titleEl = $('#crudModalTitle', modalEl);
    const bodyEl = $('#crudModalBody', modalEl);
    const footerEl = $('#crudModalFooter', modalEl);
    const saveBtn = $('#crudModalSaveBtn', modalEl);

    titleEl.textContent = title;
    bodyEl.innerHTML = '';

    if (mode === 'view') {
      footerEl.classList.add('d-none');
      const dl = document.createElement('dl');
      dl.className = 'row mb-0';
      fields.forEach((f) => {
        const dt = document.createElement('dt');
        dt.className = 'col-5 text-muted fw-semibold';
        dt.textContent = f.label;

        const dd = document.createElement('dd');
        dd.className = 'col-7';
        dd.textContent = f.value ?? '';

        dl.appendChild(dt);
        dl.appendChild(dd);
      });
      bodyEl.appendChild(dl);
    } else {
      footerEl.classList.remove('d-none');
      const form = document.createElement('form');
      form.id = 'crudForm';
      form.className = 'vstack gap-3';

      fields.forEach((f, idx) => {
        const wrap = document.createElement('div');
        wrap.className = 'form-group';
        const label = document.createElement('label');
        label.className = 'form-label';
        label.textContent = f.label;
        const input = document.createElement('input');
        input.className = 'form-control';
        input.type = 'text';
        input.value = f.value ?? '';
        input.dataset.index = String(idx);
        wrap.appendChild(label);
        wrap.appendChild(input);
        form.appendChild(wrap);
      });
      bodyEl.appendChild(form);

      saveBtn.onclick = () => {
        const inputs = $$('input.form-control', bodyEl);
        const values = fields.map((f, i) => ({
          ...f,
          value: inputs[i] ? inputs[i].value.trim() : (f.value ?? ''),
        }));
        onSave(values);
        modal.hide();
      };
    }

    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
  }

  function getRowFields(row, table) {
    const { ths, aksiIdx } = getTableMeta(table);
    const tds = $$('td', row);

    const fields = [];
    for (let i = 0; i < tds.length; i++) {
      if (i === 0) continue; // skip "#"
      if (aksiIdx !== -1 && i === aksiIdx) continue; // skip "Aksi"

      const cell = tds[i];
      const badge = cell.querySelector('.badge');
      fields.push({
        key: String(i),
        label: ths[i] || `Kolom ${i + 1}`,
        value: badge ? badge.textContent.trim() : cell.textContent.trim(),
        _cell: cell,
        _badge: badge,
      });
    }
    return fields;
  }

  function renumber(table) {
    const rows = $$('.table tbody tr', table);
    rows.forEach((tr, idx) => {
      const first = tr.querySelector('td');
      if (first) first.textContent = String(idx + 1);
    });
  }

  function buildActionsCell(viewHref) {
    const td = document.createElement('td');
    td.className = 'tdActions';
    td.innerHTML = `
      <div class="d-flex justify-content-center gap-2">
        <a aria-label="Lihat" class="btn btn-sm btn-icon btn-primary" href="${viewHref || '#'}" title="Lihat">
          <i class="bx bx-show"></i>
        </a>
        <button aria-label="Edit" class="btn btn-sm btn-icon btn-outline-primary" title="Edit" type="button">
          <i class="bx bx-edit-alt"></i>
        </button>
        <button aria-label="Hapus" class="btn btn-sm btn-icon btn-outline-danger" title="Hapus" type="button">
          <i class="bx bx-trash"></i>
        </button>
      </div>
    `.trim();
    return td;
  }

  function initCrudTables() {

    // delegated click
    document.addEventListener('click', (e) => {
      const target = e.target.closest('button, a');
      if (!target) return;

      // Tambah
      if (target.matches('button.crud-add-btn')) {
        const card = target.closest('.card');
        const table = card ? card.querySelector('table.table') : null;
        if (!table) return;

        const title = getCardTitleFromTable(table);
        const { ths, aksiIdx } = getTableMeta(table);

        const fields = [];
        for (let i = 1; i < ths.length; i++) {
          if (aksiIdx !== -1 && i === aksiIdx) continue;
          fields.push({ key: String(i), label: ths[i], value: '' });
        }

        openModal({
          mode: 'add',
          title: `Tambah ${title}`,
          fields,
          onSave: (values) => {
            const tbody = table.querySelector('tbody');
            if (!tbody) return;

            const tr = document.createElement('tr');
            const tdIndex = document.createElement('td');
            tdIndex.textContent = String((tbody.querySelectorAll('tr').length || 0) + 1);
            tr.appendChild(tdIndex);

            values.forEach((v) => {
              const td = document.createElement('td');
              td.textContent = v.value;
              tr.appendChild(td);
            });

            tr.appendChild(buildActionsCell('#'));
            tbody.appendChild(tr);
          },
        });
        return;
      }

      // aksi per-row
      const actionsCell = target.closest('.tdActions');
      if (!actionsCell) return;

      const row = target.closest('tr');
      const table = target.closest('table');
      if (!row || !table) return;

      const label = (target.getAttribute('aria-label') || target.getAttribute('title') || '').toLowerCase();
      const isAnchor = target.tagName.toLowerCase() === 'a';
      const href = isAnchor ? (target.getAttribute('href') || '') : '';

      // Lihat
      if (label.includes('lihat') || label.includes('view')) {
        // kalau href bukan #, biarkan pindah halaman (detail page memang ada)
        if (isAnchor && href && href !== '#') return;
        e.preventDefault();

        const title = getCardTitleFromTable(table);
        const fields = getRowFields(row, table);
        openModal({ mode: 'view', title: `Detail ${title}`, fields, onSave: () => {} });
        return;
      }

      // Edit
      if (label.includes('edit')) {
        e.preventDefault();
        const title = getCardTitleFromTable(table);
        const fields = getRowFields(row, table);

        openModal({
          mode: 'edit',
          title: `Edit ${title}`,
          fields,
          onSave: (values) => {
            values.forEach((v) => {
              if (!v._cell) return;
              if (v._badge) v._badge.textContent = v.value;
              else v._cell.textContent = v.value;
            });
          },
        });
        return;
      }

      // Hapus
      if (label.includes('hapus') || label.includes('delete')) {
        e.preventDefault();
        const title = getCardTitleFromTable(table);
        const ok = window.confirm(`Hapus data dari "${title}" ini?`);
        if (!ok) return;
        row.remove();
        renumber(table);
      }
    });
  }



  // ==============================================================
  // Inventaris - Quick Add (Kelola Inventaris) -> append to table
  // ==============================================================
  function initInventarisQuickForm() {
    const btn = document.getElementById('invQuickAddBtn');
    const table = document.getElementById('tblInventaris');
    const kodeEl = document.getElementById('invKode');
    const namaEl = document.getElementById('invNama');
    const katEl = document.getElementById('invKategori');
    const jmlEl = document.getElementById('invJumlah');
    const kondEl = document.getElementById('invKondisi');
    const lokEl = document.getElementById('invLokasi');

    if (!btn || !table) return;

    function nextKode() {
      const rows = $$('tbody tr', table);
      const last = rows.length ? rows[rows.length - 1].querySelectorAll('td')[1]?.textContent?.trim() : '';
      const m = /INV-(\d+)/i.exec(String(last || ''));
      const n = m ? Number(m[1]) + 1 : (rows.length + 1);
      return 'INV-' + String(n).padStart(3, '0');
    }

    function refreshKode() {
      if (kodeEl) kodeEl.value = nextKode();
    }

    refreshKode();

    btn.addEventListener('click', (e) => {
      e.preventDefault();

      const nama = (namaEl?.value || '').trim();
      if (!nama) {
        namaEl?.focus();
        return;
      }

      const kode = nextKode();
      const kat = (katEl?.value || '').trim() || '-';
      const jml = String(Number(jmlEl?.value || 1) || 1);
      const kond = (kondEl?.value || '').trim() || '-';
      const lok = (lokEl?.value || '').trim() || '-';

      const tbody = table.querySelector('tbody');
      if (!tbody) return;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td></td>
        <td>${escapeHtml(kode)}</td>
        <td>${escapeHtml(nama)}</td>
        <td>${escapeHtml(kat)}</td>
        <td>${escapeHtml(jml)}</td>
        <td>${escapeHtml(kond)}</td>
        <td>${escapeHtml(lok)}</td>
      `.trim();

      tr.appendChild(buildActionsCell('#'));
      tbody.appendChild(tr);
      renumber(table);

      if (namaEl) namaEl.value = '';
      if (lokEl) lokEl.value = '';
      if (jmlEl) jmlEl.value = '1';
      refreshKode();
    });
  }

  initCrudTables();
  initInventarisQuickForm();

  // ==============================================================
  // Generic helpers (Approve / Clear input)
  // ==============================================================
  document.addEventListener('click', (e) => {
    const approveBtn = e.target.closest('[data-ceo-approve]');
    if (approveBtn) {
      const ok = window.confirm('Approval data ini?');
      if (ok) window.alert('Approval berhasil (demo).');
      return;
    }

    const clearBtn = e.target.closest('[data-ceo-clear]');
    if (clearBtn) {
      const sel = clearBtn.getAttribute('data-ceo-clear') || '';
      const input = sel ? document.querySelector(sel) : null;
      if (input && 'value' in input) {
        input.value = '';
        input.focus?.();
      }
    }
  });

  // ==============================================================
  // Notifikasi page (Kirim/Terima + Riwayat)
  // ==============================================================
  function initNotifikasiPage() {
    const untuk = $('#notifUntuk');
    const targets = $('#notifTargets');
    const hint = $('#notifHint');

    function syncTargets() {
      if (!untuk || !targets) return;
      const isCustom = untuk.value === 'custom';
      targets.classList.toggle('d-none', !isCustom);
      if (hint) hint.classList.toggle('d-none', !isCustom);
    }

    if (untuk) {
      untuk.addEventListener('change', syncTargets);
      syncTargets();
    }

    // submit add to history table (demo)
    const form = $('#ceoNotifForm');
    const body = $('#notifHistoryBody');
    if (form && body) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();

        const judul = ($('#notifJudul')?.value || '').trim();
        const isi = ($('#notifIsi')?.value || '').trim();
        const type = ($('#notifType')?.value || '').trim();
        const untukVal = ($('#notifUntuk')?.value || '').trim();

        if (!judul || !isi || !type || !untukVal) {
          window.alert('Lengkapi form notifikasi terlebih dahulu.');
          return;
        }

        let targetText = 'Semua';
        if (untukVal === 'custom') {
          const picks = $$('#notifTargets input[type="checkbox"]:checked').map((c) => c.value);
          if (!picks.length) {
            window.alert('Pilih minimal 1 target.');
            return;
          }
          targetText = picks.join(', ');
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td></td>
          <td>${escapeHtml(judul)}</td>
          <td>${escapeHtml(isi)}</td>
          <td><span class="badge bg-label-primary">${escapeHtml(type)}</span></td>
          <td><span>${escapeHtml(targetText)}</span></td>
        `.trim();

        body.insertBefore(tr, body.firstElementChild);
        renumberSimple(body);

        // reset
        form.reset();
        $$('#notifTargets input[type="checkbox"]').forEach((c) => (c.checked = false));
        syncTargets();
      });
    }

    // search filter (history)
    const search = $('#notifSearch');
    const table = $('#notifHistoryTable');
    if (search && table) {
      search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        const rows = $$('#notifHistoryBody tr', table);
        rows.forEach((tr) => {
          const hay = tr.textContent.toLowerCase();
          tr.style.display = !q || hay.includes(q) ? '' : 'none';
        });
      });
    }

    // search filter (inbox)
    const inboxSearch = $('#notifInboxSearch');
    const inboxTable = $('#notifInboxTable');
    if (inboxSearch && inboxTable) {
      inboxSearch.addEventListener('input', () => {
        const q = inboxSearch.value.trim().toLowerCase();
        const rows = $$('#notifInboxTable tbody tr');
        rows.forEach((tr) => {
          const hay = tr.textContent.toLowerCase();
          tr.style.display = !q || hay.includes(q) ? '' : 'none';
        });
      });
    }
  }

  function renumberSimple(tbody) {
    const rows = Array.from(tbody.querySelectorAll('tr'));
    let n = 1;
    rows.forEach((tr) => {
      if (tr.style.display === 'none') return;
      const td = tr.querySelector('td');
      if (td) td.textContent = String(n++);
    });
    // also renumber hidden rows to keep stable order
    rows.forEach((tr) => {
      if (tr.style.display !== 'none') return;
      const td = tr.querySelector('td');
      if (td && !td.textContent.trim()) td.textContent = '–';
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  initNotifikasiPage();

  // ==============================================================
  // Diskusi - WhatsApp-like (static demo, localStorage)
  // ==============================================================
  function initDiskusiWA() {
    const app = document.getElementById('waDiscussApp');
    if (!app) return;

    const bs = window.bootstrap;

    // Elements
    const chatListEl = document.getElementById('waChatList');
    const chatSearchEl = document.getElementById('waChatSearch');

    const titleEl = document.getElementById('waChatTitle');
    const subEl = document.getElementById('waChatSub');
    const avatarEl = document.getElementById('waChatAvatar');

    const msgListEl = document.getElementById('waMsgList');
    const msgInputEl = document.getElementById('waMsgInput');
    const sendBtn = document.getElementById('waSendBtn');

    const newGroupBtn = document.getElementById('waNewGroupBtn');
    const membersBtn = document.getElementById('waMembersBtn');
    const clearBtn = document.getElementById('waClearChatBtn');
    const attachImgBtn = document.querySelector('[data-wa-attach="image"]');
    const attachFileBtn = document.querySelector('[data-wa-attach="file"]');
    const imgInput = document.getElementById('waImgInput');
    const fileInput = document.getElementById('waFileInput');
    const emojiBtn = document.getElementById('waEmojiBtn');
    const stickerBtn = document.getElementById('waStickerBtn');
    const emojiPanel = document.getElementById('waEmojiPanel');
    const stickerPanel = document.getElementById('waStickerPanel');

    const searchMsgBtn = document.getElementById('waSearchMsgBtn');

    // Modals
    const groupModalEl = document.getElementById('waGroupModal');
    const createGroupBtn = document.getElementById('waCreateGroupBtn');
    const groupNameEl = document.getElementById('waGroupName');
    const groupPickerEl = document.getElementById('waGroupMemberPicker');

    const membersModalEl = document.getElementById('waMembersModal');
    const memberPickerEl = document.getElementById('waMemberPicker');
    const memberSearchEl = document.getElementById('waMemberSearch');
    const saveMembersBtn = document.getElementById('waSaveMembersBtn');

    const previewModalEl = document.getElementById('waPreviewModal');
    const previewBodyEl = document.getElementById('waPreviewBody');

    const searchModalEl = document.getElementById('waSearchModal');
    const searchInputEl = document.getElementById('waSearchInput');
    const searchResultsEl = document.getElementById('waSearchResults');

    const renameModalEl = document.getElementById('waRenameModal');
    const renameInputEl = document.getElementById('waRenameInput');
    const renameSaveBtn = document.getElementById('waRenameSaveBtn');
    const renameBtn = document.getElementById('waRenameGroupBtn');

    if (!chatListEl || !msgListEl || !msgInputEl || !sendBtn) return;

    const groupModal = (bs?.Modal && groupModalEl) ? new bs.Modal(groupModalEl) : null;
    const membersModal = (bs?.Modal && membersModalEl) ? new bs.Modal(membersModalEl) : null;
    const previewModal = (bs?.Modal && previewModalEl) ? new bs.Modal(previewModalEl) : null;
    const searchModal = (bs?.Modal && searchModalEl) ? new bs.Modal(searchModalEl) : null;
    const renameModal = (bs?.Modal && renameModalEl) ? new bs.Modal(renameModalEl) : null;

    // Storage keys
    const GROUPS_KEY = 'waDiscussGroups';
    const ACTIVE_KEY = 'waDiscussActiveGroup';
    const MSG_KEY_PREFIX = 'waDiscussMsgs::';
    const MEM_KEY_PREFIX = 'waDiscussMembers::';

    const nowISO = () => new Date().toISOString();
    const uid = () => Math.random().toString(16).slice(2) + Date.now().toString(16);

    /** @type {{id:string,name:string,createdAt:string,avatar?:string}[]} */
    let groups = readJSON(GROUPS_KEY, []);
    if (!Array.isArray(groups) || groups.length === 0) {
      groups = [
        { id: 'g_umum', name: 'Umum', createdAt: nowISO() },
        { id: 'g_hr', name: 'HR & Payroll', createdAt: nowISO() },
        { id: 'g_ops', name: 'Operasional', createdAt: nowISO() },
      ];
      writeJSON(GROUPS_KEY, groups);

      // default members
      writeJSON(MEM_KEY_PREFIX + 'g_umum', ['Ahmad', 'Budi', 'Dewi', 'Rani']);
      writeJSON(MEM_KEY_PREFIX + 'g_hr', ['Siti', 'Nina', 'Putri']);
      writeJSON(MEM_KEY_PREFIX + 'g_ops', ['Fajar', 'Andi', 'Rizky', 'Yoga']);
    }

    const employees = [
      'Ahmad',
      'Budi',
      'Dewi',
      'Rani',
      'Fajar',
      'Siti',
      'Andi',
      'Nina',
      'Rizky',
      'Putri',
      'Yoga',
      'Dimas',
    ];

    let activeId = (localStorage.getItem(ACTIVE_KEY) || '').trim();
    if (!activeId || !groups.some((g) => g.id === activeId)) activeId = groups[0].id;

    function readJSON(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    }
    function writeJSON(key, val) {
      localStorage.setItem(key, JSON.stringify(val));
    }

    function getMembers(groupId) {
      const m = readJSON(MEM_KEY_PREFIX + groupId, []);
      const arr = Array.isArray(m) ? m : [];
      return arr;
    }
    function setMembers(groupId, members) {
      const uniq = Array.from(new Set((members || []).filter(Boolean)));
      writeJSON(MEM_KEY_PREFIX + groupId, uniq);
    }

    function getMsgs(groupId) {
      const msgs = readJSON(MSG_KEY_PREFIX + groupId, []);
      return Array.isArray(msgs) ? msgs : [];
    }
    function setMsgs(groupId, msgs) {
      writeJSON(MSG_KEY_PREFIX + groupId, msgs);
    }

    function insertAtCursor(input, text) {
      if (!input) return;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      const v = input.value;
      input.value = v.slice(0, start) + text + v.slice(end);
      const next = start + text.length;
      input.setSelectionRange(next, next);
      input.focus();
    }

    function togglePanel(panel) {
      if (!panel) return;
      const show = !panel.classList.contains('show');
      // close both first
      emojiPanel?.classList.remove('show');
      stickerPanel?.classList.remove('show');
      if (show) panel.classList.add('show');
    }

    function fmtTime(iso) {
      try {
        const d = new Date(iso);
        return d.toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' });
      } catch {
        return '';
      }
    }
    function fmtDateTime(iso) {
      try {
        const d = new Date(iso);
        return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      } catch {
        return '';
      }
    }

    function getLastPreview(groupId) {
      const msgs = getMsgs(groupId);
      const last = msgs[msgs.length - 1];
      if (!last) return { text: 'Belum ada pesan', time: '' };
      const t = (last.text || '').trim();
      if (t) return { text: t, time: fmtTime(last.at) };
      const att = (last.attachments || [])[0];
      if (att?.kind === 'image') return { text: '📷 Foto', time: fmtTime(last.at) };
      if (att?.kind === 'file') return { text: '📎 ' + (att.name || 'Dokumen'), time: fmtTime(last.at) };
      return { text: 'Pesan', time: fmtTime(last.at) };
    }

    function renderChatList() {
      const q = (chatSearchEl?.value || '').trim().toLowerCase();
      chatListEl.innerHTML = '';

      groups
        .filter((g) => !q || g.name.toLowerCase().includes(q))
        .forEach((g) => {
          const prev = getLastPreview(g.id);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'wa-chat-item' + (g.id === activeId ? ' active' : '');
          btn.dataset.gid = g.id;
          btn.innerHTML = `
            <div class="avatar avatar-sm">
              <img src="./assets/avatar.png" class="rounded-circle" alt="Grup" />
            </div>
            <div class="flex-grow-1">
              <div class="wa-chat-meta">
                <div class="fw-semibold">${escapeHtml(g.name)}</div>
                <small class="text-muted">${escapeHtml(prev.time || '')}</small>
              </div>
              <div class="wa-last">
                <small class="text-muted">${escapeHtml(prev.text)}</small>
                <span class="badge bg-label-secondary">${getMsgs(g.id).length}</span>
              </div>
            </div>
          `;
          chatListEl.appendChild(btn);
        });
    }

    function renderHeader() {
      const g = groups.find((x) => x.id === activeId);
      titleEl.textContent = g ? g.name : 'Diskusi';
      if (avatarEl) avatarEl.src = './assets/avatar.png';
      const members = getMembers(activeId);
      const short = members.slice(0, 4).join(', ') + (members.length > 4 ? ` +${members.length - 4}` : '');
      subEl.textContent = `${members.length} anggota • ${short}`;
    }

    function renderMessages(highlightId) {
      const msgs = getMsgs(activeId);
      if (!msgs.length) {
        msgListEl.innerHTML = `
          <div class="wa-empty">
            <i class="bx bx-message-square-dots"></i>
            <div class="fw-semibold">Belum ada pesan</div>
            <small>Kirim pesan atau upload lampiran.</small>
          </div>
        `;
        return;
      }

      msgListEl.innerHTML = msgs.map((m) => {
        const isMe = (m.by || '') === 'CEO';
        const attachments = Array.isArray(m.attachments) ? m.attachments : [];
        const attHtml = attachments.map((a) => {
          if (a.kind === 'image') {
            const src = a.dataUrl ? a.dataUrl : '';
            const safeName = escapeHtml(a.name || 'Foto');
            return `
              <div class="wa-attach">
                <img role="button" data-wa-preview="image" data-mid="${escapeHtml(m.id)}" data-aid="${escapeHtml(a.id)}" alt="${safeName}" src="${src || ''}" />
              </div>
            `;
          }
          if (a.kind === 'file') {
            const icon = (a.mime || '').includes('pdf') ? 'bx-file-pdf' : 'bx-file';
            return `
              <div class="wa-attach">
                <div class="wa-file" role="button" data-wa-preview="file" data-mid="${escapeHtml(m.id)}" data-aid="${escapeHtml(a.id)}">
                  <i class="bx ${icon}"></i>
                  <div class="flex-grow-1">
                    <div class="name fw-semibold">${escapeHtml(a.name || 'Dokumen')}</div>
                    <small class="text-muted">${escapeHtml(a.sizeLabel || '')}</small>
                  </div>
                </div>
              </div>
            `;
          }
          return '';
        }).join('');

        const textHtml = (m.text || '').trim()
          ? `<p class="wa-text">${escapeHtml(m.text)}</p>`
          : '';

        const hl = (highlightId && m.id === highlightId) ? ' style="outline:2px solid rgba(105,108,255,.45); outline-offset:3px;"' : '';

        return `
          <div class="wa-msg ${isMe ? 'me' : ''}" data-mid="${escapeHtml(m.id)}">
            <div class="wa-bubble"${hl}>
              <div class="wa-meta">
                <span>${escapeHtml(m.by || 'User')}</span>
                <span>${escapeHtml(fmtDateTime(m.at || ''))}</span>
              </div>
              ${textHtml}
              ${attHtml}
            </div>
          </div>
        `;
      }).join('');

      msgListEl.scrollTop = msgListEl.scrollHeight;
    }

    function setActive(id) {
      activeId = id;
      localStorage.setItem(ACTIVE_KEY, activeId);
      renderChatList();
      renderHeader();
      renderMessages();
    }

    function ensureSafeSizeLabel(bytes) {
      const n = Number(bytes || 0);
      if (!n) return '';
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
      return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    }

    function pushMsg(partial) {
      const msgs = getMsgs(activeId);
      msgs.push(partial);
      setMsgs(activeId, msgs);
      renderChatList();
      renderHeader();
      renderMessages(partial.id);
      msgListEl.scrollTop = msgListEl.scrollHeight;
    }

    function sendText() {
      const text = (msgInputEl.value || '').trim();
      if (!text) return;
      const msg = { id: 'm_' + uid(), at: nowISO(), by: 'CEO', text, attachments: [] };
      msgInputEl.value = '';
      pushMsg(msg);
      msgInputEl.focus();
    }

    // Attachments
    async function readAsDataURL(file) {
      return await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => resolve('');
        r.readAsDataURL(file);
      });
    }

    async function handleFiles(kind, files) {
      if (!files || !files.length) return;
      const attachments = [];
      for (const f of Array.from(files)) {
        const att = {
          id: 'a_' + uid(),
          kind,
          name: f.name,
          mime: f.type || '',
          size: f.size || 0,
          sizeLabel: ensureSafeSizeLabel(f.size || 0),
          dataUrl: '',
        };
        if (kind === 'image') {
          // demo: simpan base64 agar bisa preview (hindari file besar)
          if ((f.size || 0) <= 350 * 1024) {
            att.dataUrl = await readAsDataURL(f);
          } else {
            att.dataUrl = await readAsDataURL(f); // tetap coba, tapi bisa berat (demo)
          }
        }
        attachments.push(att);
      }
      const text = (msgInputEl.value || '').trim();
      msgInputEl.value = '';
      pushMsg({ id: 'm_' + uid(), at: nowISO(), by: 'CEO', text, attachments });
    }

    attachImgBtn?.addEventListener('click', () => imgInput?.click());
    emojiBtn?.addEventListener('click', () => togglePanel(emojiPanel));
    stickerBtn?.addEventListener('click', () => togglePanel(stickerPanel));

    attachFileBtn?.addEventListener('click', () => fileInput?.click());

    imgInput?.addEventListener('change', async () => {
      const files = imgInput.files ? Array.from(imgInput.files) : [];
      imgInput.value = '';
      await handleFiles('image', files);
    });

    fileInput?.addEventListener('change', async () => {
      const files = fileInput.files ? Array.from(fileInput.files) : [];
      fileInput.value = '';
      await handleFiles('file', files);
    });

    // Preview attachment
    msgListEl.addEventListener('click', (e) => {
      const img = e.target.closest('[data-wa-preview="image"]');
      const file = e.target.closest('[data-wa-preview="file"]');
      const target = img || file;
      if (!target) return;

      const mid = target.getAttribute('data-mid');
      const aid = target.getAttribute('data-aid');
      if (!mid || !aid) return;

      const msg = getMsgs(activeId).find((m) => m.id === mid);
      const att = msg?.attachments?.find((a) => a.id === aid);
      if (!att || !previewBodyEl) return;

      if (att.kind === 'image') {
        previewBodyEl.innerHTML = `
          <div class="text-center">
            <img src="${att.dataUrl || ''}" alt="${escapeHtml(att.name || 'Foto')}" style="max-width:100%; border-radius: 14px; border:1px solid rgba(67,89,113,.16);" />
            <div class="mt-2 text-muted">${escapeHtml(att.name || '')}</div>
          </div>
        `;
      } else {
        previewBodyEl.innerHTML = `
          <div class="d-flex align-items-center gap-2">
            <i class="bx bx-file fs-1"></i>
            <div>
              <div class="fw-semibold">${escapeHtml(att.name || 'Dokumen')}</div>
              <div class="text-muted">${escapeHtml(att.sizeLabel || '')}</div>
            </div>
          </div>
          <div class="alert alert-info mt-3 mb-0">
            Demo statis: file asli tidak diunduh/diupload ke server.
          </div>
        `;
      }
      previewModal?.show();
    });

    // Members management
    function renderMemberPicker(container, selected, filterText) {
      if (!container) return;
      const q = (filterText || '').trim().toLowerCase();

      container.innerHTML = '';
      employees
        .filter((n) => !q || n.toLowerCase().includes(q))
        .forEach((name) => {
          const id = 'mem_' + name.replace(/[^a-z0-9]+/gi, '_');
          const col = document.createElement('div');
          col.className = 'col-md-4 col-6';
          col.innerHTML = `
            <div class="form-check border rounded p-2">
              <input class="form-check-input" type="checkbox" id="${id}" value="${escapeHtml(name)}" ${selected.includes(name) ? 'checked' : ''} ${name === 'CEO' ? 'disabled' : ''}/>
              <label class="form-check-label" for="${id}">${escapeHtml(name)}</label>
            </div>
          `;
          container.appendChild(col);
        });
    }

    function openMembersModal() {
      const selected = getMembers(activeId);
      renderMemberPicker(memberPickerEl, selected, memberSearchEl?.value || '');
      membersModal?.show();
      setTimeout(() => memberSearchEl?.focus(), 60);
    }

    membersBtn?.addEventListener('click', openMembersModal);

    memberSearchEl?.addEventListener('input', () => {
      renderMemberPicker(memberPickerEl, getMembers(activeId), memberSearchEl.value);
    });

    saveMembersBtn?.addEventListener('click', () => {
      if (!memberPickerEl) return;
      const checked = Array.from(memberPickerEl.querySelectorAll('input[type="checkbox"]'))
        .filter((i) => i.checked)
        .map((i) => (i.value || '').trim())
        .filter(Boolean);

      setMembers(activeId, checked);
      membersModal?.hide();
      renderHeader();
    });

    // Group create
    function openGroupModal() {
      groupNameEl.value = '';
      renderMemberPicker(groupPickerEl, ['CEO'], '');
      groupModal?.show();
      setTimeout(() => groupNameEl.focus(), 60);
    }
    newGroupBtn?.addEventListener('click', openGroupModal);

    createGroupBtn?.addEventListener('click', () => {
      const name = (groupNameEl.value || '').trim();
      if (!name) {
        window.alert('Nama grup tidak boleh kosong.');
        return;
      }

      const id = 'g_' + uid();
      groups.unshift({ id, name, createdAt: nowISO() });
      writeJSON(GROUPS_KEY, groups);

      // members from picker
      const picked = Array.from(groupPickerEl?.querySelectorAll('input[type="checkbox"]') || [])
        .filter((i) => i.checked)
        .map((i) => (i.value || '').trim())
        .filter(Boolean);

      setMembers(id, picked);
      setMsgs(id, []);
      groupModal?.hide();
      setActive(id);
    });

    // Rename group
    renameBtn?.addEventListener('click', () => {
      const g = groups.find((x) => x.id === activeId);
      renameInputEl.value = g ? g.name : '';
      renameModal?.show();
      setTimeout(() => renameInputEl?.focus(), 60);
    });

    renameSaveBtn?.addEventListener('click', () => {
      const next = (renameInputEl.value || '').trim();
      if (!next) {
        window.alert('Nama grup tidak boleh kosong.');
        return;
      }
      groups = groups.map((g) => (g.id === activeId ? { ...g, name: next } : g));
      writeJSON(GROUPS_KEY, groups);
      renameModal?.hide();
      renderChatList();
      renderHeader();
    });

    // Clear chat
    clearBtn?.addEventListener('click', () => {
      if (!window.confirm('Hapus semua chat di grup ini?')) return;
      setMsgs(activeId, []);
      renderChatList();
      renderHeader();
      renderMessages();
    });

    // Chat list events
    chatListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gid]');
      if (!btn) return;
      const id = btn.getAttribute('data-gid');
      if (!id) return;
      setActive(id);
    });

    chatSearchEl?.addEventListener('input', renderChatList);

    // Send
    sendBtn.addEventListener('click', sendText);
    msgInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendText();
      }
    });

    // Message search
    function openSearchModal() {
      searchInputEl.value = '';
      searchResultsEl.innerHTML = '';
      searchModal?.show();
      setTimeout(() => searchInputEl?.focus(), 60);
    }
    searchMsgBtn?.addEventListener('click', openSearchModal);

    function renderSearchResults() {
      const q = (searchInputEl.value || '').trim().toLowerCase();
      const msgs = getMsgs(activeId);
      searchResultsEl.innerHTML = '';

      if (!q) return;

      msgs
        .filter((m) => (m.text || '').toLowerCase().includes(q))
        .slice(-30)
        .reverse()
        .forEach((m) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'list-group-item list-group-item-action';
          btn.dataset.mid = m.id;
          btn.innerHTML = `
            <div class="d-flex justify-content-between">
              <div class="fw-semibold">${escapeHtml(m.by || '')}</div>
              <small class="text-muted">${escapeHtml(fmtDateTime(m.at || ''))}</small>
            </div>
            <small class="text-muted">${escapeHtml((m.text || '').slice(0, 80))}</small>
          `;
          searchResultsEl.appendChild(btn);
        });
    }

    searchInputEl?.addEventListener('input', renderSearchResults);

    searchResultsEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mid]');
      if (!btn) return;
      const mid = btn.getAttribute('data-mid');
      if (!mid) return;

      searchModal?.hide();
      renderMessages(mid);

      // Scroll to message
      setTimeout(() => {
        const el = msgListEl.querySelector(`[data-mid="${CSS.escape(mid)}"]`);
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 180);
    });

    // Emoji click
    emojiPanel?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-emoji]');
      if (!b) return;
      insertAtCursor(msgInputEl, b.getAttribute('data-emoji') || '');
    });
    // Sticker click (send as sticker message)
    stickerPanel?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sticker]');
      if (!b) return;
      const s = b.getAttribute('data-sticker') || '';
      if (!s) return;
      const msgs = getMsgs(activeId);
      msgs.push({ id: 'm_' + uid(), by: 'You', at: nowISO(), text: s, isSticker: true, attachments: [] });
      setMsgs(activeId, msgs);
      renderChatList();
      renderMessages(activeId);
      emojiPanel?.classList.remove('show');
      stickerPanel?.classList.remove('show');
    });

    // close panels on outside click
    document.addEventListener('click', (e) => {
      if (e.target.closest('#waEmojiBtn') || e.target.closest('#waStickerBtn') || e.target.closest('#waEmojiPanel') || e.target.closest('#waStickerPanel')) return;
      emojiPanel?.classList.remove('show');
      stickerPanel?.classList.remove('show');
    });

    // Init
    renderChatList();
    setActive(activeId);
  }

  initDiskusiWA();

// ==============================================================
  // Dokumen Digital (simple file manager) - localStorage demo
  // Pages:
  // - ceo_dokumen_digital.html  (departemen)
  // - ceo_dokumen_digital2.html (folder)
  // - ceo_dokumen_digital3.html (files)
  // ==============================================================
  function initDokumenDigital() {
    const deptGrid = document.getElementById('docDeptGrid');
    const catGrid = document.getElementById('docCatGrid');
    const fileTbody = document.getElementById('docTbody');

    const DEPT_KEY = 'docDepts';
    const ACTIVE_DEPT = 'docActiveDept';
    const ACTIVE_CAT = 'docActiveCat';
    const CAT_PREFIX = 'docCats::';
    const FILE_PREFIX = 'docFiles::'; // FILE_PREFIX + dept + '::' + cat

    const nowISO = () => new Date().toISOString();
    const uid = () => Math.random().toString(16).slice(2) + Date.now().toString(16);

    function readJSON(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    }
    function writeJSON(key, val) {
      localStorage.setItem(key, JSON.stringify(val));
    }

    function ensureDefaults() {
      let depts = readJSON(DEPT_KEY, []);
      if (!Array.isArray(depts) || !depts.length) {
        depts = ['Admin', 'Keuangan', 'Marketing', 'Sosial Media', 'CEO Private'];
        writeJSON(DEPT_KEY, depts);

        // default folders
        writeJSON(CAT_PREFIX + 'Admin', ['SOP', 'Kontrak', 'Laporan']);
        writeJSON(CAT_PREFIX + 'Keuangan', ['Invoice', 'Bukti Transfer', 'Laporan Bulanan']);
        writeJSON(CAT_PREFIX + 'Marketing', ['Brief', 'Konten', 'Report']);
        writeJSON(CAT_PREFIX + 'Sosial Media', ['Posting', 'Asset', 'Rekap']);

        // CEO private folders
        writeJSON(CAT_PREFIX + 'CEO Private', ['Pribadi', 'Rahasia']);

        // default file list demo
        writeJSON(FILE_PREFIX + 'Admin::SOP', [
          { id: 'f_' + uid(), name: 'SOP_Absensi.pdf', mime: 'application/pdf', kind: 'file', size: 245000, at: nowISO(), visibility: 'public', comments: [] },
          { id: 'f_' + uid(), name: 'Struktur_Organisasi.png', mime: 'image/png', kind: 'image', size: 180000, at: nowISO(), dataUrl: '', visibility: 'public', comments: [] },
        ]);

        writeJSON(FILE_PREFIX + 'CEO Private::Pribadi', [
          { id: 'f_' + uid(), name: 'Catatan_CEO.pdf', mime: 'application/pdf', kind: 'file', size: 128000, at: nowISO(), visibility: 'ceo', comments: [] },
        ]);
      }
    }

    function bytesLabel(bytes) {
      const n = Number(bytes || 0);
      if (!n) return '';
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
      return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    }

    function fmtDate(iso) {
      try {
        const d = new Date(iso);
        return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
      } catch {
        return '';
      }
    }

    function setActiveDept(dept) {
      localStorage.setItem(ACTIVE_DEPT, dept);
    }
    function getActiveDept() {
      return (localStorage.getItem(ACTIVE_DEPT) || '').trim();
    }
    function setActiveCat(cat) {
      localStorage.setItem(ACTIVE_CAT, cat);
    }
    function getActiveCat() {
      return (localStorage.getItem(ACTIVE_CAT) || '').trim();
    }

    async function readAsDataURL(file) {
      return await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => resolve('');
        r.readAsDataURL(file);
      });
    }

    // -----------------------------
    // Page 1: Departemen
    // -----------------------------
    if (deptGrid) {
      ensureDefaults();

      const addBtn = document.getElementById('docAddDeptBtn');
      const formCard = document.getElementById('docDeptFormCard');
      const nameEl = document.getElementById('docDeptName');
      const cancelBtn = document.getElementById('docDeptCancelBtn');
      const saveBtn = document.getElementById('docDeptSaveBtn');

      function getDeptCount(dept) {
        const cats = readJSON(CAT_PREFIX + dept, []);
        if (!Array.isArray(cats)) return 0;
        let count = 0;
        cats.forEach((c) => {
          const files = readJSON(FILE_PREFIX + dept + '::' + c, []);
          if (Array.isArray(files)) count += files.length;
        });
        return count;
      }

      function renderDepts() {
        const depts = readJSON(DEPT_KEY, []);
        deptGrid.innerHTML = '';
        (Array.isArray(depts) ? depts : []).forEach((dept) => {
          const tile = document.createElement('div');
          tile.className = 'ceo-doc-tile';
          tile.tabIndex = 0;
          tile.dataset.dept = dept;
          tile.innerHTML = `
            <div class="top">
              <div class="d-flex align-items-center gap-2">
                <i class="bx bx-folder"></i>
                <span class="name">${escapeHtml(dept)}</span>
              </div>
              <span class="badge bg-label-primary">${getDeptCount(dept)}</span>
            </div>
            <div class="meta mt-1">Klik untuk buka folder</div>
          `;
          deptGrid.appendChild(tile);
        });
      }

      function openForm(open) {
        if (!formCard) return;
        formCard.classList.toggle('d-none', !open);
        if (open) setTimeout(() => nameEl?.focus(), 60);
      }

      addBtn?.addEventListener('click', () => openForm(true));
      cancelBtn?.addEventListener('click', () => openForm(false));
      saveBtn?.addEventListener('click', () => {
        const name = (nameEl?.value || '').trim();
        if (!name) return window.alert('Nama departemen tidak boleh kosong.');
        const depts = readJSON(DEPT_KEY, []);
        const next = Array.isArray(depts) ? depts : [];
        if (next.includes(name)) return window.alert('Departemen sudah ada.');
        next.push(name);
        writeJSON(DEPT_KEY, next);
        writeJSON(CAT_PREFIX + name, []);
        nameEl.value = '';
        openForm(false);
        renderDepts();
      });

      deptGrid.addEventListener('click', (e) => {
        const tile = e.target.closest('[data-dept]');
        if (!tile) return;
        const dept = tile.getAttribute('data-dept');
        if (!dept) return;
        setActiveDept(dept);
        window.location.href = 'ceo_dokumen_digital2.html';
      });

      renderDepts();
    }

    // -----------------------------
    // Page 2: Folder (Category)
    // -----------------------------
    if (catGrid) {
      ensureDefaults();

      const dept = getActiveDept() || 'Admin';
      setActiveDept(dept);

      const titleEl = document.getElementById('docDeptTitle');
      const hintEl = document.getElementById('docDeptHint');

      const addBtn = document.getElementById('docAddCatBtn');
      const formCard = document.getElementById('docCatFormCard');
      const nameEl = document.getElementById('docCatName');
      const cancelBtn = document.getElementById('docCatCancelBtn');
      const saveBtn = document.getElementById('docCatSaveBtn');

      titleEl && (titleEl.textContent = dept);
      hintEl && (hintEl.textContent = 'Pilih folder untuk melihat dokumen.');

      function getFolderCount(cat) {
        const files = readJSON(FILE_PREFIX + dept + '::' + cat, []);
        return Array.isArray(files) ? files.length : 0;
      }

      function renderCats() {
        const cats = readJSON(CAT_PREFIX + dept, []);
        catGrid.innerHTML = '';
        (Array.isArray(cats) ? cats : []).forEach((cat) => {
          const tile = document.createElement('div');
          tile.className = 'ceo-doc-tile';
          tile.tabIndex = 0;
          tile.dataset.cat = cat;
          tile.innerHTML = `
            <div class="top">
              <div class="d-flex align-items-center gap-2">
                <i class="bx bx-folder-open"></i>
                <span class="name">${escapeHtml(cat)}</span>
              </div>
              <span class="badge bg-label-secondary">${getFolderCount(cat)}</span>
            </div>
            <div class="meta mt-1">Dokumen: ${getFolderCount(cat)}</div>
          `;
          catGrid.appendChild(tile);
        });
      }

      function openForm(open) {
        if (!formCard) return;
        formCard.classList.toggle('d-none', !open);
        if (open) setTimeout(() => nameEl?.focus(), 60);
      }

      addBtn?.addEventListener('click', () => openForm(true));
      cancelBtn?.addEventListener('click', () => openForm(false));
      saveBtn?.addEventListener('click', () => {
        const name = (nameEl?.value || '').trim();
        if (!name) return window.alert('Nama folder tidak boleh kosong.');
        const cats = readJSON(CAT_PREFIX + dept, []);
        const next = Array.isArray(cats) ? cats : [];
        if (next.includes(name)) return window.alert('Folder sudah ada.');
        next.push(name);
        writeJSON(CAT_PREFIX + dept, next);
        writeJSON(FILE_PREFIX + dept + '::' + name, []);
        nameEl.value = '';
        openForm(false);
        renderCats();
      });

      catGrid.addEventListener('click', (e) => {
        const tile = e.target.closest('[data-cat]');
        if (!tile) return;
        const cat = tile.getAttribute('data-cat');
        if (!cat) return;
        setActiveCat(cat);
        window.location.href = 'ceo_dokumen_digital3.html';
      });

      renderCats();
    }

    // -----------------------------
    // Page 3: Files
    // -----------------------------
    if (fileTbody) {
      ensureDefaults();

      const dept = getActiveDept() || 'Admin';
      const cat = getActiveCat() || 'SOP';

      const titleEl = document.getElementById('docFolderTitle');
      const subEl = document.getElementById('docFolderSub');

      titleEl && (titleEl.textContent = `${dept} / ${cat}`);
      subEl && (subEl.textContent = 'Kelola file & dokumen digital.');

      const uploadImgBtn = document.getElementById('docUploadImgBtn');
      const uploadFileBtn = document.getElementById('docUploadFileBtn');
      const imgInput = document.getElementById('docImgInput');
      const fileInput = document.getElementById('docFileInput');
      const searchEl = document.getElementById('docSearch');

      const previewModalEl = document.getElementById('docPreviewModal');
      const previewBodyEl = document.getElementById('docPreviewBody');
      const bs = window.bootstrap;
      const previewModal = (bs?.Modal && previewModalEl) ? new bs.Modal(previewModalEl) : null;

      const commentModalEl = document.getElementById('docCommentModal');
      const commentListEl = document.getElementById('docCommentList');
      const commentInputEl = document.getElementById('docCommentInput');
      const commentSaveBtn = document.getElementById('docCommentSaveBtn');
      const commentFileNameEl = document.getElementById('docCommentFileName');
      const commentModal = (bs?.Modal && commentModalEl) ? new bs.Modal(commentModalEl) : null;
      let commentFileId = null;

      
      function openDocEdit(file, onDone) {
        const fields = [
          { key: 'name', label: 'Nama File', value: file?.name || '' },
        ];
        if (dept !== 'CEO Private') {
          const cur = String(file?.visibility || 'public').toLowerCase();
          fields.push({ key: 'visibility', label: 'Privasi (public/private)', value: (cur === 'private' ? 'private' : 'public') });
        }

        openModal({
          mode: 'edit',
          title: 'Edit Dokumen',
          fields,
          onSave: (vals) => {
            const name = (vals.find((v) => v.key === 'name')?.value || '').trim();
            if (name) file.name = name;

            if (dept !== 'CEO Private') {
              const visRaw = (vals.find((v) => v.key === 'visibility')?.value || '').trim().toLowerCase();
              file.visibility = (visRaw === 'private') ? 'private' : 'public';
            }

            onDone?.(file);
          },
        });
      }

function openComments(file) {
        commentFileId = file?.id || null;
        if (commentFileNameEl) commentFileNameEl.textContent = file?.name || 'Dokumen';
        const comments = Array.isArray(file?.comments) ? file.comments : [];
        if (commentListEl) {
          commentListEl.innerHTML = comments.length ? comments.map((c) => `
            <div class="d-flex gap-2 mb-2">
              <div class="avatar avatar-xs"><span class="avatar-initial rounded bg-label-primary">C</span></div>
              <div>
                <div class="fw-semibold">CEO <span class="text-muted fw-normal">• ${fmtDateTime(c.at || '')}</span></div>
                <div>${escapeHtml(c.text || '')}</div>
              </div>
            </div>
          `).join('') : '<div class="text-muted">Belum ada komentar.</div>';
        }
        commentInputEl && (commentInputEl.value = '');
        commentModal?.show();
      }

      commentSaveBtn?.addEventListener('click', () => {
        if (!commentFileId) return;
        const text = (commentInputEl?.value || '').trim();
        if (!text) return;
        const files = readFiles();
        const idx = files.findIndex((x) => x.id === commentFileId);
        if (idx < 0) return;
        files[idx].comments = Array.isArray(files[idx].comments) ? files[idx].comments : [];
        files[idx].comments.unshift({ at: nowISO(), by: 'CEO', text });
        writeFiles(files);
        openComments(files[idx]);
        renderFiles();
      });

      function keyFiles() { return FILE_PREFIX + dept + '::' + cat; }

      function readFiles() {
        const files = readJSON(keyFiles(), []);
        return Array.isArray(files) ? files : [];
      }
      function writeFiles(files) { writeJSON(keyFiles(), files); }

      function renderFiles() {
        const q = (searchEl?.value || '').trim().toLowerCase();
        const vis = (document.querySelector('[data-doc-vis].active')?.getAttribute('data-doc-vis') || 'all').toLowerCase();

        const files = readFiles()
          .map((x) => ({
            ...x,
            visibility: x.visibility || (dept === 'CEO Private' ? 'ceo' : 'public'),
            comments: Array.isArray(x.comments) ? x.comments : [],
          }))
          .filter((f) => !q || String(f.name || '').toLowerCase().includes(q))
          .filter((f) => vis === 'all' || (String(f.visibility || 'public').toLowerCase() === vis));

        fileTbody.innerHTML = files.map((f, idx) => {
          const type = f.kind === 'image' ? 'Gambar' : 'Dokumen';
          const at = fmtDate(f.at || '');
          const size = bytesLabel(f.size || 0);

          const v = String(f.visibility || 'public').toLowerCase();
          const vLabel = (v === 'ceo') ? 'CEO' : (v === 'private' ? 'Private' : 'Umum');
          const vCls = (v === 'ceo') ? 'is-ceo' : (v === 'private' ? 'is-private' : 'is-public');
          const cCount = (Array.isArray(f.comments) ? f.comments.length : 0);

          return `
            <tr data-id="${escapeHtml(f.id)}">
              <td>${idx + 1}</td>
              <td class="text-start">${escapeHtml(f.name || '')}</td>
              <td>${escapeHtml(type)}</td>
              <td>${escapeHtml(size)}</td>
              <td>${escapeHtml(at)}</td>
              <td>
                <span class="doc-vis-badge ${vCls}">
                  <i class="bx ${v === 'ceo' ? 'bx-lock-alt' : (v === 'private' ? 'bx-shield-quarter' : 'bx-globe')}"></i>
                  ${vLabel}
                </span>
              </td>
              <td class="tdActions">
                <div class="d-flex gap-1 justify-content-center">
                  <button class="btn btn-sm btn-outline-primary" type="button" data-doc-act="view" title="Lihat"><i class="bx bx-show"></i></button>
                  <button class="btn btn-sm btn-outline-primary" type="button" data-doc-act="edit" title="Edit"><i class="bx bx-edit-alt"></i></button>
                  <button class="btn btn-sm btn-outline-secondary" type="button" data-doc-act="comment" title="Komentar">
                    <i class="bx bx-message-square-dots"></i>
                  </button>
                  ${dept === 'CEO Private' ? '' : `
                    <button class="btn btn-sm btn-outline-warning" type="button" data-doc-act="toggle" title="Ubah Privasi">
                      <i class="bx bx-lock-open-alt"></i>
                    </button>
                  `}
                  <button class="btn btn-sm btn-outline-danger" type="button" data-doc-act="del" title="Hapus"><i class="bx bx-trash"></i></button>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }

      async function addFiles(kind, fileList) {
        const files = readFiles();
        for (const f of Array.from(fileList || [])) {
          const rec = {
            id: 'f_' + uid(),
            name: f.name,
            mime: f.type || '',
            kind,
            size: f.size || 0,
            at: nowISO(),
            dataUrl: '',
            visibility: (dept === 'CEO Private' ? 'ceo' : 'public'),
            comments: [],
          };
          if (kind === 'image') {
            // demo preview
            if ((f.size || 0) <= 450 * 1024) rec.dataUrl = await readAsDataURL(f);
            else rec.dataUrl = await readAsDataURL(f); // demo
          }
          files.unshift(rec);
        }
        writeFiles(files);
        renderFiles();
      }

      uploadImgBtn?.addEventListener('click', () => imgInput?.click());
      uploadFileBtn?.addEventListener('click', () => fileInput?.click());

      imgInput?.addEventListener('change', async () => {
        const files = imgInput.files ? Array.from(imgInput.files) : [];
        imgInput.value = '';
        await addFiles('image', files);
      });

      fileInput?.addEventListener('change', async () => {
        const files = fileInput.files ? Array.from(fileInput.files) : [];
        fileInput.value = '';
        await addFiles('file', files);
      });

      searchEl?.addEventListener('input', renderFiles);

      // Visibility tabs
      document.querySelectorAll('[data-doc-vis]').forEach((b) => {
        b.addEventListener('click', () => {
          document.querySelectorAll('[data-doc-vis]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          renderFiles();
        });
      });

      fileTbody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-doc-act]');
        if (!btn) return;
        const tr = btn.closest('tr');
        const id = tr?.getAttribute('data-id');
        if (!id) return;

        const act = btn.getAttribute('data-doc-act');
        const files = readFiles().map((x) => ({
          ...x,
          visibility: x.visibility || (dept === 'CEO Private' ? 'ceo' : 'public'),
          comments: Array.isArray(x.comments) ? x.comments : [],
        }));
        const i = files.findIndex((x) => x.id === id);
        const f = i >= 0 ? files[i] : null;
        if (!f) return;

        if (act === 'del') {
          if (!window.confirm('Hapus dokumen ini?')) return;
          files.splice(i, 1);
          writeFiles(files);
          renderFiles();
          return;
        }

        if (act === 'toggle') {
          if (dept === 'CEO Private') return;
          const cur = String(f.visibility || 'public').toLowerCase();
          f.visibility = (cur === 'private') ? 'public' : 'private';
          files[i] = f;
          writeFiles(files);
          renderFiles();
          return;
        }

        if (act === 'edit') {
          openDocEdit(f, (updated) => {
            files[i] = updated;
            writeFiles(files);
            renderFiles();
          });
          return;
        }

        if (act === 'comment') {
          openComments(f);
          return;
        }

        if (act === 'view') {
          if (!previewBodyEl) return;
          if (f.kind === 'image') {
            previewBodyEl.innerHTML = `
              <div class="text-center">
                <img src="${f.dataUrl || ''}" alt="${escapeHtml(f.name || '')}" style="max-width:100%; border-radius:14px; border:1px solid rgba(67,89,113,.16);" />
                <div class="mt-2 text-muted">${escapeHtml(f.name || '')}</div>
              </div>
            `;
          } else {
            previewBodyEl.innerHTML = `
              <div class="d-flex align-items-center gap-2">
                <i class="bx bx-file fs-1"></i>
                <div>
                  <div class="fw-semibold">${escapeHtml(f.name || '')}</div>
                  <div class="text-muted">${escapeHtml(bytesLabel(f.size || 0))}</div>
                  <div class="mt-1"><span class="doc-vis-badge ${String(f.visibility||'public').toLowerCase()==='private'?'is-private':(String(f.visibility||'public').toLowerCase()==='ceo'?'is-ceo':'is-public')}">
                    <i class="bx ${String(f.visibility||'public').toLowerCase()==='private'?'bx-shield-quarter':(String(f.visibility||'public').toLowerCase()==='ceo'?'bx-lock-alt':'bx-globe')}"></i>
                    ${String(f.visibility||'public').toLowerCase()==='private'?'Private':(String(f.visibility||'public').toLowerCase()==='ceo'?'CEO':'Umum')}
                  </span></div>
                </div>
              </div>
              <div class="alert alert-info mt-3 mb-0">
                Demo statis: file tidak diunduh/diupload ke server.
              </div>
            `;
          }
          previewModal?.show();
        }
      });

      renderFiles();
    }
  }

  initDokumenDigital();


  // ==============================================================
  // Payroll detail page (demo fill)
  // ==============================================================
  (function initPayrollDetail(){
    const btn = $('#payLihatBtn');
    const namaOut = $('#payNamaKaryawan');
    if (!btn || !namaOut) return;

    btn.addEventListener('click', () => {
      const nama = ($('#payCariKaryawan')?.value || '').trim();
      const dep = ($('#payDepartemen')?.value || '').trim();
      const jab = ($('#payJabatan')?.value || '').trim();

      if (!nama) {
        window.alert('Isi dulu "Cari karyawan".');
        return;
      }

      namaOut.value = nama;

      // demo fill jika kosong
      if (!dep) {
        const el = $('#payDepartemen');
        if (el) el.value = 'Departemen';
      }
      if (!jab) {
        const el = $('#payJabatan');
        if (el) el.value = 'Jabatan';
      }
    });
  })();


  // ==============================================================
  // Mini Calendar (optional)
  // ==============================================================
  const daysEl = $('#bmcalMiniDays');
  if (daysEl) {
    const labelEl = $('#bmcalMiniLabel');
    const prevBtn = $('#bmcalPrev');
    const nextBtn = $('#bmcalNext');

    const state = {
      view: new Date(),
      selected: new Date(),
    };

    function startOfMonth(d) {
      return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    function endOfMonth(d) {
      return new Date(d.getFullYear(), d.getMonth() + 1, 0);
    }
    function fmtMonth(d) {
      return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    }

    function render() {
      const view = state.view;
      const start = startOfMonth(view);
      const end = endOfMonth(view);

      if (labelEl) labelEl.textContent = fmtMonth(view);
      daysEl.innerHTML = '';

      const padStart = start.getDay();
      const totalDays = end.getDate();

      const today = new Date();
      const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
      const sel = state.selected;
      const selKey = `${sel.getFullYear()}-${sel.getMonth()}-${sel.getDate()}`;

      const prevEnd = new Date(view.getFullYear(), view.getMonth(), 0);
      for (let i = padStart; i > 0; i--) {
        const d = new Date(view.getFullYear(), view.getMonth() - 1, prevEnd.getDate() - i + 1);
        const cell = document.createElement('div');
        cell.className = 'bmcalDay is-muted';
        cell.textContent = String(d.getDate());
        daysEl.appendChild(cell);
      }

      for (let day = 1; day <= totalDays; day++) {
        const d = new Date(view.getFullYear(), view.getMonth(), day);
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
        const cell = document.createElement('div');
        cell.className = 'bmcalDay';
        if (key === todayKey) cell.classList.add('is-today');
        if (key === selKey) cell.classList.add('is-selected');
        cell.textContent = String(day);
        cell.addEventListener('click', () => {
          state.selected = d;
          render();
        });
        daysEl.appendChild(cell);
      }

      const cellsNow = daysEl.children.length;
      const padEnd = (7 - (cellsNow % 7)) % 7;
      for (let i = 1; i <= padEnd; i++) {
        const cell = document.createElement('div');
        cell.className = 'bmcalDay is-muted';
        cell.textContent = String(i);
        daysEl.appendChild(cell);
      }
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        state.view = new Date(state.view.getFullYear(), state.view.getMonth() - 1, 1);
        render();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        state.view = new Date(state.view.getFullYear(), state.view.getMonth() + 1, 1);
        render();
      });
    }

    render();
  }
})();


/* =========================================================
 * BM_TABLE_FILTERS_V10
 * - Search & Month filter for all tables (like Notifikasi, better)
 * ========================================================= */
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const MONTH_ID = {
    januari: '01', februari: '02', maret: '03', april: '04', mei: '05', juni: '06',
    juli: '07', agustus: '08', september: '09', oktober: '10', november: '11', desember: '12'
  };

  const norm = (s) => (s ?? '').toString().toLowerCase().replace(/\s+/g, ' ').trim();

  function parseMonth(text) {
    const t = norm(text);
    if (!t) return null;

    // dd/mm/yyyy
    const dmy = t.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
      const mm = String(dmy[2]).padStart(2, '0');
      return `${dmy[3]}-${mm}`;
    }

    // yyyy-mm / yyyy-mm-dd / yyyy/mm
    const ym = t.match(/(\d{4})[\/\-](\d{2})/);
    if (ym) return `${ym[1]}-${ym[2]}`;

    // "januari 2026"
    const words = t.split(' ');
    if (words.length >= 2 && MONTH_ID[words[0]] && /^\d{4}$/.test(words[1])) {
      return `${words[1]}-${MONTH_ID[words[0]]}`;
    }

    return null;
  }

  function renumberVisibleRows(table) {
    const rows = $$('tbody tr', table);
    let n = 1;
    for (const tr of rows) {
      if (tr.classList.contains('d-none') || tr.style.display === 'none') continue;
      const first = tr.querySelector('td');
      if (!first) continue;
      const val = norm(first.textContent);
      if (/^\d+$/.test(val)) first.textContent = String(n++);
    }
  }

  function applyFilters(table, state) {
    const q = norm(state.query);
    const month = state.month || '';

    const rows = $$('tbody tr', table); 

    for (const tr of rows) {
      const rowText = norm(tr.textContent);
      const okQuery = !q || rowText.includes(q);

      let okMonth = true;
      if (month) {
        let rowMonth = tr.dataset.month || null;
        if (!rowMonth) {
          // try parse from specific column
          const colIdx = Number(state.dateCol ?? tr.closest('table')?.dataset?.dateCol ?? NaN);
          if (!Number.isNaN(colIdx)) {
            const td = tr.querySelectorAll('td')[colIdx];
            rowMonth = td ? parseMonth(td.textContent) : null;
          } else {
            // fallback: parse from whole row
            rowMonth = parseMonth(tr.textContent);
          }
        }
        okMonth = rowMonth === month;
      }

      const ok = okQuery && okMonth;
      tr.style.display = ok ? '' : 'none';    }

    renumberVisibleRows(table);
  }

  function getTableFromSelector(sel) {
    if (!sel) return null;
    try { return document.querySelector(sel); } catch { return null; }
  }

  function initTools() {
    // Search inputs
    $$('#bm-root [data-search-table], [data-search-table]').forEach((input) => {
      const table = getTableFromSelector(input.getAttribute('data-search-table'));
      if (!table) return;

      // state per table
      table._bmFilterState = table._bmFilterState || { query: '', month: '', dateCol: null };

      // default: apply once
      applyFilters(table, table._bmFilterState);

      input.addEventListener('input', () => {
        table._bmFilterState.query = input.value || '';
        applyFilters(table, table._bmFilterState);
      });

      // clear btn in same input-group
      const group = input.closest('.input-group');
      const clear = group?.querySelector('.bm-clear');
      clear?.addEventListener('click', () => {
        input.value = '';
        table._bmFilterState.query = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      });
    });

    // Month filters
    $$('[data-filter-month]').forEach((minp) => {
      const table = getTableFromSelector(minp.getAttribute('data-filter-table'));
      if (!table) return;

      table._bmFilterState = table._bmFilterState || { query: '', month: '', dateCol: null };

      const dateCol = minp.getAttribute('data-date-col');
      if (dateCol !== null && dateCol !== '') table._bmFilterState.dateCol = Number(dateCol);

      // Set default month: first visible row month if exists, else current month
      if (!minp.value) {
        const firstRow = table.querySelector('tbody tr');
        const dsm = firstRow?.dataset?.month;
        minp.value = dsm || new Date().toISOString().slice(0, 7);
      }
      table._bmFilterState.month = minp.value || '';
      applyFilters(table, table._bmFilterState);

      minp.addEventListener('change', () => {
        table._bmFilterState.month = minp.value || '';
        applyFilters(table, table._bmFilterState);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', initTools);
})();
