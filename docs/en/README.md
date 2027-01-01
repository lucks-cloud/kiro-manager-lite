<p align="center">
  <img src="../image/logo.png" width="128" height="128" alt="Kiro Manager Lite Logo">
</p>

<h1 align="center">Kiro Manager Lite</h1>

<p align="center">
  <strong>A lightweight multi-account and API Key manager for Kiro</strong>
</p>

<p align="center">
  Manage multiple Kiro accounts and API keys in one place. Switch accounts in Kiro IDE, CLI, and Crew, track credit usage, and review model requests.<br>
  Kiro Manager Lite is an Electron desktop app for Windows, macOS, and Linux. Its interface uses React, TypeScript, and Ant Design.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.60-6c5ce7" alt="version">
  <img src="https://img.shields.io/badge/updated-2026--12--22-2f9e44" alt="updated">
  <img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="license">
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey" alt="platform">
  <img src="https://img.shields.io/badge/React-19.3.1-149ECA" alt="React 19.3.1">
  <img src="https://img.shields.io/badge/Ant%20Design-6.7.5-1677FF" alt="Ant Design 6.7.5">
  <img src="https://img.shields.io/badge/Electron-45.8.3-47848f" alt="electron">
</p>

---

<p align="center">
  <a href="../../README.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="../zh-TW/README.md">繁體中文</a> ·
  <a href="../ja/README.md">日本語</a> ·
  <a href="../ko/README.md">한국어</a> ·
  <a href="../vi/README.md">Tiếng Việt</a>
</p>

## ✨ Features

### 🏠 Home

- A greeting based on the time of day, with total credentials, accounts, API Keys and normal / error counts at a glance (the normal and error counts combine accounts and API Keys)
- Account quota and API Key quota stats side by side: total quota, used, available quota, usage rate and overall progress. When a plan downgrade leaves usage above the quota, a separate notice appears and the available quota counts as 0
- The “In use” section has four cards for Kiro IDE, Kiro CLI, Kiro Crew, and the Kiro API Key gateway. The cards wrap to fit the window. Open a card for details or run detection again to refresh sign-in and gateway status.

### 🔐 Multi-account management

**Adding and browsing**

- Five ways to add accounts: Google / GitHub social sign-in, AWS Builder ID device code, Enterprise IAM Identity Center SSO, OIDC credentials, and reading the Kiro credentials already signed in on this machine
- Search, filter by status / model count / subscription / sign-in method / credit usage % / total credits / remaining credits / import time range (down to the second), sort, multi-select and bulk actions; a virtual list keeps things smooth with thousands of accounts
- Custom groups: create / rename / delete, long-press and drag to reorder, multi-select filtering by group (including "Ungrouped"), bulk moving of selected accounts into or out of groups, and group tags shown right on the cards
- Cards show the email, nickname, note, subscription tier, credit usage % and the token's remaining time; notes are yours to fill in, to mark what an account is for or where it came from
- Three views you can switch between, with your choice remembered: cards, compact cards (quota details collapsed) and list (one horizontal row per account, so dozens fit on one screen)
- The details drawer expands the subscription tier, credit breakdown, overage rate, token validity and full credentials, each copyable in one click

**Switching and keeping accounts alive**

- Write the selected account’s credentials to Kiro IDE in one click.
- Use the quick sign-in menu on an account card or in its details drawer to sign in to or out of Kiro IDE, Kiro CLI, or Kiro Crew independently. “Sign in to all” uses the selected account for all three.
- After signing in to Kiro IDE or Kiro Crew, choose “Restart” to restart that app. “Close” only dismisses the dialog. After “Sign in to all”, choose IDE or Crew from the “Restart” menu.
- Crew desktop versions with independent sign-in work without a CLI login. Signing in to Crew or all three apps switches the Crew account immediately and affects background tasks. Start a new chat after switching. Versions that require a shared CLI session are labeled. Signing out of the CLI also affects those sessions.
- Before switching, each `profileArn` candidate is tested for real before anything is written to disk. A wrong value in this field is the main cause of the IDE's "Invalid token" error
- Bulk refresh of tokens / usage and credits, with scheduled auto refresh. "IDE early renewal" renews the token of the IDE's current account when about 15 minutes are left and writes it to disk, so it never collides with the IDE's own refresh and gets you signed out
- Health checks with a real streaming chat: watch the output live and stop at any time. Only a real chat on the runtime side exposes banned accounts. The response area has "View full response", which lists every request sent to Kiro along with its raw response (for successes, failures and stops alike)
- The health check model picker is now a searchable cascader. Its second level is the model's own reasoning efforts (Claude models: low / medium / high / xhigh / max; GPT models also have none; models without this level show no second level). Choosing only the main model fills in its default effort automatically

**Account API Keys**

