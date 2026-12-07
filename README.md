# Music Remote for Cloud Phone
Unofficial Spotify Connect controller, designed for 240x320 screens. No audio proxy, DRM bypass, or embedded player. Audio plays on another authorized Spotify device.

## Setup
1. Enable GitHub Pages in Settings > Pages > Deploy from a branch > main > / (root).
2. Create an app at https://developer.spotify.com/dashboard (Web API). Development Mode requires an active Premium subscription for the owner; playback control requires Premium for the user. Add authorized users in the dashboard if required.
3. Register https://frankrosello.github.io/music-remote/ as a redirect URI. The app displays its exact URI under Setup.
4. Open the URL, enter the client ID (NOT secret), and sign in. OAuth uses PKCE and state; session tokens are stored in sessionStorage. Closing the session can require sign-in again.
5. Open the official Spotify app on another device. In Player > Devices, select it. Search or use Library to start playback.
6. Register the hosted URL as a test widget in the Cloud Phone developer portal: https://developer.cloudfone.com/docs/guides/your-first-widget/ . Test OAuth redirects and D-pad on the simulator and real phone.

## Controls
Arrow keys move through focusable controls, Enter activates, and Escape/BrowserBack/SoftRight returns to Player where appropriate. Search supports text entry. Search results and library items start playback on selected device. Player supports play/pause, next/previous, shuffle, repeat, volume where available, and manual refresh. No automatic polling.

## Limitations
Spotify's 2026 Development Mode API limits and account eligibility apply. Some endpoints may be unavailable to an app; errors are displayed. OAuth may require a supported browser if Cloud Phone cannot complete sign-in. Not tested against a live Spotify account or actual Cloud Phone device. Review Spotify developer terms before distributing. Do not present as an official Spotify app.


## Windows-hosted Node.js mode (optional)

The existing GitHub Pages / PKCE mode and Direct Audio panel remain available. The Node mode serves the same keypad UI but keeps OAuth access/refresh tokens and client secret on the Windows host. No dependencies are required (Node.js 22+).

1. Clone this branch and open PowerShell in the repository root.
2. Create a Spotify Web API app and register the exact callback `http://127.0.0.1:8765/callback` for local testing. For your phone, also register `https://YOUR-HOST/callback` using the actual HTTPS hostname.
3. Set environment variables for your current terminal (never commit or share your secret):

```powershell
$env:SPOTIFY_CLIENT_ID = "your-client-id"
$env:SPOTIFY_CLIENT_SECRET = "your-client-secret"
$env:PUBLIC_ORIGIN = "http://127.0.0.1:8765"
node server.cjs
```

4. On Windows, open the official Spotify desktop application, log into the same Premium account, and start playing a track so Spotify Connect discovers the device. Open the controller at http://127.0.0.1:8765, select Sign in with Spotify, then Player > Devices > your Windows device. The Windows Spotify client is the authorized playback endpoint; it must remain running and online.
5. For Cloud Phone access, put a trusted HTTPS reverse proxy or private tunnel in front of the loopback service (127.0.0.1:8765). Set PUBLIC_ORIGIN to the exact public HTTPS origin and restart Node. Use access restrictions appropriate to your account, keep the server private, and register that origin in the Cloud Phone widget portal. Open the hosted origin on the phone and sign in there; the browser must support redirects, cookies, fetch, and modern JavaScript. Do not expose the raw HTTP port or use the GitHub Pages URL as the Node callback. Sessions expire after 24 hours and are lost when Node restarts; sign in again.
6. Use arrows to navigate, Enter to activate, and Escape/BrowserBack/SoftRight to return to Player. Search, library, metadata, devices and playback controls use Spotify's Web API; available actions depend on account, app and device restrictions.

### Phone audio capability test

Under Setup, open **Test phone audio (non-DRM)** and select Play test tone. This uses an original, generated 440 Hz, two-second PCM WAV served by Node; no Spotify data is involved. Confirm audibility and playback completion on the actual handset; record device model, firmware, result and any error. The existing Direct Audio panel can separately test an authorized HTTPS audio library. Neither path is a Spotify audio stream.

Run `node --test server.test.cjs` for offline tests of OAuth state, refresh, authenticated playback routing, logout and WAV validity/delivery. These use mocked Spotify responses; a real Premium account, Windows Spotify client and handset are required for live verification.

Spotify's official client handles protected playback. The controller does not retrieve, decode, capture, relay or retransmit Spotify audio to Cloud Phone. Phone speaker playback of Spotify is not implemented; the selected Spotify device outputs the Spotify audio. Spotify OAuth requires HTTPS apart from explicit loopback IPs; see https://developer.spotify.com/documentation/web-api/concepts/redirect_uri and https://developer.spotify.com/documentation/web-api/reference/transfer-a-users-playback.
