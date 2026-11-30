const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch {
  ({ chromium } = require(process.env.EVIDENCE_PLAYWRIGHT_MODULE || path.join(os.homedir(),
    '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')));
}

// Use a built site or the extracted deployment ZIP. Only real public files are served.
const site = path.resolve(process.argv[2] || '.build/page4');
const pages = fs.readdirSync(site).filter(name => name.endsWith('.html'));
const types = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.ttf': 'font/ttf' };

function serve(mode) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let name = url.pathname.slice(1);
    if (mode !== 'html' && pages.includes(name)) {
      const slug = name.slice(0, -5);
      const dest = slug === 'index' ? '/' : '/' + slug + (mode === 'slash' ? '/' : '');
      res.writeHead(302, { Location: dest + url.search }).end();
      return;
    }
    if (!name) name = 'index.html';
    else if (!path.extname(name)) name = name.replace(/\/$/, '') + '.html';
    const file = path.resolve(site, name);
    if (!file.startsWith(site + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
}

async function exercise(browser, mode) {
  const server = serve(mode);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const context = await browser.newContext({ viewport: { width: mode === 'clean' ? 390 : 1366, height: 900 } });
  const p = await context.newPage();
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on('pageerror', error => errors.push(error.message));
  p.on('response', response => {
    if (response.status() >= 400 && response.url() !== base + 'api/health') errors.push(response.url());
  });
  const button = name => p.getByRole('button', { name, exact: true });
  const go = file => p.goto(base + file);
  async function pick(label, file, keyboard = false) {
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'),
      keyboard ? button(label).press('Enter') : button(label).click()]);
    await chooser.setFiles(file);
  }
  async function complete(label) {
    await button(label).click();
    await p.locator('.completion-intro[data-state=success]').waitFor();
    const id = new URL(p.url()).searchParams.get('id');
    assert.match(id, /^LOCAL-/);
    return id;
  }
  try {
    await go('');
    await p.getByRole('link', { name: '기능 소개', exact: true }).click();
    assert.equal(new URL(p.url()).hash, '#features');
    if (mode === 'clean') {
      await p.getByRole('link', { name: '로그인 없이 시연하기' }).click();
    } else {
      const [terms] = await Promise.all([p.waitForEvent('popup'), p.getByRole('link', { name: '개인정보처리방침' }).click()]);
      await terms.locator('#term-privacy:visible').waitFor();
      await Promise.all([terms.waitForEvent('close'), terms.locator('.auth-close').click()]);
      await p.locator('.landing-login').click();
      await p.locator('[data-demo-entry]').click();
    }
    await p.locator('.service-home-grid').waitFor();
    assert.equal(await p.evaluate(() => sessionStorage.getItem('evidence-demo-mode')), '1');
    await p.locator('.service-home-card').filter({ hasText: '증거 등록' }).click();
    await p.locator('a[href="evidence_file.html"]').click();
    const document = { name: '접수기록.txt', mimeType: 'text/plain', buffer: Buffer.from('실제 원본 바이트') };
    await pick('파일 선택', document, true);
    await pick('다른 파일 선택', document);
    await button('삭제').click();
    await p.locator('[data-upload-empty]').waitFor();
    await p.locator('[data-registration-drop]').evaluate(zone => {
      const files = new DataTransfer();
      files.items.add(new File(['실제 원본 바이트'], '접수기록.txt', { type: 'text/plain' }));
      zone.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: files }));
    });
    const hash = createHash('sha256').update(document.buffer).digest('hex');
    await p.locator('[data-upload-meta="hash"]').filter({ hasText: hash }).waitFor();
    const id = await complete('증거 등록');
    await p.locator('[data-completion-detail]').click();
    const dialog = p.getByRole('dialog');
    await dialog.filter({ hasText: hash }).waitFor();
    const [original] = await Promise.all([p.waitForEvent('download'), button('파일 다운로드').click()]);
    assert.deepEqual(fs.readFileSync(await original.path()), document.buffer);
    await button('닫기').click();
    const row = p.locator('[data-evidence-list-row="' + id + '"]');
    await p.getByLabel('새 폴더 이름').fill('사건 자료');
    await button('폴더 만들기').click();
    await row.getByRole('combobox').selectOption('사건 자료');
    await row.getByRole('button', { name: /즐겨찾기/ }).click();
    await p.reload();
    await dialog.filter({ hasText: hash }).waitFor();
    await button('닫기').click();
    await p.locator('[data-star-filter]').click();
    await p.locator('[data-folder-filter]').selectOption('folder:사건 자료');
    await row.getByRole('checkbox').check();
    await p.locator('[data-evidence-verify]').click();
    await p.locator('[data-run-verification]').first().click();
    await p.locator('#verification-results [data-verification-result="MATCH"]').waitFor();
    await p.getByRole('link', { name: '대시보드', exact: true }).click();
    await p.locator('[data-dashboard-count="match"]').filter({ hasText: /^1$/ }).waitFor();

    if (mode === 'slash') {
      await go('evidence_img.html');
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j+1sAAAAASUVORK5CYII=', 'base64');
      await pick('이미지 선택', { name: 'image.png', mimeType: 'image/png', buffer: png });
      await p.locator('[data-image-meta="resolution"]').filter({ hasText: '1 × 1' }).waitFor();
      await complete('이미지 증거 등록');
      await go('evidence_video.html');
      const wav = Buffer.alloc(844);
      wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
      wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
      wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32);
      wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
      await pick('파일 선택', { name: 'audio.wav', mimeType: 'audio/wav', buffer: wav });
      await p.locator('[data-media-audio]:not([hidden])').waitFor();
      await complete('영상·음성 증거 등록');
      await go('evidence_url.html');
      await p.route('https://example.org/notice', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '원본 페이지' }));
      await p.locator('#registration-url').fill('example.org/notice');
      await button('주소 확인').click();
      await p.frameLocator('.url-browser iframe').getByText('원본 페이지').waitFor();
      await p.locator('#registration-purpose').fill('공지 내역 확인');
      await complete('URL 증거 등록');
      await p.locator('[data-completion-details]').filter({ hasText: '공지 내역 확인' }).waitFor();

      await go('report.html');
      await p.locator('[data-report-new]').click();
      await p.locator('[data-report-evidence="' + id + '"]').check();
      await p.locator('[data-report-next]').click();
      await p.locator('[data-report-field="title"]').fill('접수기록 검증');
      await p.locator('[data-report-next]').click();
      await p.locator('[data-report-next]').click();
      await p.locator('[data-pdf-preview][src^="blob:"]').waitFor();
      await p.locator('[data-report-generate]').click();
      await p.locator('[data-report-detail-link]').click();
      await p.locator('[data-report-value="title"]').filter({ hasText: '접수기록 검증' }).waitFor();
      const [pdf] = await Promise.all([p.waitForEvent('download'), p.locator('[data-report-download]').click()]);
      assert.equal(fs.readFileSync(await pdf.path()).subarray(0, 5).toString(), '%PDF-');
    }
    assert.deepEqual(errors, []);
    console.log('PASS Page 4 static workflow (' + mode + ')');
  } finally {
    await context.close();
    await new Promise(resolve => server.close(resolve));
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const mode of ['html', 'clean', 'slash']) await exercise(browser, mode);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
