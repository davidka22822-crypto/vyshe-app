// ВЫШЕ ICON PACK — единая SVG-библиотека.
// Сетка 24×24, stroke 1.9, stroke-linecap/linejoin: round.
// Элементы с class="a" — акцентные: в активном состоянии подсвечиваются оранжевым (--ic-accent).

const P = {
  // навигация и разделы
  home: '<path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.8 9.8v9.7h12.4V9.8"/><path class="a" d="M10 19.5v-5h4v5"/>',
  program: '<rect x="4" y="5" width="16" height="15" rx="3.5"/><path d="M8 3v4M16 3v4"/><path class="a" d="m9 13.4 2.2 2.2 4-4.3"/>',
  diary: '<path d="M12 6.6C10.4 5.4 8.2 4.9 4 5.1v13.2c4.2-.2 6.4.3 8 1.6 1.6-1.3 3.8-1.8 8-1.6V5.1c-4.2-.2-6.4.3-8 1.5Z"/><path class="a" d="M12 6.6v13.3"/>',
  stats: '<rect x="4" y="13" width="4" height="7" rx="1.2"/><rect class="a" x="10" y="9" width="4" height="11" rx="1.2"/><rect x="16" y="4" width="4" height="16" rx="1.2"/>',
  profile: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20.2c0-3.7 3-6.2 7-6.2s7 2.5 7 6.2Z"/>',
  // направления
  mind: '<path d="M9.6 4.4a3 3 0 0 0-3.1 3 3.1 3.1 0 0 0-2 2.9 3 3 0 0 0 1 2.3 3.1 3.1 0 0 0 1.2 4.5 2.9 2.9 0 0 0 2.9 2.4H12V4.8c-.6-.3-1.5-.5-2.4-.4Z"/><path d="M14.4 4.4a3 3 0 0 1 3.1 3 3.1 3.1 0 0 1 2 2.9 3 3 0 0 1-1 2.3 3.1 3.1 0 0 1-1.2 4.5 2.9 2.9 0 0 1-2.9 2.4H12V4.8c.6-.3 1.5-.5 2.4-.4Z"/><path class="a" d="M9 9.6c1 0 2 .5 3 1.6M15 9.6c-1 0-2 .5-3 1.6M9 14.4c1 0 2-.3 3-1"/>',
  discipline: '<path d="M6.6 7v10M17.4 7v10M3.6 9.6v4.8M20.4 9.6v4.8"/><path class="a" d="M6.6 12h10.8"/>',
  finance: '<path d="M6 5.2h9.6M4 8.3c0-1.7 1.1-3.1 2.8-3.1"/><path d="M4 8.3v8.9a2.5 2.5 0 0 0 2.5 2.5h11a1.5 1.5 0 0 0 1.5-1.5V9.8a1.5 1.5 0 0 0-1.5-1.5H4"/><circle class="a" cx="15.6" cy="14.1" r="1.1"/>',
  learn: '<path d="m2.6 9.6 9.4-4.7 9.4 4.7-9.4 4.7z"/><path d="M6.6 11.7v4c0 1.5 2.4 3 5.4 3s5.4-1.5 5.4-3v-4"/><path class="a" d="M21.4 9.6v5"/>',
  goal: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.6"/><path class="a" d="m12 12 7.6-7.6M16.6 4.2h3.2v3.2"/>',
  bolt: '<path class="a" d="M13.2 2.8 5.4 13.4h5.8l-.8 7.8 7.9-10.8h-5.9z"/>',
  trophy: '<path d="M8 4h8v5.2a4 4 0 0 1-8 0Z"/><path d="M8 6H5v1.6a3 3 0 0 0 3 3M16 6h3v1.6a3 3 0 0 1-3 3"/><path class="a" d="M12 13.2V17M8.6 20h6.8M9.8 17h4.4"/>',
  settings: '<circle cx="12" cy="12" r="3.1"/><path class="a" d="M10.3 3.4h3.4l.5 2.2 1.6.9 2.1-.7 1.7 2.9-1.6 1.5v1.8l1.6 1.5-1.7 2.9-2.1-.7-1.6.9-.5 2.2h-3.4l-.5-2.2-1.6-.9-2.1.7-1.7-2.9 1.6-1.5v-1.8L4.4 8.1l1.7-2.9 2.1.7 1.6-.9z"/>',
  bell: '<path d="M6 16.4V11a6 6 0 0 1 12 0v5.4l1.6 2.1H4.4z"/><path d="M10 20.8a2.1 2.1 0 0 0 4 0"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3.5"/><path d="M8 3v4M16 3v4M4 10.2h16"/><path class="a" d="M8.2 14.2h.1M12 14.2h.1M15.8 14.2h.1M8.2 17.2h.1M12 17.2h.1"/>',
  timer: '<circle cx="12" cy="13.2" r="7.6"/><path d="M9.8 2.8h4.4"/><path class="a" d="M12 8.6v4.8l3 1.8"/>',
  progress: '<circle cx="12" cy="12" r="8.4" opacity=".35"/><path class="a" d="M12 3.6a8.4 8.4 0 0 1 8.4 8.4"/>',
  bookmark: '<path class="a" d="M7 4h10v16.2l-5-3.7-5 3.7z"/>',
  info: '<circle cx="12" cy="12" r="8.6"/><path class="a" d="M12 11v5.4M12 7.8h.01"/>',
  help: '<circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7"/><path class="a" d="M12 16.9h.01"/>',
  share: '<circle cx="6.6" cy="12" r="2.5"/><circle cx="17.4" cy="6.4" r="2.5"/><circle cx="17.4" cy="17.6" r="2.5"/><path class="a" d="m8.8 10.8 6.4-3.2M8.8 13.2l6.4 3.2"/>',
  search: '<circle cx="11" cy="11" r="6.6"/><path class="a" d="m16 16 4.6 4.6"/>',
  check: '<path class="a" d="m5 12.6 4.6 4.6L19 7.4"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.8"/><path class="a" d="m8.2 12.4 2.7 2.7 5-5.6"/>',
  back: '<path d="m14.6 5.4-6.6 6.6 6.6 6.6"/>',
  forward: '<path d="m9.4 5.4 6.6 6.6-6.6 6.6"/>',
  arrowRight: '<path d="M4.5 12h15"/><path class="a" d="m13.5 6 6 6-6 6"/>',
  arrowUp: '<path d="M12 19.5v-15"/><path class="a" d="m6 10.5 6-6 6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  flame: '<path class="a" d="M12 3c1 3.6 5.6 5.6 5.6 10.4a5.6 5.6 0 0 1-11.2 0c0-2.1.9-3.5 2.1-4.7.3 1.5 1 2.4 2 2.6C10 8.4 11 5.6 12 3Z"/>',
  star: '<path class="a" d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  play: '<path class="a" d="M8 5.4v13.2L19 12z"/>',
  pause: '<rect x="6.4" y="5" width="3.8" height="14" rx="1.2"/><rect x="13.8" y="5" width="3.8" height="14" rx="1.2"/>',
  download: '<path d="M12 4v11"/><path class="a" d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  upload: '<path d="M12 15.5V4.5"/><path class="a" d="m7.5 9 4.5-4.5L16.5 9"/><path d="M5 19.5h14"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.6"/><path class="a" d="M15.5 5.6V5.4a1.9 1.9 0 0 0-1.9-1.9H6.4a1.9 1.9 0 0 0-1.9 1.9v7.2a1.9 1.9 0 0 0 1.9 1.9h.2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-.9.9"/><path class="a" d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l.9-.9"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.8"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/><path class="a" d="M12 14.6v2"/>',
  mail: '<rect x="3.6" y="5.4" width="16.8" height="13.2" rx="3.2"/><path class="a" d="m4.4 8 7.6 5.6L19.6 8"/>',
  logout: '<path d="M10 4.5H7a2.5 2.5 0 0 0-2.5 2.5v10A2.5 2.5 0 0 0 7 19.5h3"/><path class="a" d="M14 8.2 18 12l-4 3.8M18 12H9.5"/>',
  edit: '<path d="M4.5 19.5h3.2L19 8.2a2.3 2.3 0 0 0-3.2-3.2L4.5 16.3z"/><path class="a" d="m14 6.8 3.2 3.2"/>',
  trash: '<path d="M5 7h14M10 7V4.8h4V7M7 7l.8 12.2h8.4L17 7"/><path class="a" d="M10.2 11v5M13.8 11v5"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 0 1-13.2 4.9M4.5 12a7.5 7.5 0 0 1 13.2-4.9"/><path class="a" d="M18.2 3.6v3.8h-3.8M5.8 20.4v-3.8h3.8"/>',
  offline: '<path d="M3.5 9.4a13 13 0 0 1 17 0M6.6 12.8a8.6 8.6 0 0 1 10.8 0M9.6 16a4.2 4.2 0 0 1 4.8 0"/><path class="a" d="m4 4 16 16"/>',
  shield: '<path d="M12 3.4 5 6v5.6c0 4.3 2.8 7.4 7 9 4.2-1.6 7-4.7 7-9V6z"/><path class="a" d="m9 12.2 2.1 2.1 3.9-4.2"/>',
  users: '<circle cx="9.2" cy="8.4" r="3.2"/><path d="M3.4 19.6c0-3.3 2.6-5.4 5.8-5.4s5.8 2.1 5.8 5.4z"/><path class="a" d="M15.8 5.4a3 3 0 0 1 0 5.9M17.6 14.6c2 .6 3.4 2.2 3.4 5"/>',
  key: '<circle cx="8.4" cy="14.6" r="3.9"/><path class="a" d="m11.2 11.8 8.2-8.2M16.6 6.4l2.6 2.6M14 9l2 2"/>',
  ticket: '<path d="M4 8.2A2.2 2.2 0 0 1 6.2 6h11.6A2.2 2.2 0 0 1 20 8.2v1.5a2.4 2.4 0 0 0 0 4.6v1.5a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 15.8v-1.5a2.4 2.4 0 0 0 0-4.6z"/><path class="a" d="M14.5 6.4v11.2" stroke-dasharray="1.6 2.2"/>',
  note: '<rect x="5" y="3.6" width="14" height="16.8" rx="3"/><path class="a" d="M8.6 8.6h6.8M8.6 12h6.8M8.6 15.4h3.6"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path class="a" d="M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M18.4 5.6l-1.3 1.3M6.9 17.1l-1.3 1.3"/>',
  moon: '<path class="a" d="M19.6 14.6A8 8 0 0 1 9.4 4.4a8 8 0 1 0 10.2 10.2Z"/>',
  phone: '<rect x="7" y="2.8" width="10" height="18.4" rx="2.8"/><path class="a" d="M11 18.2h2"/>',
  heart: '<path class="a" d="M12 20s-7.4-4.4-7.4-10a4.2 4.2 0 0 1 7.4-2.7A4.2 4.2 0 0 1 19.4 10c0 5.6-7.4 10-7.4 10Z"/>',
  flag: '<path d="M6 21V4.2"/><path class="a" d="M6 5h11.6l-2.2 3.8 2.2 3.8H6"/>',
  eye: '<path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12z"/><circle class="a" cx="12" cy="12" r="2.9"/>',
};

