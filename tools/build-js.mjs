// Baut app.js aus den Quelldateien in src/ (in Namensreihenfolge aneinandergehängt) und verkleinert es mit esbuild.
// Ein einziges Skript wie früher inline in index.html: Funktionsdeklarationen gelten dateiübergreifend, die Reihenfolge bleibt gleich.
// esbuild „transform“ (kein Bundling, kein Modul): Namen auf oberster Ebene bleiben erhalten (Umhüllen per Neuzuweisung klappt weiter),
// nur lokale Namen, Leerraum und Kommentare werden gekürzt. app.js.map zeigt auf die zusammengehängte Quelle (Marken „───── src/…“).
// Ohne Verkleinern (z. B. zum Fehlersuchen): ENYAQ_NOMIN=1 npm run js
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
const files = readdirSync('src').filter(f => f.endsWith('.js')).sort();
let src = '';
for (const f of files) src += `\n// ───── src/${f} ─────\n` + readFileSync('src/' + f, 'utf8');
const head = '// GENERIERT aus src/*.js – nicht direkt bearbeiten, sondern src/ ändern und `npm run js` ausführen.\n';
if (process.env.ENYAQ_NOMIN) {
  writeFileSync('app.js', head + src);
  console.log('app.js (unverkleinert) aus ' + files.length + ' Dateien, ' + (src.length / 1024).toFixed(0) + ' KB');
} else {
  const r = transformSync(src, { loader: 'js', minify: true, target: 'es2020', legalComments: 'none', sourcemap: 'external', sourcefile: 'app-quelle.js', sourcesContent: true, charset: 'utf8' });
  writeFileSync('app.js', head + r.code + '//# sourceMappingURL=app.js.map\n');
  writeFileSync('app.js.map', r.map);
  console.log('app.js aus ' + files.length + ' Dateien: ' + (src.length / 1024).toFixed(0) + ' KB → ' + (r.code.length / 1024).toFixed(0) + ' KB');
}
