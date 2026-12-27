/* ==========================================================================
   ExLibris — Diario de Lectura Multiplataforma
   Automatización de búsqueda (Open Library + Google Books), progreso y stats
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'exlibris_state_v1';
  const SYNC_PIN_KEY = 'exlibris_sync_pin';
  const SYNC_DB_KEY = 'exlibris_firebase_db';
  const SYNC_SECRET_KEY = 'exlibris_firebase_secret';
  const DEFAULT_FIREBASE_DB = 'https://ex-libris-61381-default-rtdb.europe-west1.firebasedatabase.app';
  const DEFAULT_SYNC_PIN = '232618';
  const CURRENT_YEAR = new Date().getFullYear();

  let cloudPushTimer = null;

  const CLOTH_PALETTES = [
    ['#8B3A2B', '#582016'],
    ['#2E5343', '#1A3328'],
    ['#364968', '#1F2B3E'],
    ['#6B4458', '#422635'],
    ['#7B5A2D', '#4C3618'],
    ['#484848', '#272727']
  ];

  const STATUS_LABELS = {
    'reading': 'Leyendo',
    'read': 'Leído',
    'to-read': 'Por leer',
    'abandoned': 'Abandonado'
  };

  const MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const MONTHS_FULL_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  const DAILY_QUOTES = [
    { text: 'Uno no es lo que es por lo que escribe, sino por lo que ha leído.', author: 'Jorge Luis Borges' },
    { text: 'Un lector vive mil vidas antes de morir. Aquel que nunca lee vive solo una.', author: 'George R. R. Martin' },
    { text: 'El que lee mucho y anda mucho, ve mucho y sabe mucho.', author: 'Miguel de Cervantes' },
    { text: 'Leer es viajar sin moverse del sitio.', author: 'Jhumpa Lahiri' },
    { text: 'Los libros son espejos: solo se ve en ellos lo que uno ya lleva dentro.', author: 'Carlos Ruiz Zafón' },
    { text: 'La lectura es una conversación con los hombres más ilustres de los siglos pasados.', author: 'René Descartes' },
    { text: 'Siempre imaginé que el Paraíso sería algún tipo de biblioteca.', author: 'Jorge Luis Borges' },
    { text: 'Un libro debe ser el hacha que rompa el mar helado dentro de nosotros.', author: 'Franz Kafka' },
    { text: 'No hay amigo más leal que un libro.', author: 'Ernest Hemingway' },
    { text: 'Leer nos da un lugar adonde ir cuando tenemos que quedarnos donde estamos.', author: 'Mason Cooley' },
    { text: 'Quien ama la lectura tiene todo a su alcance.', author: 'William Godwin' },
    { text: 'Un hogar sin libros es como un cuerpo sin alma.', author: 'Marco Tulio Cicerón' },
    { text: 'Cada libro, cada volumen que ves aquí, tiene un alma.', author: 'Carlos Ruiz Zafón' },
    { text: 'La lectura hace al hombre completo; la conversación lo hace ágil.', author: 'Francis Bacon' },
    { text: 'De todos los instrumentos inventados por el hombre, el más asombroso es el libro.', author: 'Jorge Luis Borges' },
    { text: 'Leer es resistir, imaginar futuros y habitar otras memorias.', author: 'Irene Vallejo' },
    { text: 'Un buen libro no tiene final.', author: 'R. D. Cumming' },
    { text: 'Hay libros cortos que, para entenderlos como se merecen, se necesita una vida muy larga.', author: 'Francisco de Quevedo' },
    { text: 'La literatura es la manera más agradable de ignorar la vida.', author: 'Fernando Pessoa' },
    { text: 'Aprender a leer es encender un fuego; cada sílaba que se deletrea es una chispa.', author: 'Victor Hugo' },
    { text: 'Los libros son la mejor arma en el mundo.', author: 'Stephen King' }
  ];

  function getDailyQuote() {
    const dayIndex = Math.floor(new Date(todayISO() + 'T00:00:00Z').getTime() / 86400000);
    return DAILY_QUOTES[Math.abs(dayIndex) % DAILY_QUOTES.length];
  }

  const SAMPLE_BOOKS = [
    {
      title: 'Cien años de soledad',
      author: 'Gabriel García Márquez',
      status: 'read',
      genre: 'Ficción',
      totalPages: 496,
      currentPage: 496,
      rating: 5,
      isbn: '9788497592208',
      startDate: `${CURRENT_YEAR}-01-10`,
      finishDate: `${CURRENT_YEAR}-01-28`,
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9788497592208-M.jpg',
      synopsis: 'Crónica de siete generaciones de la familia Buendía en el mítico pueblo de Macondo, entre la realidad cotidiana y el realismo mágico.',
      notes: '«Muchos años después, frente al pelotón de fusilamiento, el coronel Aureliano Buendía había de recordar aquella tarde remota en que su padre lo llevó a conocer el hielo.»'
    },
    {
      title: 'Proyecto Hail Mary',
      author: 'Andy Weir',
      status: 'reading',
      genre: 'Ciencia Ficción',
      totalPages: 528,
      currentPage: 284,
      rating: 0,
      isbn: '9788418037023',
      startDate: `${CURRENT_YEAR}-11-18`,
      finishDate: '',
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9780593135204-M.jpg',
      synopsis: 'Ryland Grace despierta solo en una nave espacial a millones de kilómetros de la Tierra sin recordar quién es ni cuál es su misión para salvar a la humanidad.',
      notes: 'Ritmo adictivo desde el primer capítulo.'
    },
    {
      title: 'El infinito en un junco',
      author: 'Irene Vallejo',
      status: 'read',
      genre: 'Ensayo',
      totalPages: 452,
      currentPage: 452,
      rating: 5,
      isbn: '9788417860790',
      startDate: `${CURRENT_YEAR}-03-02`,
      finishDate: `${CURRENT_YEAR}-03-22`,
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9788417860790-M.jpg',
      synopsis: 'Un recorrido apasionante por la historia de la lectura, desde los papiros de Alejandría hasta la supervivencia de los libros a lo largo de los siglos.',
      notes: 'Un homenaje inolvidable a la invención de los libros y las bibliotecas.'
    },
    {
      title: 'Sapiens: De animales a dioses',
      author: 'Yuval Noah Harari',
      status: 'read',
      genre: 'Historia',
      totalPages: 496,
      currentPage: 496,
      rating: 4,
      isbn: '9788499926223',
      startDate: `${CURRENT_YEAR}-06-05`,
      finishDate: `${CURRENT_YEAR}-06-29`,
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9780062316097-M.jpg',
      synopsis: 'Breve historia de la humanidad: cómo el Homo sapiens pasó de ser un primate insignificante a dominar el planeta gracias a la cooperación y los relatos compartidos.',
      notes: ''
    },
    {
      title: 'Dune',
      author: 'Frank Herbert',
      status: 'to-read',
      genre: 'Ciencia Ficción',
      series: 'Dune',
      seriesNumber: '1',
      totalPages: 784,
      currentPage: 0,
      rating: 0,
      isbn: '9788466353779',
      startDate: '',
      finishDate: '',
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9780441172719-M.jpg',
      synopsis: 'En el desértico planeta Arrakis, único productor de la valiosa especia melange, el joven Paul Atreides se ve envuelto en intrigas políticas y profecías ancestrales.',
      notes: ''
    },
    {
      title: 'La sombra del viento',
      author: 'Carlos Ruiz Zafón',
      status: 'read',
      genre: 'Misterio / Thriller',
      series: 'El Cementerio de los Libros Olvidados',
      seriesNumber: '1',
      totalPages: 576,
      currentPage: 576,
      rating: 5,
      isbn: '9788408163381',
      startDate: `${CURRENT_YEAR}-09-01`,
      finishDate: `${CURRENT_YEAR}-09-19`,
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9788408163381-M.jpg',
      synopsis: 'En la Barcelona de 1945, el joven Daniel Sempere descubre un libro maldito en el Cementerio de los Libros Olvidados que cambiará su vida para siempre.',
      notes: 'El Cementerio de los Libros Olvidados.'
    }
  ];

  // App State
  let state = {
    books: [],
    folders: [],
    goal: 24,
    theme: 'day',
    welcomeDismissed: false,
    libraryViewMode: 'grid',
    librarySort: 'updated',
    blockedAutocomplete: { author: [], secondaryGenre: [], series: [] }
  };

  let currentView = 'dashboard';
  let currentStatusFilter = 'all';
  let currentRatingFilter = 'all';
  let currentKindleFilter = 'all';
  let currentPaperFilter = false;
  let currentFolderFilter = 'all';
  let currentFinishYearFilter = 'all';
  let currentFinishMonthFilter = 'all';
  let currentSearchFilter = '';
  let currentSort = 'updated';
  let currentStatsTab = 'overview';
  let ratingStatsYear = 'all';
  let ratingStatsMonth = 'all';
  let ratingStatsAuthor = 'all';
  let currentSuggestionGenre = 'for-you';
  let currentSuggestionsList = [];
  let shownSuggestionKeys = new Set();
  let suggestionsLivePage = 1;
  let suggestionsLoading = false;
  let draggedBookId = null;
  let draggedFolderId = null;
  let statsYear = CURRENT_YEAR;
  let deferredInstallPrompt = null;
  let quickSearchTimer = null;
  let scannerStream = null;

  // ========================================================================
  // Helpers & Persistence
  // ========================================================================

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDateES(isoStr) {
    const s = String(isoStr || '').trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    return s;
  }

  function parseDateInputToISO(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return s;
    const es = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (es) {
      const dd = es[1].padStart(2, '0');
      const mm = es[2].padStart(2, '0');
      const yyyy = es[3];
      return `${yyyy}-${mm}-${dd}`;
    }
    return '';
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeGenreName(genre) {
    const g = (genre || '').trim();
    if (/^ficci[oó]n hist[oó]rica$/i.test(g)) return 'Narrativa histórica';
    return g;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        let migrated = false;
        const books = (Array.isArray(parsed.books) ? parsed.books : []).map((b) => {
          const nextGenre = normalizeGenreName(b.genre);
          const nextSec = normalizeGenreName(b.secondaryGenre);
          if (nextGenre !== (b.genre || '').trim() || nextSec !== (b.secondaryGenre || '').trim()) {
            migrated = true;
            return { ...b, genre: nextGenre, secondaryGenre: nextSec };
          }
          return b;
        });

        state = {
          books,
          folders: Array.isArray(parsed.folders) ? parsed.folders : [],
          goal: Number(parsed.goal) > 0 ? Number(parsed.goal) : 24,
          theme: parsed.theme === 'night' ? 'night' : 'day',
          welcomeDismissed: Boolean(parsed.welcomeDismissed),
          libraryViewMode: parsed.libraryViewMode === 'list' ? 'list' : 'grid',
          librarySort: parsed.librarySort || 'updated',
          blockedAutocomplete: {
            author: Array.isArray(parsed.blockedAutocomplete?.author) ? parsed.blockedAutocomplete.author : [],
            secondaryGenre: Array.isArray(parsed.blockedAutocomplete?.secondaryGenre) ? parsed.blockedAutocomplete.secondaryGenre : [],
            series: Array.isArray(parsed.blockedAutocomplete?.series) ? parsed.blockedAutocomplete.series : []
          }
        };
        currentSort = state.librarySort;
        if (migrated) saveState();
      }
    } catch (err) {
      console.warn('No se pudo cargar el estado local:', err);
    }
  }

  function saveState(skipCloudPush = false) {
    try {
      const payload = { ...state, _lastUpdated: Date.now() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      if (!skipCloudPush) scheduleCloudPush(payload);
    } catch (err) {
      toast('Error guardando datos localmente', 'error');
    }
  }

  // ========================================================================
  // Cloud Sync Engine — Firebase Realtime Database REST API (Planificador model)
  // ========================================================================

  function getSyncConfig() {
    const storedDb = localStorage.getItem(SYNC_DB_KEY);
    const storedPin = localStorage.getItem(SYNC_PIN_KEY);
    const dbUrl = (storedDb !== null ? storedDb : DEFAULT_FIREBASE_DB).trim().replace(/\/+$/, '');
    const pin = (storedPin !== null ? storedPin : DEFAULT_SYNC_PIN).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    const secret = (localStorage.getItem(SYNC_SECRET_KEY) || '').trim();
    return { dbUrl, pin, secret, isReady: Boolean(dbUrl && pin.length >= 4) };
  }

  function setSyncStatusText(text) {
    if ($('#syncStatusBadge')) $('#syncStatusBadge').textContent = text;
    if ($('#sidebarSyncStatus')) $('#sidebarSyncStatus').textContent = text;
  }

  function syncInputsFromStorage() {
    const storedDb = localStorage.getItem(SYNC_DB_KEY);
    const storedPin = localStorage.getItem(SYNC_PIN_KEY);
    if ($('#syncPinInput')) $('#syncPinInput').value = storedPin !== null ? storedPin : DEFAULT_SYNC_PIN;
    if ($('#syncDbUrlInput')) $('#syncDbUrlInput').value = storedDb !== null ? storedDb : DEFAULT_FIREBASE_DB;
    if ($('#syncSecretInput')) $('#syncSecretInput').value = localStorage.getItem(SYNC_SECRET_KEY) || '';
    const cfg = getSyncConfig();
    setSyncStatusText(cfg.isReady ? '🟢 Sincronizado' : '☁️ Solo local');
  }

  async function autoPushToCloud(payloadObj = null) {
    const { dbUrl, pin, secret, isReady } = getSyncConfig();
    if (!isReady) return false;
    setSyncStatusText('⚡ Guardando en la nube...');
    try {
      const payload = payloadObj || { ...state, _lastUpdated: Date.now() };
      const authQuery = secret ? `?auth=${encodeURIComponent(secret)}` : '';
      const res = await fetch(`${dbUrl}/exlibris/${pin}.json${authQuery}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSyncStatusText('🟢 Sincronizado en la nube');
      return true;
    } catch (e) {
      console.warn('Firebase push error:', e);
      setSyncStatusText('🔴 Error de sincronización');
      return false;
    }
  }

  function scheduleCloudPush(payload) {
    const { isReady } = getSyncConfig();
    if (!isReady) return;
    setSyncStatusText('⚡ Guardando cambios...');
    clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(() => {
      autoPushToCloud(payload);
    }, 1500);
  }

  function applyRemoteState(remoteData) {
    if (!remoteData || typeof remoteData !== 'object') return;
    state = {
      books: Array.isArray(remoteData.books) ? remoteData.books.map((b) => normalizeBookData(b, b)) : [],
      folders: Array.isArray(remoteData.folders) ? remoteData.folders : [],
      goal: Number(remoteData.goal) > 0 ? Number(remoteData.goal) : 24,
      theme: remoteData.theme === 'night' ? 'night' : 'day',
      welcomeDismissed: Boolean(remoteData.welcomeDismissed),
      libraryViewMode: remoteData.libraryViewMode === 'list' ? 'list' : 'grid',
      librarySort: remoteData.librarySort || 'updated',
      blockedAutocomplete: {
        author: Array.isArray(remoteData.blockedAutocomplete?.author) ? remoteData.blockedAutocomplete.author : [],
        secondaryGenre: Array.isArray(remoteData.blockedAutocomplete?.secondaryGenre) ? remoteData.blockedAutocomplete.secondaryGenre : [],
        series: Array.isArray(remoteData.blockedAutocomplete?.series) ? remoteData.blockedAutocomplete.series : []
      }
    };
    currentSort = state.librarySort;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, _lastUpdated: remoteData._lastUpdated || Date.now() }));
    } catch {}
    applyTheme(state.theme, true);
    renderAll();
  }

  async function autoFetchFromCloud(force = false) {
    const { dbUrl, pin, secret, isReady } = getSyncConfig();
    if (!isReady) return false;
    try {
      const authQuery = secret ? `auth=${encodeURIComponent(secret)}&` : '';
      const res = await fetch(`${dbUrl}/exlibris/${pin}.json?${authQuery}nocache=${Date.now()}`);
      if (!res.ok) return false;
      const remoteData = await res.json();
      if (!remoteData || typeof remoteData !== 'object') {
        if (!force && state.books.length > 0) {
          await autoPushToCloud();
        } else {
          setSyncStatusText('🟢 Sincronizado en la nube');
        }
        return false;
      }

      const remoteTime = remoteData._lastUpdated || 0;
      let localTime = 0;
      try {
        const loc = localStorage.getItem(STORAGE_KEY);
        if (loc) localTime = JSON.parse(loc)._lastUpdated || 0;
      } catch {}

      if (force || remoteTime > localTime + 500) {
        applyRemoteState(remoteData);
        setSyncStatusText('🟢 Sincronizado en la nube');
        return true;
      }
      setSyncStatusText('🟢 Sincronizado en la nube');
    } catch (e) {
      console.warn('Firebase fetch error:', e);
      setSyncStatusText('🔴 Sin conexión con la nube');
    }
    return false;
  }

  function toast(message) {
    const container = $('#toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  function getClothColors(title) {
    let hash = 0;
    const s = title || 'ExLibris';
    for (let i = 0; i < s.length; i++) {
      hash = (hash * 31 + s.charCodeAt(i)) | 0;
    }
    return CLOTH_PALETTES[Math.abs(hash) % CLOTH_PALETTES.length];
  }

  function renderCoverHtml(book) {
    const [c1, c2] = getClothColors(book.title);
    const fallback = `
      <div class="cloth-cover" style="--cloth-a:${c1};--cloth-b:${c2}">
        <span class="cloth-cover-title">${escapeHtml(book.title)}</span>
        <span class="cloth-cover-author">${escapeHtml(book.author)}</span>
      </div>`;

    if (book.coverUrl) {
      return `
        <img src="${escapeHtml(book.coverUrl)}" alt="Portada de ${escapeHtml(book.title)}" loading="lazy"
          onload="if(this.naturalWidth<=1){this.parentElement.innerHTML=this.dataset.fallback}"
          onerror="this.parentElement.innerHTML=this.dataset.fallback"
          data-fallback="${escapeHtml(fallback)}" />`;
    }
    return fallback;
  }

  function parseRatingValue(val) {
    const raw = String(val ?? '').replace(',', '.').trim();
    const num = parseFloat(raw);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(Math.min(5, num) * 10) / 10;
  }

  function renderStars(rating) {
    const r = parseRatingValue(rating);
    if (!r) return '<span class="text-muted">Sin valorar</span>';
    const pct = Math.round((r / 5) * 100);
    const label = r.toFixed(1).replace('.', ',');
    return `
      <span class="stars-wrap" aria-label="${label} de 5 estrellas">
        <span class="stars-meter">
          <span class="stars-bg">★★★★★</span>
          <span class="stars-fg" style="width:${pct}%">★★★★★</span>
        </span>
        <span class="rating-num">${label}</span>
      </span>`;
  }

  // ========================================================================
  // Automation: Status, Dates & Progress Rules
  // ========================================================================

  function normalizeBookData(input, existing = null) {
    const now = Date.now();
    const status = input.status || 'to-read';
    const totalPages = Math.max(0, parseInt(input.totalPages, 10) || 0);
    let currentPage = Math.max(0, parseInt(input.currentPage, 10) || 0);
    let startDate = input.startDate || '';
    let finishDate = input.finishDate || '';

    // Auto-fill / clear dates based on status transitions
    const statusChanged = !existing || existing.status !== status;
    if (status === 'to-read' && statusChanged) {
      startDate = '';
      finishDate = '';
    } else if (status === 'reading' && !startDate && statusChanged) {
      startDate = todayISO();
    } else if (status === 'abandoned') {
      if (!finishDate && statusChanged) finishDate = todayISO();
    } else if (status === 'read') {
      if (!finishDate && statusChanged) finishDate = todayISO();
      if (totalPages > 0) currentPage = totalPages;
    }

    if (totalPages > 0 && currentPage > totalPages) {
      currentPage = totalPages;
    }

    const addedDate = input.addedDate !== undefined
      ? (input.addedDate || '').trim()
      : (existing && existing.addedDate !== undefined ? existing.addedDate : todayISO());

    return {
      id: existing ? existing.id : (input.id || uid()),
      title: (input.title || '').trim(),
      author: (input.author || 'Autor desconocido').trim(),
      status,
      genre: normalizeGenreName(input.genre),
      secondaryGenre: normalizeGenreName(input.secondaryGenre),
      series: (input.series || '').trim(),
      seriesNumber: (input.seriesNumber || '').trim(),
      folderId: (input.folderId || '').trim(),
      totalPages,
      currentPage,
      isbn: (input.isbn || '').trim(),
      addedDate,
      startDate,
      finishDate,
      rating: parseRatingValue(input.rating),
      reread: Boolean(input.reread),
      kindleDownloaded: Boolean(input.kindleDownloaded),
      paperBook: Boolean(input.paperBook),
      coverUrl: (input.coverUrl || '').trim(),
      synopsis: (input.synopsis || '').trim(),
      notes: (input.notes || '').trim(),
      createdAt: existing ? existing.createdAt : (input.createdAt || now),
      updatedAt: now,
      statusUpdatedAt: statusChanged
        ? now
        : (existing?.statusUpdatedAt || input.statusUpdatedAt || (startDate ? new Date(startDate).getTime() : (existing?.updatedAt || now)))
    };
  }

  function addBook(bookInput) {
    const book = normalizeBookData(bookInput);
    state.books.unshift(book);
    state.welcomeDismissed = true;
    saveState();
    renderAll();
    toast(`«${book.title}» añadido a ${STATUS_LABELS[book.status]}`);
    return book;
  }

  function updateBook(id, updates) {
    const idx = state.books.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const updated = normalizeBookData({ ...state.books[idx], ...updates }, state.books[idx]);
    state.books[idx] = updated;
    saveState();
    renderAll();
  }

  function deleteBook(id) {
    const book = state.books.find((b) => b.id === id);
    state.books = state.books.filter((b) => b.id !== id);
    saveState();
    renderAll();
    if (book) toast(`«${book.title}» eliminado`);
  }

  function quickAdvancePages(id, delta) {
    const book = state.books.find((b) => b.id === id);
    if (!book) return;
    const nextPage = Math.max(0, (book.currentPage || 0) + delta);
    if (book.totalPages > 0 && nextPage >= book.totalPages) {
      updateBook(id, { status: 'read', currentPage: book.totalPages, finishDate: todayISO() });
      toast(`🎉 ¡Has terminado «${book.title}»!`);
    } else {
      updateBook(id, { currentPage: nextPage });
      toast(`Progreso actualizado: pág. ${nextPage}`);
    }
  }

  function quickFinishBook(id) {
    const book = state.books.find((b) => b.id === id);
    if (!book) return;
    updateBook(id, {
      status: 'read',
      currentPage: book.totalPages || book.currentPage,
      finishDate: todayISO()
    });
    toast(`🎉 ¡«${book.title}» marcado como leído!`);
  }

  // ========================================================================
  // External Book APIs (Open Library + Google Books)
  // ========================================================================

  function cleanIsbn(str) {
    const cleaned = (str || '').replace(/[-\s]/g, '');
    return /^(97[89]\d{10}|\d{9}[\dX])$/i.test(cleaned) ? cleaned : null;
  }

  function isbn10To13(isbn10) {
    const clean = (isbn10 || '').replace(/[-\s]/g, '').toUpperCase();
    if (!/^\d{9}[\dX]$/.test(clean)) return '';
    const core = '978' + clean.slice(0, 9);
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return core + check;
  }

  function parseBookStoreUrl(raw) {
    const text = (raw || '').trim();
    if (!text) return null;
    const normalizedUrl = /^https?:\/\//i.test(text)
      ? text
      : (/^(?:www\.)?(?:casadellibro\.com|amazon\.[a-z.]+|amzn\.eu|amzn\.to|a\.co)\b/i.test(text) ? 'https://' + text : '');
    if (!normalizedUrl) return null;

    const cleanSlugTitle = (slug) => (slug || '')
      .replace(/^(?:libro|ebook)-/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b(?:tapa dura|tapa blanda|bolsillo|edicion|edición|spanish edition|ebook|kindle|novela|ficcion|ficción|romantica|romántica)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    try {
      const url = new URL(normalizedUrl);
      const host = url.hostname.toLowerCase();
      const path = decodeURIComponent(url.pathname);

      if (host.includes('casadellibro.com')) {
        const isbn13Match = path.match(/\b(97[89]\d{10})\b/);
        const isbn10Match = path.match(/\b(\d{9}[\dX])\b/i);
        const isbn = isbn13Match ? isbn13Match[1] : (isbn10Match ? (isbn10To13(isbn10Match[1]) || isbn10Match[1]) : '');
        const queryParam = url.searchParams.get('query') || url.searchParams.get('q') || '';
        const ignored = new Set(['libros', 'ebooks', 'libros-ebooks', 'buscar', 'autor', 'autores', 'editorial']);
        const segments = path.split('/').filter((s) => s && !/^\d+$/.test(s) && !ignored.has(s.toLowerCase()));
        const slugSeg = segments.find((s) => /^(?:libro|ebook)-/i.test(s)) || segments[0] || '';
        const title = cleanSlugTitle(slugSeg) || queryParam.trim();
        return { source: 'Casa del Libro', isbn, title };
      }

      if (host.includes('amzn.eu') || host.includes('amzn.to') || host === 'a.co') {
        return {
          source: 'AmazonShort',
          isbn: '',
          title: '',
          unsupportedReason: 'Los enlaces cortos de Amazon (amzn.eu / amzn.to) no incluyen título ni ISBN en la URL y el navegador bloquea su redirección. Ábrelo y copia el título, el ISBN o la URL completa.'
        };
      }

      if (host.includes('amazon.')) {
        const dpMatch = path.match(/\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN)\/([A-Z0-9]{10})/i);
        const code = dpMatch ? dpMatch[1].toUpperCase() : '';
        const isbn = /^\d{9}[\dX]$/.test(code) ? (isbn10To13(code) || code) : '';
        const queryParam = url.searchParams.get('k') || url.searchParams.get('field-keywords') || '';
        const beforeDp = path.split(/\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN)\//i)[0] || '';
        const slugSeg = beforeDp.split('/').filter((s) => s && !['s', 'b', 'gp', 'dp'].includes(s.toLowerCase())).pop() || '';
        const title = cleanSlugTitle(slugSeg) || queryParam.trim();
        return { source: 'Amazon', isbn, title };
      }
    } catch {}
    return null;
  }

  function parseOpenLibraryDocs(docs, fallbackIsbn = '') {
    return (docs || []).slice(0, 15).map((doc) => {
      const docIsbn = (doc.isbn && doc.isbn[0]) || fallbackIsbn || '';
      const coverUrl = doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
        : (docIsbn ? `https://covers.openlibrary.org/b/isbn/${docIsbn}-M.jpg` : '');

      return {
        title: doc.title || '',
        author: (doc.author_name && doc.author_name[0]) || 'Autor desconocido',
        totalPages: doc.number_of_pages_median || 0,
        isbn: docIsbn,
        genre: (doc.subject && doc.subject[0]) || '',
        coverUrl,
        year: doc.first_publish_year || '',
        workKey: doc.key || '',
        isSpanish: Array.isArray(doc.language) && doc.language.includes('spa')
      };
    });
  }

  function cleanSynopsisText(raw) {
    if (!raw) return '';
    return String(raw)
      .split(/\r?\n-{3,}\r?\n/)[0] // strip Open Library footer after ---
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [text](url) -> text
      .replace(/\*{1,3}([^*]+)\*{1,3}/g, '$1') // *bold*/***italic*** -> plain
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isSpanishText(text) {
    if (!text) return false;
    const lower = ' ' + text.toLowerCase() + ' ';
    const esMatches = (lower.match(/\b(el|la|los|las|de|del|que|en|y|un|una|unos|unas|con|por|para|su|sus|es|son|fue|como|más|pero|entre|sobre|hacia|desde|hasta|esta|este|novela|libro|obra|historia|autor)\b/g) || []).length;
    const nonEsMatches = (lower.match(/\b(the|and|of|is|was|with|his|her|from|that|this|le|les|des|est|une|dans|qui|pour|sur|par|avec|son|sa|der|die|das|und|ein|eine)\b/g) || []).length;
    return esMatches >= 3 && esMatches > nonEsMatches;
  }

  async function fetchWikipediaSpanishSynopsis(title, author) {
    const cleanTitle = (title || '').trim();
    if (!cleanTitle) return '';
    const surname = getAuthorSurnameKey(author);
    const isBookExtract = (text) => {
      const low = (text || '').toLowerCase();
      const hasBookWord = /\b(novela|libro|ensayo|obra|cuento|relato|poema|trilogía|saga|publicad[oa]|escrit[oa])\b/.test(low);
      const hasAuthor = surname && surname.length > 2 && low.includes(surname);
      return hasBookWord || hasAuthor;
    };

    // 1. Try direct Spanish Wikipedia page summary by exact title
    try {
      const directRes = await fetch(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTitle)}`);
      if (directRes.ok) {
        const directData = await directRes.json();
        if (directData.type === 'standard' && directData.extract) {
          const cleaned = cleanSynopsisText(directData.extract);
          if (cleaned.length > 40 && isSpanishText(cleaned) && isBookExtract(cleaned)) {
            return cleaned;
          }
        }
      }
    } catch {}

    // 2. Fallback to Spanish Wikipedia search
    const queries = [
      `${cleanTitle} ${surname} novela`.trim(),
      `${cleanTitle} ${surname} libro`.trim(),
      `${cleanTitle} (${author || 'libro'})`.trim()
    ];

    for (const q of queries) {
      try {
        const searchUrl = `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=4&format=json&origin=*`;
        const sRes = await fetch(searchUrl);
        if (!sRes.ok) continue;
        const sData = await sRes.json();
        const hits = (sData.query && sData.query.search) || [];
        if (!hits.length) continue;

        const titleWords = cleanTitle.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
        const best = hits.find((h) => {
          const hay = (h.title + ' ' + h.snippet).toLowerCase();
          const titleMatches = titleWords.filter((w) => hay.includes(w)).length;
          const enoughTitle = titleWords.length === 0 || titleMatches >= Math.ceil(titleWords.length / 2);
          return enoughTitle && isBookExtract(hay);
        });

        if (!best || !best.title) continue;
        const sumRes = await fetch(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(best.title)}`);
        if (!sumRes.ok) continue;
        const sumData = await sumRes.json();
        if (sumData.type === 'disambiguation') continue;
        const extract = cleanSynopsisText(sumData.extract || '');
        if (extract && extract.length > 40 && isSpanishText(extract) && isBookExtract(extract)) {
          return extract;
        }
      } catch {}
    }
    return '';
  }

  async function resolveSpanishEditionDetails(item) {
    let pages = item.totalPages || 0;
    let title = item.title || '';
    let isbn = item.isbn || '';
    let synopsis = (item.synopsis && isSpanishText(item.synopsis)) ? item.synopsis : '';

    if (item.workKey) {
      try {
        const [edRes, workRes] = await Promise.allSettled([
          fetch(`https://openlibrary.org${item.workKey}/editions.json?limit=25`),
          !synopsis ? fetch(`https://openlibrary.org${item.workKey}.json`) : Promise.resolve(null)
        ]);
        if (edRes.status === 'fulfilled' && edRes.value.ok) {
          const edData = await edRes.value.json();
          const entries = edData.entries || [];
          const spaEditions = entries.filter(
            (e) => Array.isArray(e.languages) && e.languages.some((l) => l.key === '/languages/spa')
          );
          const spaWithPages = spaEditions.find((e) => e.number_of_pages > 0);
          if (spaWithPages) {
            pages = spaWithPages.number_of_pages;
            if (spaWithPages.title) title = spaWithPages.title;
            const spaIsbn = (spaWithPages.isbn_13 && spaWithPages.isbn_13[0]) || (spaWithPages.isbn_10 && spaWithPages.isbn_10[0]);
            if (spaIsbn) isbn = spaIsbn;
          } else if (!pages) {
            const anyWithPages = entries.find((e) => e.number_of_pages > 0);
            if (anyWithPages) pages = anyWithPages.number_of_pages;
          }

          if (!synopsis) {
            const spaWithDesc = spaEditions.find((e) => e.description);
            if (spaWithDesc) {
              const rawSpaDesc = typeof spaWithDesc.description === 'string'
                ? spaWithDesc.description
                : (spaWithDesc.description && spaWithDesc.description.value) || '';
              const cleaned = cleanSynopsisText(rawSpaDesc);
              if (cleaned && isSpanishText(cleaned)) synopsis = cleaned;
            }
          }
        }
        if (!synopsis && workRes.status === 'fulfilled' && workRes.value && workRes.value.ok) {
          const workData = await workRes.value.json();
          const rawDesc = typeof workData.description === 'string'
            ? workData.description
            : (workData.description && workData.description.value) || '';
          const cleaned = cleanSynopsisText(rawDesc);
          if (cleaned && isSpanishText(cleaned)) synopsis = cleaned;
        }
      } catch {}
    }

    if (!synopsis) {
      const wikiSyn = await fetchWikipediaSpanishSynopsis(item.title || title, item.author);
      if (wikiSyn) synopsis = wikiSyn;
    }

    if (!pages && isbn) {
      try {
        const olBookRes = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&format=json&jscmd=data`);
        if (olBookRes.ok) {
          const olBookData = await olBookRes.json();
          const entry = olBookData[`ISBN:${isbn}`];
          if (entry && entry.number_of_pages) pages = entry.number_of_pages;
        }
      } catch {}
    }

    return { ...item, totalPages: pages, title, isbn, synopsis };
  }

  function normalizeForMatch(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matchesStoreSlugTitle(bookTitle, slugTitle) {
    const stop = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'con', 'por', 'para', 'en', 'y', 'a', 'o', 'the', 'of', 'and', 'in', 'to', 'for']);
    const slugWords = normalizeForMatch(slugTitle).split(' ').filter((w) => w.length >= 3 && !stop.has(w));
    const bookNorm = normalizeForMatch(bookTitle);
    if (!slugWords.length || !bookNorm) return false;

    const matched = slugWords.filter((w) => bookNorm.includes(w));
    if (slugWords.length === 1) return matched.length === 1;
    if (matched.length >= Math.min(3, Math.ceil(slugWords.length * 0.6))) return true;
    // Allow exact single-word book titles matching the leading title word (e.g. "Flawless")
    return bookNorm === slugWords[0];
  }

  function formatSlugTitle(slug) {
    const s = (slug || '').trim();
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  async function searchBooksApi(query) {
    const rawQ = (query || '').trim();
    if (rawQ.length < 2) return [];

    const storeData = parseBookStoreUrl(rawQ);
    if (storeData) {
      if (storeData.unsupportedReason) {
        toast(storeData.unsupportedReason);
        return [];
      }
      let storeResults = [];
      if (storeData.isbn) {
        storeResults = await searchBooksApi(storeData.isbn);
      }
      if (!storeResults.length && storeData.title) {
        const words = storeData.title.split(/\s+/).filter(Boolean);
        const candidates = [
          storeData.title,
          words.slice(0, 4).join(' '),
          words.slice(0, 2).join(' '),
          words[0] && words[0].length >= 4 ? words[0] : ''
        ].filter((c, idx, arr) => c && arr.indexOf(c) === idx);

        for (const candidate of candidates) {
          const rawRes = await searchBooksApi(candidate);
          const filtered = rawRes.filter((item) => matchesStoreSlugTitle(item.title, storeData.title));
          if (filtered.length) {
            storeResults = filtered;
            break;
          }
        }
      }
      if (storeData.isbn && storeResults.length && !storeResults[0].isbn) {
        storeResults[0].isbn = storeData.isbn;
      }
      if (!storeResults.length && (storeData.title || storeData.isbn)) {
        storeResults = [{
          title: formatSlugTitle(storeData.title) || `ISBN ${storeData.isbn}`,
          author: '',
          totalPages: 0,
          isbn: storeData.isbn || '',
          genre: '',
          coverUrl: storeData.isbn ? `https://covers.openlibrary.org/b/isbn/${storeData.isbn}-M.jpg` : '',
          year: storeData.source,
          fromUrlFallback: true
        }];
      }
      return storeResults;
    }

    const q = rawQ;

    const isbn = cleanIsbn(q);
    const olSpaUrl = isbn
      ? `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&format=json&jscmd=data`
      : `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&language=spa&limit=15`;
    const olGenUrl = isbn
      ? `https://openlibrary.org/search.json?isbn=${encodeURIComponent(isbn)}&limit=5`
      : `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=15`;
    const gbQuery = isbn ? `isbn:${isbn}` : q;
    const gbUrl = isbn
      ? `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(gbQuery)}&maxResults=12`
      : `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(gbQuery)}&langRestrict=es&maxResults=12`;

    const fetches = [fetch(olSpaUrl), fetch(gbUrl)];
    if (olGenUrl) fetches.push(fetch(olGenUrl));

    const [olSpaRes, gbRes, olGenRes] = await Promise.allSettled(fetches);

    const olResults = [];
    if (olSpaRes.status === 'fulfilled' && olSpaRes.value.ok) {
      try {
        const data = await olSpaRes.value.json();
        if (isbn) {
          const entry = data[`ISBN:${isbn}`];
          if (entry && entry.title) {
            olResults.push({
              title: entry.title,
              author: (entry.authors && entry.authors.map((a) => a.name).join(', ')) || 'Autor desconocido',
              totalPages: entry.number_of_pages || 0,
              isbn,
              genre: (entry.subjects && entry.subjects[0] && entry.subjects[0].name) || '',
              coverUrl: (entry.cover && (entry.cover.medium || entry.cover.small)) || `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`,
              year: (entry.publish_date || '').slice(-4),
              isSpanish: true
            });
          }
        } else {
          olResults.push(...parseOpenLibraryDocs(data.docs, ''));
        }
      } catch (e) {
        console.warn('Open Library (spa) parse error:', e);
      }
    }

    if (olGenRes && olGenRes.status === 'fulfilled' && olGenRes.value.ok) {
      try {
        const data = await olGenRes.value.json();
        for (const item of parseOpenLibraryDocs(data.docs, isbn || '')) {
          if (!olResults.some((r) => (r.workKey && r.workKey === item.workKey) || (r.title.toLowerCase() === item.title.toLowerCase() && r.author.toLowerCase() === item.author.toLowerCase()))) {
            olResults.push(item);
          }
        }
      } catch (e) {
        console.warn('Open Library parse error:', e);
      }
    }

    const gbResults = [];
    if (gbRes.status === 'fulfilled' && gbRes.value.ok) {
      try {
        const gbData = await gbRes.value.json();
        for (const item of (gbData.items || [])) {
          const v = item.volumeInfo || {};
          if (!v.title) continue;
          const identifiers = v.industryIdentifiers || [];
          const foundIsbn = (identifiers.find((i) => i.type === 'ISBN_13') || identifiers[0] || {}).identifier || '';
          const thumb = (v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail)) || '';
          const secureThumb = thumb ? thumb.replace(/^http:/, 'https:') : '';

          gbResults.push({
            title: v.title,
            author: (v.authors && v.authors.join(', ')) || 'Autor desconocido',
            totalPages: v.pageCount || 0,
            isbn: foundIsbn,
            genre: (v.categories && v.categories[0]) || '',
            coverUrl: secureThumb,
            year: (v.publishedDate || '').slice(0, 4),
            synopsis: cleanSynopsisText(v.description || ''),
            isSpanish: v.language === 'es'
          });
        }
      } catch (e) {
        console.warn('Google Books parse error:', e);
      }
    }

    // Merge: prioritize Spanish results and Google Books pageCount
    const merged = [...olResults];
    for (const gb of gbResults) {
      const match = merged.find((m) => m.title.toLowerCase() === gb.title.toLowerCase());
      if (match) {
        if (gb.isSpanish && gb.totalPages) match.totalPages = gb.totalPages;
        else if (!match.totalPages && gb.totalPages) match.totalPages = gb.totalPages;
        if (!match.coverUrl && gb.coverUrl) match.coverUrl = gb.coverUrl;
        if (!match.isbn && gb.isbn) match.isbn = gb.isbn;
        if (!match.genre && gb.genre) match.genre = gb.genre;
        if (gb.isSpanish && gb.synopsis) match.synopsis = gb.synopsis;
        else if (!match.synopsis && gb.synopsis) match.synopsis = gb.synopsis;
        if (gb.isSpanish) match.isSpanish = true;
      } else {
        merged.push(gb);
      }
    }

    merged.sort((a, b) => Number(Boolean(b.isSpanish)) - Number(Boolean(a.isSpanish)));
    return merged.slice(0, 15);
  }

  // ========================================================================
  // Theme & Navigation
  // ========================================================================

  function applyTheme(theme, skipSave = false) {
    state.theme = theme === 'night' ? 'night' : 'day';
    document.documentElement.setAttribute('data-theme', state.theme);
    const isNight = state.theme === 'night';
    $('#themeIcon').textContent = isNight ? '☀️' : '🌙';
    $('#themeLabel').textContent = isNight ? 'Papel Marfil' : 'Lectura Nocturna';
    $('#mobileThemeBtn').textContent = isNight ? '☀️' : '🌙';
    if (!skipSave) saveState();
  }

  function switchView(viewName) {
    currentView = viewName;
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
    $$('.nav-item, .mobile-nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    window.scrollTo(0, 0);
    if (viewName === 'stats') {
      currentStatsTab = 'overview';
      renderStatsTab();
      renderStatsView();
    } else if (viewName === 'suggestions') {
      renderSuggestionsView(currentSuggestionsList.length === 0);
    }
  }

  function renderStatsTab() {
    $$('[data-stats-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.statsTab === currentStatsTab);
    });
    $$('[data-stats-section]').forEach((card) => {
      card.classList.toggle('hidden', card.dataset.statsSection !== currentStatsTab);
    });
  }

  // ========================================================================
  // Rendering
  // ========================================================================

  function getBooksReadInYear(year) {
    return state.books.filter((b) => {
      if (b.status !== 'read') return false;
      const d = b.finishDate || (b.updatedAt ? new Date(b.updatedAt).toISOString().slice(0, 10) : '');
      return d.startsWith(String(year));
    });
  }

  function getGoalPaceText(readCount, goal) {
    if (readCount >= goal) return '🏆 ¡Meta anual cumplida!';
    const now = new Date();
    const startOfYear = new Date(CURRENT_YEAR, 0, 1);
    const dayOfYear = Math.max(1, Math.floor((now - startOfYear) / 86400000));
    const expected = (goal * dayOfYear) / 365;
    const diff = Math.round(readCount - expected);
    if (diff > 0) return `Vas ${diff} libro(s) por delante del ritmo`;
    if (diff < 0) return `Vas ${Math.abs(diff)} libro(s) por detrás del ritmo`;
    return 'Vas justo al día con tu meta';
  }

  function renderSidebarAndWelcome() {
    $('#badgeTotalBooks').textContent = state.books.length;

    const yearBooks = getBooksReadInYear(CURRENT_YEAR);
    const pct = Math.min(100, Math.round((yearBooks.length / state.goal) * 100));
    $('#sidebarGoalYear').textContent = CURRENT_YEAR;
    $('#sidebarGoalFraction').textContent = `${yearBooks.length} / ${state.goal}`;
    $('#sidebarGoalBar').style.width = `${pct}%`;
    $('#sidebarGoalPace').textContent = getGoalPaceText(yearBooks.length, state.goal);

    const showWelcome = state.books.length === 0 && !state.welcomeDismissed;
    $('#welcomeBanner').classList.toggle('hidden', !showWelcome);
  }

  function renderDashboard() {
    const quote = getDailyQuote();
    const quoteEl = $('#dailyQuoteCard');
    if (quoteEl && quote) {
      quoteEl.innerHTML = `
        <p class="daily-quote-text">«${escapeHtml(quote.text)}»</p>
        <footer class="daily-quote-author">— ${escapeHtml(quote.author)}</footer>`;
    }

    const readBooks = state.books.filter((b) => b.status === 'read');
    const yearRead = getBooksReadInYear(CURRENT_YEAR);
    const readingNow = state.books.filter((b) => b.status === 'reading');

    const totalPages = readBooks.reduce((sum, b) => sum + (b.totalPages || 0), 0);
    const rated = readBooks.filter((b) => b.rating > 0);
    const avgRating = rated.length
      ? (rated.reduce((s, b) => s + b.rating, 0) / rated.length).toFixed(1)
      : '—';

    // Top genre
    const genreCounts = {};
    readBooks.forEach((b) => {
      if (b.genre) genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1;
    });
    const topGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

    $('#kpiYearRead').textContent = yearRead.length;
    $('#kpiYearGoalMeta').textContent = `Meta: ${state.goal} libros (${Math.round((yearRead.length / state.goal) * 100)}%)`;
    $('#kpiTotalRead').textContent = readBooks.length;
    $('#kpiTotalPages').textContent = `${totalPages.toLocaleString('es-ES')} páginas`;
    $('#kpiReadingNow').textContent = readingNow.length;
    $('#kpiReadingMeta').textContent = readingNow.length
      ? `${readingNow.reduce((s, b) => s + Math.max(0, (b.totalPages || 0) - (b.currentPage || 0)), 0)} págs. restantes`
      : 'Sin lecturas activas';
    $('#kpiAvgRating').textContent = avgRating === '—' ? '—' : `${avgRating} ★`;
    $('#kpiFavGenre').textContent = `Género top: ${topGenre}`;

    // Reading Now + Abandoned cards (max 3, sorted by startDate from most recent to oldest)
    const readingContainer = $('#readingNowGrid');
    const readingAndAbandoned = state.books
      .filter((b) => (b.status === 'reading' || b.status === 'abandoned') && Boolean((b.startDate || '').trim() || (b.finishDate || '').trim()))
      .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '') || (b.updatedAt || 0) - (a.updatedAt || 0));
    const readingVisible = readingAndAbandoned.slice(0, 3);
    if (readingVisible.length === 0) {
      readingContainer.innerHTML = `
        <div class="empty-state">
          No tienes ningún libro en curso ahora mismo. Usa el buscador superior para empezar uno.
        </div>`;
    } else {
      readingContainer.innerHTML = readingVisible.map((b) => {
        const pct = b.totalPages > 0 ? Math.min(100, Math.round((b.currentPage / b.totalPages) * 100)) : 0;
        const abandonedBadge = b.status === 'abandoned'
          ? '<span class="status-badge status-abandoned" style="margin:0 0 6px;">Abandonado</span>'
          : '';
        return `
          <article class="reading-card">
            <div class="book-cover-wrap" data-edit-id="${b.id}">${renderCoverHtml(b)}</div>
            <div class="reading-card-info">
              <div class="reading-card-title" data-edit-id="${b.id}">${escapeHtml(b.title)}</div>
              <div class="reading-card-author">${escapeHtml(b.author)}</div>
              ${abandonedBadge}
              <div class="reading-progress-row">
                <span>Pág. ${b.currentPage || 0}${b.totalPages ? ' de ' + b.totalPages : ''}</span>
                <strong>${b.totalPages ? pct + '%' : ''}</strong>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${pct}%"></div>
              </div>
              <div class="quick-page-actions">
                <button class="btn btn-secondary btn-xs" data-advance-id="${b.id}" data-delta="-10" title="Restar 10 páginas">-10</button>
                <button class="btn btn-secondary btn-xs" data-advance-id="${b.id}" data-delta="-1" title="Restar 1 página">-1</button>
                <button class="btn btn-secondary btn-xs" data-advance-id="${b.id}" data-delta="1" title="Sumar 1 página">+1</button>
                <button class="btn btn-secondary btn-xs" data-advance-id="${b.id}" data-delta="10" title="Sumar 10 páginas">+10</button>
                <button class="btn btn-secondary btn-xs" data-advance-id="${b.id}" data-delta="25" title="Sumar 25 páginas">+25</button>
                <button class="btn btn-primary btn-xs" data-finish-id="${b.id}">✓ Terminar</button>
              </div>
            </div>
          </article>`;
      }).join('');
    }

    // Recently Read cards (only books with finishDate defined, up to 10)
    const recentRead = readBooks
      .filter((b) => Boolean((b.finishDate || '').trim()))
      .sort((a, b) => b.finishDate.localeCompare(a.finishDate) || b.updatedAt - a.updatedAt)
      .slice(0, 10);

    const recentContainer = $('#recentReadGrid');
    if (recentRead.length === 0) {
      recentContainer.innerHTML = `
        <div class="empty-state">
          Aún no has registrado libros terminados con fecha de finalización. ¡Cuando completes uno con fecha aparecerá aquí!
        </div>`;
    } else {
      recentContainer.innerHTML = recentRead.map(renderBookCardHtml).join('');
    }
  }

  function getFolderById(folderId) {
    if (!folderId) return null;
    return state.folders.find((f) => f.id === folderId) || null;
  }

  function getFolderName(folderId) {
    const f = getFolderById(folderId);
    if (!f) return '';
    if (f.parentId) {
      const p = getFolderById(f.parentId);
      if (p) return `${p.name} / ${f.name}`;
    }
    return f.name;
  }

  function getOrderedFoldersTree(parentId = '', depth = 0, visited = new Set()) {
    const result = [];
    for (const f of state.folders) {
      const fParent = f.parentId && getFolderById(f.parentId) ? f.parentId : '';
      if (fParent === parentId && !visited.has(f.id)) {
        visited.add(f.id);
        result.push({ folder: f, depth });
        result.push(...getOrderedFoldersTree(f.id, depth + 1, visited));
      }
    }
    return result;
  }

  function getFolderSubtreeIds(folderId) {
    const ids = new Set([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of state.folders) {
        if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
          ids.add(f.id);
          added = true;
        }
      }
    }
    return ids;
  }

  function renderFolderBar() {
    const bar = $('#folderBar');
    const unassignedCount = state.books.filter((b) => !b.folderId).length;
    const tree = getOrderedFoldersTree();

    const folderPills = tree.map(({ folder: f, depth }) => {
      const subtreeIds = getFolderSubtreeIds(f.id);
      const count = state.books.filter((b) => subtreeIds.has(b.folderId)).length;
      const isActive = currentFolderFilter === f.id;
      const color = f.color || '#8B3A2B';
      const activeStyle = isActive
        ? `style="border-color:${escapeHtml(color)};background:${escapeHtml(color)}1F;color:${escapeHtml(color)}"`
        : '';

      return `
        <button type="button" class="folder-pill ${depth > 0 ? 'subfolder-pill' : ''} ${isActive ? 'active' : ''}" data-folder-id="${f.id}" draggable="true" ${activeStyle} title="Haz clic para filtrar o arrastra para reordenar">
          <span class="folder-color-dot" style="background:${escapeHtml(color)}"></span>
          <span>${depth > 0 ? '↳ ' : '📁 '}${escapeHtml(f.name)}</span>
          <span class="pill-count">${count}</span>
          <span class="folder-edit-btn" data-edit-folder="${f.id}" title="Editar o eliminar carpeta">✏️</span>
        </button>`;
    }).join('');

    bar.innerHTML = `
      <span class="folder-bar-label">Carpetas:</span>
      <button type="button" class="folder-pill ${currentFolderFilter === 'all' ? 'active' : ''}" data-folder-id="all">
        <span>📚 Todas</span>
        <span class="pill-count">${state.books.length}</span>
      </button>
      <button type="button" class="folder-pill ${currentFolderFilter === 'none' ? 'active' : ''}" data-folder-id="none">
        <span>📂 Sin carpeta</span>
        <span class="pill-count">${unassignedCount}</span>
      </button>
      ${folderPills}
      <button type="button" class="folder-add-btn" id="newFolderBtn">+ Nueva carpeta</button>`;
  }

  function renderSynopsisBlockHtml(synopsis) {
    if (!synopsis) return '';
    const isLong = synopsis.length > 95;
    return `
      <div class="book-synopsis-box">
        <p class="book-synopsis-preview">${escapeHtml(synopsis)}</p>
        ${isLong ? '<button type="button" class="synopsis-toggle-btn" data-toggle-synopsis>Leer más</button>' : ''}
      </div>`;
  }

  function formatSeriesLabel(b) {
    if (!b.series) return '';
    return b.seriesNumber ? `${b.series} #${b.seriesNumber}` : b.series;
  }

  function renderBookFolderTag(folderId) {
    const folder = getFolderById(folderId);
    if (!folder) return '';
    const color = folder.color || '#8B3A2B';
    return `<span class="book-folder-tag" style="border-color:${escapeHtml(color)}55"><span class="folder-color-dot" style="background:${escapeHtml(color)}"></span>${escapeHtml(getFolderName(folderId))}</span>`;
  }

  function renderBookCardHtml(b, isManual = false, canDrag = false) {
    const folderTag = renderBookFolderTag(b.folderId);
    const seriesLabel = formatSeriesLabel(b);
    return `
      <article class="book-card" data-edit-id="${b.id}" ${canDrag ? 'draggable="true"' : ''}>
        <div class="book-card-top">
          ${isManual ? '<span class="drag-handle" title="Arrastrar para reordenar" aria-hidden="true">⋮⋮</span>' : ''}
          <div class="book-cover-wrap">${renderCoverHtml(b)}</div>
          <div class="book-card-meta">
            <div class="book-card-title">${escapeHtml(b.title)}</div>
            <div class="book-card-author">${escapeHtml(b.author)}</div>
            <span class="status-badge status-${b.status}">${STATUS_LABELS[b.status]}</span>
            ${b.reread ? '<span class="book-reread-tag">🔁 Releído</span>' : ''}
            ${b.kindleDownloaded ? '<span class="book-kindle-tag">📱 En Kindle</span>' : ''}
            ${b.paperBook ? '<span class="book-paper-tag">📖 Papel</span>' : ''}
            ${seriesLabel ? `<span class="book-series-tag">📖 ${escapeHtml(seriesLabel)}</span>` : ''}
            ${folderTag}
          </div>
        </div>
        ${renderSynopsisBlockHtml(b.synopsis)}
        <div class="book-card-footer">
          <span>${renderStars(b.rating)}</span>
          <span>${b.totalPages ? b.totalPages + ' págs.' : (b.genre || '')}</span>
        </div>
      </article>`;
  }

  function renderBookListItemHtml(b, isManual = false, canDrag = false) {
    const genres = [b.genre, b.secondaryGenre].filter(Boolean).join(' · ');
    const folderTag = renderBookFolderTag(b.folderId);
    const seriesLabel = formatSeriesLabel(b);
    return `
      <article class="book-list-item" data-edit-id="${b.id}" ${canDrag ? 'draggable="true"' : ''}>
        ${isManual ? '<span class="drag-handle" title="Arrastrar para reordenar" aria-hidden="true">⋮⋮</span>' : ''}
        <div class="book-cover-wrap">${renderCoverHtml(b)}</div>
        <div class="book-list-main">
          <div class="book-list-title">${escapeHtml(b.title)}</div>
          <div class="book-list-sub">${escapeHtml(b.author)}${genres ? ' · ' + escapeHtml(genres) : ''}</div>
          ${renderSynopsisBlockHtml(b.synopsis)}
        </div>
        <div class="book-list-right">
          ${seriesLabel ? `<span class="book-series-tag">📖 ${escapeHtml(seriesLabel)}</span>` : ''}
          ${b.reread ? '<span class="book-reread-tag">🔁 Releído</span>' : ''}
          ${b.kindleDownloaded ? '<span class="book-kindle-tag">📱 En Kindle</span>' : ''}
          ${b.paperBook ? '<span class="book-paper-tag">📖 Papel</span>' : ''}
          ${folderTag}
          <span class="status-badge status-${b.status}">${STATUS_LABELS[b.status]}</span>
          <span class="book-list-pages">${b.totalPages ? b.totalPages + ' págs.' : '—'}</span>
          <span>${renderStars(b.rating)}</span>
        </div>
      </article>`;
  }

  const COMPOUND_FIRST_NAME_STARTERS = new Set([
    'ana', 'antonio', 'carlos', 'carmen', 'david', 'diego', 'elena', 'eva',
    'francisco', 'isabel', 'javier', 'jesus', 'joaquin', 'jorge', 'jose',
    'juan', 'laura', 'luis', 'manuel', 'maria', 'marta', 'miguel', 'pablo',
    'paula', 'pedro', 'rafael', 'rosa', 'sara', 'sofia', 'victor',
    'anne', 'jean', 'john', 'mary', 'pierre', 'sarah'
  ]);

  const COMPOUND_SECOND_GIVEN_NAMES = new Set([
    'albert', 'alberto', 'alejandro', 'alfonso', 'alicia', 'alvaro', 'amalia',
    'ana', 'andres', 'angel', 'angela', 'angeles', 'antonia', 'antonio',
    'beatriz', 'belen', 'blanca', 'carlos', 'carmen', 'carolina', 'claire',
    'clara', 'cristina', 'cruz', 'daniel', 'david', 'diego', 'dolores',
    'eduardo', 'elena', 'elisa', 'emilio', 'enrique', 'esteban', 'esther',
    'eugenia', 'eva', 'fernando', 'francisca', 'francisco', 'gabriel',
    'gabriela', 'guillermo', 'hector', 'ignacio', 'ines', 'irene', 'isabel',
    'ivan', 'jaime', 'javier', 'jesus', 'joaquin', 'jorge', 'jose', 'josefa',
    'juan', 'juana', 'julia', 'julian', 'laura', 'lorenzo', 'lucia', 'luis',
    'luisa', 'luz', 'magdalena', 'manuel', 'manuela', 'mar', 'marcos',
    'margarita', 'maria', 'marina', 'marta', 'martin', 'mateo', 'mercedes',
    'miguel', 'milagros', 'miriam', 'monica', 'natalia', 'nicolas', 'nieves',
    'nuria', 'olga', 'oscar', 'pablo', 'paloma', 'patricia', 'paul', 'paula',
    'paz', 'pedro', 'pilar', 'rafael', 'ramon', 'raquel', 'raul', 'rebeca',
    'reyes', 'ricardo', 'roberto', 'rocio', 'rodrigo', 'rosa', 'rosario',
    'ruben', 'salome', 'salvador', 'samuel', 'sandra', 'santiago', 'sara',
    'sebastian', 'sergio', 'silvia', 'sofia', 'soledad', 'sonia', 'susana',
    'teresa', 'tomas', 'trinidad', 'valentin', 'veronica', 'vicente',
    'victor', 'victoria', 'virginia', 'yolanda'
  ]);

  function normalizeNameToken(token) {
    return String(token || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function isInitialToken(token) {
    return /^([A-Za-zÁÉÍÓÚÜÑ]\.)+$/.test(token) || /^[A-Za-zÁÉÍÓÚÜÑ]\.?$/.test(token);
  }

  function getAuthorSurnameKey(author) {
    const firstAuthor = (author || '').split(/[;&]|\s+y\s+/i)[0].trim();
    if (!firstAuthor) return '';

    // Comodín manual: formato "Apellidos, Nombre"
    if (firstAuthor.includes(',')) {
      const beforeComma = firstAuthor.split(',')[0].trim();
      if (beforeComma) return beforeComma.toLowerCase();
    }

    const parts = firstAuthor.split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return firstAuthor.toLowerCase();

    let startIdx = 1;
    const t0 = normalizeNameToken(parts[0]);
    const t1 = normalizeNameToken(parts[1]);
    const t2 = normalizeNameToken(parts[2]);

    if (isInitialToken(parts[0])) {
      // Ej. "J. K. Rowling", "J.K. Rowling", "R. F. Kuang"
      startIdx = 0;
      while (startIdx < parts.length - 1 && isInitialToken(parts[startIdx])) {
        startIdx++;
      }
    } else if (t0 === 'maria' && t1 === 'del' && parts.length >= 4) {
      // Ej. "María del Carmen López García", "María del Mar ..."
      startIdx = 3;
    } else if (t0 === 'maria' && t1 === 'de' && (t2 === 'la' || t2 === 'las' || t2 === 'los') && parts.length >= 5) {
      // Ej. "María de los Ángeles ...", "María de la Cruz ..."
      startIdx = 4;
    } else if (parts.length >= 3 && COMPOUND_FIRST_NAME_STARTERS.has(t0) && COMPOUND_SECOND_GIVEN_NAMES.has(t1)) {
      // Ej. "Juan José Millás", "Ana María Matute", "José Luis Sampedro"
      startIdx = 2;
    }

    // Saltar iniciales intermedias: Ej. "George R. R. Martin", "Ursula K. Le Guin"
    while (startIdx < parts.length - 1 && isInitialToken(parts[startIdx])) {
      startIdx++;
    }

    return parts.slice(startIdx).join(' ').toLowerCase();
  }

  function renderReadingDateFilterBar(baseBooks) {
    const bar = $('#readingDateFilterBar');
    if (!bar) return;
    if (currentSort !== 'finishDate') {
      bar.classList.add('hidden');
      return;
    }

    const datedBooks = baseBooks.filter((b) => /^\d{4}-\d{2}/.test(b.finishDate || ''));
    const yearCounts = {};
    datedBooks.forEach((b) => {
      const y = b.finishDate.slice(0, 4);
      yearCounts[y] = (yearCounts[y] || 0) + 1;
    });
    const years = Object.keys(yearCounts).sort((a, b) => Number(b) - Number(a));

    if (currentFinishYearFilter !== 'all' && !years.includes(currentFinishYearFilter)) {
      currentFinishYearFilter = 'all';
      currentFinishMonthFilter = 'all';
    }

    const yearPills = years.map((y) => `
      <button type="button" class="folder-pill ${currentFinishYearFilter === y ? 'active' : ''}" data-finish-year="${y}">
        <span>${y}</span>
        <span class="pill-count">${yearCounts[y]}</span>
      </button>`).join('');

    let monthsHtml = '';
    if (currentFinishYearFilter !== 'all') {
      const yearBooks = datedBooks.filter((b) => b.finishDate.startsWith(`${currentFinishYearFilter}-`));
      const monthCounts = {};
      yearBooks.forEach((b) => {
        const m = b.finishDate.slice(5, 7);
        monthCounts[m] = (monthCounts[m] || 0) + 1;
      });
      const monthPills = MONTHS_FULL_ES.map((name, idx) => {
        const mm = String(idx + 1).padStart(2, '0');
        const c = monthCounts[mm] || 0;
        return `
          <button type="button" class="folder-pill ${currentFinishMonthFilter === mm ? 'active' : ''}" data-finish-month="${mm}">
            <span>${name}</span>
            ${c ? `<span class="pill-count">${c}</span>` : ''}
          </button>`;
      }).join('');

      monthsHtml = `
        <div class="date-filter-row">
          <span class="folder-bar-label">Mes (${currentFinishYearFilter}):</span>
          <button type="button" class="folder-pill ${currentFinishMonthFilter === 'all' ? 'active' : ''}" data-finish-month="all">
            <span>Todos</span>
            <span class="pill-count">${yearBooks.length}</span>
          </button>
          ${monthPills}
        </div>`;
    }

    bar.innerHTML = `
      <div class="date-filter-row">
        <span class="folder-bar-label">Año de lectura:</span>
        <button type="button" class="folder-pill ${currentFinishYearFilter === 'all' ? 'active' : ''}" data-finish-year="all">
          <span>Todos</span>
          <span class="pill-count">${baseBooks.length}</span>
        </button>
        ${yearPills}
      </div>
      ${monthsHtml}`;
    bar.classList.remove('hidden');
  }

  function renderLibrary() {
    // Update tab counts
    $('#countAll').textContent = state.books.length;
    $('#countReading').textContent = state.books.filter((b) => b.status === 'reading').length;
    $('#countRead').textContent = state.books.filter((b) => b.status === 'read').length;
    $('#countToRead').textContent = state.books.filter((b) => b.status === 'to-read').length;
    $('#countAbandoned').textContent = state.books.filter((b) => b.status === 'abandoned').length;
    if ($('#countKindle')) $('#countKindle').textContent = state.books.filter((b) => b.kindleDownloaded).length;
    if ($('#countNoKindle')) $('#countNoKindle').textContent = state.books.filter((b) => !b.kindleDownloaded).length;
    if ($('#countPaper')) $('#countPaper').textContent = state.books.filter((b) => b.paperBook).length;

    renderFolderBar();

    const isManual = currentSort === 'manual';
    const canDrag = isManual || state.folders.length > 0;
    const isList = state.libraryViewMode === 'list';

    $$('[data-view-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.viewMode === state.libraryViewMode);
    });
    $('#librarySortSelect').value = currentSort;

    let list = [...state.books];
    if (currentStatusFilter !== 'all') {
      list = list.filter((b) => b.status === currentStatusFilter);
    }
    if (currentRatingFilter !== 'all') {
      const targetRating = Number(currentRatingFilter);
      list = list.filter((b) => {
        const r = parseRatingValue(b.rating);
        if (targetRating === 0) return r === 0;
        if (targetRating === 5) return r === 5;
        return r >= targetRating && r < targetRating + 1;
      });
    }
    if (currentKindleFilter === 'yes') {
      list = list.filter((b) => Boolean(b.kindleDownloaded));
    } else if (currentKindleFilter === 'no') {
      list = list.filter((b) => !b.kindleDownloaded);
    }
    if (currentPaperFilter) {
      list = list.filter((b) => Boolean(b.paperBook));
    }
    if (currentFolderFilter === 'none') {
      list = list.filter((b) => !b.folderId);
    } else if (currentFolderFilter !== 'all') {
      const allowedFolders = getFolderSubtreeIds(currentFolderFilter);
      list = list.filter((b) => allowedFolders.has(b.folderId));
    }
    if (currentSearchFilter.trim()) {
      const q = currentSearchFilter.trim().toLowerCase();
      list = list.filter((b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.genre || '').toLowerCase().includes(q) ||
        (b.secondaryGenre || '').toLowerCase().includes(q) ||
        (b.series || '').toLowerCase().includes(q) ||
        (b.notes || '').toLowerCase().includes(q)
      );
    }

    renderReadingDateFilterBar(list);

    if (currentSort === 'finishDate' && currentFinishYearFilter !== 'all') {
      const prefix = currentFinishMonthFilter !== 'all'
        ? `${currentFinishYearFilter}-${currentFinishMonthFilter}`
        : `${currentFinishYearFilter}-`;
      list = list.filter((b) => (b.finishDate || '').startsWith(prefix));
    }

    if (!isManual) {
      const compareBySeriesThenTitle = (a, b) => {
        const sa = (a.series || '').trim();
        const sb = (b.series || '').trim();
        if (sa && !sb) return -1;
        if (!sa && sb) return 1;
        if (sa && sb) {
          const sCmp = sa.localeCompare(sb, 'es');
          if (sCmp !== 0) return sCmp;
          const na = parseFloat(String(a.seriesNumber || '').replace(',', '.'));
          const nb = parseFloat(String(b.seriesNumber || '').replace(',', '.'));
          const aHasNum = !Number.isNaN(na);
          const bHasNum = !Number.isNaN(nb);
          if (aHasNum && bHasNum && na !== nb) return na - nb;
          if (aHasNum && !bHasNum) return -1;
          if (!aHasNum && bHasNum) return 1;
        }
        return a.title.localeCompare(b.title, 'es');
      };

      list.sort((a, b) => {
        let cmp = 0;
        switch (currentSort) {
          case 'finishDate':
            cmp = (b.finishDate || '').localeCompare(a.finishDate || '');
            break;
          case 'rating':
            cmp = (b.rating || 0) - (a.rating || 0);
            break;
          case 'title':
            cmp = a.title.localeCompare(b.title, 'es');
            break;
          case 'authorSurname':
            cmp = getAuthorSurnameKey(a.author).localeCompare(getAuthorSurnameKey(b.author), 'es')
              || a.author.localeCompare(b.author, 'es');
            break;
          case 'series':
            return compareBySeriesThenTitle(a, b);
          case 'reread':
            cmp = Number(Boolean(b.reread)) - Number(Boolean(a.reread));
            break;
          case 'pages':
            cmp = (b.totalPages || 0) - (a.totalPages || 0);
            break;
          default:
            cmp = (b.addedDate || '').localeCompare(a.addedDate || '')
              || ((b.createdAt || 0) - (a.createdAt || 0));
            break;
        }
        return cmp !== 0 ? cmp : compareBySeriesThenTitle(a, b);
      });
    }

    $('#libraryCountLabel').textContent = isManual
      ? `${list.length} libro(s) mostrado(s) · Arrastra para reordenar`
      : `${list.length} libro(s) mostrado(s)`;

    const grid = $('#libraryGrid');
    grid.className = isList ? 'book-list' : 'book-grid';

    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-state">No hay libros que coincidan con este filtro.</div>`;
    } else {
      grid.innerHTML = list
        .map((b) => (isList ? renderBookListItemHtml(b, isManual, canDrag) : renderBookCardHtml(b, isManual, canDrag)))
        .join('');
    }
  }

  function renderRatingStatsSection() {
    const bar = $('#ratingStatsFilterBar');
    const container = $('#ratingStatsContainer');
    if (!container) return;

    const allRatedBooks = state.books.filter((b) => Number(b.rating) > 0);
    const getRatingDate = (b) => (b.finishDate || b.startDate || '').trim();

    // Populate author dropdown from all rated books
    const authorSelect = $('#ratingStatsAuthorSelect');
    const authorMap = new Map();
    allRatedBooks.forEach((b) => {
      const a = (b.author || '').trim();
      if (!a) return;
      const cur = authorMap.get(a) || { sum: 0, count: 0 };
      cur.sum += Number(b.rating);
      cur.count += 1;
      authorMap.set(a, cur);
    });
    const sortedAuthors = Array.from(authorMap.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'es', { sensitivity: 'base' })
    );
    if (ratingStatsAuthor !== 'all' && !authorMap.has(ratingStatsAuthor)) {
      ratingStatsAuthor = 'all';
    }
    if (authorSelect) {
      authorSelect.innerHTML = [
        `<option value="all" ${ratingStatsAuthor === 'all' ? 'selected' : ''}>Todos los autores (${allRatedBooks.length})</option>`,
        ...sortedAuthors.map(([author, d]) => {
          const avgStr = (d.sum / d.count).toFixed(1).replace('.', ',');
          return `<option value="${escapeHtml(author)}" ${ratingStatsAuthor === author ? 'selected' : ''}>${escapeHtml(author)} (${d.count} · ${avgStr} ★)</option>`;
        })
      ].join('');
    }

    const authorFilteredRated = ratingStatsAuthor === 'all'
      ? allRatedBooks
      : allRatedBooks.filter((b) => (b.author || '').trim() === ratingStatsAuthor);

    const yearCounts = {};
    let undatedCount = 0;
    authorFilteredRated.forEach((b) => {
      const d = getRatingDate(b);
      if (/^\d{4}-\d{2}/.test(d)) {
        const y = d.slice(0, 4);
        yearCounts[y] = (yearCounts[y] || 0) + 1;
      } else {
        undatedCount += 1;
      }
    });
    const years = Object.keys(yearCounts).sort((a, b) => b.localeCompare(a));

    if (ratingStatsYear !== 'all' && ratingStatsYear !== 'none' && !years.includes(ratingStatsYear)) {
      ratingStatsYear = 'all';
      ratingStatsMonth = 'all';
    }
    if (ratingStatsYear === 'none' && undatedCount === 0) {
      ratingStatsYear = 'all';
      ratingStatsMonth = 'all';
    }

    let monthsHtml = '';
    if (ratingStatsYear !== 'all' && ratingStatsYear !== 'none') {
      const monthCounts = {};
      authorFilteredRated.forEach((b) => {
        const d = getRatingDate(b);
        if (d.startsWith(`${ratingStatsYear}-`) && /^\d{4}-\d{2}/.test(d)) {
          const m = d.slice(5, 7);
          monthCounts[m] = (monthCounts[m] || 0) + 1;
        }
      });
      const months = Object.keys(monthCounts).sort();
      if (ratingStatsMonth !== 'all' && !months.includes(ratingStatsMonth)) {
        ratingStatsMonth = 'all';
      }
      if (months.length) {
        const monthPills = months.map((m) => {
          const mName = MONTHS_FULL_ES[parseInt(m, 10) - 1] || m;
          return `<button type="button" class="folder-pill ${ratingStatsMonth === m ? 'active' : ''}" data-rating-month="${m}">${mName} <span class="pill-count">${monthCounts[m]}</span></button>`;
        }).join('');
        monthsHtml = `
          <div class="date-filter-row">
            <span class="folder-label">🗓️ Mes:</span>
            <button type="button" class="folder-pill ${ratingStatsMonth === 'all' ? 'active' : ''}" data-rating-month="all">Todos</button>
            ${monthPills}
          </div>`;
      }
    }

    if (bar) {
      if (years.length > 0 || undatedCount > 0) {
        const yearPills = years.map((y) => `
          <button type="button" class="folder-pill ${ratingStatsYear === y ? 'active' : ''}" data-rating-year="${y}">${y} <span class="pill-count">${yearCounts[y]}</span></button>
        `).join('');
        const undatedPill = undatedCount > 0
          ? `<button type="button" class="folder-pill ${ratingStatsYear === 'none' ? 'active' : ''}" data-rating-year="none">Sin fecha <span class="pill-count">${undatedCount}</span></button>`
          : '';
        bar.innerHTML = `
          <div class="date-filter-row">
            <span class="folder-label">📅 Año:</span>
            <button type="button" class="folder-pill ${ratingStatsYear === 'all' ? 'active' : ''}" data-rating-year="all">Todos <span class="pill-count">${authorFilteredRated.length}</span></button>
            ${yearPills}
            ${undatedPill}
          </div>
          ${monthsHtml}`;
        bar.classList.remove('hidden');
      } else {
        bar.classList.add('hidden');
        bar.innerHTML = '';
      }
    }

    let ratedBooks = authorFilteredRated;
    if (ratingStatsYear === 'none') {
      ratedBooks = authorFilteredRated.filter((b) => !/^\d{4}-\d{2}/.test(getRatingDate(b)));
    } else if (ratingStatsYear !== 'all') {
      const prefix = ratingStatsMonth !== 'all'
        ? `${ratingStatsYear}-${ratingStatsMonth}`
        : `${ratingStatsYear}-`;
      ratedBooks = authorFilteredRated.filter((b) => getRatingDate(b).startsWith(prefix));
    }

    const overallAvg = ratedBooks.length
      ? (ratedBooks.reduce((s, b) => s + Number(b.rating), 0) / ratedBooks.length).toFixed(2)
      : '—';

    const basePeriodLabel = ratingStatsYear === 'all'
      ? 'Media general'
      : ratingStatsYear === 'none'
        ? 'Media sin fecha de lectura'
        : ratingStatsMonth === 'all'
          ? `Media en ${ratingStatsYear}`
          : `Media en ${MONTHS_FULL_ES[parseInt(ratingStatsMonth, 10) - 1] || ratingStatsMonth} ${ratingStatsYear}`;
    const periodLabel = ratingStatsAuthor === 'all'
      ? basePeriodLabel
      : `${basePeriodLabel} · ${ratingStatsAuthor}`;

    const genreRatings = {};
    ratedBooks.forEach((b) => {
      const g = b.genre || 'Sin género';
      if (!genreRatings[g]) genreRatings[g] = { sum: 0, count: 0 };
      genreRatings[g].sum += Number(b.rating);
      genreRatings[g].count += 1;
    });

    const sortedGenreRatings = Object.entries(genreRatings)
      .map(([g, data]) => ({ genre: g, avg: data.sum / data.count, count: data.count }))
      .sort((a, b) => b.avg - a.avg || b.count - a.count);

    const sortedRatedBooks = [...ratedBooks].sort((a, b) =>
      (Number(b.rating) - Number(a.rating)) || a.title.localeCompare(b.title, 'es')
    );

    container.innerHTML = ratedBooks.length
      ? `
        <div class="rating-stats-layout">
          <div class="rating-overall-box">
            <div class="rating-overall-score">${overallAvg} ★</div>
            <div style="font-weight:600;margin-top:4px;">${escapeHtml(periodLabel)}</div>
            <p class="text-muted" style="margin-top:2px;">Sobre ${ratedBooks.length} libro(s) valorado(s)</p>
          </div>
          <div class="rating-genre-list">
            ${sortedGenreRatings.map((item) => `
              <div>
                <div class="genre-row-head">
                  <span>${escapeHtml(item.genre)}</span>
                  <strong>${item.avg.toFixed(1)} ★ <span class="text-muted">(${item.count})</span></strong>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${Math.round((item.avg / 5) * 100)}%"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="rating-books-section">
          <div class="rating-books-title">📚 Libros incluidos en esta media (${sortedRatedBooks.length})</div>
          <div class="rating-books-list">
            ${sortedRatedBooks.map((b) => {
              const d = formatDateES(getRatingDate(b));
              const metaParts = [b.author, b.genre || null, d || null].filter(Boolean);
              return `
                <div class="rating-book-row" data-edit-id="${b.id}">
                  <div class="rating-book-main">
                    <span class="rating-book-title">${escapeHtml(b.title)}</span>
                    <span class="rating-book-meta">${escapeHtml(metaParts.join(' · '))}</span>
                  </div>
                  <div class="rating-book-score">${renderStars(b.rating)}</div>
                </div>`;
            }).join('')}
          </div>
        </div>`
      : '<p class="text-muted">Valora algún libro con estrellas para ver tu media general y por géneros.</p>';
  }

  // ========================================================================
  // Literary Suggestions Engine (Personalized by Ratings + Genre + Live API)
  // ========================================================================

  const SUGGESTION_GENRES = [
    'Biografía',
    'Ciencia Ficción',
    'Desarrollo Personal',
    'Divulgación',
    'Ensayo',
    'Fantasía',
    'Ficción',
    'Historia',
    'Misterio / Thriller',
    'Narrativa histórica',
    'Poesía',
    'Romance'
  ];

  const GENRE_OPENLIBRARY_SUBJECTS = {
    'Biografía': 'biography',
    'Ciencia Ficción': 'science_fiction',
    'Desarrollo Personal': 'self-help',
    'Divulgación': 'science',
    'Ensayo': 'essays',
    'Fantasía': 'fantasy',
    'Ficción': 'fiction',
    'Historia': 'history',
    'Misterio / Thriller': 'mystery',
    'Narrativa histórica': 'historical_fiction',
    'Poesía': 'poetry',
    'Romance': 'romance'
  };

  const CURATED_SUGGESTIONS = [
    // Romance
    { title: 'Orgullo y prejuicio', author: 'Jane Austen', genre: 'Romance', totalPages: 424, isbn: '9788491051329', synopsis: 'En la Inglaterra rural de principios del siglo XIX, la inteligente Elizabeth Bennet y el reservado señor Darcy deberán superar el orgullo, los malentendidos y las convenciones sociales para descubrir sus verdaderos sentimientos.' },
    { title: 'La hipótesis del amor', author: 'Ali Hazelwood', genre: 'Romance', totalPages: 400, isbn: '9788418002854', synopsis: 'Olive Smith, doctoranda en Biología, besa impulsivamente al primer hombre que encuentra para convencer a su amiga de que ha superado a su ex: el temido y brillante profesor Adam Carlsen, con quien pactará una relación falsa.' },
    { title: 'Un cuento perfecto', author: 'Elísabet Benavent', genre: 'Romance', totalPages: 640, isbn: '9788491291916', synopsis: 'Margot huye de su propia boda y conoce a David, un joven que sobrevive con tres trabajos. Entre viajes, confesiones y humor, ambos idearán un plan para recuperar a sus exparejas sin sospechar lo que nacerá entre ellos.' },
    { title: 'Nosotros en la luna', author: 'Alice Kellen', genre: 'Romance', totalPages: 480, isbn: '9788408222170', synopsis: 'Una noche mágica en París une a Ginger y Rhys. Aunque sus vidas transcurren en ciudades distintas, comienzan una correspondencia por correo electrónico que transformará su manera de entender el amor y el destino.' },
    { title: 'Romper el círculo', author: 'Colleen Hoover', genre: 'Romance', totalPages: 400, isbn: '9788408256151', synopsis: 'Lily Bloom cree haber encontrado la vida perfecta junto al neurocirujano Ryle Kincaid, pero la reaparición de su primer amor la obligará a enfrentarse a decisiones difíciles sobre el amor propio y los límites.' },
    { title: 'La canción de Aquiles', author: 'Madeline Miller', genre: 'Romance', totalPages: 392, isbn: '9788491815068', synopsis: 'Una emotiva reinterpretación de la Ilíada narrada por Patroclo, el joven príncipe exiliado que forja un vínculo profundo e indestructible con Aquiles, el mejor de los griegos, bajo la sombra de la guerra de Troya.' },
    { title: 'Gente que conocemos en vacaciones', author: 'Emily Henry', genre: 'Romance', totalPages: 416, isbn: '9788408255253', synopsis: 'Poppy y Alex son mejores amigos desde hace una década y cada verano viajan juntos, hasta que algo los distanció hace dos años. Poppy propone un último viaje para intentar arreglarlo todo.' },
    { title: 'La novela del verano', author: 'Emily Henry', genre: 'Romance', totalPages: 384, isbn: '9788408242857', synopsis: 'Una escritora de novela romántica que ha dejado de creer en el amor y un autor de ficción literaria bloqueado acaban pasando el verano en casas contiguas frente al lago y se retan a intercambiar géneros.' },

    // Fantasía
    { title: 'El nombre del viento', author: 'Patrick Rothfuss', genre: 'Fantasía', totalPages: 880, isbn: '9788401352836', synopsis: 'En una posada apartada, un hombre legendario conocido como Kvothe relata su verdadera historia: de niño prodigio en una troupe itinerante a estudiante de magia en la Universidad y perseguidor de los misteriosos Chandrian.' },
    { title: 'El imperio final (Nacidos de la Bruma 1)', author: 'Brandon Sanderson', genre: 'Fantasía', totalPages: 672, isbn: '9788466658898', synopsis: 'En un mundo cubierto de ceniza gobernado por el inmortal Lord Legislador, Kelsier recluta a una joven ladrona llamada Vin con poderes alománticos para ejecutar el golpe imposible: derrocar al imperio.' },
    { title: 'El camino de los reyes', author: 'Brandon Sanderson', genre: 'Fantasía', totalPages: 1200, isbn: '9788466657662', synopsis: 'En Roshar, un planeta azotado por tormentas colosales, los destinos de un cirujano convertido en esclavo, un noble atormentado por visiones y una joven erudita convergen ante el regreso de una amenaza ancestral.' },
    { title: 'Circe', author: 'Madeline Miller', genre: 'Fantasía', totalPages: 448, isbn: '9788491813866', synopsis: 'Desterrada por Zeus a la isla de Eea por practicar la brujería, la ninfa Circe perfecciona su arte y se cruza con figuras míticas como el Minotauro, Dédalo, Medea y Odiseo mientras reivindica su propio poder.' },
    { title: 'El priorato del naranjo', author: 'Samantha Shannon', genre: 'Fantasía', totalPages: 864, isbn: '9788417347536', synopsis: 'Un mundo dividido entre Oriente y Occidente se enfrenta al despertar del temible dragón Sin Nombre. Una reina sin heredero, una maga infiltrada y una jinete de dragones deberán unir fuerzas.' },
    { title: 'Alas de sangre', author: 'Rebecca Yarros', genre: 'Fantasía', totalPages: 736, isbn: '9788408279990', synopsis: 'Violet Sorrengail esperaba llevar una vida tranquila entre libros, pero su madre la obliga a ingresar en el brutal Colegio de Guerra de Basgiath para convertirse en jinete de dragones.' },
    { title: 'Seis de cuervos', author: 'Leigh Bardugo', genre: 'Fantasía', totalPages: 544, isbn: '9788416517039', synopsis: 'Kaz Brekker, un prodigio criminal de Ketterdam, reúne a seis inadaptados con habilidades letales para infiltrarse en la fortaleza mejor vigilada del mundo y rescatar a un científico.' },
    { title: 'La casa en el mar más azul', author: 'TJ Klune', genre: 'Fantasía', totalPages: 416, isbn: '9788418037122', synopsis: 'Linus Baker, un meticuloso trabajador social del Departamento de Juventud Mágica, es enviado a inspeccionar un orfanato secreto en una isla donde viven seis niños extraordinarios y su enigmático cuidador.' },

    // Narrativa histórica
    { title: 'Los pilares de la Tierra', author: 'Ken Follett', genre: 'Narrativa histórica', totalPages: 1040, isbn: '9788466353250', synopsis: 'En la Inglaterra del siglo XII, marcada por la guerra civil y las intrigas eclesiásticas, un maestro constructor, un prior idealista y una noble luchan durante décadas para levantar una catedral gótica.' },
    { title: 'La catedral del mar', author: 'Ildefonso Falcones', genre: 'Narrativa histórica', totalPages: 672, isbn: '9788499088044', synopsis: 'En la Barcelona del siglo XIV, Arnau Estanyol escapa de la servidumbre feudal y asciende desde humilde bastaix que carga piedras para Santa María del Mar hasta convertirse en un hombre libre perseguido por la Inquisición.' },
    { title: 'El tiempo entre costuras', author: 'María Dueñas', genre: 'Narrativa histórica', totalPages: 640, isbn: '9788484608110', synopsis: 'La joven modista Sira Quiroga abandona Madrid justo antes de la Guerra Civil y acaba abriendo un exclusivo taller de alta costura en el protectorado de Marruecos, donde se verá envuelta en el espionaje internacional.' },
    { title: 'Yo, Julia', author: 'Santiago Posteguillo', genre: 'Narrativa histórica', totalPages: 704, isbn: '9788408197409', synopsis: 'Año 192 d. C.: mientras el Imperio romano se desgarra en una lucha sangrienta por el trono tras el asesinato de Cómodo, Julia Domna despliega una brillante estrategia política para fundar una nueva dinastía.' },
    { title: 'La luz que no puedes ver', author: 'Anthony Doerr', genre: 'Narrativa histórica', totalPages: 664, isbn: '9788483657805', synopsis: 'Durante la Segunda Guerra Mundial, los caminos de Marie-Laure, una niña francesa ciega refugiada en Saint-Malo, y Werner, un joven alemán experto en radios, se cruzan en medio de la devastación.' },
    { title: 'El médico', author: 'Noah Gordon', genre: 'Narrativa histórica', totalPages: 768, isbn: '9788499180410', synopsis: 'En el siglo XI, el joven huérfano Rob J. Cole emprende un extraordinario viaje desde Londres hasta Persia para estudiar medicina junto al legendario Avicena.' },
    { title: 'La ladrona de libros', author: 'Markus Zusak', genre: 'Narrativa histórica', totalPages: 544, isbn: '9788498381405', synopsis: 'Narrada por la propia Muerte, cuenta la historia de Liesel Meminger, una niña que aprende a leer en la Alemania nazi y encuentra consuelo robando libros y compartiéndolos en los refugios.' },
    { title: 'Patria', author: 'Fernando Aramburu', genre: 'Narrativa histórica', totalPages: 648, isbn: '9788490663196', synopsis: 'El día en que ETA anuncia el abandono de las armas, Bittori regresa a su pueblo vasco para buscar respuestas sobre el asesinato de su marido, removiendo las heridas de dos familias vecinas.' },

    // Misterio / Thriller
    { title: 'La chica de nieve', author: 'Javier Castillo', genre: 'Misterio / Thriller', totalPages: 512, isbn: '9788491292661', synopsis: 'Durante la cabalgata de Acción de Gracias en Nueva York, una niña de tres años desaparece entre la multitud. Años después, una periodista en prácticas recibe una cinta que reabre el caso.' },
    { title: 'Reina Roja', author: 'Juan Gómez-Jurado', genre: 'Misterio / Thriller', totalPages: 568, isbn: '9788466664417', synopsis: 'Antonia Scott posee un cociente intelectual prodigioso y forma parte de un proyecto secreto policial. Junto al inspector Jon Gutiérrez deberá resolver un secuestro que amenaza a las élites europeas.' },
    { title: 'La verdad sobre el caso Harry Quebert', author: 'Joël Dicker', genre: 'Misterio / Thriller', totalPages: 672, isbn: '9788420414065', synopsis: 'El joven escritor Marcus Goldman investiga el asesinato de una adolescente ocurrido treinta años atrás cuando el cadáver aparece en el jardín de su mentor, el célebre novelista Harry Quebert.' },
    { title: 'El silencio de la ciudad blanca', author: 'Eva García Sáenz de Urturi', genre: 'Misterio / Thriller', totalPages: 480, isbn: '9788408154167', synopsis: 'En Vitoria aparecen dos cadáveres desnudos en la cripta de la Catedral Vieja, siguiendo el mismo ritual de unos crímenes ocurridos veinte años antes cuyo culpable está a punto de salir de prisión.' },
    { title: 'La paciente silenciosa', author: 'Alex Michaelides', genre: 'Misterio / Thriller', totalPages: 368, isbn: '9788420435572', synopsis: 'Alicia Berenson disparó cinco veces a su marido y desde entonces no ha vuelto a pronunciar una sola palabra. Un psicoterapeuta obsesionado con su caso intenta descubrir qué ocurrió realmente.' },
    { title: 'Diez negritos (Y no quedó ninguno)', author: 'Agatha Christie', genre: 'Misterio / Thriller', totalPages: 256, isbn: '9788467045390', synopsis: 'Diez desconocidos son invitados a una mansión aislada en una isla. Uno tras otro comienzan a morir siguiendo la inquietante letra de una antigua canción infantil.' },
    { title: 'El guardián invisible', author: 'Dolores Redondo', genre: 'Misterio / Thriller', totalPages: 432, isbn: '9788423346257', synopsis: 'La inspectora Amaia Salazar regresa al valle navarro del Baztán para investigar los asesinatos de varias adolescentes que parecen seguir un patrón ligado a la mitología local.' },
    { title: 'La asistenta', author: 'Freida McFadden', genre: 'Misterio / Thriller', totalPages: 344, isbn: '9788491297956', synopsis: 'Millie acepta un trabajo como empleada doméstica interna en la lujosa casa de los Winchester. Pronto descubre que la puerta de su habitación en el ático solo se cierra por fuera.' },

    // Ficción
    { title: 'Cien años de soledad', author: 'Gabriel García Márquez', genre: 'Ficción', totalPages: 496, isbn: '9788497592208', synopsis: 'La mítica saga de siete generaciones de la familia Buendía en el pueblo ficticio de Macondo, donde lo cotidiano y lo maravilloso se funden en una de las cumbres de la literatura universal.' },
    { title: 'Cometas en el cielo', author: 'Khaled Hosseini', genre: 'Ficción', totalPages: 416, isbn: '9788498383430', synopsis: 'En el Kabul de los años setenta, Amir y Hassan comparten una infancia inseparable marcada por las cometas, hasta que una traición cambia sus vidas para siempre y abre un largo camino hacia la redención.' },
    { title: 'La biblioteca de la medianoche', author: 'Matt Haig', genre: 'Ficción', totalPages: 336, isbn: '9788413621654', synopsis: 'Entre la vida y la muerte existe una biblioteca infinita donde cada libro permite a Nora Seed probar una versión distinta de su vida si hubiera tomado otras decisiones.' },
    { title: 'Tokio Blues (Norwegian Wood)', author: 'Haruki Murakami', genre: 'Ficción', totalPages: 384, isbn: '9788483835043', synopsis: 'Al escuchar una canción de los Beatles, Toru Watanabe evoca su juventud en el Tokio de finales de los sesenta, marcada por el amor melancólico hacia Naoko y la vitalidad arrolladora de Midori.' },
    { title: 'Los siete maridos de Evelyn Hugo', author: 'Taylor Jenkins Reid', genre: 'Ficción', totalPages: 416, isbn: '9788416517275', synopsis: 'La legendaria actriz de Hollywood Evelyn Hugo decide contar por fin la verdad sobre su glamurosa y escandalosa vida a una periodista desconocida, revelando quién fue el verdadero amor de su vida.' },
    { title: 'El retrato de Dorian Gray', author: 'Oscar Wilde', genre: 'Ficción', totalPages: 288, isbn: '9788491051961', synopsis: 'Un joven de extraordinaria belleza desea conservar su juventud eterna mientras un retrato suyo envejece y refleja el peso moral de cada uno de sus excesos.' },
    { title: 'Un caballero en Moscú', author: 'Amor Towles', genre: 'Ficción', totalPages: 512, isbn: '9788498388206', synopsis: 'Condenado en 1922 a pasar el resto de su vida confinado en el hotel Metropol de Moscú, el conde Aleksandr Rostov descubre que la verdadera libertad puede florecer dentro de cuatro paredes.' },
    { title: 'Mil soles espléndidos', author: 'Khaled Hosseini', genre: 'Ficción', totalPages: 448, isbn: '9788498381986', synopsis: 'Dos mujeres afganas de generaciones distintas, Mariam y Laila, forjan un vínculo tan profundo como el de una madre y una hija para sobrevivir a décadas de guerra y opresión.' },

    // Ciencia Ficción
    { title: 'El problema de los tres cuerpos', author: 'Cixin Liu', genre: 'Ciencia Ficción', totalPages: 416, isbn: '9788466659734', synopsis: 'Una señal enviada al espacio durante la Revolución Cultural china llega a una civilización alienígena al borde del colapso, desencadenando una cuenta atrás que dividirá a la humanidad.' },
    { title: '1984', author: 'George Orwell', genre: 'Ciencia Ficción', totalPages: 352, isbn: '9788499890944', synopsis: 'En un Estado totalitario vigilado por el Gran Hermano, Winston Smith trabaja reescribiendo el pasado en el Ministerio de la Verdad mientras sueña en secreto con la libertad y el amor.' },
    { title: 'El marciano', author: 'Andy Weir', genre: 'Ciencia Ficción', totalPages: 408, isbn: '9788466655057', synopsis: 'Dado por muerto tras una tormenta de arena en Marte, el astronauta y botánico Mark Watney deberá usar su ingenio científico y sentido del humor para sobrevivir solo en el planeta rojo.' },
    { title: 'Fahrenheit 451', author: 'Ray Bradbury', genre: 'Ciencia Ficción', totalPages: 208, isbn: '9788466345408', synopsis: 'Guy Montag es un bombero encargado de quemar libros en una sociedad anestesiada por las pantallas, hasta que una joven vecina despierta su curiosidad por lo que esconden las páginas prohibidas.' },
    { title: 'Fundación', author: 'Isaac Asimov', genre: 'Ciencia Ficción', totalPages: 256, isbn: '9788497599245', synopsis: 'El matemático Hari Seldon predice mediante la psicohistoria la caída del Imperio Galáctico y crea una enciclopedia secreta en el confín de la galaxia para acortar milenios de barbarie.' },
    { title: 'El juego de Ender', author: 'Orson Scott Card', genre: 'Ciencia Ficción', totalPages: 368, isbn: '9788466653015', synopsis: 'Ante una inminente invasión extraterrestre, el brillante niño Ender Wiggin es reclutado en una escuela militar orbital donde los juegos de estrategia esconden una prueba definitiva.' },
    { title: 'Un mundo feliz', author: 'Aldous Huxley', genre: 'Ciencia Ficción', totalPages: 256, isbn: '9788497594257', synopsis: 'En una sociedad futurista donde los humanos son diseñados en laboratorio y condicionados para ser felices mediante el consumo y la droga soma, un forastero cuestiona el precio de esa perfección.' },
    { title: 'La mano izquierda de la oscuridad', author: 'Ursula K. Le Guin', genre: 'Ciencia Ficción', totalPages: 320, isbn: '9788445007334', synopsis: 'Un enviado terrestre llega al helado planeta Gueden para negociar su incorporación a la alianza interplanetaria, enfrentándose a una cultura sin género binario y a una épica travesía por el hielo.' },

    // Ensayo
    { title: 'Una habitación propia', author: 'Virginia Woolf', genre: 'Ensayo', totalPages: 160, isbn: '9788432214691', synopsis: 'A partir de dos conferencias célebres, Virginia Woolf reflexiona con lucidez e ironía sobre la relación entre las mujeres, la independencia económica y la creación literaria.' },
    { title: 'La sociedad del cansancio', author: 'Byung-Chul Han', genre: 'Ensayo', totalPages: 128, isbn: '9788425428685', synopsis: 'Un ensayo breve e incisivo que analiza cómo la cultura actual del rendimiento y la autoexigencia genera agotamiento, ansiedad y pérdida de la contemplación.' },
    { title: 'El arte de amar', author: 'Erich Fromm', genre: 'Ensayo', totalPages: 176, isbn: '9788449308529', synopsis: 'Erich Fromm plantea que amar no es un sentimiento pasajero que simplemente ocurre, sino un arte que requiere conocimiento, responsabilidad, respeto y esfuerzo consciente.' },
    { title: 'Cartas a un joven poeta', author: 'Rainer Maria Rilke', genre: 'Ensayo', totalPages: 128, isbn: '9788420673967', synopsis: 'Diez cartas luminosas en las que Rilke aconseja a un aspirante a escritor sobre la vocación artística, la soledad, la paciencia y la fidelidad a la propia voz interior.' },
    { title: 'Elogio de la lentitud', author: 'Carl Honoré', genre: 'Ensayo', totalPages: 304, isbn: '9788498672947', synopsis: 'Un recorrido ameno y documentado por el movimiento Slow que cuestiona la obsesión moderna por la prisa y propone recuperar el ritmo adecuado en el trabajo, la comida y el ocio.' },
    { title: 'Contra la lectura', author: 'Mikita Brottman', genre: 'Ensayo', totalPages: 240, isbn: '9788416771745', synopsis: 'Una reflexión provocadora y divertida sobre nuestros hábitos como lectores, el esnobismo literario y el verdadero placer que nos une a los libros.' },
    { title: 'Sobre la brevedad de la vida', author: 'Séneca', genre: 'Ensayo', totalPages: 112, isbn: '9788417430252', synopsis: 'Un clásico atemporal de la filosofía estoica que recuerda que no disponemos de poco tiempo, sino que desperdiciamos mucho en distracciones que nos impiden vivir plenamente.' },
    { title: 'El mundo y sus demonios', author: 'Carl Sagan', genre: 'Ensayo', totalPages: 496, isbn: '9788408058199', synopsis: 'Una defensa apasionada del pensamiento crítico y el método científico como la mejor vela en la oscuridad frente a las supersticiones y la desinformación.' },

    // Historia
    { title: 'SPQR: Una historia de la antigua Roma', author: 'Mary Beard', genre: 'Historia', totalPages: 664, isbn: '9788498929553', synopsis: 'La historiadora Mary Beard reconstruye con rigor y cercanía cómo una pequeña aldea del centro de Italia se transformó en el mayor imperio del Mediterráneo.' },
    { title: 'Imperiofobia y leyenda negra', author: 'María Elvira Roca Barea', genre: 'Historia', totalPages: 488, isbn: '9788416854233', synopsis: 'Un análisis histórico sobre los prejuicios y relatos propagandísticos surgidos en torno a los grandes imperios, con especial atención a la Monarquía Hispánica.' },
    { title: 'Armas, gérmenes y acero', author: 'Jared Diamond', genre: 'Historia', totalPages: 592, isbn: '9788499084152', synopsis: 'Una ambiciosa investigación interdisciplinar sobre cómo la geografía, la agricultura y los factores ambientales moldearon el desarrollo desigual de las civilizaciones humanas.' },
    { title: 'La ruta de la seda', author: 'Peter Frankopan', genre: 'Historia', totalPages: 752, isbn: '9788416771301', synopsis: 'Una historia global contada desde el corazón de Eurasia, mostrando cómo el comercio, las religiones y los imperios conectaron Oriente y Occidente durante dos milenios.' },
    { title: 'Historia de España contada para escépticos', author: 'Juan Eslava Galán', genre: 'Historia', totalPages: 544, isbn: '9788408094845', synopsis: 'Un repaso ameno, irónico y desmitificador por los episodios clave de la historia de España desde la prehistoria hasta el siglo XXI.' },
    { title: 'Los barcos de la libertad', author: 'Antony Beevor', genre: 'Historia', totalPages: 640, isbn: '9788498924251', synopsis: 'Un relato detallado y humano de los grandes acontecimientos bélicos del siglo XX narrados a través de diarios, testimonios y documentos de archivo.' },
    { title: 'Breve historia del mundo', author: 'Ernst H. Gombrich', genre: 'Historia', totalPages: 352, isbn: '9788499420097', synopsis: 'Escrito originalmente para lectores jóvenes y disfrutado por adultos de todo el mundo, resume con claridad y calidez la aventura de la humanidad desde las cavernas hasta el siglo XX.' },
    { title: 'Stalingrado', author: 'Antony Beevor', genre: 'Historia', totalPages: 608, isbn: '9788484321293', synopsis: 'Crónica sobrecogedora de la batalla decisiva de la Segunda Guerra Mundial, reconstruida desde ambos bandos con rigor histórico y pulso narrativo.' },

    // Divulgación
    { title: 'Una breve historia de casi todo', author: 'Bill Bryson', genre: 'Divulgación', totalPages: 640, isbn: '9788498672916', synopsis: 'Con humor e ingenio contagiosos, Bill Bryson explica desde el Big Bang hasta la aparición del ser humano, presentando a los excéntricos científicos detrás de cada gran hallazgo.' },
    { title: 'Cosmos', author: 'Carl Sagan', genre: 'Divulgación', totalPages: 384, isbn: '9788408053040', synopsis: 'Un viaje poético y riguroso por el universo, la evolución de la vida, la exploración espacial y la historia del conocimiento humano.' },
    { title: 'El gen egoísta', author: 'Richard Dawkins', genre: 'Divulgación', totalPages: 416, isbn: '9788434501782', synopsis: 'Una obra clave de la biología evolutiva que explica de forma accesible cómo funciona la selección natural desde la perspectiva de los genes.' },
    { title: 'Pensar rápido, pensar despacio', author: 'Daniel Kahneman', genre: 'Divulgación', totalPages: 672, isbn: '9788490322505', synopsis: 'El premio Nobel de Economía desvela los dos sistemas que gobiernan nuestra mente: uno rápido e intuitivo y otro lento y deliberativo, mostrando los sesgos que condicionan nuestras decisiones.' },
    { title: 'Breves respuestas a las grandes preguntas', author: 'Stephen Hawking', genre: 'Divulgación', totalPages: 256, isbn: '9788491990437', synopsis: 'El testamento intelectual de Stephen Hawking, donde responde con claridad a cuestiones sobre el origen del universo, los agujeros negros, los viajes en el tiempo y la inteligencia artificial.' },
    { title: 'El hombre que confundió a su mujer con un sombrero', author: 'Oliver Sacks', genre: 'Divulgación', totalPages: 320, isbn: '9788433966780', synopsis: 'Veinte relatos clínicos fascinantes y profundamente humanos en los que el neurólogo Oliver Sacks explora los misterios de la memoria, la percepción y la identidad.' },
    { title: 'Por qué dormimos', author: 'Matthew Walker', genre: 'Divulgación', totalPages: 432, isbn: '9788417664022', synopsis: 'Un neurocientífico explica todo lo que sucede en nuestro cerebro y cuerpo mientras dormimos y por qué el descanso es esencial para la memoria, la salud y la creatividad.' },
    { title: 'La vida secreta de los árboles', author: 'Peter Wohlleben', genre: 'Divulgación', totalPages: 272, isbn: '9788491111160', synopsis: 'Un guarda forestal alemán revela cómo los árboles se comunican bajo tierra, comparten nutrientes y se protegen mutuamente formando auténticas comunidades en el bosque.' },

    // Desarrollo Personal
    { title: 'Hábitos atómicos', author: 'James Clear', genre: 'Desarrollo Personal', totalPages: 336, isbn: '9788418118036', synopsis: 'Un método práctico y basado en evidencia para construir buenos hábitos y abandonar los malos mediante pequeños cambios diarios que se multiplican con el tiempo.' },
    { title: 'El hombre en busca de sentido', author: 'Viktor E. Frankl', genre: 'Desarrollo Personal', totalPages: 168, isbn: '9788425432026', synopsis: 'El psiquiatra Viktor Frankl relata su experiencia como prisionero en los campos de concentración y expone la logoterapia: cómo encontrar un propósito vital incluso en la adversidad extrema.' },
    { title: 'Cómo hacer que te pasen cosas buenas', author: 'Marian Rojas Estapé', genre: 'Desarrollo Personal', totalPages: 240, isbn: '9788467053302', synopsis: 'Combinando psiquiatría, neurociencia y consejos prácticos, la autora explica cómo gestionar el estrés, educar la atención y comprender nuestras emociones.' },
    { title: 'Los 7 hábitos de la gente altamente efectiva', author: 'Stephen R. Covey', genre: 'Desarrollo Personal', totalPages: 480, isbn: '9788408143987', synopsis: 'Un clásico sobre eficacia personal e interpersonal que propone siete principios atemporales centrados en la proactividad, las prioridades y la escucha empática.' },
    { title: 'Encuentra tu persona vitamina', author: 'Marian Rojas Estapé', genre: 'Desarrollo Personal', totalPages: 312, isbn: '9788467062212', synopsis: 'Un libro cercano sobre el apego, la oxitocina y las relaciones sanas que nos impulsan, nos cuidan y mejoran nuestro bienestar emocional.' },
    { title: 'El poder del ahora', author: 'Eckhart Tolle', genre: 'Desarrollo Personal', totalPages: 256, isbn: '9788484452065', synopsis: 'Una guía práctica para acallar el ruido mental, soltar la ansiedad por el pasado o el futuro y cultivar la presencia consciente en el momento actual.' },
    { title: 'Céntrate (Deep Work)', author: 'Cal Newport', genre: 'Desarrollo Personal', totalPages: 312, isbn: '9788499426549', synopsis: 'Estrategias concretas para recuperar la capacidad de concentración profunda en un mundo lleno de notificaciones y distracciones digitales.' },
    { title: 'El monje que vendió su Ferrari', author: 'Robin Sharma', genre: 'Desarrollo Personal', totalPages: 224, isbn: '9788499087122', synopsis: 'A través de una fábula espiritual, un abogado de éxito que sufre un colapso viaja al Himalaya y regresa con siete virtudes para vivir con equilibrio, propósito y serenidad.' },

    // Biografía
    { title: 'Steve Jobs', author: 'Walter Isaacson', genre: 'Biografía', totalPages: 744, isbn: '9788499921181', synopsis: 'La biografía definitiva del cofundador de Apple, basada en más de cuarenta entrevistas exclusivas con Jobs y su entorno, retratando su genio creativo y su carácter perfeccionista.' },
    { title: 'Una tierra prometida', author: 'Barack Obama', genre: 'Biografía', totalPages: 912, isbn: '9788418006791', synopsis: 'Las memorias presidenciales de Barack Obama, desde sus inicios políticos hasta los momentos decisivos de su primer mandato en la Casa Blanca.' },
    { title: 'Diario de Ana Frank', author: 'Ana Frank', genre: 'Biografía', totalPages: 368, isbn: '9788497593069', synopsis: 'El testimonio conmovedor y lúcido de una adolescente judía que pasó dos años escondida con su familia en una buhardilla de Ámsterdam durante la ocupación nazi.' },
    { title: 'Open: Memorias', author: 'Andre Agassi', genre: 'Biografía', totalPages: 480, isbn: '9788492966967', synopsis: 'Una de las autobiografías deportivas más aclamadas: el sincero relato de un campeón de tenis que confiesa haber odiado el deporte que lo convirtió en leyenda.' },
    { title: 'Una educación', author: 'Tara Westover', genre: 'Biografía', totalPages: 432, isbn: '9788426405333', synopsis: 'Nacida en una familia aislada en las montañas de Idaho sin ir nunca a la escuela, Tara Westover aprende por sí misma hasta llegar a Cambridge en una historia sobrecogedora sobre familia e identidad.' },
    { title: 'El mundo de ayer', author: 'Stefan Zweig', genre: 'Biografía', totalPages: 552, isbn: '9788495359490', synopsis: 'Las memorias magistrales de Stefan Zweig evocan la Europa culta de antes de las guerras mundiales y el doloroso exilio frente al avance del totalitarismo.' },
    { title: 'Mi historia (Becoming)', author: 'Michelle Obama', genre: 'Biografía', totalPages: 528, isbn: '9788401021909', synopsis: 'Un relato íntimo y honesto sobre la infancia de Michelle Obama en Chicago, su carrera profesional, la maternidad y sus ocho años como primera dama.' },
    { title: 'Leonardo da Vinci', author: 'Walter Isaacson', genre: 'Biografía', totalPages: 736, isbn: '9788499928203', synopsis: 'A partir de miles de páginas de sus cuadernos de notas, Isaacson muestra cómo la curiosidad insaciable de Leonardo unió arte, anatomía, ingeniería y ciencia.' },

    // Poesía
    { title: 'Veinte poemas de amor y una canción desesperada', author: 'Pablo Neruda', genre: 'Poesía', totalPages: 128, isbn: '9788437601038', synopsis: 'El poemario más célebre en lengua española: una celebración apasionada y melancólica del amor juvenil, el deseo y la ausencia.' },
    { title: 'Romancero gitano', author: 'Federico García Lorca', genre: 'Poesía', totalPages: 160, isbn: '9788437600727', synopsis: 'Dieciocho romances cargados de simbolismo, luna, música y tragedia que funden la tradición popular andaluza con la vanguardia poética.' },
    { title: 'Rimas y leyendas', author: 'Gustavo Adolfo Bécquer', genre: 'Poesía', totalPages: 320, isbn: '9788437601403', synopsis: 'La cumbre del Romanticismo español, donde versos íntimos y musicales conviven con relatos de misterio, amor imposible y atmósfera gótica.' },
    { title: 'Campos de Castilla', author: 'Antonio Machado', genre: 'Poesía', totalPages: 256, isbn: '9788437608457', synopsis: 'Un canto sereno y profundo al paisaje castellano, el paso del tiempo, la memoria y la reflexión sobre España.' },
    { title: 'Otras maneras de usar la boca', author: 'Rupi Kaur', genre: 'Poesía', totalPages: 208, isbn: '9788467050042', synopsis: 'Poesía contemporánea directa e ilustrada dividida en cuatro capítulos sobre el dolor, el amor, la ruptura y la sanación.' },
    { title: 'Antología poética', author: 'Mario Benedetti', genre: 'Poesía', totalPages: 288, isbn: '9788420673226', synopsis: 'Una selección esencial de los poemas más queridos de Benedetti, escritos con sencillez luminosa sobre el amor cotidiano, la ternura y el compromiso.' },
    { title: 'Poesía completa', author: 'Alejandra Pizarnik', genre: 'Poesía', totalPages: 472, isbn: '9788426418029', synopsis: 'Versos intensos, breves y magnéticos que exploran el lenguaje, la noche, el silencio y la fragilidad del ser.' },
    { title: 'La voz a ti debida', author: 'Pedro Salinas', genre: 'Poesía', totalPages: 144, isbn: '9788437601441', synopsis: 'Considerado uno de los grandes poemarios amorosos del siglo XX, recorre la invención del amor y la búsqueda del tú más allá de las apariencias.' }
  ];

  function normalizeSuggestionKey(title, author) {
    const t = String(title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const a = String(author || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    return `${t}__${a.split(' ')[0] || ''}`;
  }

  function getOwnedBookTitleSet() {
    const set = new Set();
    state.books.forEach((b) => {
      const t = String(b.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (t) set.add(t);
    });
    return set;
  }

  function isBookAlreadyOwned(title, ownedTitles) {
    const t = String(title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!t) return true;
    if (ownedTitles.has(t)) return true;
    for (const owned of ownedTitles) {
      if (owned.length >= 6 && (t.startsWith(owned) || owned.startsWith(t))) return true;
    }
    return false;
  }

  function getUserTasteProfile() {
    const rated = state.books.filter((b) => Number(b.rating) > 0);
    const genreStats = {};
    const favAuthors = new Map();

    rated.forEach((b) => {
      const r = Number(b.rating);
      const weight = r >= 4 ? r * 2 : r >= 3 ? r : r * 0.3;
      const g1 = normalizeGenreName(b.genre);
      const g2 = normalizeGenreName(b.secondaryGenre);
      if (g1) {
        if (!genreStats[g1]) genreStats[g1] = { score: 0, sum: 0, count: 0 };
        genreStats[g1].score += weight;
        genreStats[g1].sum += r;
        genreStats[g1].count += 1;
      }
      if (g2 && g2 !== g1) {
        if (!genreStats[g2]) genreStats[g2] = { score: 0, sum: 0, count: 0 };
        genreStats[g2].score += weight * 0.6;
        genreStats[g2].sum += r;
        genreStats[g2].count += 1;
      }
      if (r >= 4 && b.author) {
        const prev = favAuthors.get(b.author) || 0;
        favAuthors.set(b.author, Math.max(prev, r));
      }
    });

    const rankedGenres = Object.entries(genreStats)
      .map(([genre, d]) => ({ genre, score: d.score, avg: d.sum / d.count, count: d.count }))
      .sort((a, b) => b.score - a.score || b.avg - a.avg);

    const rankedAuthors = Array.from(favAuthors.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([author, rating]) => ({ author, rating }));

    return { ratedCount: rated.length, rankedGenres, genreStats, rankedAuthors };
  }

  const suggestionCoverCache = new Map();
  let currentSuggestionDetailId = null;

  function formatSuggestionItem(raw, reason, isVerifiedCover = false) {
    const key = normalizeSuggestionKey(raw.title, raw.author);
    const cached = suggestionCoverCache.get(key);
    const isbn = isVerifiedCover
      ? (raw.isbn || '').replace(/[^0-9Xx]/g, '')
      : (cached?.isbn || '');
    const coverUrl = isVerifiedCover
      ? (raw.coverUrl || '')
      : (cached?.coverUrl || '');
    return {
      id: raw.id || `sug_${key}`,
      cacheKey: key,
      title: raw.title,
      author: raw.author || 'Autor desconocido',
      genre: raw.genre || 'Ficción',
      totalPages: Number(raw.totalPages) || 0,
      isbn,
      coverUrl,
      synopsis: raw.synopsis || '',
      reason: reason || `Género: ${raw.genre || 'Ficción'}`
    };
  }

  function cleanSuggestionTitleForSearch(title) {
    return String(title || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  }

  async function resolveSingleSuggestionCover(item) {
    if (!item || item.coverUrl || suggestionCoverCache.has(item.cacheKey)) {
      const cached = suggestionCoverCache.get(item?.cacheKey);
      if (cached && item) {
        if (cached.coverUrl) item.coverUrl = cached.coverUrl;
        if (cached.isbn && !item.isbn) item.isbn = cached.isbn;
      }
      return;
    }

    const searchTitle = cleanSuggestionTitleForSearch(item.title);
    const authorSurname = getAuthorSurnameKey(item.author).split(/\s+/)[0] || '';
    const normWantedAuthor = normalizeNameToken(authorSurname);
    const wantedWords = normalizeNameToken(searchTitle).split(/\s+/).filter((w) => w.length >= 3);

    const pickVerifiedDoc = (docs) => {
      const normSearchTitle = normalizeNameToken(searchTitle);
      const bannedRe = /\b(summary|study guide|resumen|analysis|workbook|trivia|sparknotes|cliffsnotes|companion|critique|guia de lectura)\b/i;
      let best = null;
      let bestScore = 0;

      for (const doc of docs) {
        if (!doc.cover_i) continue;
        const rawDocTitle = String(doc.title || '');
        if (bannedRe.test(rawDocTitle)) continue;
        const docAuthors = Array.isArray(doc.author_name) ? doc.author_name.map(normalizeNameToken).join(' ') : '';
        if (normWantedAuthor && !docAuthors.includes(normWantedAuthor)) continue;

        const docTitle = normalizeNameToken(rawDocTitle);
        if (!docTitle) continue;
        if (docTitle.length > normSearchTitle.length * 2.2) continue;

        let score = 0;
        if (docTitle === normSearchTitle) {
          score = 100;
        } else if (wantedWords.length) {
          const matches = wantedWords.filter((w) => docTitle.includes(w)).length;
          const ratio = matches / wantedWords.length;
          if (ratio < 0.8) continue;
          score = Math.round(ratio * 80);
        } else {
          continue;
        }

        if (score > bestScore) {
          bestScore = score;
          const verifiedIsbn = Array.isArray(doc.isbn) ? (doc.isbn.find((i) => /^97[89]/.test(i)) || '') : '';
          best = {
            coverUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`,
            isbn: verifiedIsbn
          };
        }
      }
      return best;
    };

    try {
      const urlEs = `https://openlibrary.org/search.json?title=${encodeURIComponent(searchTitle)}&author=${encodeURIComponent(authorSurname)}&language=spa&limit=6`;
      const resEs = await fetch(urlEs);
      let match = null;
      if (resEs.ok) {
        const dataEs = await resEs.json();
        match = pickVerifiedDoc(Array.isArray(dataEs.docs) ? dataEs.docs : []);
      }
      if (!match) {
        const urlAny = `https://openlibrary.org/search.json?title=${encodeURIComponent(searchTitle)}&author=${encodeURIComponent(authorSurname)}&limit=6`;
        const resAny = await fetch(urlAny);
        if (resAny.ok) {
          const dataAny = await resAny.json();
          match = pickVerifiedDoc(Array.isArray(dataAny.docs) ? dataAny.docs : []);
        }
      }
      suggestionCoverCache.set(item.cacheKey, match || { coverUrl: '', isbn: '' });
      if (match?.coverUrl) {
        item.coverUrl = match.coverUrl;
        if (match.isbn && !item.isbn) item.isbn = match.isbn;
        const idx = currentSuggestionsList.findIndex((s) => s.id === item.id);
        if (idx !== -1) {
          const cardCover = document.querySelector(`#suggestionsGrid [data-suggestion-idx="${idx}"] .book-cover-wrap`);
          if (cardCover) cardCover.innerHTML = renderCoverHtml(item);
        }
        if (currentSuggestionDetailId === item.id) {
          const modalCover = document.querySelector('#suggestionDetailBody .detail-cover');
          if (modalCover) modalCover.innerHTML = renderCoverHtml(item);
        }
      }
    } catch {
      suggestionCoverCache.set(item.cacheKey, { coverUrl: '', isbn: '' });
    }
  }

  function resolveSuggestionCovers(items) {
    items.forEach((item) => {
      if (!item.coverUrl) resolveSingleSuggestionCover(item);
    });
  }

  function pickCuratedBatch(genreFilter, count = 6) {
    const owned = getOwnedBookTitleSet();
    const profile = getUserTasteProfile();
    const candidates = [];

    CURATED_SUGGESTIONS.forEach((item) => {
      if (genreFilter !== 'for-you' && item.genre !== genreFilter) return;
      if (isBookAlreadyOwned(item.title, owned)) return;
      const key = normalizeSuggestionKey(item.title, item.author);
      if (shownSuggestionKeys.has(key)) return;

      let priority = Math.random() * 1.5;
      let reason = `Destacado en ${item.genre}`;

      if (genreFilter === 'for-you') {
        const gStat = profile.genreStats[item.genre];
        if (gStat) {
          priority += gStat.score + (gStat.sum / gStat.count) * 2;
          reason = `Basado en tus ${(gStat.sum / gStat.count).toFixed(1).replace('.', ',')}★ en ${item.genre}`;
        }
        const authorMatch = profile.rankedAuthors.find((a) =>
          normalizeNameToken(a.author) === normalizeNameToken(item.author)
        );
        if (authorMatch) {
          priority += 18;
          reason = `Por tu valoración (${authorMatch.rating.toFixed(1).replace('.', ',')}★) a ${authorMatch.author}`;
        }
      } else {
        reason = `Género: ${item.genre}`;
      }

      candidates.push({ item, key, priority, reason });
    });

    candidates.sort((a, b) => b.priority - a.priority);

    // Ensure genre variety in "Para ti" mode
    const picked = [];
    if (genreFilter === 'for-you' && profile.rankedGenres.length >= 2) {
      const perGenre = {};
      for (const c of candidates) {
        if (picked.length >= count) break;
        const used = perGenre[c.item.genre] || 0;
        if (used >= 2 && candidates.length > count) continue;
        perGenre[c.item.genre] = used + 1;
        picked.push(c);
      }
      for (const c of candidates) {
        if (picked.length >= count) break;
        if (!picked.includes(c)) picked.push(c);
      }
    } else {
      picked.push(...candidates.slice(0, count));
    }

    return picked.map((c) => {
      shownSuggestionKeys.add(c.key);
      return formatSuggestionItem(c.item, c.reason);
    });
  }

  async function fetchLiveSpanishSuggestions(genreFilter, limit = 6) {
    const owned = getOwnedBookTitleSet();
    const profile = getUserTasteProfile();
    const results = [];

    try {
      let url = '';
      let reason = '';
      let fallbackGenre = genreFilter === 'for-you' ? 'Ficción' : genreFilter;

      if (genreFilter === 'for-you' && profile.rankedAuthors.length > 0 && suggestionsLivePage % 2 === 1) {
        const pickAuthor = profile.rankedAuthors[(suggestionsLivePage - 1) % profile.rankedAuthors.length];
        url = `https://openlibrary.org/search.json?author=${encodeURIComponent(pickAuthor.author)}&language=spa&limit=15`;
        reason = `Más títulos de ${pickAuthor.author} (${pickAuthor.rating.toFixed(1).replace('.', ',')}★)`;
        const authorBook = state.books.find((b) => b.author === pickAuthor.author && b.genre);
        if (authorBook) fallbackGenre = authorBook.genre;
      } else {
        const targetGenre = genreFilter !== 'for-you'
          ? genreFilter
          : (profile.rankedGenres[(suggestionsLivePage - 1) % Math.max(1, profile.rankedGenres.length)]?.genre || 'Ficción');
        const subject = GENRE_OPENLIBRARY_SUBJECTS[targetGenre] || 'fiction';
        fallbackGenre = targetGenre;
        url = `https://openlibrary.org/search.json?subject=${encodeURIComponent(subject)}&language=spa&page=${suggestionsLivePage}&limit=20`;
        reason = genreFilter === 'for-you'
          ? `Descubrimiento en ${targetGenre}`
          : `Género: ${targetGenre}`;
      }

      suggestionsLivePage += 1;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      const docs = Array.isArray(data.docs) ? data.docs : [];

      for (const doc of docs) {
        if (results.length >= limit) break;
        const title = (doc.title || '').trim();
        const author = Array.isArray(doc.author_name) ? doc.author_name[0] : '';
        if (!title || !author) continue;
        if (isBookAlreadyOwned(title, owned)) continue;
        const key = normalizeSuggestionKey(title, author);
        if (shownSuggestionKeys.has(key)) continue;

        const isbn = Array.isArray(doc.isbn) ? (doc.isbn.find((i) => /^97[89]/.test(i)) || doc.isbn[0] || '') : '';
        const coverUrl = doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : '';

        shownSuggestionKeys.add(key);
        results.push(formatSuggestionItem({
          title,
          author,
          genre: fallbackGenre,
          totalPages: Number(doc.number_of_pages_median) || 0,
          isbn,
          coverUrl,
          synopsis: ''
        }, reason, Boolean(coverUrl)));
      }
    } catch (err) {
      console.warn('Error cargando sugerencias en vivo:', err);
    }
    return results;
  }

  function renderSuggestionsGenreBar() {
    const bar = $('#suggestionsGenreBar');
    if (!bar) return;
    const pills = [
      `<button type="button" class="tab-pill ${currentSuggestionGenre === 'for-you' ? 'active' : ''}" data-sug-genre="for-you">✨ Para ti</button>`,
      ...SUGGESTION_GENRES.map((g) => `
        <button type="button" class="tab-pill ${currentSuggestionGenre === g ? 'active' : ''}" data-sug-genre="${escapeHtml(g)}">${escapeHtml(g)}</button>
      `)
    ];
    bar.innerHTML = pills.join('');
  }

  function renderSuggestionsGrid() {
    const grid = $('#suggestionsGrid');
    const subtitle = $('#suggestionsSubtitle');
    if (!grid) return;

    const profile = getUserTasteProfile();
    if (subtitle) {
      if (currentSuggestionGenre === 'for-you') {
        if (profile.rankedGenres.length > 0) {
          const topList = profile.rankedGenres.slice(0, 3).map((g) => g.genre).join(', ');
          subtitle.textContent = `Basadas en tus ${profile.ratedCount} libro(s) valorado(s) · Tus géneros favoritos: ${topList}`;
        } else {
          subtitle.textContent = 'Valora tus libros con estrellas para afinar aún más las recomendaciones personalizadas';
        }
      } else {
        subtitle.textContent = `Sugerencias seleccionadas del género ${currentSuggestionGenre}`;
      }
    }

    if (!currentSuggestionsList.length) {
      grid.innerHTML = `<div class="empty-state">Pulsa «Pedir más sugerencias» para descubrir nuevos títulos.</div>`;
      return;
    }

    grid.innerHTML = currentSuggestionsList.map((item, idx) => `
      <article class="book-card" data-suggestion-idx="${idx}">
        <div class="book-card-top">
          <div class="book-cover-wrap">${renderCoverHtml(item)}</div>
          <div class="book-card-meta">
            <div class="book-card-title">${escapeHtml(item.title)}</div>
            <div class="book-card-author">${escapeHtml(item.author)}</div>
            <span class="suggestion-reason-tag">✨ ${escapeHtml(item.reason)}</span>
          </div>
        </div>
        ${item.synopsis ? `<p class="book-synopsis-preview">${escapeHtml(item.synopsis)}</p>` : '<p class="text-muted" style="font-size:0.78rem;">Pulsa para ver la ficha completa y consultar en Casa del Libro o Amazon.</p>'}
        <div class="book-card-footer">
          <span>${escapeHtml(item.genre)}</span>
          <span>${item.totalPages ? `${item.totalPages} págs.` : 'Ver ficha →'}</span>
        </div>
      </article>
    `).join('');
  }

  async function renderSuggestionsView(reset = false) {
    renderSuggestionsGenreBar();
    if (reset) {
      currentSuggestionsList = [];
      shownSuggestionKeys = new Set();
      suggestionsLivePage = 1;
      const initialBatch = pickCuratedBatch(currentSuggestionGenre, 6);
      currentSuggestionsList = initialBatch;
      renderSuggestionsGrid();
      resolveSuggestionCovers(initialBatch);
      if (initialBatch.length < 4) {
        await loadMoreSuggestions(false);
      }
    } else {
      renderSuggestionsGrid();
      resolveSuggestionCovers(currentSuggestionsList);
    }
  }

  async function loadMoreSuggestions(showFeedback = true) {
    if (suggestionsLoading) return;
    suggestionsLoading = true;
    const topBtn = $('#moreSuggestionsBtn');
    const botBtn = $('#moreSuggestionsBottomBtn');
    if (topBtn) topBtn.textContent = '⏳ Buscando sugerencias...';
    if (botBtn) botBtn.textContent = '⏳ Buscando más...';

    try {
      let added = pickCuratedBatch(currentSuggestionGenre, 6);
      if (added.length < 6) {
        const live = await fetchLiveSpanishSuggestions(currentSuggestionGenre, 6 - added.length);
        added = [...added, ...live];
      }
      if (added.length > 0) {
        currentSuggestionsList = [...currentSuggestionsList, ...added];
        renderSuggestionsGrid();
        resolveSuggestionCovers(added);
        if (showFeedback) toast(`Añadidas ${added.length} nuevas sugerencias`);
      } else if (showFeedback) {
        toast('No se encontraron más sugerencias nuevas en este momento');
      }
    } finally {
      suggestionsLoading = false;
      if (topBtn) topBtn.textContent = '🔄 Pedir más sugerencias';
      if (botBtn) botBtn.textContent = '✨ Cargar más sugerencias';
    }
  }

  function openSuggestionDetailModal(item) {
    if (!item) return;
    currentSuggestionDetailId = item.id;
    const query = [item.title, item.author].filter(Boolean).join(' ');
    const casaUrl = `https://www.casadellibro.com/?query=${encodeURIComponent(query)}`;
    const amazonUrl = `https://www.amazon.es/s?k=${encodeURIComponent(query)}`;

    const metaItems = [
      ['Género', item.genre || '—'],
      ['Páginas', item.totalPages ? `${item.totalPages} págs.` : '—'],
      ...(item.isbn ? [['ISBN', item.isbn]] : [])
    ];

    $('#suggestionDetailTitle').textContent = item.title;
    $('#suggestionDetailBody').innerHTML = `
      <div class="detail-hero">
        <div class="detail-cover">${renderCoverHtml(item)}</div>
        <div class="detail-header-info">
          <div class="detail-title">${escapeHtml(item.title)}</div>
          <div class="detail-author">${escapeHtml(item.author)}</div>
          <div class="detail-badges">
            <span class="suggestion-reason-tag">✨ ${escapeHtml(item.reason)}</span>
          </div>
          <div class="detail-meta-grid">
            ${metaItems.map(([lbl, val]) => `
              <div class="detail-meta-item">
                <span class="detail-meta-label">${escapeHtml(lbl)}</span>
                <strong>${escapeHtml(val)}</strong>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
      ${item.synopsis ? `
        <div class="detail-section">
          <h3>Sinopsis</h3>
          <p class="detail-synopsis">${escapeHtml(item.synopsis)}</p>
        </div>` : ''}
      <div class="suggestion-store-actions">
        <a class="btn btn-secondary" href="${escapeHtml(casaUrl)}" target="_blank" rel="noopener noreferrer">📖 Ver en Casa del Libro</a>
        <a class="btn btn-secondary" href="${escapeHtml(amazonUrl)}" target="_blank" rel="noopener noreferrer">🛒 Ver en Amazon.es</a>
        <button type="button" class="btn btn-primary" id="addSuggestionToLibraryBtn">+ Añadir</button>
      </div>`;

    $('#addSuggestionToLibraryBtn')?.addEventListener('click', () => {
      closeSuggestionDetailModal();
      openBookModal({
        title: item.title,
        author: item.author,
        genre: item.genre,
        totalPages: item.totalPages,
        isbn: item.isbn,
        coverUrl: item.coverUrl,
        synopsis: item.synopsis,
        status: 'to-read'
      }, true);
    });

    $('#suggestionDetailModal').classList.remove('hidden');
  }

  function closeSuggestionDetailModal() {
    currentSuggestionDetailId = null;
    $('#suggestionDetailModal')?.classList.add('hidden');
  }

  function renderStatsView() {
    // Populate year selector
    const years = new Set([CURRENT_YEAR]);
    state.books.forEach((b) => {
      if (b.finishDate && /^\d{4}/.test(b.finishDate)) {
        years.add(Number(b.finishDate.slice(0, 4)));
      }
    });
    const yearSelect = $('#statsYearSelect');
    const sortedYears = Array.from(years).sort((a, b) => b - a);
    yearSelect.innerHTML = sortedYears.map((y) => `<option value="${y}" ${y === statsYear ? 'selected' : ''}>${y}</option>`).join('');

    const yearBooks = getBooksReadInYear(statsYear);
    const pct = Math.min(100, Math.round((yearBooks.length / state.goal) * 100));
    const dashOffset = 283 - (283 * pct) / 100;

    $('#statsGoalContainer').innerHTML = `
      <svg width="110" height="110" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="45" fill="none" stroke="var(--bg-surface-alt)" stroke-width="9"/>
        <circle cx="50" cy="50" r="45" fill="none" stroke="var(--accent)" stroke-width="9"
          stroke-dasharray="283" stroke-dashoffset="${dashOffset}" stroke-linecap="round"
          transform="rotate(-90 50 50)"/>
        <text x="50" y="54" text-anchor="middle" font-size="18" font-weight="700" fill="var(--text-primary)">${pct}%</text>
      </svg>
      <div>
        <div style="font-size:1.35rem;font-family:var(--font-serif);font-weight:600;">${yearBooks.length} de ${state.goal} libros</div>
        <p class="text-muted" style="margin-top:4px;">${statsYear === CURRENT_YEAR ? getGoalPaceText(yearBooks.length, state.goal) : `Total en ${statsYear}`}</p>
        <p class="text-muted" style="margin-top:4px;">${yearBooks.reduce((s, b) => s + (b.totalPages || 0), 0).toLocaleString('es-ES')} páginas leídas este año</p>
      </div>`;

    // Monthly bar chart
    const monthCounts = new Array(12).fill(0);
    yearBooks.forEach((b) => {
      if (b.finishDate && b.finishDate.length >= 7) {
        const m = parseInt(b.finishDate.slice(5, 7), 10) - 1;
        if (m >= 0 && m < 12) monthCounts[m]++;
      }
    });
    const maxMonth = Math.max(1, ...monthCounts);
    $('#monthlyChartContainer').innerHTML = `
      <div class="monthly-bars">
        ${monthCounts.map((count, i) => `
          <div class="bar-col">
            <span class="bar-val">${count || ''}</span>
            <div class="bar-fill" style="height:${Math.round((count / maxMonth) * 100)}%"></div>
            <span class="bar-lbl">${MONTHS_ES[i]}</span>
          </div>
        `).join('')}
      </div>`;

    // Genres breakdown (Read & To-Read, primary genre)
    const renderGenreBars = (containerSel, books, emptyMsg) => {
      const gMap = {};
      books.forEach((b) => {
        const g = b.genre || 'Sin género';
        gMap[g] = (gMap[g] || 0) + 1;
      });
      const top = Object.entries(gMap).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const max = top[0]?.[1] || 1;
      $(containerSel).innerHTML = top.length
        ? top.map(([g, c]) => `
            <div>
              <div class="genre-row-head"><span>${escapeHtml(g)}</span><strong>${c}</strong></div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.round((c / max) * 100)}%"></div></div>
            </div>`).join('')
        : `<p class="text-muted">${emptyMsg}</p>`;
    };

    const allRead = state.books.filter((b) => b.status === 'read');
    const allToRead = state.books.filter((b) => b.status === 'to-read');
    renderGenreBars('#genreBarsContainer', allRead, 'Completa algún libro para ver tus géneros favoritos.');
    renderGenreBars('#toReadGenreBarsContainer', allToRead, 'No tienes libros en tu lista "Por leer".');

    // Records
    const longest = [...allRead].sort((a, b) => (b.totalPages || 0) - (a.totalPages || 0))[0];
    const shortest = [...allRead].filter((b) => b.totalPages > 0).sort((a, b) => a.totalPages - b.totalPages)[0];
    const totalAllPages = allRead.reduce((s, b) => s + (b.totalPages || 0), 0);
    const avgPages = allRead.length ? Math.round(totalAllPages / allRead.length) : 0;

    // Fastest read (days between startDate & finishDate)
    const timedReads = allRead
      .filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.startDate || '') && /^\d{4}-\d{2}-\d{2}$/.test(b.finishDate || ''))
      .map((b) => {
        const diffDays = Math.round((new Date(b.finishDate) - new Date(b.startDate)) / 86400000) + 1;
        return { book: b, days: diffDays };
      })
      .filter((item) => item.days >= 1)
      .sort((a, b) => a.days - b.days);
    const fastest = timedReads[0];

    // Most-read author
    const authorCounts = {};
    allRead.forEach((b) => {
      if (b.author) authorCounts[b.author] = (authorCounts[b.author] || 0) + 1;
    });
    const topAuthorEntry = Object.entries(authorCounts).sort((a, b) => b[1] - a[1])[0];

    // Best month in selected statsYear
    const bestMonthIdx = monthCounts.reduce((bestI, c, i, arr) => (c > arr[bestI] ? i : bestI), 0);
    const bestMonthCount = monthCounts[bestMonthIdx];

    // Unique series count
    const seriesCount = new Set(state.books.map((b) => (b.series || '').trim()).filter(Boolean)).size;

    $('#recordsList').innerHTML = `
      <li><span>Libro más largo</span><strong>${longest ? `${escapeHtml(longest.title)} (${longest.totalPages} p.)` : '—'}</strong></li>
      <li><span>Libro más corto</span><strong>${shortest ? `${escapeHtml(shortest.title)} (${shortest.totalPages} p.)` : '—'}</strong></li>
      <li><span>Lectura más rápida</span><strong>${fastest ? `${escapeHtml(fastest.book.title)} (${fastest.days} día${fastest.days === 1 ? '' : 's'})` : '—'}</strong></li>
      <li><span>Autor más leído</span><strong>${topAuthorEntry ? `${escapeHtml(topAuthorEntry[0])} (${topAuthorEntry[1]})` : '—'}</strong></li>
      <li><span>Mes más lector (${statsYear})</span><strong>${bestMonthCount > 0 ? `${MONTHS_FULL_ES[bestMonthIdx]} (${bestMonthCount} libro${bestMonthCount === 1 ? '' : 's'})` : '—'}</strong></li>
      <li><span>Total de páginas leídas</span><strong>${totalAllPages ? `${totalAllPages.toLocaleString('es-ES')} págs.` : '—'}</strong></li>
      <li><span>Media de páginas</span><strong>${avgPages ? `${avgPages} págs.` : '—'}</strong></li>
      <li><span>Sagas en biblioteca</span><strong>${seriesCount} saga${seriesCount === 1 ? '' : 's'}</strong></li>
      <li><span>Total en lista "Por leer"</span><strong>${state.books.filter((b) => b.status === 'to-read').length} libros</strong></li>`;

    // Average Rating (Overall & By Genre, with Year & Month filter)
    renderRatingStatsSection();

    // Yearly Comparison
    const yearMetrics = sortedYears.map((y) => {
      const booksY = getBooksReadInYear(y);
      const pagesY = booksY.reduce((s, b) => s + (b.totalPages || 0), 0);
      const avgPagesY = booksY.length ? Math.round(pagesY / booksY.length) : 0;
      const ratedY = booksY.filter((b) => Number(b.rating) > 0);
      const avgRatingY = ratedY.length
        ? (ratedY.reduce((s, b) => s + Number(b.rating), 0) / ratedY.length).toFixed(1)
        : '—';
      const gCountsY = {};
      booksY.forEach((b) => {
        const g = b.genre || 'Sin género';
        gCountsY[g] = (gCountsY[g] || 0) + 1;
      });
      const topGenreY = Object.entries(gCountsY).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
      return { year: y, count: booksY.length, pages: pagesY, avgPages: avgPagesY, avgRating: avgRatingY, topGenre: topGenreY };
    });

    const maxYearBooks = Math.max(1, ...yearMetrics.map((m) => m.count));
    const ascMetrics = [...yearMetrics].sort((a, b) => a.year - b.year);

    let deltaHtml = '';
    if (yearMetrics.length >= 2) {
      const latest = yearMetrics[0];
      const prev = yearMetrics[1];
      const diffBooks = latest.count - prev.count;
      const diffPages = latest.pages - prev.pages;
      const booksSign = diffBooks > 0 ? `+${diffBooks}` : `${diffBooks}`;
      const pagesSign = diffPages > 0 ? `+${diffPages.toLocaleString('es-ES')}` : diffPages.toLocaleString('es-ES');
      deltaHtml = `
        <div class="year-delta-banner">
          Comparado con <strong>${prev.year}</strong>, en <strong>${latest.year}</strong> llevas
          <strong>${booksSign} libro(s)</strong> y <strong>${pagesSign} páginas</strong>.
        </div>`;
    }

    $('#yearlyComparisonContainer').innerHTML = yearMetrics.some((m) => m.count > 0)
      ? `
        ${deltaHtml}
        <div class="year-bars">
          ${ascMetrics.map((m) => `
            <div class="year-bar-col">
              <span class="bar-val">${m.count}</span>
              <div class="year-bar-fill" style="height:${Math.round((m.count / maxYearBooks) * 100)}%"></div>
              <span class="bar-lbl">${m.year}</span>
            </div>
          `).join('')}
        </div>
        <div class="year-table-wrap">
          <table class="year-table">
            <thead>
              <tr>
                <th>Año</th>
                <th>Libros leídos</th>
                <th>Páginas</th>
                <th>Media págs/libro</th>
                <th>Valoración media</th>
                <th>Género principal</th>
              </tr>
            </thead>
            <tbody>
              ${yearMetrics.map((m) => `
                <tr>
                  <td><strong>${m.year}</strong></td>
                  <td>${m.count}</td>
                  <td>${m.pages.toLocaleString('es-ES')}</td>
                  <td>${m.avgPages ? m.avgPages + ' págs.' : '—'}</td>
                  <td>${m.avgRating === '—' ? '—' : m.avgRating + ' ★'}</td>
                  <td>${escapeHtml(m.topGenre)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`
      : '<p class="text-muted">Completa libros con fecha de lectura para comparar tu evolución por años.</p>';
  }

  function renderAll() {
    renderSidebarAndWelcome();
    renderDashboard();
    renderLibrary();
    if (currentView === 'stats') renderStatsView();
    $('#goalInput').value = state.goal;
  }

  // ========================================================================
  // Book Modal (Add / Edit / Auto-fill)
  // ========================================================================

  function updateModalCoverPreview(url, title, author) {
    const box = $('#modalCoverPreview');
    if (url) {
      box.innerHTML = `<img src="${escapeHtml(url)}" alt="Vista previa" onerror="this.remove()" />`;
    } else if (title) {
      const [c1, c2] = getClothColors(title);
      box.innerHTML = `
        <div class="cloth-cover" style="--cloth-a:${c1};--cloth-b:${c2}">
          <span class="cloth-cover-title">${escapeHtml(title)}</span>
          <span class="cloth-cover-author">${escapeHtml(author || '')}</span>
        </div>`;
    } else {
      box.innerHTML = `<span class="cover-placeholder-text">Sin portada</span>`;
    }
  }

  function setStarPicker(rating, syncInput = true) {
    const r = parseRatingValue(rating);
    $('#bookRating').value = r;
    if (syncInput && $('#bookRatingInput')) {
      $('#bookRatingInput').value = r ? r : '';
    }
    $$('#starPicker button').forEach((btn) => {
      const star = Number(btn.dataset.star);
      btn.classList.remove('active', 'partial');
      btn.style.removeProperty('--fill-pct');
      if (r >= star) {
        btn.classList.add('active');
      } else if (r > star - 1) {
        const pct = Math.round((r - (star - 1)) * 100);
        btn.classList.add('partial');
        btn.style.setProperty('--fill-pct', `${pct}%`);
      }
    });
  }

  function getAutocompleteOptions(fieldKey) {
    let raw = [];
    if (fieldKey === 'author') {
      raw = state.books.map((b) => b.author);
    } else if (fieldKey === 'series') {
      raw = state.books.map((b) => b.series);
    } else if (fieldKey === 'secondaryGenre') {
      const baseGenres = Array.from(document.querySelectorAll('#genreSuggestions option')).map((o) => o.value);
      const customGenres = state.books.flatMap((b) => [b.genre, b.secondaryGenre]);
      raw = [...baseGenres, ...customGenres];
    }

    const blocked = new Set((state.blockedAutocomplete?.[fieldKey] || []).map((v) => v.toLowerCase()));
    return Array.from(new Set(raw.map((v) => (v || '').trim()).filter((v) => v && !blocked.has(v.toLowerCase()))))
      .sort((a, b) => a.localeCompare(b, 'es'));
  }

  function attachCustomAutocomplete(inputSel, menuSel, fieldKey) {
    const input = $(inputSel);
    const menu = $(menuSel);
    if (!input || !menu) return;

    const renderMenu = () => {
      const q = input.value.trim().toLowerCase();
      const options = getAutocompleteOptions(fieldKey).filter((opt) => !q || opt.toLowerCase().includes(q));
      if (!options.length) {
        menu.classList.add('hidden');
        return;
      }
      menu.innerHTML = options.map((opt) => `
        <div class="ac-item" role="option" data-ac-val="${escapeHtml(opt)}">
          <span class="ac-text">${escapeHtml(opt)}</span>
          <button type="button" class="ac-del-btn" data-ac-del="${escapeHtml(opt)}" title="Eliminar del autocompletado" aria-label="Eliminar ${escapeHtml(opt)}">✕</button>
        </div>`).join('');
      menu.classList.remove('hidden');
    };

    input.addEventListener('focus', renderMenu);
    input.addEventListener('input', renderMenu);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') menu.classList.add('hidden');
    });
    input.addEventListener('blur', () => {
      setTimeout(() => menu.classList.add('hidden'), 140);
    });

    menu.addEventListener('mousedown', (e) => {
      e.preventDefault(); // prevent input blur before handling click
      const delBtn = e.target.closest('[data-ac-del]');
      if (delBtn) {
        const val = delBtn.dataset.acDel;
        if (!state.blockedAutocomplete) state.blockedAutocomplete = { author: [], secondaryGenre: [], series: [] };
        if (!state.blockedAutocomplete[fieldKey].includes(val)) {
          state.blockedAutocomplete[fieldKey].push(val);
        }
        saveState();
        renderMenu();
        toast(`«${val}» eliminado del autocompletado`);
        return;
      }
      const item = e.target.closest('[data-ac-val]');
      if (item) {
        input.value = item.dataset.acVal;
        menu.classList.add('hidden');
      }
    });
  }

  function populateFieldAutocompleteLists() {
    // Kept for modal open refresh; custom menus render on focus/input
  }

  function populateBookFolderSelect(selectedId = '') {
    const sel = $('#bookFolder');
    const tree = getOrderedFoldersTree();
    sel.innerHTML = `<option value="">Sin carpeta</option>` +
      tree.map(({ folder: f, depth }) => `<option value="${escapeHtml(f.id)}">${'— '.repeat(depth)}${escapeHtml(f.name)}</option>`).join('');
    sel.value = selectedId || '';
  }

  function setFolderColorSelection(color) {
    const c = color || '#8B3A2B';
    $('#folderColorInput').value = c;
    $('#folderCustomColor').value = c;
    $$('#folderColorPicker .color-swatch').forEach((sw) => {
      sw.classList.toggle('active', sw.dataset.color.toLowerCase() === c.toLowerCase());
    });
  }

  function openFolderModal(folder = null) {
    $('#folderForm').reset();
    $('#folderModalTitle').textContent = folder ? 'Editar carpeta' : 'Nueva carpeta';
    $('#folderEditId').value = folder ? folder.id : '';
    $('#folderNameInput').value = folder ? folder.name : '';

    const excludedIds = folder ? getFolderSubtreeIds(folder.id) : new Set();
    const parentSel = $('#folderParentSelect');
    const tree = getOrderedFoldersTree();
    parentSel.innerHTML = `<option value="">Ninguna (carpeta principal)</option>` +
      tree
        .filter(({ folder: f }) => !excludedIds.has(f.id))
        .map(({ folder: f, depth }) => `<option value="${escapeHtml(f.id)}">${'— '.repeat(depth)}${escapeHtml(f.name)}</option>`)
        .join('');
    parentSel.value = folder ? (folder.parentId || '') : (currentFolderFilter !== 'all' && currentFolderFilter !== 'none' ? currentFolderFilter : '');

    const initialParent = getFolderById(parentSel.value);
    setFolderColorSelection(folder ? folder.color : (initialParent?.color || '#8B3A2B'));
    $('#deleteFolderBtn').classList.toggle('hidden', !folder);
    $('#folderModal').classList.remove('hidden');
    $('#folderNameInput').focus();
  }

  function closeFolderModal() {
    $('#folderModal').classList.add('hidden');
  }

  let currentDetailBookId = null;

  function openBookDetailModal(book) {
    if (!book) return;
    currentDetailBookId = book.id;
    const seriesLabel = formatSeriesLabel(book);
    const folderTag = renderBookFolderTag(book.folderId);
    const pagesText = (book.status === 'reading' || book.status === 'abandoned') && book.currentPage > 0
      ? (book.totalPages ? `${book.currentPage} / ${book.totalPages} págs.` : `${book.currentPage} págs. leídas`)
      : (book.totalPages ? `${book.totalPages} págs.` : '—');
    const metaItems = [
      ['Género principal', book.genre || '—'],
      ...(book.secondaryGenre ? [['Género secundario', book.secondaryGenre]] : []),
      ['Páginas', pagesText],
      ['ISBN', book.isbn || '—'],
      ...(book.addedDate ? [['Fecha de inclusión', formatDateES(book.addedDate)]] : []),
      ...(book.startDate ? [['Inicio', formatDateES(book.startDate)]] : []),
      ...(book.finishDate ? [['Fin', formatDateES(book.finishDate)]] : [])
    ];

    $('#detailModalTitle').textContent = book.title;
    $('#bookDetailBody').innerHTML = `
      <div class="detail-hero">
        <div class="detail-cover">${renderCoverHtml(book)}</div>
        <div class="detail-header-info">
          <div class="detail-title">${escapeHtml(book.title)}</div>
          <div class="detail-author">${escapeHtml(book.author)}</div>
          <div class="detail-badges">
            <span class="status-badge status-${book.status}">${STATUS_LABELS[book.status]}</span>
            ${book.reread ? '<span class="book-reread-tag">🔁 Releído</span>' : ''}
            ${book.kindleDownloaded ? '<span class="book-kindle-tag">📱 En Kindle</span>' : ''}
            ${book.paperBook ? '<span class="book-paper-tag">📖 Papel</span>' : ''}
            ${seriesLabel ? `<span class="book-series-tag">📖 ${escapeHtml(seriesLabel)}</span>` : ''}
            ${folderTag}
            <span>${renderStars(book.rating)}</span>
          </div>
          <div class="detail-meta-grid">
            ${metaItems.map(([lbl, val]) => `
              <div class="detail-meta-item">
                <span class="detail-meta-label">${escapeHtml(lbl)}</span>
                <strong>${escapeHtml(val)}</strong>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
      ${book.synopsis ? `
        <div class="detail-section">
          <h3>Sinopsis</h3>
          <p class="detail-synopsis">${escapeHtml(book.synopsis)}</p>
        </div>` : ''}
      ${book.notes ? `
        <div class="detail-section">
          <h3>Notas, reseña o citas favoritas</h3>
          <p class="detail-notes">${escapeHtml(book.notes)}</p>
        </div>` : ''}`;

    $('#bookDetailModal').classList.remove('hidden');
  }

  function closeBookDetailModal() {
    currentDetailBookId = null;
    $('#bookDetailModal').classList.add('hidden');
  }

  function openBookModal(bookOrPrefill = null, isNew = true) {
    const form = $('#bookForm');
    form.reset();
    $('#modalAutoSearch').value = '';
    populateFieldAutocompleteLists();

    const b = bookOrPrefill || {};
    $('#modalTitle').textContent = isNew ? 'Añadir libro' : 'Editar libro';
    $('#bookId').value = isNew ? '' : (b.id || '');
    $('#bookTitle').value = b.title || '';
    $('#bookAuthor').value = b.author || '';
    $('#bookStatus').value = b.status || 'to-read';
    $('#bookGenre').value = b.genre || '';
    $('#bookSecondaryGenre').value = b.secondaryGenre || '';
    $('#bookSeries').value = b.series || '';
    $('#bookSeriesNumber').value = b.seriesNumber || '';
    populateBookFolderSelect(b.folderId || (isNew && currentFolderFilter !== 'all' && currentFolderFilter !== 'none' ? currentFolderFilter : ''));
    $('#bookTotalPages').value = b.totalPages || '';
    $('#bookCurrentPage').value = b.currentPage || '';
    $('#bookIsbn').value = b.isbn || '';
    const resolvedAddedIso = isNew
      ? todayISO()
      : (b.addedDate !== undefined ? b.addedDate : (b.createdAt ? new Date(b.createdAt).toISOString().slice(0, 10) : ''));
    $('#bookAddedDate').value = formatDateES(resolvedAddedIso);
    $('#bookStartDate').value = formatDateES(b.startDate || '');
    $('#bookFinishDate').value = formatDateES(b.finishDate || '');
    $('#bookCoverUrl').value = b.coverUrl || '';
    $('#bookReread').checked = Boolean(b.reread);
    $('#bookKindleDownloaded').checked = Boolean(b.kindleDownloaded);
    $('#bookPaper').checked = Boolean(b.paperBook);
    $('#bookSynopsis').value = b.synopsis || '';
    $('#bookNotes').value = b.notes || '';
    setStarPicker(b.rating || 0);
    updateModalCoverPreview(b.coverUrl, b.title, b.author);

    $('#deleteBookBtn').classList.toggle('hidden', isNew);
    $('#bookModal').classList.remove('hidden');
    $('#bookTitle').focus();
  }

  function closeBookModal() {
    closeBookDatePicker();
    $('#bookModal').classList.add('hidden');
  }

  // Custom Status-Highlighted Calendar Picker for Start / Finish / Added dates
  let activeDatePickerInput = null;
  let calViewYear = CURRENT_YEAR;
  let calViewMonth = new Date().getMonth();

  function buildStatusDateMap() {
    const map = new Map();
    const addEntry = (iso, status, title) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return;
      if (!['reading', 'abandoned', 'read'].includes(status)) return;
      if (!map.has(iso)) map.set(iso, { statuses: new Set(), items: [] });
      const entry = map.get(iso);
      entry.statuses.add(status);
      entry.items.push(`${STATUS_LABELS[status]}: ${title}`);
    };
    state.books.forEach((b) => {
      if (b.status === 'reading' || b.status === 'abandoned' || b.status === 'read') {
        if (b.startDate) addEntry(b.startDate, b.status, b.title);
        if (b.finishDate && b.finishDate !== b.startDate) addEntry(b.finishDate, b.status, b.title);
      }
    });
    return map;
  }

  function positionDatePickerPopover(inputEl) {
    const pop = $('#bookDatePickerPopover');
    if (!pop || !inputEl) return;
    const rect = inputEl.getBoundingClientRect();
    const popW = 288;
    const popH = 320;
    let left = rect.left;
    if (left + popW > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - popW - 12);
    }
    let top = rect.bottom + 6;
    if (top + popH > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popH - 6);
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function renderBookDatePicker() {
    const pop = $('#bookDatePickerPopover');
    if (!pop || !activeDatePickerInput) return;

    const selectedIso = parseDateInputToISO(activeDatePickerInput.value);
    const today = todayISO();
    const statusMap = buildStatusDateMap();

    const firstDay = new Date(calViewYear, calViewMonth, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push('<span class="cal-day cal-day-empty"></span>');
    }

    const mmStr = String(calViewMonth + 1).padStart(2, '0');
    for (let d = 1; d <= daysInMonth; d++) {
      const ddStr = String(d).padStart(2, '0');
      const iso = `${calViewYear}-${mmStr}-${ddStr}`;
      const info = statusMap.get(iso);

      const classes = ['cal-day'];
      if (iso === today) classes.push('cal-day-today');
      if (iso === selectedIso) classes.push('cal-day-selected');

      let dotsHtml = '';
      let titleAttr = '';
      if (info) {
        // Priority for cell background: reading (orange) > abandoned (red) > read (green)
        if (info.statuses.has('reading')) classes.push('cal-day-reading');
        else if (info.statuses.has('abandoned')) classes.push('cal-day-abandoned');
        else if (info.statuses.has('read')) classes.push('cal-day-read');

        if (info.statuses.size > 1) {
          const dots = [];
          if (info.statuses.has('reading')) dots.push('<span class="cal-dot cal-dot-reading"></span>');
          if (info.statuses.has('abandoned')) dots.push('<span class="cal-dot cal-dot-abandoned"></span>');
          if (info.statuses.has('read')) dots.push('<span class="cal-dot cal-dot-read"></span>');
          dotsHtml = `<span class="cal-dots">${dots.join('')}</span>`;
        }
        titleAttr = ` title="${escapeHtml(info.items.join(' | '))}"`;
      }

      cells.push(`<button type="button" class="${classes.join(' ')}" data-cal-iso="${iso}"${titleAttr}><span>${d}</span>${dotsHtml}</button>`);
    }

    pop.innerHTML = `
      <div class="cal-header">
        <button type="button" class="cal-nav-btn" data-cal-nav="-1" aria-label="Mes anterior">‹</button>
        <span class="cal-month-label">${MONTHS_FULL_ES[calViewMonth]} ${calViewYear}</span>
        <button type="button" class="cal-nav-btn" data-cal-nav="1" aria-label="Mes siguiente">›</button>
      </div>
      <div class="cal-weekdays">
        <span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span>
      </div>
      <div class="cal-grid">${cells.join('')}</div>
      <div class="cal-footer">
        <div class="cal-legend">
          <span class="cal-legend-item"><span class="cal-dot cal-dot-reading"></span>Leyendo</span>
          <span class="cal-legend-item"><span class="cal-dot cal-dot-abandoned"></span>Aband.</span>
          <span class="cal-legend-item"><span class="cal-dot cal-dot-read"></span>Leído</span>
        </div>
        <button type="button" class="btn btn-ghost btn-xs" data-cal-iso="${today}">Hoy</button>
      </div>`;
  }

  function openBookDatePicker(inputEl) {
    if (!inputEl) return;
    activeDatePickerInput = inputEl;
    const currentIso = parseDateInputToISO(inputEl.value);
    if (currentIso) {
      calViewYear = Number(currentIso.slice(0, 4));
      calViewMonth = Number(currentIso.slice(5, 7)) - 1;
    } else {
      const now = new Date();
      calViewYear = now.getFullYear();
      calViewMonth = now.getMonth();
    }
    const pop = $('#bookDatePickerPopover');
    renderBookDatePicker();
    pop.classList.remove('hidden');
    positionDatePickerPopover(inputEl);
  }

  function closeBookDatePicker() {
    activeDatePickerInput = null;
    $('#bookDatePickerPopover')?.classList.add('hidden');
  }

  // ========================================================================
  // Quick API Search Dropdown
  // ========================================================================

  function renderQuickResults(items) {
    const box = $('#quickApiResults');
    if (!items.length) {
      box.innerHTML = `<div class="quick-result-item"><span class="text-muted">Sin resultados automáticos. Pulsa «+ Nuevo libro» para añadirlo manualmente.</span></div>`;
      box.classList.remove('hidden');
      return;
    }

    box.innerHTML = items.map((item, idx) => `
      <div class="quick-result-item" data-qr-idx="${idx}">
        <img class="qr-cover" src="${escapeHtml(item.coverUrl || './icons/icon.svg')}" alt="" onerror="this.src='./icons/icon.svg'" />
        <div class="qr-info">
          <div class="qr-title">${escapeHtml(item.title)}</div>
          <div class="qr-meta">${escapeHtml(item.author)}${item.totalPages ? ` · ${item.totalPages} págs.` : ''}${item.year ? ` · ${item.year}` : ''}</div>
        </div>
        <div class="qr-actions">
          <button class="btn btn-secondary btn-xs" data-quick-add="${idx}" data-status="reading" title="Empezar a leer">+ Leyendo</button>
          <button class="btn btn-primary btn-xs" data-quick-add="${idx}" data-status="read" title="Marcar como leído">+ Leído</button>
          <button class="btn btn-ghost btn-xs" data-quick-edit="${idx}" title="Editar antes de guardar">✏️</button>
        </div>
      </div>`).join('');

    box._items = items;
    box.classList.remove('hidden');
  }

  // ========================================================================
  // Import / Export (JSON & CSV / Goodreads)
  // ========================================================================

  function exportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `exlibris-backup-${todayISO()}.json`);
    toast('Copia JSON descargada');
  }

  function csvEscape(val) {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function exportCSV() {
    const headers = ['Título', 'Autor', 'Estado', 'Género', 'Páginas', 'Página actual', 'Valoración', 'ISBN', 'Inicio', 'Fin', 'Notas'];
    const rows = state.books.map((b) => [
      b.title, b.author, STATUS_LABELS[b.status] || b.status, b.genre,
      b.totalPages, b.currentPage, b.rating, b.isbn, formatDateES(b.startDate), formatDateES(b.finishDate), b.notes
    ].map(csvEscape).join(','));

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `exlibris-libros-${todayISO()}.csv`);
    toast('Archivo CSV exportado');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') { cell += '"'; i++; }
        else if (ch === '"') { inQuotes = false; }
        else { cell += ch; }
      } else {
        if (ch === '"') { inQuotes = true; }
        else if (ch === ',') { row.push(cell); cell = ''; }
        else if (ch === '\n' || ch === '\r') {
          if (ch === '\r' && next === '\n') i++;
          row.push(cell);
          if (row.some((c) => c.trim() !== '')) rows.push(row);
          row = [];
          cell = '';
        } else { cell += ch; }
      }
    }
    if (cell.length || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  function handleImportFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(content);
          const isArrayBackup = Array.isArray(parsed);
          const isExLibrisObject = !isArrayBackup && parsed && typeof parsed === 'object' && (
            Array.isArray(parsed.books) || Array.isArray(parsed.folders)
          );
          if (!isArrayBackup && !isExLibrisObject) {
            toast('Este archivo JSON no corresponde a una copia de seguridad de ExLibris', 'error');
            return;
          }

          // Merge folders (preserving hierarchy, colors & avoiding duplicates by id)
          const incomingFolders = (!isArrayBackup && Array.isArray(parsed.folders)) ? parsed.folders : [];
          if (incomingFolders.length) {
            const folderMap = new Map(state.folders.map((f) => [f.id, f]));
            incomingFolders.forEach((f) => {
              if (!f || typeof f !== 'object' || !f.name) return;
              const cleanFolder = {
                id: String(f.id || uid()),
                name: String(f.name).trim(),
                parentId: String(f.parentId || '').trim(),
                color: String(f.color || '').trim()
              };
              if (!cleanFolder.name) return;
              folderMap.set(cleanFolder.id, cleanFolder);
            });
            state.folders = Array.from(folderMap.values());
          }

          // Merge books (avoiding duplicates by id and preserving folderId & dates)
          const incomingBooks = isArrayBackup ? parsed : (Array.isArray(parsed.books) ? parsed.books : []);
          const normalized = incomingBooks
            .filter((b) => b && typeof b === 'object' && (b.title || '').trim())
            .map((b) => normalizeBookData(b, b));
          const incomingIds = new Set(normalized.map((b) => b.id));
          const remainingExisting = state.books.filter((b) => !incomingIds.has(b.id));
          state.books = [...normalized, ...remainingExisting];

          if (!isArrayBackup) {
            if (parsed.goal) state.goal = Number(parsed.goal) || state.goal;
            if (parsed.blockedAutocomplete && typeof parsed.blockedAutocomplete === 'object') {
              ['author', 'secondaryGenre', 'series'].forEach((key) => {
                if (Array.isArray(parsed.blockedAutocomplete[key])) {
                  const merged = new Set([
                    ...(state.blockedAutocomplete?.[key] || []),
                    ...parsed.blockedAutocomplete[key]
                  ]);
                  state.blockedAutocomplete[key] = Array.from(merged);
                }
              });
            }
          }

          saveState();
          renderAll();
          const folderMsg = incomingFolders.length ? ` y ${incomingFolders.length} carpetas` : '';
          toast(`Importados ${normalized.length} libros${folderMsg} desde JSON`);
        } catch {
          toast('El archivo JSON no es válido');
        }
      } else {
        const rows = parseCsvRows(content);
        if (rows.length < 2) return toast('CSV vacío o inválido');
        const headers = rows[0].map((h) => h.trim().toLowerCase());
        const findCol = (...names) => headers.findIndex((h) => names.some((n) => h.includes(n)));

        const iTitle = findCol('title', 'título', 'titulo');
        const iAuthor = findCol('author', 'autor');
        const iPages = findCol('number of pages', 'páginas', 'paginas', 'pages');
        const iRating = findCol('my rating', 'valoración', 'valoracion', 'rating');
        const iIsbn = findCol('isbn13', 'isbn');
        const iDateRead = findCol('date read', 'fin', 'fecha');
        const iShelf = findCol('exclusive shelf', 'estado', 'status');

        if (iTitle === -1) return toast('No se encontró columna de Título en el CSV');

        let count = 0;
        for (let r = 1; r < rows.length; r++) {
          const cols = rows[r];
          const title = (cols[iTitle] || '').trim();
          if (!title) continue;

          const shelfRaw = (cols[iShelf] || '').toLowerCase();
          let status = 'read';
          if (shelfRaw.includes('currently') || shelfRaw.includes('leyendo')) status = 'reading';
          else if (shelfRaw.includes('to-read') || shelfRaw.includes('por leer')) status = 'to-read';
          else if (shelfRaw.includes('abandon')) status = 'abandoned';

          const isbnClean = (cols[iIsbn] || '').replace(/[="]/g, '').trim();
          const dateClean = (cols[iDateRead] || '').replace(/\//g, '-').slice(0, 10);

          state.books.unshift(normalizeBookData({
            title,
            author: (cols[iAuthor] || 'Autor desconocido').trim(),
            totalPages: parseInt(cols[iPages], 10) || 0,
            rating: parseInt(cols[iRating], 10) || 0,
            isbn: isbnClean,
            finishDate: /^\d{4}-\d{2}-\d{2}$/.test(dateClean) ? dateClean : '',
            status,
            coverUrl: isbnClean ? `https://covers.openlibrary.org/b/isbn/${isbnClean}-M.jpg` : ''
          }));
          count++;
        }
        saveState();
        renderAll();
        toast(`Importados ${count} libros desde CSV`);
      }
    };
    reader.readAsText(file);
  }

  // ========================================================================
  // ISBN Barcode Scanner (Camera + BarcodeDetector)
  // ========================================================================

  async function openScanner() {
    if (!('BarcodeDetector' in window)) {
      toast('Tu navegador no soporta escáner nativo; escribe el ISBN en el buscador.');
      $('#quickApiInput').focus();
      return;
    }
    try {
      scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const video = $('#scannerVideo');
      video.srcObject = scannerStream;
      $('#scannerModal').classList.remove('hidden');

      const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8'] });
      const scanLoop = async () => {
        if (!scannerStream) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length > 0) {
            const code = codes[0].rawValue;
            closeScanner();
            $('#quickApiInput').value = code;
            toast(`ISBN detectado: ${code}`);
            const results = await searchBooksApi(code);
            renderQuickResults(results);
            return;
          }
        } catch {}
        requestAnimationFrame(scanLoop);
      };
      requestAnimationFrame(scanLoop);
    } catch {
      toast('No se pudo acceder a la cámara.');
    }
  }

  function closeScanner() {
    if (scannerStream) {
      scannerStream.getTracks().forEach((t) => t.stop());
      scannerStream = null;
    }
    $('#scannerModal').classList.add('hidden');
  }

  // ========================================================================
  // Event Wiring
  // ========================================================================

  function bindEvents() {
    // Navigation
    $$('.nav-item, .mobile-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('.mobile-brand')?.addEventListener('click', () => switchView('dashboard'));

    $$('[data-jump-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentStatusFilter = btn.dataset.jumpStatus;
        $$('.tab-pill[data-status]').forEach((p) => p.classList.toggle('active', p.dataset.status === currentStatusFilter));
        switchView('library');
        renderLibrary();
      });
    });

    // Theme toggles
    $('#themeToggleBtn').addEventListener('click', () => applyTheme(state.theme === 'day' ? 'night' : 'day'));
    $('#mobileThemeBtn').addEventListener('click', () => applyTheme(state.theme === 'day' ? 'night' : 'day'));
    $$('[data-set-theme]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme));
    });

    // Welcome banner
    $('#loadSampleBtn').addEventListener('click', () => {
      state.books = SAMPLE_BOOKS.map((b) => normalizeBookData(b));
      state.welcomeDismissed = true;
      saveState();
      renderAll();
      toast('✨ Biblioteca de ejemplo cargada');
    });
    $('#dismissWelcomeBtn').addEventListener('click', () => {
      state.welcomeDismissed = true;
      saveState();
      renderSidebarAndWelcome();
    });

    // Quick API search
    const quickInput = $('#quickApiInput');
    const clearQuickBtn = $('#clearQuickApiBtn');
    const syncQuickClearBtn = () => {
      clearQuickBtn.classList.toggle('hidden', quickInput.value.length === 0);
    };

    quickInput.addEventListener('input', () => {
      syncQuickClearBtn();
      clearTimeout(quickSearchTimer);
      const val = quickInput.value.trim();
      if (val.length < 2) {
        $('#quickApiResults').classList.add('hidden');
        return;
      }
      $('#quickApiSpinner').classList.remove('hidden');
      quickSearchTimer = setTimeout(async () => {
        const items = await searchBooksApi(val);
        $('#quickApiSpinner').classList.add('hidden');
        if (quickInput.value.trim().length >= 2) {
          renderQuickResults(items);
        }
      }, 360);
    });

    clearQuickBtn.addEventListener('click', () => {
      clearTimeout(quickSearchTimer);
      quickInput.value = '';
      syncQuickClearBtn();
      $('#quickApiSpinner').classList.add('hidden');
      $('#quickApiResults').classList.add('hidden');
      quickInput.focus();
    });

    $('#quickApiResults').addEventListener('click', async (e) => {
      const box = $('#quickApiResults');
      const items = box._items || [];
      const addBtn = e.target.closest('[data-quick-add]');
      const editBtn = e.target.closest('[data-quick-edit]');

      if (addBtn) {
        const item = items[Number(addBtn.dataset.quickAdd)];
        if (item) {
          box.classList.add('hidden');
          quickInput.value = '';
          syncQuickClearBtn();
          const resolved = await resolveSpanishEditionDetails(item);
          addBook({ ...resolved, status: addBtn.dataset.status });
        }
      } else if (editBtn) {
        const item = items[Number(editBtn.dataset.quickEdit)];
        if (item) {
          box.classList.add('hidden');
          quickInput.value = '';
          syncQuickClearBtn();
          const resolved = await resolveSpanishEditionDetails(item);
          openBookModal(resolved, true);
        }
      }
    });

    attachCustomAutocomplete('#bookAuthor', '#ac-bookAuthor', 'author');
    attachCustomAutocomplete('#bookSecondaryGenre', '#ac-bookSecondaryGenre', 'secondaryGenre');
    attachCustomAutocomplete('#bookSeries', '#ac-bookSeries', 'series');

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#quickSearchWrap')) {
        $('#quickApiResults').classList.add('hidden');
      }
    });

    // Delegated book card actions (Edit, +Pages, Finish, Synopsis toggle)
    document.addEventListener('click', (e) => {
      const synToggle = e.target.closest('[data-toggle-synopsis]');
      if (synToggle) {
        e.stopPropagation();
        if (synToggle.closest('#recentReadGrid')) {
          const card = synToggle.closest('[data-edit-id]');
          const book = card && state.books.find((b) => b.id === card.dataset.editId);
          if (book) openBookDetailModal(book);
          return;
        }
        const box = synToggle.closest('.book-synopsis-box');
        const p = box && box.querySelector('.book-synopsis-preview');
        if (p) {
          const isExpanded = p.classList.toggle('expanded');
          synToggle.textContent = isExpanded ? 'Ocultar' : 'Leer más';
        }
        return;
      }
      const adv = e.target.closest('[data-advance-id]');
      if (adv) {
        e.stopPropagation();
        quickAdvancePages(adv.dataset.advanceId, Number(adv.dataset.delta));
        return;
      }
      const fin = e.target.closest('[data-finish-id]');
      if (fin) {
        e.stopPropagation();
        quickFinishBook(fin.dataset.finishId);
        return;
      }
      const edit = e.target.closest('[data-edit-id]');
      if (edit) {
        const book = state.books.find((b) => b.id === edit.dataset.editId);
        if (book) openBookDetailModal(book);
      }
    });

    // Library filters & sort
    $$('.tab-pill[data-status]').forEach((pill) => {
      pill.addEventListener('click', () => {
        currentStatusFilter = pill.dataset.status;
        $$('.tab-pill[data-status]').forEach((p) => p.classList.toggle('active', p === pill));
        renderLibrary();
      });
    });

    function updateKindleFilterButtons() {
      const yesBtn = $('#libraryKindleBtn');
      const noBtn = $('#libraryNoKindleBtn');
      if (yesBtn) {
        yesBtn.classList.toggle('active', currentKindleFilter === 'yes');
        yesBtn.setAttribute('aria-pressed', String(currentKindleFilter === 'yes'));
      }
      if (noBtn) {
        noBtn.classList.toggle('active', currentKindleFilter === 'no');
        noBtn.setAttribute('aria-pressed', String(currentKindleFilter === 'no'));
      }
    }

    $('#libraryKindleBtn')?.addEventListener('click', () => {
      currentKindleFilter = currentKindleFilter === 'yes' ? 'all' : 'yes';
      updateKindleFilterButtons();
      renderLibrary();
    });

    $('#libraryNoKindleBtn')?.addEventListener('click', () => {
      currentKindleFilter = currentKindleFilter === 'no' ? 'all' : 'no';
      updateKindleFilterButtons();
      renderLibrary();
    });

    $('#libraryPaperBtn')?.addEventListener('click', () => {
      currentPaperFilter = !currentPaperFilter;
      const btn = $('#libraryPaperBtn');
      btn.classList.toggle('active', currentPaperFilter);
      btn.setAttribute('aria-pressed', String(currentPaperFilter));
      renderLibrary();
    });

    $('#libraryFilterInput').addEventListener('input', (e) => {
      currentSearchFilter = e.target.value;
      renderLibrary();
    });

    $$('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.libraryViewMode = btn.dataset.viewMode;
        saveState();
        renderLibrary();
      });
    });

    $('#librarySortSelect').addEventListener('change', (e) => {
      currentSort = e.target.value;
      if (currentSort !== 'finishDate') {
        currentFinishYearFilter = 'all';
        currentFinishMonthFilter = 'all';
      }
      state.librarySort = currentSort;
      saveState();
      renderLibrary();
    });

    $('#readingDateFilterBar').addEventListener('click', (e) => {
      const yearBtn = e.target.closest('[data-finish-year]');
      if (yearBtn) {
        currentFinishYearFilter = yearBtn.dataset.finishYear;
        currentFinishMonthFilter = 'all';
        renderLibrary();
        return;
      }
      const monthBtn = e.target.closest('[data-finish-month]');
      if (monthBtn) {
        currentFinishMonthFilter = monthBtn.dataset.finishMonth;
        renderLibrary();
      }
    });

    // Drag & Drop manual ordering & folder assignment in Mi Biblioteca
    const libGrid = $('#libraryGrid');
    libGrid.addEventListener('dragstart', (e) => {
      const canDrag = currentSort === 'manual' || state.folders.length > 0;
      if (!canDrag) return;
      const item = e.target.closest('[data-edit-id]');
      if (!item) return;
      draggedBookId = item.dataset.editId;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedBookId);
    });

    libGrid.addEventListener('dragover', (e) => {
      if (currentSort !== 'manual' || !draggedBookId) return;
      const target = e.target.closest('[data-edit-id]');
      if (!target || target.dataset.editId === draggedBookId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      target.classList.add('drag-over');
    });

    libGrid.addEventListener('dragleave', (e) => {
      const target = e.target.closest('[data-edit-id]');
      if (target) target.classList.remove('drag-over');
    });

    libGrid.addEventListener('drop', (e) => {
      if (currentSort !== 'manual' || !draggedBookId) return;
      e.preventDefault();
      const target = e.target.closest('[data-edit-id]');
      $$('#libraryGrid .drag-over').forEach((el) => el.classList.remove('drag-over'));
      if (!target || target.dataset.editId === draggedBookId) return;

      const fromIdx = state.books.findIndex((b) => b.id === draggedBookId);
      const toIdx = state.books.findIndex((b) => b.id === target.dataset.editId);
      if (fromIdx !== -1 && toIdx !== -1) {
        const [moved] = state.books.splice(fromIdx, 1);
        state.books.splice(toIdx, 0, moved);
        saveState();
        renderLibrary();
        toast('Orden manual guardado');
      }
    });

    libGrid.addEventListener('dragend', () => {
      draggedBookId = null;
      $$('#libraryGrid .dragging, #libraryGrid .drag-over, #folderBar .drag-over').forEach((el) => {
        el.classList.remove('dragging', 'drag-over');
      });
    });

    // Folder Bar events (select, create, edit, drop book onto folder)
    const folderBar = $('#folderBar');
    folderBar.addEventListener('click', (e) => {
      if (e.target.closest('#newFolderBtn')) {
        openFolderModal(null);
        return;
      }
      const editBtn = e.target.closest('[data-edit-folder]');
      if (editBtn) {
        e.stopPropagation();
        const folder = state.folders.find((f) => f.id === editBtn.dataset.editFolder);
        if (folder) openFolderModal(folder);
        return;
      }
      const pill = e.target.closest('[data-folder-id]');
      if (pill) {
        currentFolderFilter = pill.dataset.folderId;
        renderLibrary();
      }
    });

    folderBar.addEventListener('dragstart', (e) => {
      const pill = e.target.closest('.folder-pill[data-folder-id]');
      if (!pill || pill.dataset.folderId === 'all' || pill.dataset.folderId === 'none') return;
      draggedFolderId = pill.dataset.folderId;
      draggedBookId = null;
      pill.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedFolderId);
    });

    folderBar.addEventListener('dragover', (e) => {
      const pill = e.target.closest('.folder-pill[data-folder-id]');
      if (!pill) return;
      if (draggedFolderId) {
        if (pill.dataset.folderId === 'all' || pill.dataset.folderId === 'none' || pill.dataset.folderId === draggedFolderId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        pill.classList.add('drag-over');
        return;
      }
      if (!draggedBookId || pill.dataset.folderId === 'all') return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      pill.classList.add('drag-over');
    });

    folderBar.addEventListener('dragleave', (e) => {
      const pill = e.target.closest('.folder-pill[data-folder-id]');
      if (pill) pill.classList.remove('drag-over');
    });

    folderBar.addEventListener('drop', (e) => {
      const pill = e.target.closest('.folder-pill[data-folder-id]');
      $$('#folderBar .drag-over').forEach((el) => el.classList.remove('drag-over'));
      if (draggedFolderId) {
        if (!pill || pill.dataset.folderId === 'all' || pill.dataset.folderId === 'none' || pill.dataset.folderId === draggedFolderId) return;
        e.preventDefault();
        const fromIdx = state.folders.findIndex((f) => f.id === draggedFolderId);
        const toIdx = state.folders.findIndex((f) => f.id === pill.dataset.folderId);
        if (fromIdx !== -1 && toIdx !== -1) {
          const [moved] = state.folders.splice(fromIdx, 1);
          state.folders.splice(toIdx, 0, moved);
          saveState();
          renderLibrary();
          toast('Orden de carpetas guardado');
        }
        return;
      }
      if (!draggedBookId || !pill || pill.dataset.folderId === 'all') return;
      e.preventDefault();
      const targetFolderId = pill.dataset.folderId === 'none' ? '' : pill.dataset.folderId;
      updateBook(draggedBookId, { folderId: targetFolderId });
      toast(targetFolderId ? `Movido a carpeta «${getFolderName(targetFolderId)}»` : 'Movido a Sin carpeta');
    });

    folderBar.addEventListener('dragend', () => {
      draggedFolderId = null;
      $$('#folderBar .dragging, #folderBar .drag-over').forEach((el) => {
        el.classList.remove('dragging', 'drag-over');
      });
    });

    // Folder Modal events
    $('#closeFolderModalBtn').addEventListener('click', closeFolderModal);
    $('#cancelFolderModalBtn').addEventListener('click', closeFolderModal);

    $('#folderColorPicker').addEventListener('click', (e) => {
      const swatch = e.target.closest('.color-swatch');
      if (swatch) setFolderColorSelection(swatch.dataset.color);
    });
    $('#folderCustomColor').addEventListener('input', (e) => {
      setFolderColorSelection(e.target.value);
    });

    $('#folderParentSelect').addEventListener('change', (e) => {
      const parent = getFolderById(e.target.value);
      if (parent && parent.color) setFolderColorSelection(parent.color);
    });

    $('#folderForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('#folderEditId').value;
      const name = $('#folderNameInput').value.trim();
      const parentId = $('#folderParentSelect').value || '';
      const parentFolder = getFolderById(parentId);
      const selectedColor = $('#folderColorInput').value || '#8B3A2B';
      if (!name) return;

      if (id) {
        const folder = state.folders.find((f) => f.id === id);
        if (folder) {
          const movedToNewParent = parentId && folder.parentId !== parentId;
          const finalColor = (movedToNewParent && parentFolder?.color) ? parentFolder.color : selectedColor;
          folder.name = name;
          folder.parentId = parentId;
          folder.color = finalColor;
          const subtreeIds = getFolderSubtreeIds(id);
          state.folders.forEach((f) => {
            if (subtreeIds.has(f.id)) f.color = finalColor;
          });
        }
        toast(`Carpeta «${name}» actualizada`);
      } else {
        const finalColor = parentFolder?.color || selectedColor;
        const newFolder = { id: uid(), name, parentId, color: finalColor };
        state.folders.push(newFolder);
        currentFolderFilter = newFolder.id;
        toast(parentId ? `Subcarpeta «${name}» creada` : `Carpeta «${name}» creada`);
      }
      saveState();
      closeFolderModal();
      renderLibrary();
    });

    $('#deleteFolderBtn').addEventListener('click', () => {
      const id = $('#folderEditId').value;
      if (!id) return;
      const folder = state.folders.find((f) => f.id === id);
      if (!confirm(`¿Eliminar la carpeta «${folder?.name || ''}»? Los libros no se borrarán, pasarán a "Sin carpeta".`)) return;
      const fallbackParent = folder?.parentId || '';
      state.folders.forEach((f) => { if (f.parentId === id) f.parentId = fallbackParent; });
      state.folders = state.folders.filter((f) => f.id !== id);
      state.books.forEach((b) => { if (b.folderId === id) b.folderId = ''; });
      if (currentFolderFilter === id) currentFolderFilter = 'all';
      saveState();
      closeFolderModal();
      renderLibrary();
      toast('Carpeta eliminada');
    });

    // Rating filter button & menu
    const ratingBtn = $('#libraryRatingBtn');
    const ratingMenu = $('#libraryRatingMenu');

    ratingBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = !ratingMenu.classList.contains('hidden');
      ratingMenu.classList.toggle('hidden', isOpen);
      ratingBtn.setAttribute('aria-expanded', String(!isOpen));
    });

    ratingMenu.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-rating]');
      if (!opt) return;
      currentRatingFilter = opt.dataset.rating;
      $$('#libraryRatingMenu .rating-option').forEach((o) => o.classList.toggle('active', o === opt));

      if (currentRatingFilter === 'all') {
        ratingBtn.textContent = '★ Valoración';
        ratingBtn.classList.remove('active');
      } else if (currentRatingFilter === '0') {
        ratingBtn.textContent = '★ Sin valorar';
        ratingBtn.classList.add('active');
      } else {
        ratingBtn.textContent = `★ ${currentRatingFilter} estrella${currentRatingFilter === '1' ? '' : 's'}`;
        ratingBtn.classList.add('active');
      }

      ratingMenu.classList.add('hidden');
      ratingBtn.setAttribute('aria-expanded', 'false');
      renderLibrary();
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#ratingFilterWrap')) {
        ratingMenu.classList.add('hidden');
        ratingBtn.setAttribute('aria-expanded', 'false');
      }
    });

    // Stats year & tabs
    $('#statsYearSelect').addEventListener('change', (e) => {
      statsYear = Number(e.target.value);
      renderStatsView();
    });

    $$('[data-stats-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentStatsTab = btn.dataset.statsTab;
        renderStatsTab();
      });
    });

    $('#ratingStatsAuthorSelect')?.addEventListener('change', (e) => {
      ratingStatsAuthor = e.target.value;
      renderRatingStatsSection();
    });

    $('#ratingStatsFilterBar')?.addEventListener('click', (e) => {
      const yearBtn = e.target.closest('[data-rating-year]');
      if (yearBtn) {
        ratingStatsYear = yearBtn.dataset.ratingYear;
        ratingStatsMonth = 'all';
        renderRatingStatsSection();
        return;
      }
      const monthBtn = e.target.closest('[data-rating-month]');
      if (monthBtn) {
        ratingStatsMonth = monthBtn.dataset.ratingMonth;
        renderRatingStatsSection();
      }
    });

    // Suggestions view interactions
    $('#suggestionsGenreBar')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sug-genre]');
      if (!btn) return;
      currentSuggestionGenre = btn.dataset.sugGenre;
      renderSuggestionsView(true);
    });

    $('#moreSuggestionsBtn')?.addEventListener('click', () => loadMoreSuggestions(true));
    $('#moreSuggestionsBottomBtn')?.addEventListener('click', () => loadMoreSuggestions(true));

    $('#suggestionsGrid')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-suggestion-idx]');
      if (!card) return;
      const item = currentSuggestionsList[Number(card.dataset.suggestionIdx)];
      if (item) openSuggestionDetailModal(item);
    });

    $('#closeSuggestionDetailBtn')?.addEventListener('click', closeSuggestionDetailModal);
    $('#suggestionDetailModal')?.addEventListener('click', (e) => {
      if (e.target === $('#suggestionDetailModal')) closeSuggestionDetailModal();
    });

    // Book Modal
    $('#openAddModalBtn').addEventListener('click', () => openBookModal(null, true));
    $('#closeBookModalBtn').addEventListener('click', closeBookModal);
    $('#cancelBookModalBtn').addEventListener('click', closeBookModal);
    $('#closeDetailModalBtn').addEventListener('click', closeBookDetailModal);
    $('#bookDetailModal').addEventListener('click', (e) => {
      if (e.target === $('#bookDetailModal')) closeBookDetailModal();
    });
    $('#detailEditBtn').addEventListener('click', () => {
      const book = state.books.find((b) => b.id === currentDetailBookId);
      closeBookDetailModal();
      if (book) openBookModal(book, false);
    });
    [
      ['#clearAddedDateBtn', '#bookAddedDate'],
      ['#clearStartDateBtn', '#bookStartDate'],
      ['#clearFinishDateBtn', '#bookFinishDate']
    ].forEach(([btnSel, inputSel]) => {
      $(btnSel).addEventListener('click', () => {
        $(inputSel).value = '';
        if (activeDatePickerInput === $(inputSel)) closeBookDatePicker();
      });
    });

    ['#bookStartDate', '#bookFinishDate', '#bookAddedDate'].forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openBookDatePicker(el);
      });
      el.addEventListener('focus', () => openBookDatePicker(el));
    });

    $('#bookDatePickerPopover')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const navBtn = e.target.closest('[data-cal-nav]');
      if (navBtn) {
        const delta = Number(navBtn.dataset.calNav);
        calViewMonth += delta;
        if (calViewMonth < 0) { calViewMonth = 11; calViewYear -= 1; }
        else if (calViewMonth > 11) { calViewMonth = 0; calViewYear += 1; }
        renderBookDatePicker();
        return;
      }
      const dayBtn = e.target.closest('[data-cal-iso]');
      if (dayBtn && activeDatePickerInput) {
        activeDatePickerInput.value = formatDateES(dayBtn.dataset.calIso);
        closeBookDatePicker();
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#bookDatePickerPopover') && !e.target.closest('.date-picker-input')) {
        closeBookDatePicker();
      }
    });

    $('#starPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-star]');
      if (!btn) return;
      const val = Number(btn.dataset.star);
      const current = parseRatingValue($('#bookRating').value);
      setStarPicker(val === current ? 0 : val);
    });

    $('#bookRatingInput').addEventListener('input', (e) => {
      setStarPicker(e.target.value, false);
    });

    // Auto-fill inside modal
    $('#modalAutoFillBtn').addEventListener('click', async () => {
      const q = $('#modalAutoSearch').value.trim() || $('#bookIsbn').value.trim() || $('#bookTitle').value.trim();
      if (!q) return toast('Escribe un título o ISBN para autocompletar');
      toast('Buscando datos del libro...');
      const results = await searchBooksApi(q);
      if (!results.length) return toast('No se encontraron coincidencias');
      const r = await resolveSpanishEditionDetails(results[0]);
      const pages = r.totalPages || 0;

      $('#bookTitle').value = r.title || $('#bookTitle').value;
      $('#bookAuthor').value = r.author || $('#bookAuthor').value;
      $('#bookTotalPages').value = pages || '';
      if (r.isbn) $('#bookIsbn').value = r.isbn;
      if (r.genre) $('#bookGenre').value = r.genre;
      if (r.coverUrl) $('#bookCoverUrl').value = r.coverUrl;
      if (r.synopsis) $('#bookSynopsis').value = r.synopsis;
      updateModalCoverPreview(r.coverUrl, r.title, r.author);
      toast(pages ? '✨ Datos autocompletados' : '✨ Datos autocompletados (páginas no disponibles en el catálogo)');
    });

    const getModalLookupQuery = () => (
      [$('#bookTitle').value.trim(), $('#bookAuthor').value.trim()].filter(Boolean).join(' ') ||
      $('#modalAutoSearch').value.trim() ||
      $('#bookIsbn').value.trim()
    );

    $('#openCasaLibroBtn').addEventListener('click', () => {
      const q = getModalLookupQuery();
      if (!q) return toast('Escribe un título o ISBN para buscar en Casa del Libro');
      window.open(`https://www.casadellibro.com/?query=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
    });

    $('#openAmazonBtn').addEventListener('click', () => {
      const q = getModalLookupQuery();
      if (!q) return toast('Escribe un título o ISBN para buscar en Amazon.es');
      window.open(`https://www.amazon.es/s?k=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
    });

    $('#bookCoverUrl').addEventListener('input', () => {
      updateModalCoverPreview($('#bookCoverUrl').value, $('#bookTitle').value, $('#bookAuthor').value);
    });

    // Auto-sync status/dates inside modal
    $('#bookStatus').addEventListener('change', (e) => {
      const st = e.target.value;
      const todayFormatted = formatDateES(todayISO());
      if (st === 'to-read') {
        $('#bookStartDate').value = '';
        $('#bookFinishDate').value = '';
      } else if (st === 'reading') {
        $('#bookStartDate').value = todayFormatted;
      } else if (st === 'read') {
        $('#bookFinishDate').value = todayFormatted;
        if ($('#bookTotalPages').value) $('#bookCurrentPage').value = $('#bookTotalPages').value;
      } else if (st === 'abandoned') {
        $('#bookFinishDate').value = todayFormatted;
      }
    });

    $('#bookForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('#bookId').value;
      const payload = {
        title: $('#bookTitle').value,
        author: $('#bookAuthor').value,
        status: $('#bookStatus').value,
        genre: $('#bookGenre').value,
        secondaryGenre: $('#bookSecondaryGenre').value,
        series: $('#bookSeries').value,
        seriesNumber: $('#bookSeriesNumber').value,
        folderId: $('#bookFolder').value,
        totalPages: $('#bookTotalPages').value,
        currentPage: $('#bookCurrentPage').value,
        isbn: $('#bookIsbn').value,
        addedDate: parseDateInputToISO($('#bookAddedDate').value),
        startDate: parseDateInputToISO($('#bookStartDate').value),
        finishDate: parseDateInputToISO($('#bookFinishDate').value),
        rating: $('#bookRating').value,
        reread: $('#bookReread').checked,
        kindleDownloaded: $('#bookKindleDownloaded').checked,
        paperBook: $('#bookPaper').checked,
        coverUrl: $('#bookCoverUrl').value,
        synopsis: $('#bookSynopsis').value,
        notes: $('#bookNotes').value
      };

      if (id) {
        updateBook(id, payload);
        toast(`«${payload.title}» actualizado`);
      } else {
        addBook(payload);
      }
      closeBookModal();
    });

    $('#deleteBookBtn').addEventListener('click', () => {
      const id = $('#bookId').value;
      if (id && confirm('¿Seguro que quieres eliminar este libro de tu biblioteca?')) {
        deleteBook(id);
        closeBookModal();
      }
    });

    // Scanner
    $('#scanIsbnBtn').addEventListener('click', openScanner);
    $('#closeScannerBtn').addEventListener('click', closeScanner);

    // Settings
    $('#saveGoalBtn').addEventListener('click', () => {
      const val = parseInt($('#goalInput').value, 10);
      if (val > 0 && val <= 365) {
        state.goal = val;
        saveState();
        renderAll();
        toast(`Meta anual actualizada a ${val} libros`);
      }
    });

    $('#exportJsonBtn').addEventListener('click', exportJSON);
    $('#exportCsvBtn').addEventListener('click', exportCSV);
    $('#triggerImportBtn').addEventListener('click', () => $('#importFileInput').click());
    $('#importFileInput').addEventListener('change', (e) => {
      if (e.target.files[0]) handleImportFile(e.target.files[0]);
      e.target.value = '';
    });

    $('#clearAllBtn').addEventListener('click', () => {
      if (confirm('¿Borrar toda tu biblioteca? Esta acción no se puede deshacer.')) {
        state.books = [];
        saveState();
        renderAll();
        toast('Biblioteca vaciada');
      }
    });

    // Cloud Sync settings buttons
    $('#saveSyncConfigBtn').addEventListener('click', async () => {
      const pin = $('#syncPinInput').value.trim();
      const dbUrl = $('#syncDbUrlInput').value.trim().replace(/\/+$/, '');
      const secret = $('#syncSecretInput').value.trim();

      if (dbUrl && !/^https:\/\/[a-z0-9-]+\..+firebaseio\.com$|^https:\/\/[a-z0-9-]+\..+firebasedatabase\.app$/i.test(dbUrl)) {
        return toast('Introduce una URL válida de Firebase Realtime Database');
      }
      if (dbUrl && pin.replace(/[^a-zA-Z0-9_-]/g, '_').length < 4) {
        return toast('El PIN debe tener al menos 4 caracteres');
      }

      localStorage.setItem(SYNC_PIN_KEY, pin);
      localStorage.setItem(SYNC_DB_KEY, dbUrl);
      localStorage.setItem(SYNC_SECRET_KEY, secret);

      const cfg = getSyncConfig();
      if (!cfg.isReady) {
        setSyncStatusText('☁️ Solo local');
        return toast('Sincronización en la nube desactivada');
      }

      toast('Conectando con Firebase...');
      const pulled = await autoFetchFromCloud(false);
      if (pulled) {
        toast('☁️ Biblioteca descargada de la nube');
      } else {
        const pushed = await autoPushToCloud();
        toast(pushed ? '☁️ Conectado y sincronizado en la nube' : 'No se pudo conectar con Firebase');
      }
    });

    $('#pushCloudNowBtn').addEventListener('click', async () => {
      if (!getSyncConfig().isReady) return toast('Configura primero el PIN y la URL de Firebase');
      const ok = await autoPushToCloud();
      toast(ok ? '⬆️ Biblioteca subida a la nube' : 'Error al subir a la nube');
    });

    $('#pullCloudNowBtn').addEventListener('click', async () => {
      if (!getSyncConfig().isReady) return toast('Configura primero el PIN y la URL de Firebase');
      const ok = await autoFetchFromCloud(true);
      toast(ok ? '⬇️ Biblioteca actualizada desde la nube' : 'No hay datos remotos o error al descargar');
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeBookDatePicker();
        closeBookModal();
        closeBookDetailModal();
        closeSuggestionDetailModal();
        closeFolderModal();
        closeScanner();
        $('#quickApiResults').classList.add('hidden');
      }
      const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (inInput) return;
      if (e.key === '/') {
        e.preventDefault();
        switchView('library');
        $('#libraryFilterInput').focus();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openBookModal(null, true);
      }
    });

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('#installPwaBtn').classList.remove('hidden');
    });

    $('#installPwaBtn').addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      $('#installPwaBtn').classList.add('hidden');
    });
  }

  // ========================================================================
  // Init
  // ========================================================================

  function init() {
    loadState();
    applyTheme(state.theme, true);
    bindEvents();
    syncInputsFromStorage();
    renderAll();

    if (getSyncConfig().isReady) {
      autoFetchFromCloud(false);
    }

    window.addEventListener('focus', () => {
      if (getSyncConfig().isReady) autoFetchFromCloud(false);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && getSyncConfig().isReady) {
        autoFetchFromCloud(false);
      }
    });
    setInterval(() => {
      if (document.visibilityState === 'visible' && getSyncConfig().isReady) {
        autoFetchFromCloud(false);
      }
    }, 25000);

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  init();
})();
