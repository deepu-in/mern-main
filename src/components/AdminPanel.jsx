import React, { useState, useEffect } from 'react';
import { 
  Users, FileText, CheckCircle, Shield, Ban, CheckSquare, BarChart, 
  Trash2, ShieldCheck, ShieldAlert, Check, RefreshCw 
} from 'lucide-react';

export default function AdminPanel({ token, onRefreshItems }) {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState('stats');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (token) {
      fetchAdminData();
    }
  }, [token, activeTab]);

  const fetchAdminData = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'stats') {
        const res = await fetch('/api/admin/stats', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setStats(await res.json());
      } else if (activeTab === 'users') {
        const res = await fetch('/api/admin/users', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setUsers(await res.json());
      } else if (activeTab === 'pending' || activeTab === 'items') {
        const res = await fetch('/api/items');
        if (res.ok) setItems(await res.json());
      }
    } catch (err) {
      setError('Failed to fetch administrative records.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (itemId) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/admin/verify-item/${itemId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Verification failed.');
      setSuccess('Item verified successfully!');
      fetchAdminData();
      onRefreshItems();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleApproveRecovery = async (itemId) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/admin/approve-recovered/${itemId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Recovery approval failed.');
      setSuccess('Recovery approved and resolved!');
      fetchAdminData();
      onRefreshItems();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm('Are you sure you want to delete this fake or inappropriate post?')) return;
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/items/${itemId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Deletion failed.');
      setSuccess('Post successfully purged.');
      fetchAdminData();
      onRefreshItems();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleBan = async (userId, currentBanned) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/admin/users/${userId}/ban`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ banned: !currentBanned })
      });
      if (!res.ok) throw new Error('Failed to update status.');
      setSuccess(`User successfully ${!currentBanned ? 'suspended' : 're-activated'}.`);
      fetchAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleChangeRole = async (userId, newRole) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ role: newRole })
      });
      if (!res.ok) throw new Error('Failed to update role.');
      setSuccess(`User promoted to ${newRole}!`);
      fetchAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Filter items for pending reviews
  const pendingItems = items.filter(i => !i.verified || i.status === 'recovered_pending_approval');

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden flex flex-col md:flex-row min-h-[500px]">
      {/* Sidebar Controls */}
      <div className="w-full md:w-56 bg-slate-900 text-white flex flex-col p-4 space-y-1">
        <div className="flex items-center gap-2 px-3 py-4 border-b border-slate-800 mb-4">
          <Shield className="h-5 w-5 text-indigo-400" />
          <span className="font-bold text-sm tracking-wide uppercase">Admin Control Room</span>
        </div>

        <button
          onClick={() => setActiveTab('stats')}
          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
            activeTab === 'stats' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <BarChart className="h-4 w-4" />
          General Overview
        </button>

        <button
          onClick={() => setActiveTab('pending')}
          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
            activeTab === 'pending' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CheckSquare className="h-4 w-4" />
            <span>Pending Reviews</span>
          </div>
          {pendingItems.length > 0 && (
            <span className="bg-rose-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
              {pendingItems.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
            activeTab === 'users' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Users className="h-4 w-4" />
          User Accounts
        </button>

        <button
          onClick={() => setActiveTab('items')}
          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
            activeTab === 'items' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <FileText className="h-4 w-4" />
          Item Posts Log
        </button>

        <div className="pt-8 mt-auto border-t border-slate-800">
          <button 
            onClick={fetchAdminData}
            className="w-full py-1.5 border border-slate-800 bg-slate-800/40 hover:bg-slate-800 rounded-lg text-[10px] text-slate-300 font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Sync Records
          </button>
        </div>
      </div>

      {/* Main Panel Body */}
      <div className="flex-1 p-6 bg-slate-50/50">
        {error && (
          <div className="mb-4 p-3 bg-rose-50 border-l-4 border-rose-500 rounded text-rose-800 text-xs font-medium">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 bg-indigo-50 border-l-4 border-indigo-500 rounded text-indigo-800 text-xs font-medium flex items-center gap-2">
            <Check className="h-4 w-4" />
            {success}
          </div>
        )}

        {loading && !stats && !users.length && !items.length ? (
          <div className="h-64 flex flex-col items-center justify-center text-slate-400 gap-2">
            <span className="h-6 w-6 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-semibold">Updating database logs...</span>
          </div>
        ) : (
          <>
            {/* TAB 1: OVERVIEW STATISTICS */}
            {activeTab === 'stats' && stats && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 tracking-tight">Portal Activity Statistics</h2>
                  <p className="text-xs text-gray-400">Real-time telemetry and database logs</p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex items-center gap-3">
                    <div className="p-3 rounded-lg bg-indigo-50 text-indigo-600">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Reports</span>
                      <span className="text-2xl font-bold text-gray-900">{stats.totalItems}</span>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex items-center gap-3">
                    <div className="p-3 rounded-lg bg-amber-50 text-amber-600">
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Lost Filed</span>
                      <span className="text-2xl font-bold text-gray-900">{stats.lostItems}</span>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex items-center gap-3">
                    <div className="p-3 rounded-lg bg-teal-50 text-teal-600">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Found Filed</span>
                      <span className="text-2xl font-bold text-gray-900">{stats.foundItems}</span>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex items-center gap-3">
                    <div className="p-3 rounded-lg bg-sky-50 text-sky-600">
                      <CheckCircle className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Items Recovered</span>
                      <span className="text-2xl font-bold text-gray-900">{stats.recoveredItems}</span>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex items-center gap-3">
                    <div className="p-3 rounded-lg bg-rose-50 text-rose-600">
                      <Ban className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Unverified Reports</span>
                      <span className="text-2xl font-bold text-gray-900">{stats.unverifiedItems}</span>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex items-center gap-3">
                    <div className="p-3 rounded-lg bg-indigo-50 text-indigo-600">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Users</span>
                      <span className="text-2xl font-bold text-gray-900">{stats.totalUsers}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl text-indigo-800 text-xs leading-relaxed">
                  <strong>Admin Operations Guidelines:</strong> As an administrator, you are tasked with verifying lost/found posts, reviewing recovery approvals requested by students, and sanitizing the global listings to prevent fake or inappropriate entries. Make sure to audit user profiles to suspend spam bots.
                </div>
              </div>
            )}

            {/* TAB 2: PENDING ACTIONS (Verifications, Recoveries) */}
            {activeTab === 'pending' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 tracking-tight">Pending Reviews ({pendingItems.length})</h2>
                  <p className="text-xs text-gray-400">Verifications and item recovery ticket requests needing approval</p>
                </div>

                {pendingItems.length === 0 ? (
                  <div className="bg-white rounded-xl p-8 border border-gray-100 text-center text-gray-400">
                    <p className="text-xs font-semibold">No pending reviews found.</p>
                    <p className="text-[10px] text-gray-400">All submissions are verified and synchronized!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingItems.map(item => (
                      <div key={item.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-800 truncate">{item.title}</span>
                            <span className={`px-2 py-0.5 rounded-sm text-[9px] font-bold ${
                              item.type === 'lost' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                            }`}>
                              {item.type.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-400 mt-1">
                            Reported by <strong className="text-gray-600">{item.reportedByName}</strong> | Location: 📍 {item.location}
                          </p>
                          <div className="flex gap-2 mt-2">
                            {!item.verified && (
                              <span className="inline-flex items-center text-[9px] bg-rose-50 text-rose-700 font-semibold px-1.5 py-0.5 rounded-sm">
                                ⚠️ Needs Verification
                              </span>
                            )}
                            {item.status === 'recovered_pending_approval' && (
                              <span className="inline-flex items-center text-[9px] bg-sky-50 text-sky-700 font-semibold px-1.5 py-0.5 rounded-sm">
                                🔑 Recovery Claimed
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          {!item.verified && (
                            <button
                              onClick={() => handleVerify(item.id)}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-all"
                            >
                              Verify
                            </button>
                          )}
                          {item.status === 'recovered_pending_approval' && (
                            <button
                              onClick={() => handleApproveRecovery(item.id)}
                              className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-all"
                            >
                              Approve Recovery
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 rounded-lg text-[10px] font-bold cursor-pointer transition-all flex items-center gap-1"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete Fake
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: USER MANAGEMENT */}
            {activeTab === 'users' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 tracking-tight">User Accounts</h2>
                  <p className="text-xs text-gray-400">Audit, promote, and moderate portal memberships</p>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-slate-900 text-white border-b border-gray-100 font-semibold">
                          <th className="p-3">User Name</th>
                          <th className="p-3">Email Address</th>
                          <th className="p-3">Assigned Role</th>
                          <th className="p-3">Account Status</th>
                          <th className="p-3 text-right">Administrative Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {users.map(user => (
                          <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3 font-semibold text-gray-800">{user.name}</td>
                            <td className="p-3 text-gray-600">{user.email}</td>
                            <td className="p-3">
                              <select
                                value={user.role}
                                onChange={(e) => handleChangeRole(user.id, e.target.value)}
                                className="px-2 py-1 bg-white border border-gray-200 rounded-md font-semibold text-[10px] uppercase text-gray-700"
                              >
                                <option value="student">Student</option>
                                <option value="admin">Admin</option>
                                <option value="guest">Guest</option>
                              </select>
                            </td>
                            <td className="p-3">
                              {user.banned ? (
                                <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[9px] font-bold uppercase tracking-wider">
                                  Suspended
                                </span>
                              ) : (
                                <span className="inline-flex px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[9px] font-bold uppercase tracking-wider">
                                  Active
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => handleToggleBan(user.id, user.banned)}
                                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg cursor-pointer ${
                                  user.banned
                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100'
                                    : 'bg-rose-50 text-rose-700 border border-rose-100 hover:bg-rose-100'
                                }`}
                              >
                                {user.banned ? 'Activate' : 'Suspend'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: ALL ITEMS LOG */}
            {activeTab === 'items' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 tracking-tight">Active Item Posts Logs</h2>
                  <p className="text-xs text-gray-400">Total database list of items reported</p>
                </div>

                <div className="space-y-2">
                  {items.map(item => (
                    <div key={item.id} className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-xs flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-gray-800 truncate">{item.title}</span>
                          <span className={`px-1.5 py-0.5 rounded-sm text-[8px] font-bold ${
                            item.type === 'lost' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {item.type.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400 mt-1">
                          Reported: {new Date(item.datePosted).toLocaleDateString()} | Owner: {item.reportedByName}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-100 rounded-lg cursor-pointer transition-all"
                          title="Purge Item Post"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
