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

    console.log('Typing message: "Xin chào, hãy giới thiệu ngắn về bản thân bạn trong 1 câu."');
    await page.locator('[data-testid="chat-input"]').fill('Xin chào, hãy giới thiệu ngắn về bản thân bạn trong 1 câu.');
    
    console.log('Clicking send...');
    await page.locator('[data-testid="chat-submit"]').click();

    console.log('Waiting for Gemma response...');
    // Wait until response container contains non-empty text that is different from initial state and doesn't contain the loading message
    await page.waitForFunction(
      (initial) => {
        const el = document.querySelector('[data-testid="response-container"]');
        if (!el) return false;
        const text = el.textContent || '';
        return text.trim() && text.trim() !== initial.trim() && !text.includes('Gemma đang xử lý');
      },
      initialText,
      { timeout: 30000 }
    );

    const responseText = await page.locator('[data-testid="response-container"]').textContent();
    console.log('Received Gemma response:', responseText);

    if (responseText.length > 5) {
      console.log('SUCCESS: E2E verification passed!');
    } else {
      throw new Error(`Unexpected response content: ${responseText}`);
    }

    const screenshotPath = '/home/chinhan/.gemini/antigravity/brain/261a02df-8a4f-4080-889c-6c9cb87dcd18/artifacts/e2e_screenshot.png';
    console.log(`Saving screenshot to ${screenshotPath}...`);
    await page.screenshot({ path: screenshotPath });

    await browser.close();
    cleanup();
    process.exit(0);

  } catch (error) {
    console.error('E2E verification failed:', error);
    cleanup();
    process.exit(1);
  }
}

run();
