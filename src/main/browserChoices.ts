// Fixed executable names only. The renderer cannot supply a browser executable or flags.
export type Family = 'chromium' | 'edge' | 'firefox'

export interface Candidate {
  name: string
  family: Family
  /** 可执行文件路径（macOS / Windows）或命令名（Linux） */
  bin: string
}

type BrowserEntry = [name: string, family: Family, relative: string]
export const BROWSERS = {
  darwin: [
    ['Google Chrome', 'chromium', 'Google Chrome.app/Contents/MacOS/Google Chrome'],
    ['Microsoft Edge', 'edge', 'Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
    ['Brave', 'chromium', 'Brave Browser.app/Contents/MacOS/Brave Browser'],
    ['Chromium', 'chromium', 'Chromium.app/Contents/MacOS/Chromium'],
    ['Firefox', 'firefox', 'Firefox.app/Contents/MacOS/firefox']
  ] satisfies BrowserEntry[],
  win32: [
    ['Google Chrome', 'chromium', 'Google\\Chrome\\Application\\chrome.exe'],
    ['Microsoft Edge', 'edge', 'Microsoft\\Edge\\Application\\msedge.exe'],
    ['Brave', 'chromium', 'BraveSoftware\\Brave-Browser\\Application\\brave.exe'],
    ['Firefox', 'firefox', 'Mozilla Firefox\\firefox.exe']
  ] satisfies BrowserEntry[],
  linux: [
    { name: 'Google Chrome', family: 'chromium', bin: 'google-chrome' },
    { name: 'Google Chrome', family: 'chromium', bin: 'google-chrome-stable' },
    { name: 'Chromium', family: 'chromium', bin: 'chromium' },
    { name: 'Chromium', family: 'chromium', bin: 'chromium-browser' },
    { name: 'Brave', family: 'chromium', bin: 'brave-browser' },
    { name: 'Microsoft Edge', family: 'edge', bin: 'microsoft-edge' },
    { name: 'Firefox', family: 'firefox', bin: 'firefox' }
  ] satisfies Candidate[]
}
