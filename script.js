document.addEventListener('DOMContentLoaded', () => {
    const usernameInput = document.getElementById('usernameInput');
    const messageInput = document.getElementById('messageInput');
    const sendButton = document.getElementById('sendButton');
    const messagesDiv = document.getElementById('messages');
    const currentUserDisplay = document.getElementById('currentUserDisplay');
    const roomSelect = document.getElementById('roomSelect');
    const userListUl = document.getElementById('users');

    const socket = io('http://localhost:3000'); // Connect to your backend URL

    let currentRoom = 'general'; // Default room

    // Load username from localStorage if available
    const savedUsername = localStorage.getItem('chatUsername');
    if (savedUsername) {
        usernameInput.value = savedUsername;
        currentUserDisplay.textContent = `Logged in as: ${savedUsername}`;
        socket.emit('set username', savedUsername); // Inform server about username
    }

    // Set initial room selection and join the room
    if (roomSelect) {
        roomSelect.value = currentRoom;
        socket.emit('join room', currentRoom);
    }

    // Handle room change
    if (roomSelect) {
        roomSelect.addEventListener('change', () => {
            currentRoom = roomSelect.value;
            socket.emit('join room', currentRoom);
            messagesDiv.innerHTML = ''; // Clear messages when changing room
        });
    }

    sendButton.addEventListener('click', () => {
        const username = usernameInput.value.trim();
        const message = messageInput.value.trim();

        if (username && message) {
            // Save username to localStorage
            localStorage.setItem('chatUsername', username);
            currentUserDisplay.textContent = `Logged in as: ${username}`;
            socket.emit('set username', username); // Inform server about username change
            socket.emit('chat message', { username, message, room: currentRoom });
            messageInput.value = '';
        }
    });

    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendButton.click();
        }
    });

    function appendMessage(username, message, type, timestamp) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message', type);

        const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        messageElement.innerHTML = `<div class="username">${username}</div><div>${message}</div><div class="timestamp">${time}</div>`;
        messagesDiv.appendChild(messageElement);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }

    // Handle receiving message history
    socket.on('history', (historyMessages) => {
        messagesDiv.innerHTML = ''; // Clear existing messages
        historyMessages.forEach(msg => {
            const type = (msg.username === usernameInput.value.trim()) ? 'sent' : 'received';
            appendMessage(msg.username, msg.message, type, msg.timestamp);
        });
    });

    socket.on('chat message', (data) => {
        // Only display messages for the current room
        if (data.room === currentRoom) {
            const type = (data.username === usernameInput.value.trim()) ? 'sent' : 'received';
            appendMessage(data.username, data.message, type, data.timestamp);
        }
    });

    // Handle user list updates
    socket.on('user list', (users) => {
        userListUl.innerHTML = ''; // Clear existing user list
        users.forEach(user => {
            const li = document.createElement('li');
            li.textContent = user;
            userListUl.appendChild(li);
        });
    });
});
