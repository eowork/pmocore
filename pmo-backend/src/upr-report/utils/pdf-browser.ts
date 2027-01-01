import puppeteer, { type Browser, type PDFOptions } from 'puppeteer';

/*
 * One headless Chromium per process, started on the first render and reused: launching takes
 * about a second, a new page takes milliseconds. Each render gets its own page, closed when it
 * is done, so concurrent downloads do not share state.
 *
 * In Docker the browser is the system Chromium (see Dockerfile); puppeteer reads its path from
 * PUPPETEER_EXECUTABLE_PATH. Locally it uses the Chrome puppeteer downloaded on install.
 */

const LAUNCH_ARGS = [
  // The container runs as root, where Chromium's sandbox cannot start. The page only ever
  // loads HTML built here, with every value escaped and network access blocked.
  '--no-sandbox',
  '--disable-setuid-sandbox',
  // Docker's default /dev/shm is 64 MB, too small for Chromium's shared memory.
  '--disable-dev-shm-usage',
  // Hinting snaps glyphs to whole pixels and makes text widths differ between machines.
  '--font-render-hinting=none',
];

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const existing = await browserPromise.catch(() => null);
    if (existing?.connected) return existing;
    browserPromise = null;
  }

  const launching = puppeteer.launch({ headless: true, args: LAUNCH_ARGS });
  browserPromise = launching;
  try {
    const browser = await launching;
    // A crashed or killed browser is replaced on the next render.
    browser.once('disconnected', () => {
      if (browserPromise === launching) browserPromise = null;
    });
    return browser;
  } catch (error) {
    if (browserPromise === launching) browserPromise = null;
    throw error;
  }
}

export interface HtmlToPdfOptions {
  /** Runs in the page after the HTML is laid out for print, before the PDF is taken. */
  beforePrint?: () => void;
  pdf: PDFOptions;
}

/** Prints a self-contained HTML document (inline CSS, data: URIs only) to PDF bytes. */
export async function htmlToPdf(
  html: string,
  options: HtmlToPdfOptions,
): Promise<Uint8Array> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    // Nothing the report needs comes from the network, so nothing is allowed to.
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = request.url();
      if (url.startsWith('data:') || url === 'about:blank') {
        void request.continue();
      } else {
        void request.abort();
      }
    });

    await page.emulateMediaType('print');
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    if (options.beforePrint) await page.evaluate(options.beforePrint);

    return await page.pdf(options.pdf);
  } finally {
    await page.close().catch(() => undefined);
  }
}

/** Closes the shared browser, if one was started. */
export async function closePdfBrowser(): Promise<void> {
  const pending = browserPromise;
  browserPromise = null;
  const browser = await pending?.catch(() => null);
  await browser?.close().catch(() => undefined);
}
