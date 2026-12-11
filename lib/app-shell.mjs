export function appShell(accountKey, owner) {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>Langkah — Ruang tumbuhmu</title>
  <link rel="stylesheet" href="/assets/langkah.css">
  <script type="module" src="/assets/langkah.js"></script>
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta name="theme-color" content="#f6f7f2" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#143628" media="(prefers-color-scheme: dark)">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Langkah">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
</head>
<body data-account="${accountKey}" data-owner="${owner}"><div id="root"></div></body>
</html>`;
}