- The key icon on a card requests a Key from the Kiro control plane with that account's credentials, and lists every Key it has already created (name, prefix, creation time)
- The upstream returns the full plaintext Key only once, at creation, so a newly generated Key is shown in its own dialog, where you can copy it or add it to API Keys in one click; after closing, the list keeps only the prefix
- Bulk generation: select several accounts and use "Bulk actions" to generate one Key for each. They run one at a time in order, a single failure doesn't affect the rest, and you can stop or retry the failed items. Afterwards you can copy them all, or add them to API Keys through bulk import

**Subscription management**

- Click the subscription tag on a card to open subscription management. The dialog checks the status first and then branches: subscribed accounts open the Stripe billing page in the built-in browser (change plans or cancel there), and unsubscribed accounts get a list of the tiers Kiro offers
- Tier cards show the name, price, billing period and features, and mark the current plan. Each tier has two actions: generate a payment link and open it in the built-in browser, or just copy the link to the clipboard (handy for paying somewhere else or saving it for later, without opening a browser)
- Before querying, the account's token is renewed if needed: the portal's subscription API accepts the AccessToken in the cookie, and the IDE only renews the account it is using
- If the query fails, the raw error shows in place with "Close / Retry", so there's no need to close and reopen the dialog
- **Bulk generate subscription links**: select several accounts, pick a subscription tier in "Bulk actions" (the first selected account queries Kiro for the available tiers), and a Stripe subscription link is generated for each account in turn;
  accounts that already have a subscription count as failed, a single failure doesn't affect the rest, and you can stop or retry the failed items. Each row can then be opened in the built-in browser or copied, or you can download a txt (`email----subscription link`)

**Open Kiro website**

- Opens the Kiro website dashboard in a private in-app window with that account's credentials, so you don't have to switch accounts and then sign in by hand
- The session partition isn't persisted and is cleared on exit, and it never touches the sign-in identity in your own browser; cookies are cleared before each open so the previous account never shows up
- Navigation stays inside the app the whole way (including external links and secondary pop-ups), so it never jumps to the system browser and loses the session
- A built-in toolbar: back / forward / reload, an address bar that goes to any URL, a loading progress bar, and a "More" menu (IP Lookup, Open Baidu, Copy Link, Developer Tools, etc.); pop-up windows get the full toolbar too
- Configure a separate proxy for private windows and pop-ups under Settings → Built-in browser → Network proxy. Turning it off or leaving the URL blank uses the system proxy. With the proxy enabled, click the button next to More to compare the initial and current proxy rules, check the first response and cache status, and see the IP and region each test site reports. Other sites may see a different IP.
- The browser can retry a transient connection error once before the page starts to load. A page that is already streaming keeps loading past the old six-second cutoff.
- Request headers mimic regular Chrome, and the region can be set under "Built-in browser" in Settings (50 common regions built in, plus custom BCP 47 tags)

### 🔑 API Key management

- Add one at a time or import in bulk; search, filter by subscription / status / model count / usage / total credits / remaining credits / reset time / import time range, sort, export and bulk delete
- The same custom groups as the account list: create / rename / delete, long-press and drag to reorder, multi-select filtering by group, bulk group assignment, and group tags on the cards
- The same three switchable views (cards, compact cards and list), with your choice remembered
- Each Key has its own region and shows its subscription tier, sign-up email, User ID, quota, reset time and error reason
- Single and bulk refresh, real-chat health checks and bulk health checks; the model picker is the same searchable cascader, with reasoning effort selection and credit multipliers shown
- Large numbers of Keys render in a virtual grid; the details, history, health check and import / export dialogs mount on demand to keep the first screen light

### 🌐 Local gateway & call stats

- The local KRS / CPS gateway routes Kiro IDE requests to a chosen API Key, and you can switch Keys instantly while it runs
- Automatically detects whether the current Kiro version really supports custom gateway endpoints, and restores the config automatically when the IDE writes it back
- Counts requests, success rate, RPM and authoritative server-side credit usage from real requests, with auxiliary requests and chat requests counted separately
- Gateway call history is aggregated per minute and persisted, with request / success rate / credit charts, details and summary data
- Optional "Auto-resume on gateway errors" (the icon to the right of the settings button on the API Key takeover card) retries recoverable errors by status code, count and a fixed interval, without hiding quota exhaustion; changes apply immediately even while the gateway is running

### 🔁 Local proxy

Turns your account pool into standard LLM APIs, so clients such as Claude Code, Codex, Cursor and VS Code can use it directly as their own model service.

See how 12 clients work after setup in **[One-click setup screenshots](proxy-clients.md)**.

**APIs and protocols**

- Compatible with OpenAI (`/v1/chat/completions`, `/v1/responses`, `/v1/models`), Anthropic (`/v1/messages`, `/v1/messages/count_tokens`) and Gemini (`/v1beta/models/*:generateContent`), plus `/health` and `/admin/*` ops endpoints
- Full conversion of streaming output, tool calls, image input and reasoning effort; model names requested by clients are mapped automatically, including names with dates or dashes
- The "API endpoints" dialog lists every endpoint, lets you send requests online, shows formatted responses, and copies the raw text or request examples
- Listens only on `127.0.0.1` by default; you can change the port or open it to the LAN. API Key checks are enforced by default

