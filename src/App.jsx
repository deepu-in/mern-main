import React, { useState, useEffect } from 'react';
import { 
  Shield, Search, PlusCircle, LogOut, LogIn, MessageSquare, Filter, 
  Sparkles, Laptop, MapPin, Clock, ArrowRight, CheckSquare, Globe, 
  Calendar, Inbox, Grid, ClipboardList, Info, HelpCircle
} from 'lucide-react';

// Components
import AuthModal from './components/AuthModal';
import ReportItemModal from './components/ReportItemModal';
import ItemDetailModal from './components/ItemDetailModal';
import ChatDrawer from './components/ChatDrawer';
import NotificationInbox from './components/NotificationInbox';
import AdminPanel from './components/AdminPanel';
import AIHelpChatBox from './components/AIHelpChatBox';

const CATEGORIES = [
  { value: 'all', label: '🌟 All Categories', icon: Globe },
  { value: 'electronics', label: '📱 Electronics', icon: Laptop },
  { value: 'books', label: '📚 Books', icon: BookOpenIcon },
  { value: 'clothing', label: '👕 Clothing', icon: ShirtIcon },
  { value: 'keys', label: '🔑 Keys', icon: KeyIcon },
  { value: 'wallets', label: '💳 Wallets & Cards', icon: CreditCardIcon },
  { value: 'bags', label: '🎒 Bags & Backpacks', icon: BackpackIcon },
  { value: 'other', label: '✨ Other Items', icon: Sparkles }
];

const LOCATIONS = [
  'All Locations',
  'Library',
  'Student Center',
  'Science Lab',
  'Gym',
  'Cafeteria',
  'Dorm A',
  'Dorm B',
  'Athletic Fields'
];

// Helper mini-icons to pass compiler cleanly
function BookOpenIcon() { return <span className="mr-1">📚</span>; }
function ShirtIcon() { return <span className="mr-1">👕</span>; }
function KeyIcon() { return <span className="mr-1">🔑</span>; }
function CreditCardIcon() { return <span className="mr-1">💳</span>; }
function BackpackIcon() { return <span className="mr-1">🎒</span>; }

