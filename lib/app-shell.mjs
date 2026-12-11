export function appShell(accountKey, owner) {
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Langkah — Ruang tumbuhmu</title><link rel="stylesheet" href="/style.css"><script defer src="/app.js"></script></head>
<body data-account="${accountKey}" data-owner="${owner}"><aside><div class="brand"><span>↗</span> Langkah</div><nav aria-label="Menu"></nav><div class="sidefoot">${owner ? '<p><a href="/akses">Kelola akses</a></p>' : ''}<form action="/api/access?action=logout" method="post"><button class="quiet">Keluar</button></form><button id="theme" class="quiet">◐ Mode tampilan</button></div></aside>
<main><header><span id="today"></span><button id="backup" class="quiet">Cadangan data</button></header><div id="view"></div></main>
<dialog id="modal"><form id="editor"><h2 id="dialog-title"></h2><div id="fields"></div><div class="actions"><button type="button" id="cancel" class="quiet">Tutup</button><button id="save">Simpan</button></div></form></dialog><p id="notice" role="status"></p></body></html>`;
}
