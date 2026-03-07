import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

const ChatContext = createContext();

export const useChat = () => useContext(ChatContext);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';
const socket = io(SOCKET_URL);

export const ChatProvider = ({ children }) => {
  const [username, setUsername] = useState('Anonymous');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [currentRoom, setCurrentRoom] = useState('general');
  const [rooms, setRooms] = useState(['general', 'tech', 'random']);
  const [usersInRoom, setUsersInRoom] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const messagesEndRef = useRef(null);
  const { currentUser } = useAuth();

  useEffect(() => {
    if (currentUser) {
      const newUsername = currentUser.displayName || `User_${currentUser.uid.substring(0,4)}`;
      setUsername(newUsername);
      socket.emit('set username', newUsername);
    }
  }, [currentUser]);

  useEffect(() => {
    socket.on('connect', () => {
      console.log('Connected to socket server');
      socket.emit('join room', currentRoom);
      socket.emit('get rooms');
    });

    socket.on('history', (history) => {
      setMessages(history);
      scrollToBottom();
    });

    socket.on('chat message', (msg) => {
      setMessages((prevMessages) => [...prevMessages, msg]);
      scrollToBottom();
    });

    socket.on('user list', (users) => {
      setUsersInRoom(users);
    });

    socket.on('room list', (updatedRooms) => {
      setRooms(updatedRooms);
    });

    socket.on('typing', (typing) => {
      setTypingUsers(typing);
    });

    return () => {
      socket.off('connect');
      socket.off('history');
      socket.off('chat message');
      socket.off('user list');
      socket.off('room list');
      socket.off('typing');
    };
  }, [currentRoom]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessage = () => {
    if (message.trim()) {
      socket.emit('chat message', { room: currentRoom, message: message.trim() });
      setMessage('');
    }
  };

  const handleRoomChange = (newRoom) => {
    setCurrentRoom(newRoom);
    socket.emit('join room', newRoom);
  };

  const createRoom = (roomName) => {
    if (roomName.trim()) {
        socket.emit('create room', roomName.trim());
    }
  };

  const editMessage = (messageId, newContent) => {
    socket.emit('edit message', { messageId, newContent, room: currentRoom });
  };

  const deleteMessage = (messageId) => {
    socket.emit('delete message', { messageId, room: currentRoom });
  };

  const value = {
    socket,
    username,
    message,
    setMessage,
    messages,
    currentRoom,
    handleRoomChange,
    rooms,
    createRoom,
    usersInRoom,
    typingUsers,
    sendMessage,
    editMessage,
    deleteMessage,
    messagesEndRef,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};