export default function App() {
  // Auth state
  const [currentUser, setCurrentUser] = useState(null);
  const [token, setToken] = useState(null);

  // App list and query states
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState('all');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeLocation, setActiveLocation] = useState('All Locations');
  const [viewSelfOnly, setViewSelfOnly] = useState(false);

  // Modals and Drawer toggles
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [adminView, setAdminView] = useState(false);

  // Direct chat thread trigger state
  const [activeChatThread, setActiveChatThread] = useState(null);

  // Load session from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const savedToken = localStorage.getItem('token');
    if (savedUser && savedToken) {
      try {
        setCurrentUser(JSON.parse(savedUser));
        setToken(savedToken);
      } catch (e) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    }
  }, []);

  // Fetch items
  useEffect(() => {
    fetchItems();
    // Poll the database every 6 seconds to fetch new updates/verifications synchronously
    const handle = setInterval(fetchItems, 6000);
    return () => clearInterval(handle);
  }, [activeType, activeCategory, activeLocation, searchQuery, viewSelfOnly, currentUser]);

  const fetchItems = async () => {
    let url = '/api/items?';
    if (activeType !== 'all') url += `type=${activeType}&`;
    if (activeCategory !== 'all') url += `category=${activeCategory}&`;
    if (activeLocation !== 'All Locations') url += `location=${activeLocation}&`;
    if (searchQuery.trim()) url += `search=${encodeURIComponent(searchQuery.trim())}&`;
    if (viewSelfOnly && currentUser) url += `reportedBy=${currentUser.id}&`;

    try {
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setItems(data);
      }
    } catch (error) {
      console.error('Error fetching items list:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSuccess = (user, userToken) => {
    setCurrentUser(user);
    setToken(userToken);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', userToken);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setToken(null);
    setAdminView(false);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  };

  const handleReportSuccess = () => {
    fetchItems();
  };

  const handleUpdateItemSuccess = () => {
    fetchItems();
    if (selectedItem) {
      // Refresh selected item view in details modal
      fetch(`/api/items/${selectedItem.id}`)
        .then(res => res.json())
        .then(data => setSelectedItem(data))
        .catch(() => setSelectedItem(null));
    }
  };

  const handleInitiateChat = (partnerId, partnerName, item) => {
    setSelectedItem(null); // Close the item details modal first
    setActiveChatThread({ partnerId, partnerName, item });
    setIsChatOpen(true);
  };

  const handleSelectNotification = (itemId) => {
    fetch(`/api/items/${itemId}`)
      .then(res => res.json())
      .then(data => setSelectedItem(data))
      .catch(err => console.error(err));
  };

  // Switch to guest mode if they explicitly request it
  const handleGuestEntry = () => {
    const guestUser = {
      id: 'user_guest_' + Date.now(),
      email: 'guest@college.edu',
      name: 'Guest Reader',
      role: 'guest',
      banned: false,
      createdAt: new Date().toISOString()
    };
    setCurrentUser(guestUser);
    setToken(null);
  };

  // Calculate dynamic stats for the Bento Grid Metrics block
  const statsTotal = items.length;
  const statsResolved = items.filter(i => i.status === 'recovered').length;
  const statsLive = items.filter(i => i.status !== 'recovered').length;
  const statsPercent = statsTotal > 0 ? Math.round((statsResolved / statsTotal) * 100) : 84;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* 1. TOP NAVIGATION BAR - Clean Light Bento Style */}
      <header className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-slate-200 text-slate-800 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo/Brand */}
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => { setAdminView(false); setViewSelfOnly(false); }}>
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
                🏫
              </div>
              <div>
                <span className="font-display font-bold tracking-tight text-md sm:text-lg block leading-tight text-slate-800">CampusTrace</span>
                <span className="text-[9px] text-indigo-600 font-bold tracking-wider uppercase">Student Portal</span>
              </div>
            </div>

            {/* Actions Panel */}
            <div className="flex items-center gap-3 sm:gap-4">
              {currentUser ? (
                <>
                  {/* Info Badge */}
                  <div className="hidden md:flex flex-col items-end text-xs">
                    <span className="font-semibold text-slate-700">{currentUser.name}</span>
                    <span className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">{currentUser.role} Mode</span>
                  </div>

                  {currentUser.role !== 'guest' && (
                    <>
                      {/* Notifications Bell */}
                      <NotificationInbox 
                        token={token} 
                        onSelectNotification={handleSelectNotification} 
                      />

                      {/* Chat Messages Button */}
                      <button
                        onClick={() => {
                          setActiveChatThread(null);
                          setIsChatOpen(true);
                        }}
                        className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors cursor-pointer rounded-full"
                        title="Chat Messenger"
                      >
                        <MessageSquare className="h-5 w-5" />
                      </button>
                    </>
                  )}

                  {/* Admin toggle */}
                  {currentUser.role === 'admin' && (
                    <button
                      onClick={() => setAdminView(!adminView)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                        adminView 
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs' 
                          : 'bg-white border-slate-200 text-slate-600 hover:text-indigo-600 hover:bg-slate-50'
                      }`}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      {adminView ? 'Student View' : 'Admin View'}
                    </button>
                  )}

                  {/* Logout */}
                  <button
                    onClick={handleLogout}
                    className="p-2 text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer rounded-full"
                    title="Sign Out"
                  >
                    <LogOut className="h-5 w-5" />
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleGuestEntry}
                    className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-800 font-medium cursor-pointer transition-colors"
                  >
                    Guest View
                  </button>
                  <button
                    onClick={() => setIsAuthOpen(true)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md shadow-indigo-100 cursor-pointer transition-all flex items-center gap-1.5"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Student Sign In
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 2. ADMIN VIEW OR STUDENT/GUEST VIEW */}
      {adminView && currentUser?.role === 'admin' ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
          <AdminPanel token={token} onRefreshItems={fetchItems} />
        </main>
      ) : (
        <>
          {/* Hero Banner Area - Bento Style Clean Gradient Grid */}
          <div className="bg-white border-b border-slate-200 py-12 px-4 relative overflow-hidden">
            {/* Soft background grid matching the bento-box clean styling */}
            <div className="absolute inset-0 opacity-40 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:24px_24px]"></div>
            <div className="max-w-4xl mx-auto text-center space-y-4 relative z-10">
              <span className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-full tracking-wider uppercase inline-block border border-indigo-100 font-display">
                🔒 Campus Safe Exchange Network
              </span>
              <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-slate-800 leading-tight">
                Lost Something on Campus? <br className="hidden sm:inline" /> Find & Recover it Instantly.
              </h1>
              <p className="text-sm text-slate-500 max-w-xl mx-auto leading-relaxed">
                Connect securely with fellow students, match coordinates automatically, and recover lost assets with fully-verified administrative oversight.
              </p>

              {/* Direct Search Bar */}
              <div className="max-w-lg mx-auto relative pt-2">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search keywords e.g. 'silver laptop', 'keys with lanyard', 'biology workbook'..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-100 border border-transparent focus:bg-white pl-11 pr-4 py-3 rounded-full text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-xs transition-all"
                />
              </div>
            </div>
          </div>

          {/* MAIN PAGE CONTAINER */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-8">
            {/* LEFT / CENTER COLUMN: Filter Bar & Cards Grid */}
            <div className="flex-1 space-y-6">
              {/* Lost / Found Toggle Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex gap-1 bg-slate-200/60 p-1 rounded-xl">
                  <button
                    onClick={() => setActiveType('all')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeType === 'all'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    🌍 All Postings
                  </button>
                  <button
                    onClick={() => setActiveType('lost')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeType === 'lost'
                        ? 'bg-rose-500 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    🔍 Lost Items
                  </button>
                  <button
                    onClick={() => setActiveType('found')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeType === 'found'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    🤝 Found Items
                  </button>
                </div>

                {/* Extra Filter Toggles */}
                <div className="flex items-center gap-3">
                  {currentUser?.role !== 'guest' && currentUser && (
                    <button
                      onClick={() => setViewSelfOnly(!viewSelfOnly)}
                      className={`px-3 py-2 border rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                        viewSelfOnly
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-800 font-semibold'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      <ClipboardList className="h-4 w-4" />
                      View My Posts Only
                    </button>
                  )}

                  {/* Location Selector */}
                  <div className="relative">
                    <select
                      value={activeLocation}
                      onChange={(e) => setActiveLocation(e.target.value)}
                      className="px-3 py-2 bg-slate-100 border border-transparent hover:border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer transition-all"
                    >
                      {LOCATIONS.map(loc => (
                        <option key={loc} value={loc}>
                          📍 {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Category Slider Chips */}
              <div className="overflow-x-auto pb-2 flex gap-2 no-scrollbar">
                {CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat.value;
                  return (
                    <button
                      key={cat.value}
                      onClick={() => setActiveCategory(cat.value)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100'
                          : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <cat.icon className="h-3.5 w-3.5" />
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* ITEMS CARD GRID - Beautiful Bento Style Grid Items */}
              {loading ? (
                <div className="h-64 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <span className="h-6 w-6 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-semibold">Updating database feed...</span>
                </div>
              ) : items.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 shadow-xs">
                  <Inbox className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                  <p className="font-semibold text-slate-700 text-sm">No matched records found</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Try adjusting search keywords, swapping locations, or clear filters.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {items.map((item) => {
                    const isOwner = currentUser && item.reportedBy === currentUser.id;
                    return (
                      <div 
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 shadow-xs hover:shadow-md transition-all duration-300 overflow-hidden flex flex-col cursor-pointer group"
                      >
                        {/* Photo overlay block */}
                        <div className="h-40 bg-slate-50 border-b border-slate-100 relative overflow-hidden flex items-center justify-center">
                          {item.imageUrl ? (
                            <img 
                              src={item.imageUrl} 
                              alt={item.title} 
                              className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-slate-300 p-4">
                              <HelpCircle className="h-8 w-8 text-slate-200" />
                              <span className="text-[10px] text-slate-400 font-medium mt-1">No Image Attached</span>
                            </div>
                          )}

                          {/* Top floating badge */}
                          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5">
                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold tracking-wider uppercase text-white shadow-xs ${
                              item.type === 'lost' ? 'bg-rose-500' : 'bg-indigo-600'
                            }`}>
                              {item.type === 'lost' ? '🔍 Lost' : '🤝 Found'}
                            </span>
                          </div>

                          {/* Verification Badge */}
                          {item.verified && (
                            <div className="absolute top-2.5 right-2.5">
                              <span className="px-1.5 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-xs text-[9px] font-bold text-emerald-400 border border-emerald-500/20 flex items-center gap-0.5">
                                ✓ Verified
                              </span>
                            </div>
                          )}

                          {/* Closed status overlay */}
                          {item.status === 'recovered' && (
                            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center">
                              <span className="px-3 py-1.5 rounded-lg bg-indigo-600 border border-indigo-500 text-[10px] text-white font-extrabold uppercase tracking-widest shadow-md">
                                🎉 Recovered & Resolved
                              </span>
                            </div>
                          )}

                          {item.status === 'recovered_pending_approval' && (
                            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center">
                              <span className="px-2.5 py-1.5 rounded-lg bg-amber-500 border border-amber-400 text-[9px] text-white font-bold uppercase tracking-wide text-center max-w-[80%] leading-tight">
                                🔑 Awaiting Recovery Approval
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Card Info Box */}
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block capitalize mb-1">
                              {item.category}
                            </span>
                            <h3 className="text-sm font-display font-bold text-slate-800 group-hover:text-indigo-600 transition-colors line-clamp-1">
                              {item.title}
                            </h3>
                            <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                              {item.description}
                            </p>
                          </div>

                          <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                            <span className="flex items-center gap-1 text-slate-500">
                              <MapPin className="h-3 w-3 text-indigo-500" />
                              {item.location}
                            </span>
                            <span className="flex items-center gap-0.5">
                              <Clock className="h-3 w-3 text-indigo-500/80" />
                              {new Date(item.datePosted).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT SIDEBAR COLUMN: User quick utilities (Bento Blocks) */}
            <div className="w-full lg:w-80 flex flex-col gap-6">
              {/* Bento Grid Quick Report Card */}
              <div className="bg-indigo-950 text-white rounded-2xl p-6 border border-slate-800 shadow-lg relative overflow-hidden flex flex-col space-y-4">
                <div className="relative z-10">
                  <h3 className="text-sm font-display font-bold tracking-tight text-white flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-400 animate-pulse" />
                    File a New Report
                  </h3>
                  <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
                    Have you lost or found a personal asset? Provide details to trigger automatic matching alerts on campus!
                  </p>
                </div>

                <button
                  onClick={() => {
                    if (!currentUser || currentUser.role === 'guest') {
                      setIsAuthOpen(true);
                    } else {
                      setIsReportOpen(true);
                    }
                  }}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-indigo-950/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer relative z-10"
                >
                  <PlusCircle className="h-4 w-4" />
                  Report Lost / Found Asset
                </button>
                <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/5 rounded-full blur-xl pointer-events-none"></div>
              </div>

              {/* Bento Grid Dynamic Campus Metrics Card */}
              <div className="bg-indigo-900 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-200">Campus Metrics</h3>
                  <div className="mt-4">
                    <div className="text-3xl font-display font-bold">{statsPercent}%</div>
                    <div className="text-[11px] text-indigo-200 mt-1">Item Recovery Success Rate</div>
                  </div>
                  <div className="mt-4 flex gap-4 pt-3 border-t border-indigo-800">
                     <div className="flex-1">
                       <div className="text-xl font-bold font-display">{statsResolved}</div>
                       <div className="text-[10px] text-indigo-300">Resolved Cases</div>
                     </div>
                     <div className="flex-1">
                       <div className="text-xl font-bold font-display">{statsLive}</div>
                       <div className="text-[10px] text-indigo-300">Active Reports</div>
                     </div>
                  </div>
                </div>
                <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/10 rounded-full blur-xl"></div>
              </div>

              {/* Guidelines FAQ Widget */}
              <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-4">
                <span className="block text-xs font-bold text-slate-400 uppercase tracking-widest">
                  Safe Exchange Protocol
                </span>
                <ul className="space-y-3">
                  <li className="flex items-start gap-2.5 text-xs text-slate-600">
                    <span className="p-1 rounded-lg bg-indigo-50 text-indigo-700 mt-0.5 flex items-center justify-center text-[10px] font-bold h-5 w-5 border border-indigo-100 flex-shrink-0">1</span>
                    <span>Meet in highly public, day-lit campus locations (e.g. Student Union).</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-slate-600">
                    <span className="p-1 rounded-lg bg-indigo-50 text-indigo-700 mt-0.5 flex items-center justify-center text-[10px] font-bold h-5 w-5 border border-indigo-100 flex-shrink-0">2</span>
                    <span>Verify locked screens or distinctive physical markings before transfers.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-slate-600">
                    <span className="p-1 rounded-lg bg-indigo-50 text-indigo-700 mt-0.5 flex items-center justify-center text-[10px] font-bold h-5 w-5 border border-indigo-100 flex-shrink-0">3</span>
                    <span>Immediately label reports as recovered to resolve and clear records.</span>
                  </li>
                </ul>
              </div>
            </div>
          </main>
        </>
      )}

      {/* FOOTER - Clean Light Theme Footer */}
      <footer className="bg-white text-slate-500 text-xs py-8 border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center space-y-2">
          <p className="font-semibold text-slate-700 font-display">CampusTrace Exchange Network</p>
          <p className="text-[10px] text-slate-400">
            Intended strictly for authorized student use under campus privacy charters.
          </p>
        </div>
      </footer>

      {/* 3. MODALS & SLIDE DRAWERS */}
      <AuthModal 
        isOpen={isAuthOpen} 
        onClose={() => setIsAuthOpen(false)} 
        onAuthSuccess={handleAuthSuccess} 
      />

      <ReportItemModal 
        isOpen={isReportOpen} 
        onClose={() => setIsReportOpen(false)} 
        token={token}
        onReportSuccess={handleReportSuccess} 
      />

      <ItemDetailModal 
        item={selectedItem} 
        items={items}
        currentUser={currentUser} 
        token={token} 
        onClose={() => setSelectedItem(null)} 
        onUpdateSuccess={handleUpdateItemSuccess}
        onInitiateChat={handleInitiateChat} 
      />

      <ChatDrawer 
        isOpen={isChatOpen} 
        onClose={() => setIsChatOpen(false)} 
        currentUser={currentUser} 
        token={token} 
        initialActiveChat={activeChatThread} 
      />

      <AIHelpChatBox currentUser={currentUser} />
    </div>
  );
}
