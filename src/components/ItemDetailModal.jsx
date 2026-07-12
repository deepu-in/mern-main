import React, { useState } from 'react';
import { 
  X, Calendar, MapPin, Tag, User as UserIcon, CheckCircle2, AlertTriangle, 
  Trash2, MessageSquare, ShieldAlert, BadgeHelp, Check 
} from 'lucide-react';

export default function ItemDetailModal({ 
  item, 
  items = [],
  currentUser, 
  token, 
  onClose, 
  onUpdateSuccess,
  onInitiateChat
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  if (!item) return null;

  const isOwner = currentUser && item.reportedBy === currentUser.id;
  const isAdmin = currentUser && currentUser.role === 'admin';
  const isGuest = !currentUser || currentUser.role === 'guest';

  // Client-side Matchmaker Logic
  const matchedItems = (items || []).filter(other => {
    if (!item) return false;
    if (other.id === item.id) return false;
    if (other.status !== 'active') return false;
    if (other.reportedBy === item.reportedBy) return false;
    if (other.type === item.type) return false; // Opposing types (lost vs found)
    if (other.category !== item.category) return false; // Same category

    // Clean location strings to check overlap
    const cleanLocationA = item.location.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanLocationB = other.location.toLowerCase().replace(/[^a-z0-9]/g, '');
    const locMatch = cleanLocationA.includes(cleanLocationB) || cleanLocationB.includes(cleanLocationA);

    // Keywords overlap
    const stopWords = new Set(['the', 'with', 'your', 'that', 'from', 'this', 'have', 'lost', 'found', 'item', 'some', 'near', 'left', 'blue', 'black', 'gold', 'case', 'mini', 'plus', 'silver', 'grey', 'gray']);
    const getWords = (str) => {
      return str.toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter(w => w.length >= 3 && !stopWords.has(w));
    };

    const wordsA = getWords(item.title);
    const wordsB = getWords(other.title);
    const hasKeywordOverlap = wordsA.some(w => wordsB.includes(w));

    return locMatch || hasKeywordOverlap;
  });

  const handleVerify = async () => {
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/verify-item/${item.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to verify.');
      
      setActionSuccess('Item verified successfully!');
      setTimeout(() => {
        setActionSuccess('');
        onUpdateSuccess();
      }, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRecovered = async () => {
    setError('');
    setLoading(true);
    // Student requests recovery approval, admin directly approves
    const targetStatus = isAdmin ? 'recovered' : 'recovered_pending_approval';
    
    try {
      const response = await fetch(`/api/items/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: targetStatus })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to mark recovered.');

      setActionSuccess(
        isAdmin 
          ? 'Item successfully resolved!' 
          : 'Recovery request submitted to Admin!'
      );
      setTimeout(() => {
        setActionSuccess('');
        onUpdateSuccess();
      }, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveRecovery = async () => {
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/approve-recovered/${item.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to approve.');

      setActionSuccess('Recovery approved and resolved!');
      setTimeout(() => {
        setActionSuccess('');
        onUpdateSuccess();
      }, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this report? This cannot be undone.')) {
      return;
    }

    setError('');
    setLoading(true);
    try {
      const response = await fetch(`/api/items/${item.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to delete post.');

      setActionSuccess('Post deleted successfully!');
      setTimeout(() => {
        setActionSuccess('');
        onUpdateSuccess();
        onClose();
      }, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden border border-gray-100 flex flex-col my-8">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider ${
              item.type === 'lost' 
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                : 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
            }`}>
              {item.type === 'lost' ? '🔍 Lost' : '🤝 Found'}
            </span>
            <span className="text-slate-400 text-xs hidden sm:inline">|</span>
            <span className="text-slate-300 text-xs truncate max-w-[200px] sm:max-w-xs font-mono">
              ID: {item.id}
            </span>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors cursor-pointer rounded-full p-1 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
          {error && (
            <div className="p-3 bg-rose-50 border-l-4 border-rose-500 rounded text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}

          {actionSuccess && (
            <div className="p-3 bg-emerald-50 border-l-4 border-emerald-500 rounded text-emerald-800 text-xs font-medium flex items-center gap-2">
              <Check className="h-4 w-4" />
              {actionSuccess}
            </div>
          )}

          {/* Core Info Row */}
          <div className="flex flex-col md:flex-row gap-6">
            {/* Image display */}
            <div className="w-full md:w-2/5 flex-shrink-0">
              {item.imageUrl ? (
                <div className="w-full h-48 md:h-64 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-center overflow-hidden">
                  <img 
                    src={item.imageUrl} 
                    alt={item.title} 
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-full h-48 md:h-64 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center text-gray-400 gap-2 p-4">
                  <BadgeHelp className="h-10 w-10 text-gray-300" />
                  <span className="text-xs text-gray-500 text-center font-medium">
                    No Photograph Provided
                  </span>
                </div>
              )}
            </div>

            {/* Title & Metadata */}
            <div className="flex-1 space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight leading-tight">
                  {item.title}
                </h1>
                
                {/* Status Badges */}
                <div className="flex flex-wrap gap-2 mt-2">
                  {item.verified ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Admin Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Awaiting Verification
                    </span>
                  )}

                  {item.status === 'recovered' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                      🎉 Recovered & Closed
                    </span>
                  )}
                  {item.status === 'recovered_pending_approval' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      🔑 Pending Recovery Approval
                    </span>
                  )}
                </div>
              </div>

              {/* Grid Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Tag className="h-4 w-4 text-indigo-500" />
                  <span>Category: <strong className="text-gray-900 capitalize">{item.category}</strong></span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <MapPin className="h-4 w-4 text-indigo-500" />
                  <span>Location: <strong className="text-gray-900">{item.location}</strong></span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  <span>Posted: <strong className="text-gray-900">{formatDate(item.datePosted)}</strong></span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <UserIcon className="h-4 w-4 text-indigo-500" />
                  <span>Reporter: <strong className="text-gray-900">{item.reportedByName}</strong></span>
                </div>
              </div>

              {/* Description box */}
              <div className="bg-gray-50 border border-gray-100 p-4 rounded-xl">
                <span className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Item Description
                </span>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {item.description}
                </p>
              </div>

              {/* Matchmaker section */}
              {matchedItems.length > 0 && (
                <div className="bg-indigo-50/55 border border-indigo-100 p-4 rounded-xl space-y-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1">
                      ✨ Matchmaker Active
                    </span>
                    <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                  </div>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    We detected potential matching listings in our system. Tap to coordinate direct return with the reporter:
                  </p>
                  
                  <div className="space-y-2">
                    {matchedItems.map(match => (
                      <div key={match.id} className="bg-white border border-indigo-100/60 p-3 rounded-lg flex items-center justify-between gap-3 shadow-2xs hover:border-indigo-200 transition-all">
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-indigo-900 truncate">
                            {match.title}
                          </span>
                          <span className="block text-[10px] text-slate-500 truncate mt-0.5">
                            📍 {match.location} • Reported by: {match.reportedByName}
                          </span>
                        </div>
                        {currentUser && currentUser.role !== 'guest' ? (
                          <button
                            onClick={() => onInitiateChat(match.reportedBy, match.reportedByName, match)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] px-3 py-1.5 rounded-md flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <MessageSquare className="h-3 w-3" />
                            Coordinate
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-medium italic">Sign in to coordinate</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
          {/* Left panel: Admin actions */}
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                {!item.verified && (
                  <button
                    onClick={handleVerify}
                    disabled={loading}
                    className="px-3.5 py-2 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify Post
                  </button>
                )}
                {item.status === 'recovered_pending_approval' && (
                  <button
                    onClick={handleApproveRecovery}
                    disabled={loading}
                    className="px-3.5 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-lg transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve Recovery
                  </button>
                )}
                <button
                  onClick={handleDelete}
                  disabled={loading}
                  className="px-3.5 py-2 text-xs font-semibold bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Fake Post
                </button>
              </>
            )}

            {!isAdmin && isOwner && (
              <button
                onClick={handleDelete}
                disabled={loading}
                className="px-3.5 py-2 text-xs font-semibold bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Post
              </button>
            )}
          </div>

          {/* Right panel: User communications and states */}
          <div className="flex items-center gap-2 ml-auto">
            {/* Owner action: Mark as recovered */}
            {isOwner && item.status === 'active' && (
              <button
                onClick={handleMarkRecovered}
                disabled={loading}
                className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                🎉 Mark as Recovered
              </button>
            )}

            {/* Standard visitor contact */}
            {!isOwner && !isGuest && item.status === 'active' && (
              <button
                onClick={() => onInitiateChat(item.reportedBy, item.reportedByName, item)}
                className="px-4 py-2.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm hover:shadow-indigo-600/10 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                Contact Finder / Owner
              </button>
            )}

            {isGuest && item.status === 'active' && (
              <p className="text-xs text-slate-400 font-medium italic">
                Sign In to coordinate and claim this item.
              </p>
            )}

            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 rounded-lg transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