**Account scheduling**

- Pick one account source: OAuth accounts from Accounts, or Kiro API Keys (`ksk_`) from API Keys
- Strategy: round robin over all of them, specific groups (member counts shown, group membership changes apply live) or specific accounts (multi-select); requests rotate within the selected scope
- Auto retry can be turned on or off: the same account is retried x times at an interval, and if it still fails, the proxy quietly moves on to the next account; accounts that are out of quota, banned or have invalid credentials are skipped outright; nothing is ever resent once output has started
- The upstream endpoint can be Auto / CodeWhisperer / Amazon Q; when the request body is too large, the oldest long messages are truncated first, and then the oldest history is dropped whole

**Tools and models**

- The model list is fetched live from the currently selected account, with context and output limits, reasoning efforts and credit multipliers
- Tool execution mode: the proxy calls Kiro's built-in web search and hands the results back to the model, without relying on any third-party search service; search results are added back to the history automatically in later turns, and clients with their own search tool (DeepSeek Harness) run it themselves
- Tool calls can be disabled in one click for plain chat only

**Keys and stats**

- Multiple `sk-` API Keys: give each a name and a credit quota, and requests get a 429 once it's used up; each Key has requests, credits, Tokens, full usage details, per-model stats and a daily line chart (last 7 days by default, with a custom date range)
- Request logs and stats are persisted and shown in a table with status, protocol, model, account, input / output Tokens, duration and credits, plus totals of Tokens and credits consumed

**One-click client setup**

- CLI: Claude Code, Codex CLI and DeepSeek Harness Web, with launch commands you can run in a terminal straight from the app
- Desktop apps: Claude desktop (3P), Codex desktop, DeepSeek Harness desktop, Cursor (Cursor++), VS Code (Copilot custom endpoint), WorkBuddy, Qoder CN, ZCode and Kimi Code
- **Cursor** — First-time setup installs the bundled Cursor++ offline and modifies Cursor application files. No npx is required. Setup disables HTTP/2 in Cursor. Quit and reopen Cursor, then choose the configured model in the model picker. Restoring removes the provider added by this app and restores the HTTP/2 setting. Cursor++ and other providers stay in place.
- Checks the installation and makes a full backup before writing. In shared config files only our part is changed, and restoring removes only that part, leaving your own settings intact
- The model, context limit and reasoning effort are written live per account; if a system proxy intercepting loopback addresses is detected, you're warned in advance

### 📈 Usage & history

- Every refresh of an account or API Key records the credit change, with a smoothed trend chart, a detail table, clearing and Excel export
- History charts use monotone smooth interpolation that never overshoots, and the labels at the end of the time axis are shown in full
- Deleting an account or Key also cleans up its history, gateway stats and leftover backups, so orphaned data doesn't keep taking up storage

### 📦 Import & export

- Accounts can be imported from card keys, compact JSON, full backup JSON, CSV and TXT, by pasting content or picking several files at once
- Card key / TXT / CSV / clipboard exports let you tick fields one by one and drag them into order (email, password, RefreshToken and sign-in method by default, with ID / Secret following automatically; AccessToken, nickname, region, subscription, credits and status are also available). Each format remembers its own setup and can be reset to defaults in one click
- Export scope follows a single rule: **if anything is selected, export the selection; otherwise export everything**. There's no need to choose again in the dialog
- API Keys export in two formats: `apikey----region` (same separator as card keys, and can be imported back with regions restored) or one bare Key per line
- With several accounts selected, you can "Export as archive" or "Export one file per account": the latter writes a separate file for each account plus an `all` file for the whole batch, packed into one archive. File names match single exports, so the files can be imported straight back after extracting
- Exports can be saved to a file or copied to the clipboard, and account exports can include or leave out sensitive credentials
- After a successful export, the containing folder opens with the file selected; this can be turned off in Settings
- Concurrency for bulk verification / refresh of accounts and Keys is configurable
- **Refresh tasks**: every refresh round of accounts and API Keys (manual or automatic) is logged as a task, where you can view each account's token / usage result and export it to Excel;
  you can limit the pace with "wait M seconds after every N refreshed"; progress, the wait countdown and "Stop" are all in the title bar, and if the previous round is still running when an auto refresh is due, that round is skipped so rounds never overlap

### 🧰 Tools

- **Auto-approve AI actions**: configures Kiro's permissions for commands, file and network actions; the security risks are spelled out before you turn it on, and turning it off restores the original config as-is
- **Machine ID reset & restore**: resets in one go the Kiro IDE device IDs spread across four places, `storage.json`, `machineid`, `state.vscdb` and the shared `deviceid` (change only one and the IDE reads the old value back from the others). The original values are backed up automatically before the first reset and can be restored in one click, and each item can be copied or located on disk; a running IDE is closed automatically before writing
- **Network check** View the local or proxy exit IP and measure latency to common sites. Test the cloud connection separately in Settings.
- **Kiro UA header version**: switches the Kiro IDE and AWS SDK versions reported in the UA using real official combinations, and the cascader keeps the two paired (the mapping table is generated by `scripts/kiro-sdk-versions.sh`, which parses each official installer). Changing the version and restoring defaults both require a second confirmation, and the setting applies to the reverse proxy, health checks, usage, token refresh and gateway alike
- **Outbound domains**: records every domain this app has accessed, deduplicated by full hostname, with outbound details for each domain and Excel export
- Each tool's status, target config paths and incompatibility reasons are all shown on its page

