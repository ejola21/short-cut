import { BrowserWindow } from 'electron'

export async function checkFont(bytes: Buffer) {
  const window = new BrowserWindow({ show: false, webPreferences: { sandbox: true, backgroundThrottling: false } })
  try {
    const html = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'">`
    await window.loadURL('data:text/html,' + encodeURIComponent(html))
    return await window.webContents.executeJavaScript(`(async () => {
      try {
        const bytes = Uint8Array.fromBase64(${JSON.stringify(bytes.toString('base64'))});
        await new FontFace('FontCheck', bytes).load();
        return true;
      } catch { return false; }
    })()`) === true
  } finally { window.destroy() }
}
