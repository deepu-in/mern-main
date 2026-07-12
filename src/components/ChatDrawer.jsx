import React, { useState, useEffect, useRef } from 'react';
import { X, Send, User as UserIcon, MessageSquare, AlertCircle } from 'lucide-react';

export default function ChatDrawer({ 
  isOpen, 
  onClose, 
  currentUser, 
  token,
  initialActiveChat
}) {
  const [messages, setMessages] = useState([]);
  const [activeChatKey, setActiveChatKey] = useState(null);
  const [typedMessage, setTypedMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && token) {
      fetchMessages();
      // Set up simple intervals to poll for new messages in real-time
      const handle = setInterval(fetchMessages, 4000);
      return () => clearInterval(handle);
    }
  }, [isOpen, token]);

  // Handle opening directly from an item's detail view
  useEffect(() => {
    if (initialActiveChat && isOpen) {
      const key = `${initialActiveChat.item.id}_${initialActiveChat.partnerId}`;
      setActiveChatKey(key);
      
      // Inject dummy message or trigger thread fetch if existing messages don't have it
      fetchMessages().then((latestMessages) => {
        // If thread doesn't have messages yet, we still remain on this key
      });
    }
  }, [initialActiveChat, isOpen]);

  useEffect(() => {
    // Scroll to bottom whenever active chat or messages update
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChatKey, messages]);

  const fetchMessages = async () => {
    if (!token) return [];
    try {
      const response = await fetch('/api/messages', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setMessages(data);
        return data;
      }
    } catch (err) {
      console.error('Error fetching chats:', err);
    }
    return [];
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!typedMessage.trim() || !activeChatKey || !currentUser || !token) return;

    setSending(true);
    setError('');

    // Extract current selected conversation parameters
    const grouped = getGroupedChats();
    const currentChat = grouped.find(g => g.chatKey === activeChatKey);

    let itemId = '';
    let receiverId = '';

    if (currentChat) {
      itemId = currentChat.itemId;
      receiverId = currentChat.partnerId;
    } else if (initialActiveChat) {
      // Chat initialized from details page but has no messages yet
      itemId = initialActiveChat.item.id;
      receiverId = initialActiveChat.partnerId;
    } else {
      setSending(false);
      return;
    }

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          itemId,
          receiverId,
          text: typedMessage.trim()
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send message.');

      setTypedMessage('');
      // Optimistically append the sent message
      setMessages(prev => [...prev, data]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  // Group messages by item and partner
  const getGroupedChats = () => {
    if (!currentUser) return [];

    const groups = {};

    messages.forEach(msg => {
      const partnerId = msg.senderId === currentUser.id ? msg.receiverId : msg.senderId;
      const chatKey = `${msg.itemId}_${partnerId}`;
      if (!groups[chatKey]) {
        groups[chatKey] = [];
      }
      groups[chatKey].push(msg);
    });

    const list = Object.keys(groups).map(key => {
      const msgs = groups[key];
      const first = msgs[0];
      const partnerId = first.senderId === currentUser.id ? first.receiverId : first.senderId;
      const partnerName = first.senderId === currentUser.id ? first.receiverName : first.senderName;
      
      // Sort chronologically inside groups
      msgs.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      return {
        chatKey: key,
        itemId: first.itemId,
        itemTitle: first.itemTitle,
        partnerId,
        partnerName,
        lastMessage: msgs[msgs.length - 1],
        messages: msgs
      };
    });

    // If initialActiveChat has no historical messages, seed it in grouped list so it displays!
    if (initialActiveChat) {
      const initialKey = `${initialActiveChat.item.id}_${initialActiveChat.partnerId}`;
      const exists = list.some(g => g.chatKey === initialKey);
      
      if (!exists) {
        list.unshift({
          chatKey: initialKey,
          itemId: initialActiveChat.item.id,
          itemTitle: initialActiveChat.item.title,
          partnerId: initialActiveChat.partnerId,
          partnerName: initialActiveChat.partnerName,
          lastMessage: {
            id: 'temp',
            itemId: initialActiveChat.item.id,
            itemTitle: initialActiveChat.item.title,
            senderId: initialActiveChat.partnerId,
            senderName: initialActiveChat.partnerName,
            receiverId: currentUser.id,
            receiverName: currentUser.name,
            text: 'Start coordinating return safe spot...',
            timestamp: new Date().toISOString()
          },
          messages: []
        });
      }
    }

    // Sort by latest message timestamp
    return list.sort((a, b) => new Date(b.lastMessage.timestamp).getTime() - new Date(a.lastMessage.timestamp).getTime());
  };

  const groupedChats = getGroupedChats();
  const selectedChat = groupedChats.find(g => g.chatKey === activeChatKey);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 flex justify-end">
      {/* Click outside to close */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Slide Drawer Content */}
      <div className="relative bg-white w-full max-w-xl h-full shadow-2xl flex flex-col z-10 animate-slide-left">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-indigo-400" />
            <h2 className="font-semibold text-lg tracking-tight">Safe Item Coordination</h2>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors cursor-pointer rounded-full p-1 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Double Panel Layout */}
        <div className="flex-1 flex overflow-hidden">
          {/* Chats sidebar (Left pane) */}
          <div className={`w-2/5 border-r border-gray-100 flex flex-col bg-gray-50/50 ${activeChatKey ? 'hidden sm:flex' : 'w-full'}`}>
            <span className="px-4 py-2.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
              Conversations ({groupedChats.length})
            </span>
            <div className="flex-1 overflow-y-auto divide-y divide-gray-100/60">
              {groupedChats.length === 0 ? (
                <div className="p-6 text-center text-gray-400">
                  <p className="text-xs font-medium">No messages yet.</p>
                </div>
              ) : (
                groupedChats.map(chat => {
                  const isActive = chat.chatKey === activeChatKey;
                  return (
                    <button
                      key={chat.chatKey}
                      onClick={() => setActiveChatKey(chat.chatKey)}
                      className={`w-full text-left px-4 py-3.5 hover:bg-indigo-50/30 transition-all cursor-pointer flex items-start gap-2.5 ${
                        isActive ? 'bg-indigo-50/50 border-r-4 border-indigo-600' : ''
                      }`}
                    >
                      <div className="h-8 w-8 rounded-full bg-indigo-100/80 text-indigo-800 flex items-center justify-center font-bold text-xs flex-shrink-0">
                        {chat.partnerName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-xs text-gray-900 truncate">
                            {chat.partnerName}
                          </span>
                        </div>
                        <span className="block text-[10px] font-medium text-amber-600 truncate mt-0.5">
                          💼 {chat.itemTitle}
                        </span>
                        <p className="text-xs text-gray-400 truncate mt-1">
                          {chat.lastMessage.text}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Thread Panel (Right pane) */}
          <div className={`flex-1 flex flex-col ${!activeChatKey ? 'hidden sm:flex items-center justify-center bg-gray-50/30 p-8 text-center text-gray-400' : 'w-full'}`}>
            {selectedChat ? (
              <>
                {/* Thread Header */}
                <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3 bg-white">
                  <button 
                    onClick={() => setActiveChatKey(null)}
                    className="sm:hidden text-indigo-600 hover:text-indigo-700 font-semibold text-xs cursor-pointer"
                  >
                    ← Back
                  </button>
                  <div className="min-w-0 flex-1">
                    <span className="block font-bold text-xs text-gray-800 leading-tight">
                      Chat with {selectedChat.partnerName}
                    </span>
                    <span className="block text-[10px] font-semibold text-indigo-600 truncate mt-0.5">
                      Regarding: {selectedChat.itemTitle}
                    </span>
                  </div>
                </div>

                {/* Secure Notice */}
                <div className="mx-4 mt-3 p-2 bg-amber-50/60 border border-amber-200/50 rounded-lg flex items-start gap-1.5 text-[10px] text-amber-800 font-medium">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Safety First:</strong> Meet in broad daylight, at public campus spots like the Student Center or Library lobby, or with campus security present. Never go alone.
                  </span>
                </div>

                {/* Messages Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
                  {selectedChat.messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400 p-6 text-center">
                      <MessageSquare className="h-8 w-8 text-gray-300 mb-1" />
                      <p className="text-xs font-semibold">Coordinate Recovery</p>
                      <p className="text-[10px] text-gray-400 max-w-xs mt-0.5">
                        Send a friendly message below to verify ownership and arrange a secure drop-off point!
                      </p>
                    </div>
                  ) : (
                    selectedChat.messages.map(msg => {
                      const isMe = msg.senderId === currentUser?.id;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col max-w-[85%] ${
                            isMe ? 'ml-auto items-end' : 'mr-auto items-start'
                          }`}
                        >
                          <span className="text-[9px] text-gray-400 font-medium mb-0.5 px-1">
                            {msg.senderName}
                          </span>
                          <div
                            className={`px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                              isMe
                                ? 'bg-indigo-600 text-white rounded-tr-none shadow-xs'
                                : 'bg-white text-gray-800 border border-gray-100 rounded-tl-none shadow-xs'
                            }`}
                          >
                            {msg.text}
                          </div>
                          <span className="text-[8px] text-gray-400 mt-0.5 px-1">
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Input Box */}
                <form onSubmit={handleSendMessage} className="p-3 border-t border-gray-100 bg-white flex items-center gap-2">
                  <input
                    type="text"
                    required
                    disabled={sending}
                    value={typedMessage}
                    onChange={(e) => setTypedMessage(e.target.value)}
                    placeholder="Type a message safely..."
                    className="flex-1 px-4 py-2 border border-gray-200 rounded-xl text-xs focus:outline-hidden focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50"
                  />
                  <button
                    type="submit"
                    disabled={sending || !typedMessage.trim()}
                    className="p-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-200 text-white rounded-xl transition-all shadow-xs cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 h-full text-center text-gray-400 p-8">
                <MessageSquare className="h-10 w-10 text-gray-300" />
                <p className="text-xs font-semibold">No Conversation Selected</p>
                <p className="text-[10px] text-gray-400 max-w-xs leading-normal">
                  Select a chat thread from the left list, or contact a poster directly from an item's details card.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
