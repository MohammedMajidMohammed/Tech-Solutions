const socket = io();

document.addEventListener('DOMContentLoaded', () => {
    const authSection = document.getElementById('auth-section');
    const activeChatsSection = document.getElementById('active-chats-section');
    const adminCodeInput = document.getElementById('admin-code');
    const loginBtn = document.getElementById('login-btn');
    const userList = document.getElementById('user-list');
    const chatDashboard = document.getElementById('chat-dashboard');
    const welcomeMessage = document.getElementById('welcome-message');
    const currentChatTitle = document.getElementById('current-chat-title');
    const adminChatMessages = document.getElementById('admin-chat-messages');
    const adminReplyInput = document.getElementById('admin-reply-input');
    const adminSendBtn = document.getElementById('admin-send-btn');

    let activeUsers = {};
    let currentActiveUserId = null;

    // Login Logic
    loginBtn.addEventListener('click', () => {
        const code = adminCodeInput.value.trim();
        if(code) {
            socket.emit('register_admin', code);
        }
    });

    socket.on('admin_registered', (data) => {
        if(data.success) {
            authSection.classList.add('hidden');
            activeChatsSection.classList.remove('hidden');
            
            // Sync historical data from server memory
            activeUsers = data.sessions;
            userList.innerHTML = '';
            
            for (const userId in activeUsers) {
                // Ensure unread field exists
                activeUsers[userId].unread = 0;
                
                // Only load users who have sent messages or are currently active
                if(activeUsers[userId].messages.length > 0) {
                    addUserToList(userId);
                    if(!activeUsers[userId].active) {
                        markUserDisconnected(userId);
                    }
                    
                    // Count unread (any client message since we just loaded)
                    const unreadMsgs = activeUsers[userId].messages.filter(m => m.sender === 'client').length;
                    activeUsers[userId].unread = unreadMsgs;
                    updateUserBadge(userId);
                }
            }
            
        } else {
            alert('رمز مسؤل خاطئ!');
        }
    });

    // Receive live message from user
    socket.on('admin_receive_message', (data) => {
        const { userId, message } = data;
        
        if (!activeUsers[userId]) {
            activeUsers[userId] = {
                messages: [],
                unread: 0,
                active: true
            };
            addUserToList(userId);
        }
        
        activeUsers[userId].messages.push({ sender: 'client', text: message });
        
        if (currentActiveUserId === userId) {
            renderMessages(userId);
        } else {
            activeUsers[userId].unread += 1;
            updateUserBadge(userId);
        }
    });

    // User disconnected
    socket.on('user_disconnected', (userId) => {
        if(activeUsers[userId]) {
            activeUsers[userId].active = false;
            markUserDisconnected(userId);
        }
    });

    function markUserDisconnected(userId) {
        const userEl = document.getElementById(`user-${userId}`);
        if(userEl && !userEl.textContent.includes('(غادر)')) {
            userEl.style.opacity = '0.5';
            userEl.querySelector('.user-name-label').textContent += ' (غادر)';
        }
    }

    function addUserToList(userId) {
        const li = document.createElement('li');
        li.className = 'user-item';
        li.id = `user-${userId}`;
        li.innerHTML = `
            <span class="user-name-label">زائر ${userId.substring(0, 4)}</span>
            <span class="unread-badge hidden">0</span>
        `;
        li.addEventListener('click', () => selectUser(userId));
        userList.appendChild(li);
    }

    function updateUserBadge(userId) {
        const li = document.getElementById(`user-${userId}`);
        const badge = li.querySelector('.unread-badge');
        const unreadCount = activeUsers[userId].unread;
        
        if(unreadCount > 0) {
            badge.textContent = unreadCount;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    }

    function selectUser(userId) {
        document.querySelectorAll('.user-item').forEach(el => el.classList.remove('active'));
        document.getElementById(`user-${userId}`).classList.add('active');
        
        activeUsers[userId].unread = 0;
        updateUserBadge(userId);
        
        currentActiveUserId = userId;
        welcomeMessage.classList.add('hidden');
        chatDashboard.classList.remove('hidden');
        
        const isOffline = !activeUsers[userId].active;
        currentChatTitle.textContent = `محادثة مع زائر ${userId.substring(0, 4)}${isOffline ? ' (غادر الموقع)' : ''}`;
        
        adminReplyInput.disabled = isOffline;
        adminSendBtn.disabled = isOffline;
        if(isOffline) adminReplyInput.placeholder = "الزائر غير متصل حالياً...";
        else adminReplyInput.placeholder = "اكتب ردك هنا...";
        
        renderMessages(userId);
    }

    function renderMessages(userId) {
        adminChatMessages.innerHTML = '';
        const messages = activeUsers[userId].messages;
        messages.forEach(msg => {
            const div = document.createElement('div');
            div.className = `message ${msg.sender}`;
            div.innerHTML = `<div class="msg-bubble">${msg.text}</div>`;
            adminChatMessages.appendChild(div);
        });
        adminChatMessages.scrollTop = adminChatMessages.scrollHeight;
    }

    const sendReply = () => {
        if (!currentActiveUserId || !activeUsers[currentActiveUserId].active) return;
        
        const text = adminReplyInput.value.trim();
        if (text) {
            activeUsers[currentActiveUserId].messages.push({ sender: 'admin-reply', text: text });
            renderMessages(currentActiveUserId);
            
            socket.emit('admin_reply', { userId: currentActiveUserId, message: text });
            adminReplyInput.value = '';
        }
    };

    adminSendBtn.addEventListener('click', sendReply);
    adminReplyInput.addEventListener('keypress', (e) => {
        if(e.key === 'Enter') sendReply();
    });
});
