import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Sparkles, X, Send, HelpCircle, ArrowRight, Shield, User } from 'lucide-react';

const SUGGESTIONS = [
  { text: "🔍 Any keys reported?", icon: "🔑" },
  { text: "📱 Has an iPhone been found?", icon: "📱" },
  { text: "👤 Demo account credentials?", icon: "🔑" },
  { text: "🛡️ Safe handoff advice?", icon: "🤝" }
];

export default function AIHelpChatBox({ currentUser }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "👋 Hi there! I'm your **CampusTrace AI matchmaking assistant**.\n\nI can help you search the database for lost/found items, explain how the portal works, provide the demo account credentials, or share safe exchange guidelines. How can I help you today?"
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend) => {
    const text = textToSend || inputText;
    if (!text.trim()) return;

    if (!textToSend) {
      setInputText('');
    }

    // Append user message
    const updatedMessages = [...messages, { role: 'user', text }];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      // API call to Express server
      const response = await fetch('/api/ai/help', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: text,
          history: updatedMessages.slice(0, -1) // pass chat history (excluding the current user message)
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to communicate with AI helper.');
      }

      setMessages((prev) => [...prev, { role: 'assistant', text: data.text }]);
    } catch (error) {
      console.error('AI Chat Error:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `❌ **Error**: ${error.message || 'The AI service encountered an issue. Please try again later.'}`
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Helper to format basic markdown-style text like **bold** or bulleted lists
  const renderMessageContent = (text) => {
    if (!text) return null;
    
    return text.split('\n').map((line, lineIndex) => {
      // Render simple bullet lists
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const content = line.trim().substring(2);
        return (
          <li key={lineIndex} className="ml-4 list-disc text-slate-700 leading-relaxed mb-1">
            {formatInlineElements(content)}
          </li>
        );
      }
      
      if (/^\d+\.\s/.test(line.trim())) {
        const dotIndex = line.indexOf('.');
        const content = line.substring(dotIndex + 1).trim();
        return (
          <li key={lineIndex} className="ml-4 list-decimal text-slate-700 leading-relaxed mb-1">
            {formatInlineElements(content)}
          </li>
        );
      }

      // Render standard paragraph lines
      return (
        <p key={lineIndex} className="text-slate-700 leading-relaxed mb-2 min-h-[1px]">
          {formatInlineElements(line)}
        </p>
      );
    });
  };

  const formatInlineElements = (text) => {
    const parts = [];
    let currentIndex = 0;
    
    // Regular expression for bold formatting (**bold**)
    const boldRegex = /\*\*([^*]+)\*\*/g;
    let match;

    while ((match = boldRegex.exec(text)) !== null) {
      // Push plain text before match
      if (match.index > currentIndex) {
        parts.push(text.substring(currentIndex, match.index));
      }
      // Push bold content
      parts.push(
        <strong key={match.index} className="font-semibold text-slate-900">
          {match[1]}
        </strong>
      );
      currentIndex = boldRegex.lastIndex;
    }

    if (currentIndex < text.length) {
      parts.push(text.substring(currentIndex));
    }

    // Fallback if no markdown bold was detected
    if (parts.length === 0) return text;

    return parts;
  };

  return (
    <>
      {/* Floating Action Button (FAB) */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.85, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 20 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="bg-white rounded-2xl w-80 sm:w-96 h-[500px] shadow-2xl border border-slate-150 flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="bg-indigo-600/35 p-1.5 rounded-lg border border-indigo-400/40">
                    <Sparkles className="h-4.5 w-4.5 text-indigo-400 animate-pulse" />
                  </div>
                  <div>
                    <span className="font-bold tracking-tight text-sm block">
                      CampusTrace Matchmaker AI
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Autonomous database searching & help
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-slate-400 hover:text-white hover:bg-slate-800 p-1 rounded-full cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Chat area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
                {messages.map((msg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex gap-2.5 max-w-[85%] ${
                      msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''
                    }`}
                  >
                    <div
                      className={`h-7 w-7 rounded-full flex items-center justify-center text-xs flex-shrink-0 ${
                        msg.role === 'user'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <User className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div
                      className={`p-3 rounded-2xl text-xs shadow-xs ${
                        msg.role === 'user'
                          ? 'bg-amber-500 text-white rounded-tr-none'
                          : 'bg-white border border-slate-100 rounded-tl-none'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="leading-relaxed font-medium">{msg.text}</p>
                      ) : (
                        renderMessageContent(msg.text)
                      )}
                    </div>
                  </motion.div>
                ))}

                {/* Loading state */}
                {isLoading && (
                  <div className="flex gap-2.5 max-w-[85%]">
                    <div className="h-7 w-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs flex-shrink-0">
                      <Sparkles className="h-3.5 w-3.5 animate-spin" />
                    </div>
                    <div className="bg-white border border-slate-100 p-3 rounded-2xl rounded-tl-none shadow-xs text-xs">
                      <div className="flex items-center gap-1.5 py-1">
                        <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                        <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                        <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce"></span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Suggestion Quick Chips */}
              <div className="px-4 py-2 bg-slate-100/50 border-t border-slate-100 flex gap-2 overflow-x-auto whitespace-nowrap scrollbar-none">
                {SUGGESTIONS.map((suggestion, index) => (
                  <button
                    key={index}
                    onClick={() => handleSendMessage(suggestion.text)}
                    disabled={isLoading}
                    className="flex items-center gap-1 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-slate-700 hover:text-indigo-900 px-2.5 py-1 rounded-full text-[10px] font-medium transition-all shadow-2xs cursor-pointer flex-shrink-0"
                  >
                    <span>{suggestion.icon}</span>
                    <span>{suggestion.text}</span>
                  </button>
                ))}
              </div>

              {/* Input section */}
              <div className="p-3 bg-white border-t border-slate-150 flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyPress}
                  disabled={isLoading}
                  placeholder="Ask our AI matchmaker assistant..."
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-slate-50/50 disabled:bg-slate-100/30"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={isLoading || !inputText.trim()}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-200 text-white p-2.5 rounded-xl transition-all shadow-md hover:shadow-indigo-500/10 active:scale-95 cursor-pointer flex-shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* FAB Toggle Button */}
        <motion.button
          onClick={() => setIsOpen(!isOpen)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="bg-slate-900 hover:bg-slate-800 text-white rounded-full p-4 shadow-xl shadow-slate-950/20 hover:shadow-slate-950/30 flex items-center justify-center border border-slate-800 relative cursor-pointer"
        >
          {isOpen ? (
            <X className="h-5.5 w-5.5" />
          ) : (
            <div className="relative">
              <Sparkles className="h-5.5 w-5.5 text-indigo-400 animate-pulse" />
              <span className="absolute -top-1 -right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
          )}
        </motion.button>
      </div>
    </>
  );
}
