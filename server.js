const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const { MongoClient, ObjectId } = require('mongodb'); // Import ObjectId
require('dotenv').config(); // Load environment variables from .env file

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: process.env.FRONTEND_URL || "*", // Use environment variable for frontend URL
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI; // Get MongoDB URI from environment variable

if (!MONGODB_URI) {
    console.error("Error: MONGODB_URI is not defined in environment variables.");
    process.exit(1);
}

let db;

// Connect to MongoDB
MongoClient.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(client => {
        console.log('Connected to MongoDB');
        db = client.db();
    })
    .catch(err => {
        console.error('Failed to connect to MongoDB:', err.message);
        process.exit(1); // Exit process if DB connection fails
    });

// Store connected users and their rooms
const users = {}; // { socketId: { username: 'user', room: 'roomName', avatar: '...' } }
const typingUsers = {}; // { roomName: [username1, username2] }

// Simple hash function to get a color from a string
const FNV1a = (str) => {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return hash >>> 0;
};

// Generate a simple, consistent SVG avatar based on username
const generateAvatar = (username) => {
    const colors = ['#f44336', '#e91e63', '#9c27b0', '#673ab7', '#3f51b5', '#2196f3', '#03a9f4', '#00bcd4', '#009688', '#4caf50', '#8bc34a', '#cddc39', '#ffeb3b', '#ffc107', '#ff9800', '#ff5722', '#795548', '#607d8b'];
    const colorIndex = FNV1a(username) % colors.length;
    const bgColor = colors[colorIndex];
    const initial = username.charAt(0).toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
                    <rect width="40" height="40" fill="${bgColor}"></rect>
                    <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-size="20" font-family="sans-serif">${initial}</text>
                 </svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
};


const rooms = new Set(['general', 'tech', 'random']);

function broadcastUserList(room) {
    const usersInRoom = Object.values(users)
        .filter(user => user.room === room)
        .map(user => ({ username: user.username, avatar: user.avatar }));
    io.to(room).emit('user list', usersInRoom);
}

function broadcastTypingUsers(room) {
    io.to(room).emit('typing', typingUsers[room] || []);
}

function broadcastRoomList() {
    io.emit('room list', Array.from(rooms));
}

io.on('connection', async (socket) => {
    console.log('a user connected');

    // Send initial room list
    socket.emit('room list', Array.from(rooms));

    const defaultRoom = 'general';
    const initialUsername = `Anonymous_${socket.id.substring(0, 4)}`;
    const avatar = generateAvatar(initialUsername);

    socket.join(defaultRoom);
    users[socket.id] = { username: initialUsername, room: defaultRoom, avatar };
    console.log(`User ${socket.id} (${initialUsername}) joined room: ${defaultRoom}`);
    broadcastUserList(defaultRoom);
    broadcastTypingUsers(defaultRoom);

    try {
        const messages = await db.collection('messages').find({ room: defaultRoom }).sort({ timestamp: 1 }).toArray();
        socket.emit('history', messages);
    } catch (err) {
        console.error('Error loading messages from DB for default room:', err.message);
    }

    socket.on('create room', (roomName) => {
        if (roomName && !rooms.has(roomName)) {
            rooms.add(roomName);
            broadcastRoomList();
            console.log(`New room created: ${roomName}`);
        }
    });

    socket.on('get rooms', () => {
        socket.emit('room list', Array.from(rooms));
    });

    socket.on('set username', (username) => {
        if (users[socket.id]) {
            const user = users[socket.id];
            user.username = username;
            user.avatar = generateAvatar(username); // Regenerate avatar for new username
            broadcastUserList(user.room);
        }
    });

    socket.on('join room', async (roomName) => {
        const oldRoom = users[socket.id] ? users[socket.id].room : null;

        if (oldRoom && oldRoom !== roomName) {
            socket.leave(oldRoom);
            console.log(`User ${socket.id} left room: ${oldRoom}`);
            broadcastUserList(oldRoom); // Update old room's user list
            // Remove user from typing list of old room
            if (typingUsers[oldRoom]) {
                typingUsers[oldRoom] = typingUsers[oldRoom].filter(u => u !== users[socket.id].username);
                broadcastTypingUsers(oldRoom);
            }
        }

        socket.join(roomName);
        users[socket.id] = { ...users[socket.id], room: roomName };
        console.log(`User ${socket.id} joined room: ${roomName}`);
        broadcastUserList(roomName); // Update new room's user list
        broadcastTypingUsers(roomName);

        // Load messages for the new room and send to client
        try {
            const messages = await db.collection('messages').find({ room: roomName }).sort({ timestamp: 1 }).toArray();
            socket.emit('history', messages);
        } catch (err) {
            console.error(`Error loading messages for room ${roomName} from DB:`, err.message);
        }
    });

    socket.on('typing', () => {
        const user = users[socket.id];
        if (user && user.username && user.room) {
            if (!typingUsers[user.room]) {
                typingUsers[user.room] = [];
            }
            if (!typingUsers[user.room].includes(user.username)) {
                typingUsers[user.room].push(user.username);
                broadcastTypingUsers(user.room);
            }
        }
    });

    socket.on('stopped typing', () => {
        const user = users[socket.id];
        if (user && user.username && user.room && typingUsers[user.room]) {
            typingUsers[user.room] = typingUsers[user.room].filter(u => u !== user.username);
            broadcastTypingUsers(user.room);
        }
    });

    socket.on('chat message', async (msg) => {
        const user = users[socket.id];
        if (!user) return; // Ignore messages from unknown users

        console.log(`message: ${user.username}: ${msg.message} in room: ${msg.room}`);
        const messageToSave = {
            ...msg,
            username: user.username,
            avatar: user.avatar, // Add avatar to the message
            timestamp: new Date()
        };

        try {
            const result = await db.collection('messages').insertOne(messageToSave);
            const savedMessage = { _id: result.insertedId, ...messageToSave };
            io.to(msg.room).emit('chat message', savedMessage);

            // Remove user from typing list after sending a message
            if (typingUsers[msg.room]) {
                typingUsers[msg.room] = typingUsers[msg.room].filter(u => u !== user.username);
                broadcastTypingUsers(msg.room);
            }
        } catch (err) {
            console.error('Error saving message to DB:', err.message);
        }
    });

    socket.on('edit message', async ({ messageId, newContent, room }) => {
        try {
            const result = await db.collection('messages').updateOne(
                { _id: new ObjectId(messageId) },
                { $set: { message: newContent, edited: true, timestamp: new Date() } }
            );
            if (result.modifiedCount > 0) {
                const updatedMessage = await db.collection('messages').findOne({ _id: new ObjectId(messageId) });
                io.to(room).emit('message updated', updatedMessage);
            }
        } catch (err) {
            console.error('Error editing message:', err.message);
        }
    });

    socket.on('delete message', async ({ messageId, room }) => {
        try {
            const result = await db.collection('messages').deleteOne({ _id: new ObjectId(messageId) });
            if (result.deletedCount > 0) {
                io.to(room).emit('message deleted', { messageId });
            }
        } catch (err) {
            console.error('Error deleting message:', err.message);
        }
    });

    socket.on('disconnect', () => {
        console.log('user disconnected');
        if (users[socket.id]) {
            const room = users[socket.id].room;
            // Remove from typing list
            if (typingUsers[room]) {
                typingUsers[room] = typingUsers[room].filter(u => u !== users[socket.id].username);
                broadcastTypingUsers(room);
            }
            delete users[socket.id];
            broadcastUserList(room); // Update user list on disconnect
        }
    });
});

server.listen(PORT, () => {
    console.log(`listening on *:${PORT}`);
});

