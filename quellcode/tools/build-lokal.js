// Erzeugt „Plantafel.html“ (zentrale Variante ohne Server): EINE Datei mit HTML, CSS und JavaScript.
// Sie wird auf das zentrale Laufwerk gelegt; die Daten (plantafel.json) entstehen im selben Ordner.
// Aufruf:  node tools/build-lokal.js [Zieldatei]
'use strict';
const fs = require('fs'), path = require('path');
const pub = path.join(__dirname, '..', 'public');
const out = process.argv[2] || path.join(__dirname, '..', 'Plantafel.html');
const read = f => fs.readFileSync(path.join(pub, f), 'utf8');
const css = read('style.css'), app = read('app.js'), lokal = read('lokal.js');
for (const [n, s] of [['style.css', css], ['app.js', app], ['lokal.js', lokal]])
  if (/<\/(script|style)/i.test(s)) throw new Error(n + ' enthält ein schließendes </script>/<style>-Tag');
let html = read('index.html');
const swap = (from, to) => { if (!html.includes(from)) throw new Error('Nicht gefunden: ' + from); html = html.replace(from, () => to); };
swap('<title>Projekt-Plantafel</title>', '<title>Projekt-Plantafel</title>\n<!-- Zentrale Variante ohne Server: Daten in plantafel.json im selben Ordner. Erzeugt aus public/ mit tools/build-lokal.js -->');
swap('<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`);
swap('<script src="app.js"></script>', `<script>window.PLANTAFEL_LOKAL = true;</script>\n<script>\n${lokal}\n</script>\n<script>\n${app}\n</script>`);
fs.writeFileSync(out, html);
console.log('Erzeugt:', out, '(' + Math.round(html.length / 1024) + ' KB)');
