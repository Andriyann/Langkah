export function appShell(accountKey, owner) {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Langkah — Ruang tumbuhmu</title>
  <link rel="stylesheet" href="/assets/langkah.css">
  <script type="module" src="/assets/langkah.js"></script>
</head>
<body data-account="${accountKey}" data-owner="${owner}"><div id="root"></div></body>
</html>`;
}