### 🧾 Logs

- Main process and renderer process logs merge into one timeline, filterable by keyword, time, category and level
- An in-memory ring buffer keeps the latest 50,000 entries, logs are written to disk in segments and cleaned up automatically, and virtual scrolling handles tens of thousands of rows
- Follow the latest logs, export filtered results, open the log folder and clear everything in one click; scrolling up through history won't get yanked back to the bottom by new logs

### ⚙️ Personalization

- **Language**: Simplified Chinese, English, Traditional Chinese, Japanese, Korean and Vietnamese, or "Follow system"; switching applies immediately (the tray and macOS menu bar switch too). New installs follow the system by default, and upgrades from older versions stay on Simplified Chinese
- Theme (Auto / Light / Dark), accent color (7 presets, Violet by default), layout (Sidebar / Top bar; Top bar moves navigation to the top of the window), control size (Default / Large; the toolbar row on both list pages scales with it), credit precision, and confirmation before deleting
- **Privacy mask**: hides emails, nicknames, API Keys, User IDs, notes and group tags in one click, which is handy before taking screenshots or recordings.
  The settings icon next to "Privacy mask" in the list toolbar lets you choose what to mask separately for accounts and API Keys (email and API Key can be unticked too);
  the email mask is derived from an md5 prefix, so the same account always gets the same result, and you can still tell whether two entries are the same account while masked
- **Built-in browser** lets you search 50 regions or enter a custom BCP 47 tag.
  The browser uses the system time zone by default. You can search for a city or enter an IANA time zone name. Refresh open pages after saving a region or time zone change.
  It only affects web pages inside the app, and changes neither the interface language nor the AWS region your accounts belong to
- Token / usage auto refresh intervals, IDE early renewal, bulk and import concurrency, refresh rate limits, and entry points to the account / API Key refresh tasks
- For accounts, "Skip when used up" has two switches, "Token" (off by default) and "Remaining credits" (on by default); for API Keys, "Skip when used up" is on by default;
  anything whose credits are used up skips the matching refresh and resumes automatically when the quota resets
- **Data management**: exports accounts, Kiro API Keys, the usage history of accounts and API Keys, and reverse proxy API Keys to a plaintext `.json` (with the export time and version), and importing replaces only the parts the file contains;
  "Reset" clears all data and restores any external config that was changed, just like a fresh install; scheduled backup is on by default, silently backing up every 30 minutes and keeping the latest 3 copies, and both the interval and the number of copies can be changed
- Account refresh can switch between the REST / CBOR usage APIs; API Key refresh can switch between the Management API (default) / REST / CBOR, and falls back to the Management API automatically when REST or CBOR is rejected
- **Network proxy**: supports http / https / socks5 / socks5h, optionally with a username and password, and takes effect on save; the card explains which requests go through the proxy and which connect directly
- **Cloud-based model availability checks and test chats** is on by default and uses the first official address. Two transport forms exist: a [relay](../../cloud-services/relay/README.md) and a [direct](../../cloud-services/direct/README.md) backend. Both encrypt traffic in transit: the relay uses two layers of TLS, and direct mode negotiates an AES-256-GCM session key with the server's public key, both over HTTPS. The Official addresses include both relay and direct backends, and the address dropdown labels each one with its mode.
- Online sign-in, credential checks during setup and import, token refreshes and usage queries use the local network. Cloud forwarding applies only to model queries and in-app test chats. See the [cloud forwarding guide](../../cloud-services/README.md) for self-hosting instructions.
- After a new account or API key passes validation, the app queries its available models. With cloud forwarding enabled, the first automatic query can also try another official address if the connection fails. This may switch the request from relay to direct mode. If you select a custom address, the app uses only that address. Click the model count on a card to view or refresh the list. Existing entries show a count after a successful query, including a batch query.
- **Local proxy → Parameters → Refresh models** follows the cloud setting. Agents, desktop apps and Kiro IDE connected through the local proxy or API Key gateway always send chats over the local network. Retries and account switches stay on that route.
- Adding a custom address queries its `/v1/mode` to detect whether it is a relay or a direct backend and picks the transport accordingly.
- Below Network proxy, select an address and save. A self-hosted HTTPS address can be added under Custom → Add, with a connection test before saving. Enable the feature, review the destination and risks, then confirm. Changing the saved destination requires fresh consent.
- Gateway ports, plus shortcuts to open the data, backup and log folders

### 🖥️ Desktop experience

