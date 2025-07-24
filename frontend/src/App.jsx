import React, { useState, useRef } from 'react';
import { useChat } from './ChatContext.jsx';
import { useAuth } from './AuthContext.jsx';
import AuthForm from './components/AuthForm.jsx';
import './index.css'; // Import Tailwind CSS
import EmojiPicker from 'emoji-picker-react';

function App() {
  const {
    username,
    message,
    setMessage,
    messages,
    currentRoom,
    handleRoomChange,
    rooms, // Get rooms from context
    createRoom, // Get createRoom from context
    usersInRoom,
    typingUsers,
    sendMessage,
    editMessage,
    deleteMessage,
    messagesEndRef,
  } = useChat();

  const { currentUser, logout } = useAuth();
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const imageInputRef = useRef(null);
  const [newRoomName, setNewRoomName] = useState('');
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingMessageContent, setEditingMessageContent] = useState('');

  const handleCreateRoom = () => {
    if (newRoomName.trim()) {
      createRoom(newRoomName.trim());
      setNewRoomName('');
    }
  };

  const onEmojiClick = (event, emojiObject) => {
    setMessage(prevMsg => prevMsg + emojiObject.emoji);
    setShowEmojiPicker(false);
  };

  const handleImageUploadClick = () => {
    imageInputRef.current.click();
  };

  const handleImageChange = (e) => {
    if (e.target.files[0]) {
      // Placeholder for image upload logic
      console.log("Selected file:", e.target.files[0]);
    }
  };

  const handleEditClick = (msg) => {
    setEditingMessageId(msg._id);
    setEditingMessageContent(msg.message);
  };

  const handleSaveEdit = (messageId) => {
    editMessage(messageId, editingMessageContent);
    setEditingMessageId(null);
    setEditingMessageContent('');
  };

  const handleCancelEdit = () => {
    setEditingMessageId(null);
    setEditingMessageContent('');
  };

  return (
    <div className="flex flex-col h-screen bg-gray-100 items-center justify-center">
      {!currentUser ? (
        <AuthForm />
      ) : (
        <div className="flex flex-col bg-white rounded-lg shadow-lg w-full max-w-4xl h-3/4 overflow-hidden">
          <div className="bg-blue-600 text-white p-4 text-center">
            <h2 className="text-xl font-bold">Open Chat</h2>
            <p className="text-sm text-blue-200">Logged in as: {username}</p>
            <button
              onClick={logout}
              className="mt-2 bg-red-500 hover:bg-red-600 text-white text-xs px-3 py-1 rounded-md"
            >
              Logout
            </button>
          </div>

          <div className="p-3 bg-gray-50 border-b border-gray-200 flex items-center justify-center space-x-4">
            <div>
              <label htmlFor="roomSelect" className="mr-2 font-semibold text-gray-700">Select Room:</label>
              <select id="roomSelect" value={currentRoom} onChange={(e) => handleRoomChange(e.target.value)} className="p-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {rooms.map(room => (
                  <option key={room} value={room}>{room}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center">
              <input 
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="New room name"
                className="p-2 border border-gray-300 rounded-l-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyPress={(e) => e.key === 'Enter' && handleCreateRoom()}
              />
              <button onClick={handleCreateRoom} className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-r-md text-sm">Create</button>
            </div>
          </div>

            

          <div className="flex flex-grow overflow-hidden">
            <div className="flex-grow p-4 overflow-y-auto bg-gray-100">
              {messages.map((msg, index) => (
                <div key={index} className={`flex items-start mb-4 ${msg.username === username ? 'justify-end' : 'justify-start'}`}>
                  <div className={`flex items-center max-w-[80%] ${msg.username === username ? 'flex-row-reverse' : 'flex-row'}`}>
                    <img src={msg.avatar} alt={`${msg.username}'s avatar`} className="w-8 h-8 rounded-full mx-2" />
                    <div className={`p-3 rounded-lg ${msg.username === username ? 'bg-green-200' : 'bg-white border border-gray-200'}`}>
                      <div className="font-bold text-blue-700 text-sm">{msg.username}</div>
                      {editingMessageId === msg._id ? (
                        <input
                          type="text"
                          value={editingMessageContent}
                          onChange={(e) => setEditingMessageContent(e.target.value)}
                          className="w-full p-1 border rounded-md"
                        />
                      ) : msg.imageUrl ? (
                        <img src={msg.imageUrl} alt="Uploaded" className="max-w-full h-auto rounded-md mt-1" />
                      ) : (
                        <div className="text-gray-800">{msg.message}</div>
                      )}
                      <div className="text-xs text-gray-500 text-right mt-1 flex justify-between items-center">
                        <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} {msg.edited && '(edited)'}</span>
                        {msg.username === username && editingMessageId !== msg._id && (
                          <div>
                            <button onClick={() => handleEditClick(msg)} className="ml-2 text-blue-500 hover:text-blue-700 text-xs">Edit</button>
                            <button onClick={() => deleteMessage(msg._id)} className="ml-2 text-red-500 hover:text-red-700 text-xs">Delete</button>
                          </div>
                        )}
                        {editingMessageId === msg._id && (
                          <div>
                            <button onClick={() => handleSaveEdit(msg._id)} className="ml-2 text-green-500 hover:text-green-700 text-xs">Save</button>
                            <button onClick={handleCancelEdit} className="ml-2 text-gray-500 hover:text-gray-700 text-xs">Cancel</button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="w-48 bg-gray-50 border-l border-gray-200 p-4 overflow-y-auto">
              <h3 className="text-sm font-semibold text-gray-600 mb-2">Users in Room</h3>
              <ul className="list-none p-0 m-0">
                {usersInRoom.map((user, index) => (
                  <li key={index} className="flex items-center py-2 text-gray-700 text-sm">
                    <div className="relative mr-2">
                      <img src={user.avatar} alt={`${user.username}'s avatar`} className="w-6 h-6 rounded-full" />
                      <span className="absolute bottom-0 right-0 block h-2 w-2 rounded-full bg-green-500 border-2 border-white"></span>
                    </div>
                    <span>{user.username}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {typingUsers.length > 0 && (
            <div className="p-2 text-sm text-gray-600 bg-gray-100 border-t border-gray-200">
              {typingUsers.filter(user => user !== username).join(', ')} is typing...
            </div>
          )}

          <div className="relative flex p-4 border-t border-gray-200 bg-gray-50">
            <input
              type="text"
              id="usernameInput"
              placeholder="Enter your username"
              value={username}
              onChange={(e) => { /* Handled by AuthContext and ChatContext */ }}
              className="w-24 p-2 border border-gray-300 rounded-md mr-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              autocomplete="off"
              disabled // Disable username input when logged in
            />
            <input
              type="text"
              id="messageInput"
              placeholder="Type your message..."
              value={message}
              onChange={setMessage} // Use setMessage from ChatContext
              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
              className="flex-grow p-2 border border-gray-300 rounded-md mr-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              autocomplete="off"
            />
            <button
              onClick={() => setShowEmojiPicker(val => !val)}
              className="bg-yellow-400 text-white px-4 py-2 rounded-md text-sm hover:bg-yellow-500 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 mr-2"
            >
              😊
            </button>
            <input
              type="file"
              accept="image/*"
              ref={imageInputRef}
              onChange={handleImageChange}
              className="hidden"
            />
            <button
              onClick={handleImageUploadClick}
              className="bg-green-500 text-white px-4 py-2 rounded-md text-sm hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 mr-2"
            >
              🖼️
            </button>
            <button
              id="sendButton"
              onClick={sendMessage}
              className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Send
            </button>
            {showEmojiPicker && (
              <div className="absolute bottom-full right-0 mb-2">
                <EmojiPicker onEmojiClick={onEmojiClick} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;