export const ICON_NAMES = Object.keys(P);

/** SVG-строка иконки. opts: size, cls, active (оранжевый акцент), title */
export function icon(name, opts = {}) {
  const body = P[name];
  if (!body) throw new Error('Нет иконки: ' + name);
  const size = opts.size || 24;
  const cls = 'ic' + (opts.active ? ' is-active' : '') + (opts.cls ? ' ' + opts.cls : '');
  const label = opts.title ? ` role="img" aria-label="${opts.title}"` : ' aria-hidden="true"';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"${label}>${body}</svg>`;
}

/** Плитка в стиле ICON PACK: тёмная скруглённая подложка + белый символ */
export function tile(name, opts = {}) {
  return `<span class="ic-tile${opts.active ? ' is-active' : ''}${opts.cls ? ' ' + opts.cls : ''}" style="--s:${opts.size || 44}px">${icon(name, { size: Math.round((opts.size || 44) * 0.5), active: opts.active })}</span>`;
}

/** Логотип ВЫШЕ: оранжевая стрелка в тёмной плитке */
export function logoMark(size = 40) {
  return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg-t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2a2a"/><stop offset="1" stop-color="#111"/></linearGradient><linearGradient id="lg-a" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#F47721" stop-opacity="0"/><stop offset=".45" stop-color="#F47721"/><stop offset="1" stop-color="#F47721"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#lg-t)" stroke="#fff" stroke-opacity=".08"/><path d="M19 49 40.5 27.5 M26 22.5h19v19" fill="none" stroke="url(#lg-a)" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
