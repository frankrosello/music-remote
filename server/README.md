# Audio backend
This is an independent player for audio files you are authorized to distribute. It does not deliver Spotify audio or implement librespot. Keep Spotify Connect in the existing frontend.

Requires Node.js 20+. Create a dedicated music directory containing authorized MP3 or other supported audio files. From server/ run npm start. Default listener is 127.0.0.1:8080; MUSIC_DIR, PORT, HOST and FRONTEND_ORIGIN are configurable. Expose through an HTTPS reverse proxy on a server you control. The Pages app requires an HTTPS backend. This service has no user authentication; do not expose private audio or use it for confidential files. Use a dedicated public/authorized catalog or add authentication before exposing private content. CORS is not access control.

GET /health, /tracks and /audio/:id. Audio supports byte ranges. Open the Audio page in Music Remote and enter the HTTPS server URL. MP3 is recommended for older devices. Actual Cloud Phone compatibility requires testing. No cloud server has been provisioned.