- Click the tray icon to see signed-in IDE, CLI and Crew accounts and a shortened version of the active gateway key (such as `ksk_ab12…9xyz`). Select a row to open the account or key details
- The tray panel shows total, used and available quota and usage percentage separately for accounts and API Keys. It has six shortcuts and follows the app’s theme, language and masking settings for email addresses and API Keys
- Right-click to refresh, switch accounts, copy the email address or quit. Closing the window can minimize to the tray, quit or ask each time
- Localized macOS menu bar, custom protocols `kiro-manager-lite://` / `kml://`, and single-instance activation
- Details, charts and dialogs on the management pages mount in real time as you use them, and switching pages no longer waits for exit animations, so there are fewer blank screens with large data sets
- In-app updates: when a new version is found, the installer for your platform downloads inside the app, with progress and cancel at any time, and its SHA-256 is verified once done (with the GitHub and local values shown side by side). With "Install and restart", the app quits normally first, and then an install helper opens the system installer (macOS pkg) or the setup wizard (Windows), or replaces the AppImage (Linux)
- A manual update check on the About page shows a loading state right away; if the GitHub API fails, it retries automatically and falls back to the Releases page, and after a failure you can retry or update manually

---

## 📥 Download

<p align="center">
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases/latest">
    <img src="https://img.shields.io/badge/⬇%20Download%20latest-v1.0.60-6c5ce7?style=for-the-badge" alt="Download latest">
  </a>
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases">
    <img src="https://img.shields.io/badge/All%20versions-Releases-24292f?style=for-the-badge&logo=github" alt="All versions">
  </a>
</p>

**Latest version: v1.0.60** (2027-01-01) · See [CHANGELOG.md](../../CHANGELOG.md) (Chinese) for what changed

### Choose the right installer

<!-- When releasing, update this together with the version in package.json: the version number appears in this section's badges, the latest version line, and every direct link in the table below -->

| Platform | File | For | Quick download |
| --- | --- | --- | --- |
| macOS (Apple Silicon) | `*-mac-arm64.pkg` (recommended) or `*-mac-arm64.dmg` | Apple M-series chips | [.pkg installer (recommended)](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.pkg) · [.dmg image](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.dmg) |
| macOS (Intel) | `*-mac-x64.pkg` (recommended) or `*-mac-x64.dmg` | Intel chips | [.pkg installer (recommended)](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.pkg) · [.dmg image](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.dmg) |
| Windows | `*-win-x64-setup.exe` | 64-bit Windows | [.exe installer](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-win-x64-setup.exe) |
| Linux | `*-linux-x86_64.AppImage` | 64-bit x86 Linux | [.AppImage](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-linux-x86_64.AppImage) |

Not sure which chip your Mac has? Open **Apple menu → About This Mac** and check the "Chip" field.

On macOS, `.pkg` is recommended: double-click it and follow the installer, and the app won't say it is "damaged" when you open it.

`.zip`, `.blockmap` and `latest*.yml` are used by auto-update; you don't need them for a manual install.

### System requirements

| Platform | Minimum version | Architecture |
| --- | --- | --- |
| macOS | 13 Ventura | arm64 / x64 |
| Windows | Windows 10 | x64 only |
| Linux | Mainstream distributions (still-maintained releases of Ubuntu / Debian / Fedora, etc.) | x64 only |

