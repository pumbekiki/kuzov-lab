'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.cwd();
const PORT = 4173;
const SCREENS_DIR = process.env.SCREENS_DIR || path.join(ROOT, '.screens');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(ROOT, safePath === '/' ? 'index.html' : safePath);

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }

      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function run() {
  fs.mkdirSync(SCREENS_DIR, { recursive: true });
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${PORT}/`;
  const browser = await chromium.launch();

  const viewports = [
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 }
  ];

  let hasFailures = false;

  try {
    for (const vp of viewports) {
      const context = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
      const page = await context.newPage();

      const consoleErrors = [];
      const pageErrors = [];
      const localFailed = [];
      const externalWarnings = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text();
          if (text.includes('yandex.ru') || text.includes('fonts.g')) {
            externalWarnings.push(text);
          } else {
            consoleErrors.push(text);
          }
        }
      });

      page.on('pageerror', (err) => pageErrors.push(String(err)));

      page.on('requestfailed', (req) => {
        const u = req.url();
        const reason = req.failure()?.errorText || 'failed';
        if (u.startsWith(baseUrl)) {
          localFailed.push(`${u} (${reason})`);
        } else {
          externalWarnings.push(`${u} (${reason})`);
        }
      });

      await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 20000 }).catch(async () => {
        await page.goto(baseUrl, { waitUntil: 'load', timeout: 20000 });
      });

      // Scroll through page so lazy images load, then return to top
      await page.evaluate(async () => {
        const h = document.body.scrollHeight;
        for (let y = 0; y <= h; y += 500) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 80));
        }
        window.scrollTo(0, 0);
        const imgs = Array.from(document.querySelectorAll('img'));
        await Promise.all(imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((res) => {
            img.addEventListener('load', res, { once: true });
            img.addEventListener('error', res, { once: true });
            setTimeout(res, 2000);
          });
        }));
      });
      await page.waitForTimeout(300);

      if (vp.width === 1440 || vp.width === 390) {
        await page.screenshot({ path: path.join(SCREENS_DIR, `${vp.width}-hero.png`), fullPage: false });
      }

      const layoutReport = await page.evaluate(() => {
        const iw = window.innerWidth;
        const sw = document.documentElement.scrollWidth;
        const offenders = [];
        const all = document.querySelectorAll('body *');
        for (const el of all) {
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > iw + 1) {
            offenders.push({
              tag: el.tagName.toLowerCase(),
              cls: el.className && typeof el.className === 'string' ? el.className : '',
              right: Math.round(r.right),
              iw
            });
          }
        }
        return { iw, sw, overflow: sw > iw, offenders: offenders.slice(0, 10) };
      });

      const shotPath = path.join(SCREENS_DIR, `${vp.width}.png`);
      await page.screenshot({ path: shotPath, fullPage: true });

      const failed = consoleErrors.length || pageErrors.length || localFailed.length || layoutReport.overflow;
      if (failed) hasFailures = true;

      console.log(`\n[${vp.width}x${vp.height}] ${failed ? 'FAIL' : 'OK'} -> ${shotPath}`);
      console.log(`  scrollWidth=${layoutReport.sw}, innerWidth=${layoutReport.iw}, overflow=${layoutReport.overflow}`);
      if (layoutReport.offenders.length) {
        console.log('  offenders:', JSON.stringify(layoutReport.offenders));
      }
      if (consoleErrors.length) console.log('  consoleErrors:', consoleErrors);
      if (pageErrors.length) console.log('  pageErrors:', pageErrors);
      if (localFailed.length) console.log('  localFailed:', localFailed);
      if (externalWarnings.length) console.log(`  externalWarnings (${externalWarnings.length}):`, externalWarnings.slice(0, 3));

      await context.close();
    }

    // Quiz E2E test at 390x844
    const quizCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const quizPage = await quizCtx.newPage();
    await quizPage.goto(baseUrl, { waitUntil: 'load' });
    await quizPage.waitForSelector('[data-quiz]');

    // Step 1: pick Кроссовер
    await quizPage.locator('input[name="quiz-class"][value="suv"]').check({ force: true });
    await quizPage.locator('[data-quiz-next]').click();

    // Step 2: pick Полировка кузова и керамика
    await quizPage.locator('input[name="quiz-service"][value="polish"]').check({ force: true });
    await quizPage.locator('[data-quiz-next]').click();

    // Step 3: pick Антидождь
    await quizPage.locator('input[name="quiz-extra"][value="rain"]').check({ force: true });
    await quizPage.locator('[data-quiz-next]').click();

    // Step 4: verify WhatsApp link & Telegram button
    const waHref = await quizPage.locator('[data-quiz-wa]').getAttribute('href');
    const tgCount = await quizPage.locator('[data-quiz-tg]').count();
    const decoded = waHref ? decodeURIComponent(waHref) : '';
    const quizOk = Boolean(
      waHref &&
      waHref.startsWith('https://wa.me/79857047743?text=') &&
      decoded.includes('Полировка кузова и керамика') &&
      decoded.includes('₽') &&
      tgCount > 0
    );

    // Client links, rating, copy & WCAG contrast assertions at 390
    const assertions = await quizPage.evaluate(() => {
      const failures = [];
      const checkLinks = (sel, predicate, label) => {
        const els = Array.from(document.querySelectorAll(sel));
        if (!els.length) failures.push(`No elements for ${sel}`);
        els.forEach((el, i) => {
          const href = el.getAttribute('href') || '';
          if (!predicate(href)) failures.push(`${label}[${i}] unexpected href: ${href}`);
        });
      };

      checkLinks('[data-link="telegram"]', (h) => h === 'https://t.me/disdetailingstudio', 'telegram');
      checkLinks('[data-link="phone"]', (h) => h === 'tel:+79857047743', 'phone');
      checkLinks('[data-link="whatsapp"]', (h) => h.startsWith('https://wa.me/79857047743'), 'whatsapp');
      checkLinks('[data-link="yandex"]', (h) => h === 'https://yandex.ru/maps/org/dis/214929702307/', 'yandex');
      checkLinks('[data-link="reviews"]', (h) => h === 'https://yandex.ru/maps/org/dis/214929702307/reviews/', 'reviews');

      const ratingEl = document.querySelector('.rating-chip-val');
      const ratingVal = ratingEl ? ratingEl.textContent.trim() : '';
      if (ratingVal !== '5.0') failures.push(`Expected .rating-chip-val === "5.0", got "${ratingVal}"`);

      const bodyText = document.body.innerText || '';
      if (/Kuzov|Коломн/i.test(bodyText)) failures.push('Found leftover template text (Kuzov/Коломн) in body.innerText');

      // WCAG contrast of first .btn--primary
      function parseRgb(str) {
        const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
      }
      function luminance([r, g, b]) {
        const toLin = (v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      }
      const btn = document.querySelector('.btn--primary');
      let contrastRatio = 0;
      if (btn) {
        const st = window.getComputedStyle(btn);
        const l1 = luminance(parseRgb(st.color));
        const l2 = luminance(parseRgb(st.backgroundColor));
        contrastRatio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        if (contrastRatio < 4.5) {
          failures.push(`.btn--primary contrast ${contrastRatio.toFixed(2)} < 4.5 (${st.color} on ${st.backgroundColor})`);
        }
      } else {
        failures.push('No .btn--primary found');
      }

      return { failures, contrastRatio: Number(contrastRatio.toFixed(2)) };
    });

    const quizShotPath = path.join(SCREENS_DIR, 'quiz-result-390.png');
    await quizPage.locator('#quiz').screenshot({ path: quizShotPath });

    console.log(`\n[Quiz E2E @ 390] ${quizOk ? 'OK' : 'FAIL'} -> ${quizShotPath}`);
    console.log('  waHref:', waHref);
    console.log('  tgButtonPresent:', tgCount > 0);
    console.log(`[Client Assertions @ 390] ${assertions.failures.length ? 'FAIL' : 'OK'} (primary btn contrast=${assertions.contrastRatio}:1)`);
    if (assertions.failures.length) {
      console.log('  failures:', assertions.failures);
      hasFailures = true;
    }
    if (!quizOk) hasFailures = true;

    await quizCtx.close();

    // Carousel check at 1440x900
    const carCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const carPage = await carCtx.newPage();
    await carPage.goto(baseUrl, { waitUntil: 'load' });
    await carPage.locator('[data-works-next]').click();
    await carPage.waitForTimeout(600);
    const carScroll = await carPage.evaluate(() => {
      const track = document.querySelector('.works-track');
      return track ? track.scrollLeft : 0;
    });
    const carOk = carScroll > 0;
    console.log(`\n[Carousel @ 1440] ${carOk ? 'OK' : 'FAIL'} (scrollLeft=${carScroll})`);
    if (!carOk) hasFailures = true;
    await carCtx.close();
  } finally {
    await browser.close();
    server.close();
  }

  if (hasFailures) {
    console.error('\nQA CHECK FAILED');
    process.exit(1);
  }
  console.log('\nALL QA CHECKS PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
