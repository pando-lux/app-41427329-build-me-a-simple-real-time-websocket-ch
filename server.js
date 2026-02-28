const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;

// Serve static files from /public
app.use(express.static(path.join(__dirname, 'public')));

// rooms: Map<roomName, Set<{ws, username}>>
const rooms = new Map();

function getRoomUsers(roomName) {
  const room = rooms.get(roomName);
  if (!room) return [];
  return Array.from(room).map(client => client.username);
}

function broadcast(roomName, message, excludeWs = null) {
  const room = rooms.get(roomName);
  if (!room) return;
  const data = JSON.stringify(message);
  for (const client of room) {
    if (client.ws !== excludeWs && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(data);
    }
  }
}

function broadcastAll(roomName, message) {
  const room = rooms.get(roomName);
  if (!room) return;
  const data = JSON.stringify(message);
  for (const client of room) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(data);
    }
  }
}

function leaveRoom(ws, roomName, username) {
  const room = rooms.get(roomName);
  if (!room) return;

  for (const client of room) {
    if (client.ws === ws) {
      room.delete(client);
      break;
    }
  }

  if (room.size === 0) {
    rooms.delete(roomName);
  } else {
    broadcastAll(roomName, {
      type: 'system',
      text: `${username} left the room`,
      timestamp: new Date().toISOString()
    });
    broadcastAll(roomName, {
      type: 'user_list',
      users: getRoomUsers(roomName)
    });
  }
}

wss.on('connection', (ws) => {
  let currentRoom = null;
  let currentUsername = null;

  ws.on('message', (rawData) => {
    let msg;
    try {
      msg = JSON.parse(rawData.toString());
    } catch {
      return;
    }

    if (msg.type === 'join') {
      const { room = 'general', username } = msg;
      if (!username || !username.trim()) return;

      currentRoom = room.trim() || 'general';
      currentUsername = username.trim();

      if (!rooms.has(currentRoom)) {
        rooms.set(currentRoom, new Set());
      }
      rooms.get(currentRoom).add({ ws, username: currentUsername });

      // Confirm join to the user
      ws.send(JSON.stringify({
        type: 'joined',
        room: currentRoom,
        username: currentUsername
      }));

      // Send current user list to the joining user
      ws.send(JSON.stringify({
        type: 'user_list',
        users: getRoomUsers(currentRoom)
      }));

      // Notify others
      broadcast(currentRoom, {
        type: 'system',
        text: `${currentUsername} joined the room`,
        timestamp: new Date().toISOString()
      }, ws);

      // Broadcast updated user list to all
      broadcastAll(currentRoom, {
        type: 'user_list',
        users: getRoomUsers(currentRoom)
      });

    } else if (msg.type === 'message') {
      if (!currentRoom || !currentUsername) return;
      const text = (msg.text || '').trim();
      if (!text) return;

      broadcastAll(currentRoom, {
        type: 'message',
        from: currentUsername,
        text,
        timestamp: new Date().toISOString()
      });

    } else if (msg.type === 'leave') {
      if (currentRoom && currentUsername) {
        leaveRoom(ws, currentRoom, currentUsername);
        currentRoom = null;
        currentUsername = null;
      }
    }
  });

  ws.on('close', () => {
    if (currentRoom && currentUsername) {
      leaveRoom(ws, currentRoom, currentUsername);
    }
  });

  ws.on('error', () => {
    if (currentRoom && currentUsername) {
      leaveRoom(ws, currentRoom, currentUsername);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Chat server running on port ${PORT}`);
});
