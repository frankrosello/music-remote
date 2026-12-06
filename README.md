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
