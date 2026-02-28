# WebSocket Chat App

## Overview
Real-time multi-room chat application built with Node.js, Express, and the `ws` WebSocket library.
Single HTML page frontend served by Express — no build step required.

## Architecture
- **Tier**: 2 (Node.js + PM2 + nginx)
- **Server**: `server.js` — Express static file server + `ws` WebSocket server on the same HTTP server instance
- **Client**: `public/index.html` — embedded CSS + JS, no external dependencies

## Key Decisions
- WebSocket server is attached to the same HTTP server as Express (shares port), so nginx can proxy both HTTP and `ws://` on a single port
- Server binds to `0.0.0.0` and reads port from `process.env.PORT` (defaults 3000)
- Client uses `ws://` or `wss://` based on `location.protocol`, with `window.location.host` — no hardcoded localhost
- Rooms stored as `Map<roomName, Set<{ws, username}>>` in memory (no persistence)

## Message Protocol

| Direction | Type | Payload |
|-----------|------|---------|
| Client → Server | `join` | `{ room, username }` |
| Client → Server | `message` | `{ text }` |
| Client → Server | `leave` | _(empty)_ |
| Server → Client | `joined` | `{ room, username }` |
| Server → Client | `message` | `{ from, text, timestamp }` |
| Server → Client | `system` | `{ text, timestamp }` |
| Server → Client | `user_list` | `{ users: string[] }` |

## Features
- Username + room picker on load (inline form)
- Real-time broadcast to all users in the same room
- Join/leave system notifications
- Live user list sidebar
- Dark theme with chat bubbles (own messages right-aligned, others left)
- Responsive — sidebar hidden on small screens

## Running
```bash
npm install
npm start       # node server.js
```

## Files Changed
- `package.json` — created
- `server.js` — created
- `public/index.html` — created
