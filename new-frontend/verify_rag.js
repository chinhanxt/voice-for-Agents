import { spawn } from 'child_process';
import { chromium } from 'playwright';
import net from 'net';

function checkPort(port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, '127.0.0.1');
  });
}

async function waitForPort(port, timeoutMs = 20000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    const isOpen = await checkPort(port);
    if (isOpen) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timeout waiting for port ${port}`);
}

async function run() {
  console.log('Starting Vite development server...');
  const devServer = spawn('npm', ['run', 'dev'], {
    stdio: 'inherit',
    shell: true
  });

  const cleanup = () => {
    console.log('Cleaning up: killing Vite development server...');
    devServer.kill('SIGINT');
  };
  
  process.on('exit', cleanup);
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  try {
    console.log('Waiting for Vite server to be ready on port 5173...');
    await waitForPort(5173);
    console.log('Vite server is ready!');

    console.log('Launching Playwright Chromium browser...');
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    console.log('Navigating to http://localhost:5173...');
    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');

    console.log('Verifying initial UI state...');
    const initialText = await page.locator('[data-testid="response-container"]').textContent();
    console.log('Initial greeting text:', initialText);

    // Wait for the RAG sources list to render
    console.log('Waiting for RAG sources to load...');
    await page.waitForSelector('button:has-text("test")');
    
    // Check if the "test" RAG source is selected (it should be highlighted/selected by default)
    const isSelected = await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(el => el.textContent.includes('test'));
      return btn ? btn.className.includes('bg-cyan-500') : false;
    });
    console.log('Is "test" RAG source selected by default?', isSelected);

    console.log('Typing message: "Mã bí mật để thử nghiệm RAG là gì?"');
    await page.locator('[data-testid="chat-input"]').fill('Mã bí mật để thử nghiệm RAG là gì?');
    
    console.log('Clicking send...');
    await page.locator('[data-testid="chat-submit"]').click();

    console.log('Waiting for Gemma response to start...');
    await page.waitForFunction(
      (initial) => {
        const el = document.querySelector('[data-testid="response-container"]');
        if (!el) return false;
        const text = el.textContent || '';
        return text.trim() && text.trim() !== initial.trim() && !text.includes('Gemma đang xử lý');
      },
      initialText,
      { timeout: 45000 }
    );

    console.log('Waiting for response streaming to finish...');
    let lastText = '';
    let stableCount = 0;
    const startTime = Date.now();
    while (stableCount < 6 && (Date.now() - startTime < 45000)) {
      await new Promise(r => setTimeout(r, 500));
      const currentText = await page.locator('[data-testid="response-container"]').textContent();
      if (currentText === lastText && currentText.trim().length > 0 && !currentText.includes('Gemma đang xử lý')) {
        stableCount++;
      } else {
        lastText = currentText;
        stableCount = 0;
      }
    }

    const responseText = lastText;
    console.log('Received Gemma response:', responseText);

    if (responseText.includes('998877')) {
      console.log('SUCCESS: RAG verification passed! The secret code 998877 was successfully retrieved.');
    } else {
      throw new Error(`RAG verification failed: Response did not contain the secret code 998877. Response: ${responseText}`);
    }

    const screenshotPath = '/home/chinhan/.gemini/antigravity/brain/261a02df-8a4f-4080-889c-6c9cb87dcd18/artifacts/rag_verification.png';
    console.log(`Saving screenshot to ${screenshotPath}...`);
    await page.screenshot({ path: screenshotPath });

    await browser.close();
    cleanup();
    process.exit(0);

  } catch (error) {
    console.error('RAG verification failed:', error);
    cleanup();
    process.exit(1);
  }
}

run();