The minimum versions follow the [platform support](https://github.com/electron/electron#platform-support) of Electron 45 (Chromium 156).
**Since v1.0.38, the minimum macOS version has been raised from 11 Big Sur to 13 Ventura** (Chromium no longer supports macOS 12 and earlier);
if you are still on macOS 11 / 12, please keep using [v1.0.37](https://github.com/lucks-cloud/kiro-manager-lite/releases/tag/v1.0.37).
There are no arm64 builds for Windows and Linux yet: the native dependency `cbor-extract` has no matching prebuilt binaries,
so cross-compiling on CI always fails. The installed app takes about 300–400 MB.

### Installation notes

- **Windows**: double-click the `.exe` to install. The installer isn't code-signed, so SmartScreen may show "Windows protected your PC".
  Once you've confirmed the file comes from the official Releases, choose "More info → Run anyway". **Don't turn off SmartScreen or your antivirus for this.**
- **macOS**: double-clicking the `.pkg` and following the installer is recommended; if it's blocked the first time, click "Open Anyway" in "System Settings → Privacy & Security".
  If you use the `.dmg`, drag the app into "Applications". It isn't notarized, so the first launch may say the app "is damaged" or that "the developer cannot be verified";
  the DMG includes "安装指南.txt" (an installation guide) that explains how to fix this.
- **Linux**: the AppImage needs no installation; run `chmod +x` on it and start it directly. If FUSE is missing, use `--appimage-extract-and-run`.
- **Upgrading**: quit the app completely first (including the tray / menu bar background process), then install the new package over the old one. Your user data is not affected.
  You can also check for updates on the in-app "About" page.

For system blocks, picking the wrong architecture, upgrade or uninstall problems, see the full troubleshooting steps in **[Installation guide & FAQ](../../INSTALL.md)** (Chinese).

---

## 📸 Screenshots

### Home

![Home](screenshots/home.png)

### Accounts

![Accounts](screenshots/account.png)

### Add account

![Add account](screenshots/account-add.png)

### Online sign-in

![Online sign-in](screenshots/account-add-online-login.png)

### Switch account

![Switch account](screenshots/account-change.png)

### Account API Keys

![Account API Keys](screenshots/account-apikey-manager.png)

### Account health check

![Account health check](screenshots/account-online-test.png)

### API Keys

![API Keys](screenshots/apikey.png)

### API Key gateway

![API Key gateway](screenshots/apikey-gateway.png)

### Local proxy

![Local proxy](screenshots/proxy.png)

For screenshots of each client after one-click setup, see [One-click setup tests](proxy-clients.md).

### API proxy

![API proxy](screenshots/relay.png)

### Tools

![Tools](screenshots/tool.png)

### Logs

![Logs](screenshots/system-log.png)

### Settings

![Settings](screenshots/setting.png)

### About

![About](screenshots/about.png)

---

## 🛠️ Tech stack

| Layer | Choice |
| --- | --- |
| Frontend framework | React 19.3.1 + TypeScript 6.0.3 |
| Desktop framework | Electron 45.8.3 |
| State management | MobX 7.1.11 + mobx-react-lite 5.1.4 |
| Routing | React Router 8.5.5 |
| UI components | Ant Design for React 6.7.5 |
| Build tools | Vite 8.4.6 + electron-vite 6.0.0 |
| Networking | undici (unified fetch + proxy) |
| Persistence | electron-store (encrypted storage + scheduled JSON backups) |
| Serialization | cbor-x (CBOR API of the Kiro web portal) |

---

## 🚀 Development

Development and builds from source require Node.js 22.22.0 or later.

```bash
# Install dependencies
npm install

# Start the dev environment
npm run dev

# Type check (including whether every language has all the string keys)
npm run typecheck

# Check the code for hard-coded Chinese strings (i18n)
npm run i18n:check

# Type check + build output
npm run build

# Build installers (same for win / linux)
npm run build:mac
```

[React renderer development and regression tests (Chinese)](../renderer.md)

---

## 📂 Project structure

```
.
├── .github/workflows/
│   └── release.yml          Builds for three platforms when a v* tag is pushed, and generates release notes with "Quick download" links
├── build/                   Packaging resources
│   ├── background*.png      DMG window background (1x / Retina)
│   ├── entitlements.mac*.plist  macOS entitlements
│   ├── icon.png             Source image of the app icon
│   ├── pkg-scripts/preinstall   Makes a still-running app quit normally before the pkg installs
│   ├── pkg-scripts/postinstall  Clears the quarantine attribute after the pkg installs, avoiding the "damaged" warning
│   └── 安装指南.txt          Installation guide bundled into the macOS DMG
├── docs/
│   ├── i18n.md              i18n: writing rules, glossary and steps for adding a language
│   ├── renderer.md          React renderer development and regression tests (Chinese)
│   ├── image/               Logo and community group QR code shared by all languages
│   ├── zh-CN/               Simplified Chinese proxy-clients.md (one-click setup tests) and screenshots/ (UI screenshots; proxy/ holds the proxy client screenshots)
│   └── en/ zh-TW/ ja/ ko/ vi/  Other languages: their own README.md, proxy-clients.md and screenshots/, laid out like zh-CN
├── resources/
│   ├── icons/               macOS / Windows app icons
│   └── tray/                Tray menu icons
├── scripts/
│   ├── build-mac.mjs        macOS packaging: builds dmg + zip for both architectures first, then a pkg per architecture
│   ├── clean.mjs            Cleans dist and out before packaging
│   ├── dev-register-kiro-scheme.sh  Declares the kiro:// protocol for Electron.app in dev mode
│   ├── dmg-background.swift Generates the DMG window background image
│   ├── i18n-check.mjs       Finds Chinese still hard-coded in the code (npm run i18n:check)
│   ├── pad-mac-icon.py      Scales a full-bleed icon down and centers it to fit macOS icon margin guidelines
│   └── kiro-sdk-versions.sh Downloads the official Kiro dmg and extracts the IDE ↔ AWS SDK version table
├── src/                     Source code, see below
├── electron-builder.yml     Packaging config (artifact naming: kiro-account-lite-<version>-<platform>-<arch>)
├── electron.vite.config.ts  Build config for main process / preload / renderer process
├── tsconfig*.json           Two type-check configs, for node and web
├── CHANGELOG.md             Changelog
├── INSTALL.md               Installation guide & FAQ
└── README.md                Project README (Simplified Chinese); other languages are in docs/<language>/README.md
```

```
src/
  shared/                Single source of truth shared by the main and renderer processes
    types.ts             Shared types and default settings
    errors.ts            Error normalization and "is this a deterministic failure" checks
    refreshPolicy.ts     Refresh skip policy and "least recently checked first" queueing (one copy shared by manual and auto)
    retryPolicy.ts       Status code rules for gateway retries
    regions.ts           AWS region list and groups
    portalLocale.ts      Built-in browser region: presets, normalization, Accept-Language
    subscription.ts      Subscription tier normalization
    modelSchema.ts       Parses reasoning efforts from the model schema and builds request fields
    proxyModels.ts       Reverse proxy model name mapping and fallback model table
    itemGroups.ts        Read/write of multi-group and Trash fields shared by accounts and API Keys
    backupSchedule.ts    Scheduled backup intervals and next run time
    kiroVersion.ts       Kiro UA header version: defaults, IDE ↔ SDK table, version normalization
    privacyFields.ts     Privacy mask fields and default scope
    i18n/                i18n core: language list, language resolution and translation function, shared by main and renderer
    locales/             Strings in six languages for the shared modules
    data/
      kiro-sdk-versions.json  Version table generated by scripts/kiro-sdk-versions.sh
  main/
    index.ts             App lifecycle and windows
    ipc.ts               IPC registration and pushing runtime settings
    appMenu.ts           Localized macOS menu bar
    appProtocol.ts       Custom protocol registration and launch
    appearance.ts        Syncs the theme to Chromium
    i18n.ts              Main process translation function; language follows settings, and the tray and menu bar are rebuilt after a switch
    locales/             Main process strings in six languages (menus, tray, dialogs, error messages)
    ── Accounts
    accountService.ts    Verify / refresh / status check / switch account
    onlineLogin.ts       Online sign-in: device code, social sign-in, Enterprise SSO
    proactiveRenewal.ts  Scheduling of proactive token renewal
    ── Kiro APIs and the IDE itself
    kiroApi.ts           Token refresh, user info, usage and credits
    kiroApiKey.ts        Per-account API Key requests and listing (control plane)
    kiroSubscription.ts  Subscriptions: available tiers and Stripe billing / checkout links (portal CSRF double-submit)
    kiroAuth.ts          IDE credential file read/write and profileArn decisions
    kiroCliAuth.ts       Kiro CLI credential store writes, whoami checks and sign-out
    kiroCrewAuth.ts      Crew runtime verification, sign-in, account switching and sign-out
    kiroCrewBridge.py    Account sync and verification through Crew’s bundled sign-in library
    kiroCliEnv.ts        Writes an API Key as the KIRO_API_KEY env variable that Kiro CLI recognizes
    kiroToolsInstall.ts  Checks installation of the selected CLI or Crew desktop app
    kiroChat.ts          Health check: model list and streaming chat
    kiroEndpoints.ts     Single definition of endpoints, region mapping and client UA (the version comes from settings; the server gates access by version)
    kiroMachineId.ts     Machine ID read, reset, backup and restore
    kiroSettings.ts      IDE settings.json read/write and endpoint takeover
    kiroPermissions.ts   Auto-approve AI actions: read/write and restore for both mechanisms
    kiroCapability.ts    Whether the current IDE version supports custom gateway endpoints
    kiroProcess.ts       IDE process detection, open, close and restart
    kiroProfile.ts       Rewrites kiroAgent's profile.json after a switch so the IDE refreshes the status bar usage right away
    kiroPortal.ts        Private browser windows, toolbar, navigation, region and time zone
    ── API Key gateway
    keyService.ts        Key management and gateway orchestration
    keyGateway.ts        Local KRS / CPS forwarding
    gatewayStats.ts      Requests, success rate, RPM and credit stats
    gatewayHistory.ts    Persistence of call history aggregated per minute
    eventStream.ts       AWS event-stream frame parsing
    localPorts.ts        Port usage detection and release
    ── Local proxy
    proxyServer.ts       HTTP server, routing, auth, logs and stats
    proxyConvert.ts      Request/response conversion between OpenAI / Anthropic / Gemini and Kiro
    proxyUpstream.ts     Account selection strategy, retry with account failover, and upstream event stream parsing
    proxyClients.ts      One-click write, detection, restart and surgical restore for each client
    proxyClientInstall.ts  Finds each client's install location (macOS / Windows handled separately)
    proxyKeys.ts         Reverse proxy API Keys and per-Key usage
    proxyLogStore.ts     Persistence of request logs and stats
    proxyUsageStore.ts   Usage stats per account and per reverse proxy Key (separate small file, merged writes)
    kiroWebSearch.ts     Kiro MCP web search
    searchMemory.ts      Keeps managed web search results across requests
    ── Infrastructure
    net.ts               Unified fetch and proxy
    networkCheck.ts      Exit IP lookup and website connectivity tests
    outboundLog.ts       Outbound domain stats
    store.ts             Encrypted persistence and settings read/write (including migration of old defaults)
    dataBackup.ts        Data export / import (plaintext JSON) and reset
    backupScheduler.ts   Scheduled backup: silent exports on schedule, keeping only the latest few
    usageHistory.ts      Credit history (debounced writes)
    refreshTaskLog.ts    Account / API Key refresh task logs (separate file, debounced writes)
    logger.ts            In-memory ring buffer, segmented disk writes, console takeover
    tray.ts              System tray
    updater.ts           Version check, including the size and SHA-256 of the current platform's installer
    updateInstaller.ts   In-app update: download, verify, launch the install helper and quit normally
    browser.ts           Opens the system browser
    childEnv.ts          Strips this app's own env variables when launching other apps
    xlsxWriter.ts        Excel export
    utils.ts             General main process helpers
  preload/               API allowlist exposed through contextBridge
    index.ts             For the main window
    index.d.ts           window.api types visible to the renderer process
    portalBar.ts         For the built-in browser toolbar, fully isolated from the main window
  renderer/src/
    App.tsx / main.tsx   Root component and startup entry (loads accounts and API Keys, starts auto refresh)
    router/              React Router
    i18n/                Renderer translations with t() and inline components with <I18nT>
    locales/             UI strings in six languages; Simplified Chinese ships with the main bundle, other languages load on demand
    state/               Observable state and React hooks
    stores/              MobX (accounts / keys / proxy / relay / settings / update / refreshLog)
    utils/rateGate.ts    Rate limit for bulk refresh (wait M seconds after every N refreshed)
    views/               Home / Accounts / Keys / Proxy / Relay / Tools / Logs / Settings / About
    components/
      layout/            Sidebar, top navigation, title bar
      home/              The "In use" cards and quota stat cards on Home
      accounts/          Account cards, details drawer, add / import / export, health check, subscription, bulk actions, refresh tasks and result dialogs
      keys/              API Key cards, details drawer, import / export, health check, gateway history, CLI env variables
      proxy/             Reverse proxy client icons, endpoint list, reverse proxy Key management
      tools/             Tool cards: Machine ID, Kiro UA header version, outbound domains, network check
      common/            Shared by both list pages: filters, groups, sorting, bulk lookup, privacy mask, model cascader, virtual list, etc.
    hooks/               list multi-select, context menu, streaming health check, recent usage, chart sizing
    utils/               Formatting, masking, import / export, Key-derived values, cascader positioning, charts, tray bridge, etc.
    assets/              Global styles and images
```

---

## 🔒 Security

- The app encrypts account credentials and API keys on this device. In relay mode, the app connects to the relay over HTTPS, then establishes TLS with Kiro or AWS inside the tunnel and verifies the upstream certificate; the relay forwards the encrypted data as is. In direct mode, the app negotiates a one-time AES-256-GCM session key with the server's public key, and requests and responses are encrypted inside that channel.
- The renderer process has contextIsolation on and nodeIntegration off, and every system call goes through the preload allowlist
- Exports contain credentials that can sign in directly, so don't put them anywhere public; you can turn off "Include credentials" when exporting
- During Google / GitHub online sign-in, the `kiro://` protocol is temporarily registered to this app (the Kiro authorization service only accepts this fixed callback address), and it's unregistered as soon as sign-in finishes or the app quits, so it never holds on to Kiro IDE's protocol
- The Enterprise SSO callback server listens only on a random port on `127.0.0.1` and shuts down once authorization completes, with state and PKCE verified throughout
- "Open Kiro website" uses a non-persistent in-memory session partition that's cleared on exit; cookies are cleared before each open, so accounts never mix and nothing is written to your own browser's sign-in state
- Enabling the local gateway rewrites Kiro IDE's endpoint config, with a backup made first and restored when you turn it off; "Auto-approve AI actions" likewise backs up the original values and can restore them as-is
- The local proxy listens only on `127.0.0.1` by default and enforces API Key checks; opening it to the LAN with checks off shows a prominent warning, because that lets any device on the same network use your quota
- One-click client setup rewrites the other app's config files, with a full backup before writing; restoring removes only the parts this app wrote
- The original values are backed up automatically before the Machine ID is reset, and can be restored at any time

---

## 🔖 Changelog

See [CHANGELOG.md](../../CHANGELOG.md) (Chinese) for the changes in each version. The current version is v1.0.60, last updated on 2027-01-01.

---

## 💬 Community

<p align="center">
  <img src="../image/qq-group.png" width="260" alt="QQ community group">
</p>

---

## 🙏 Acknowledgements & license

This project is open source under AGPL-3.0. Thanks to the following open source projects for paving the way; this project learned from, borrowed from and reimplemented their work:

- [Kiro-account-manager](https://github.com/chaogei/Kiro-account-manager): a Kiro multi-account manager, and the source of this project's account management API implementation (AGPL-3.0)
- [Kiro-Go](https://github.com/Quorinex/Kiro-Go): a Go service that turns Kiro accounts into OpenAI / Anthropic compatible APIs
- [kiro.rs](https://github.com/hank9999/kiro.rs): an Anthropic Claude API compatible proxy written in Rust that converts requests to the Kiro API
- [new-api](https://github.com/QuantumNous/new-api): an AI gateway connecting models, apps and agents
- [sub2api](https://github.com/touwaeriol/sub2api): an AI API gateway platform for distributing and managing subscription quotas
