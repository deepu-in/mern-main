import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCircle2, Inbox, Mail, Flame, Trash2 } from 'lucide-react';

export default function NotificationInbox({ token, onSelectNotification }) {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (token) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 5000);
      return () => clearInterval(interval);
    }
  }, [token]);

  // Request browser Notification permissions on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }
  }, []);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/notifications', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        
        // Trigger browser notification for newly arrived unread notifications
        const unreadNews = data.filter(n => !n.read);
        const prevUnreadCount = notifications.filter(n => !n.read).length;
        
        if (unreadNews.length > prevUnreadCount && typeof window !== 'undefined' && 'Notification' in window) {
          if (Notification.permission === 'granted') {
            const latest = unreadNews[0];
            new Notification(latest.title, {
              body: latest.message,
              icon: '/favicon.ico'
            });
          }
        }
        
        setNotifications(data);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
    }
  };

  const markAllAsRead = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const markAsRead = async (id, message) => {
    if (!token) return;
    try {
      const response = await fetch(`/api/notifications/${id}/read`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
        
        // Try parsing item ID out of the match notification or check if parent can navigate
        if (onSelectNotification) {
          // If message contains itemId extract or trigger action
          // Typically notifications contain item ID in the message or ID itself.
          // Let's call the selector if it matches an item
          // Our notifications have ID formats like: match_notif_item_123_item_456_user_1
          const match = id.match(/item_\d+/);
          if (match) {
            onSelectNotification(match[0]);
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors cursor-pointer rounded-full"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white ring-2 ring-white animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Card */}
      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-fade-in flex flex-col">
          {/* Header */}
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 tracking-tight">
              Alerts & Matches ({unreadCount})
            </span>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-[10px] text-indigo-600 hover:text-indigo-700 hover:underline font-bold cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400 flex flex-col items-center justify-center gap-1">
                <Inbox className="h-8 w-8 text-slate-300" />
                <span className="text-xs font-semibold">All quiet for now</span>
                <span className="text-[10px] text-slate-400">Match notifications appear here!</span>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => markAsRead(notif.id, notif.message)}
                  className={`p-3.5 hover:bg-slate-50 transition-all cursor-pointer flex gap-2 ${
                    !notif.read ? 'bg-indigo-50/40 font-medium' : ''
                  }`}
                >
                  <div className="mt-0.5 flex-shrink-0">
                    {notif.type === 'match' ? (
                      <span className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center text-xs border border-rose-100">
                        🔥
                      </span>
                    ) : notif.type === 'message' ? (
                      <span className="h-6 w-6 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs border border-indigo-100">
                        💬
                      </span>
                    ) : (
                      <span className="h-6 w-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-xs border border-slate-200">
                        ⚙️
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="block text-xs font-bold text-slate-800 leading-tight">
                      {notif.title}
                    </span>
                    <p className="text-[11px] text-slate-500 leading-normal mt-0.5 whitespace-pre-line">
                      {notif.message}
                    </p>
                    <span className="block text-[8px] text-slate-400 mt-1">
                      {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
