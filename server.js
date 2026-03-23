const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

let adminSocketId = null;

// Store history in memory
const activeSessions = {};

io.on('connection', (socket) => {
    // By default, assume a normal user connecting
    activeSessions[socket.id] = { id: socket.id, messages: [], active: true };

    console.log(`New connection: ${socket.id}`);

    // Identify if it's the admin
    socket.on('register_admin', (code) => {
        if (code === 'ADMIN_SECURE_123') {
            adminSocketId = socket.id;
            delete activeSessions[socket.id]; // Remove admin from user sessions
            
            console.log('Admin registered:', socket.id);
            // Send back successful registration ALONG WITH all current conversation history
            socket.emit('admin_registered', { 
                success: true,
                sessions: activeSessions
            });
        } else {
            socket.emit('admin_registered', { success: false });
        }
    });

    // When a user sends a message
    socket.on('user_message', (msgContent) => {
        if(!activeSessions[socket.id]) return; // Admin shouldn't do this
        
        console.log(`User ${socket.id} sent: ${msgContent}`);
        
        // Save to memory
        activeSessions[socket.id].messages.push({ sender: 'client', text: msgContent, time: new Date() });
        
        socket.emit('message_ack', msgContent);
        
        // Forward to admin if available right now
        if (adminSocketId) {
            io.to(adminSocketId).emit('admin_receive_message', {
                userId: socket.id,
                message: msgContent
            });
        }
    });

    // When admin replies
    socket.on('admin_reply', ({ userId, message }) => {
        if(activeSessions[userId]) {
            // Save to memory
            activeSessions[userId].messages.push({ sender: 'admin-reply', text: message, time: new Date() });
        }
        console.log(`Admin replying to ${userId}: ${message}`);
        io.to(userId).emit('receive_admin_reply', message);
    });

    socket.on('disconnect', () => {
        console.log(`Disconnected: ${socket.id}`);
        if (socket.id === adminSocketId) {
            adminSocketId = null;
            console.log('Admin disconnected');
        } else {
            if(activeSessions[socket.id]) {
                activeSessions[socket.id].active = false;
                // Notify admin that user left
                if (adminSocketId) {
                    io.to(adminSocketId).emit('user_disconnected', socket.id);
                }
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
