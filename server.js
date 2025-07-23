const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const { MongoClient } = require('mongodb');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*", // Allow all origins for development. Restrict in production.
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/chat_app'; // Replace with your MongoDB Atlas URI

let db;

// Store connected users and their rooms
const users = {}; // { socketId: { username: 'user', room: 'roomName' } }

// Connect to MongoDB
MongoClient.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(client => {
        console.log('Connected to MongoDB');
        db = client.db();
    })
    .catch(err => {
        console.error('Failed to connect to MongoDB', err);
    });

function broadcastUserList(room) {
    const usersInRoom = Object.values(users).filter(user => user.room === room).map(user => user.username);
    io.to(room).emit('user list', usersInRoom);
}

io.on('connection', async (socket) => {
    console.log('a user connected');

    // Default room for new connections
    const defaultRoom = 'general';
    socket.join(defaultRoom);
    users[socket.id] = { username: 'Anonymous', room: defaultRoom }; // Initial user info
    console.log(`User ${socket.id} joined room: ${defaultRoom}`);
    broadcastUserList(defaultRoom);

    // Load messages for the default room and send to client
    try {
        const messages = await db.collection('messages').find({ room: defaultRoom }).sort({ timestamp: 1 }).toArray();
        socket.emit('history', messages);
    } catch (err) {
        console.error('Error loading messages from DB', err);
    }

    socket.on('set username', (username) => {
        if (users[socket.id]) {
            const oldRoom = users[socket.id].room;
            users[socket.id].username = username;
            broadcastUserList(oldRoom);
        }
    });

    socket.on('join room', async (roomName) => {
        const oldRoom = users[socket.id] ? users[socket.id].room : null;

        if (oldRoom && oldRoom !== roomName) {
            socket.leave(oldRoom);
            console.log(`User ${socket.id} left room: ${oldRoom}`);
            broadcastUserList(oldRoom); // Update old room's user list
        }

        socket.join(roomName);
        users[socket.id] = { ...users[socket.id], room: roomName };
        console.log(`User ${socket.id} joined room: ${roomName}`);
        broadcastUserList(roomName); // Update new room's user list

        // Load messages for the new room and send to client
        try {
            const messages = await db.collection('messages').find({ room: roomName }).sort({ timestamp: 1 }).toArray();
            socket.emit('history', messages);
        } catch (err) {
            console.error('Error loading messages for new room from DB', err);
        }
    });

    socket.on('chat message', async (msg) => {
        console.log('message: ' + msg.username + ': ' + msg.message + ' in room: ' + msg.room);
        const messageWithTimestamp = { ...msg, timestamp: new Date() };
        try {
            await db.collection('messages').insertOne(messageWithTimestamp);
            io.to(msg.room).emit('chat message', messageWithTimestamp); // Broadcast to specific room
        } catch (err) {
            console.error('Error saving message to DB', err);
        }
    });

    socket.on('disconnect', () => {
        console.log('user disconnected');
        if (users[socket.id]) {
            const room = users[socket.id].room;
            delete users[socket.id];
            broadcastUserList(room); // Update user list on disconnect
        }
    });
});

server.listen(PORT, () => {
    console.log(`listening on *:${PORT}`);
});
