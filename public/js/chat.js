const socket = io();

document.addEventListener('DOMContentLoaded', () => {
    const chatBtn = document.getElementById('chat-button');
    const chatWindow = document.getElementById('chat-window');
    const closeBtn = document.getElementById('close-chat');
    const sendBtn = document.getElementById('send-btn');
    const chatInput = document.getElementById('chat-input');
    const chatMessages = document.getElementById('chat-messages');

    // Toggle Chat Window
    const toggleChat = () => {
        chatWindow.classList.toggle('hidden');
        if(!chatWindow.classList.contains('hidden')) {
            chatInput.focus();
            chatBtn.classList.remove('pulse');
        }
    };

    chatBtn.addEventListener('click', toggleChat);
    closeBtn.addEventListener('click', toggleChat);

    // Send Message
    const sendMessage = () => {
        const text = chatInput.value.trim();
        if (text) {
            appendMessage('user', text);
            socket.emit('user_message', text);
            chatInput.value = '';
            // scroll to bottom
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
    };

    sendBtn.addEventListener('click', sendMessage);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });

    // Receive Message from Admin
    socket.on('receive_admin_reply', (msg) => {
        appendMessage('bot', msg);
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
        // Notify user if window is closed
        if(chatWindow.classList.contains('hidden')) {
            chatBtn.classList.add('pulse');
        }
    });

    function appendMessage(sender, text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${sender}`;
        msgDiv.innerHTML = `<div class="msg-bubble">${text}</div>`;
        chatMessages.appendChild(msgDiv);
    }
});
