import { useState, useEffect } from 'react';
import api, { getApiErrorMessage } from '../lib/apiClient';
import { Users, UserCheck, Calendar, Clock, CheckCircle, AlertCircle, XCircle, MessageSquare, DollarSign, BarChart3, Brain } from 'lucide-react';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [interviewers, setInterviewers] = useState([]);
  const [students, setStudents] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [aiStats, setAiStats] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  // Modals
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showInterviewerModal, setShowInterviewerModal] = useState(false);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [editingInterviewer, setEditingInterviewer] = useState(null);
  const [editingStudent, setEditingStudent] = useState(null);

  // Form states
  const [interviewerForm, setInterviewerForm] = useState({ name: '', email: '', phone: '', password: '', company: '', yearsOfExperience: '', specialization: '' });
  const [bookingAction, setBookingAction] = useState({ status: '', newDate: '', newSlot: '', newInterviewerId: '', message: '' });

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      api.get('/api/admin/stats'),
      api.get('/api/admin/bookings'),
      api.get('/api/admin/interviewers'),
      api.get('/api/admin/students'),
      api.get('/api/admin/feedback'),
      api.get('/api/admin/analytics'),
      api.get('/api/admin/ai-practice-stats')
    ]);

    if (results[0].status === 'fulfilled') setStats(results[0].value.data);
    if (results[1].status === 'fulfilled') setBookings(results[1].value.data.bookings || []);
    if (results[2].status === 'fulfilled') setInterviewers(results[2].value.data.interviewers || []);
    if (results[3].status === 'fulfilled') setStudents(results[3].value.data.students || []);
    if (results[4].status === 'fulfilled') setFeedback(results[4].value.data.feedback || []);
    if (results[5].status === 'fulfilled') setAnalytics(results[5].value.data);
    if (results[6].status === 'fulfilled') setAiStats(results[6].value.data);

    const anyError = results.find(r => r.status === 'rejected');
    if (anyError) setError(getApiErrorMessage(anyError.reason, 'Failed to load some data'));
    setLoading(false);
  };

  const handleBookingAction = async (bookingId, action, extra = {}) => {
    setActionLoading(bookingId);
    try {
      const payload = { status: action, ...bookingAction, ...extra };
      await api.put(`/api/admin/bookings/${bookingId}`, payload);
      setShowBookingModal(false);
      setSelectedBooking(null);
      setBookingAction({ status: '', newDate: '', newSlot: '', newInterviewerId: '', message: '' });
      fetchAll();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Action failed'));
    }
    setActionLoading(null);
  };

  const handleDeleteInterviewer = async (id) => {
    if (!confirm('Remove this interviewer? This cannot be undone.')) return;
    try {
      await api.delete(`/api/admin/interviewers/${id}`);
      fetchAll();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to remove interviewer'));
    }
  };

  const handleToggleInterviewerStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    try {
      await api.put(`/api/admin/interviewers/${id}`, { status: newStatus });
      fetchAll();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleSaveInterviewer = async () => {
    try {
      if (editingInterviewer) {
        await api.put(`/api/admin/interviewers/${editingInterviewer.id}`, interviewerForm);
      } else {
        await api.post('/api/admin/interviewers', interviewerForm);
      }
      setShowInterviewerModal(false);
      setEditingInterviewer(null);
      setInterviewerForm({ name: '', email: '', phone: '', password: '', company: '', yearsOfExperience: '', specialization: '' });
      fetchAll();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to save interviewer'));
    }
  };

  const handleDeleteStudent = async (id) => {
    if (!confirm('Remove this student account? This cannot be undone.')) return;
    try {
      await api.delete(`/api/admin/students/${id}`);
      fetchAll();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to remove student'));
    }
  };

  const openBookingModal = (booking) => {
    setSelectedBooking(booking);
    setBookingAction({ status: '', newDate: booking.selectedSlot?.date || booking.date || '', newSlot: booking.selectedSlot?.time || booking.slot || '', newInterviewerId: '', message: '' });
    setShowBookingModal(true);
  };

  const openInterviewerModal = (interviewer = null) => {
    setEditingInterviewer(interviewer);
    if (interviewer) {
      setInterviewerForm({ name: interviewer.name, email: interviewer.email, phone: interviewer.phone || '', password: '', company: interviewer.company || '', yearsOfExperience: String(interviewer.yearsOfExperience || ''), specialization: interviewer.specialization || '' });
    } else {
      setInterviewerForm({ name: '', email: '', phone: '', password: '', company: '', yearsOfExperience: '', specialization: '' });
    }
    setShowInterviewerModal(true);
  };

  const getStatusColor = (status) => {
    const map = {
      pending: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300',
      pending_payment: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300',
      pending_verification: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300',
      accepted: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300',
      confirmed: 'bg-sky-100 dark:bg-sky-900/40 text-sky-800 dark:text-sky-300',
      meeting_link_uploaded: 'bg-sky-100 dark:bg-sky-900/40 text-sky-800 dark:text-sky-300',
      completed: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300',
      cancelled: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300',
      cancelled_by_interviewer: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300',
      cancelled_by_student: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300',
      rejected: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300',
      no_response: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300',
      expired: 'bg-slate-100 dark:bg-slate-700/40 text-slate-600 dark:text-slate-400',
      reschedule_requested: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-300',
      reassigned: 'bg-violet-100 dark:bg-violet-900/40 text-violet-800 dark:text-violet-300'
    };
    return map[status] || 'bg-slate-100 dark:bg-slate-700/40 text-slate-700 dark:text-slate-400';
  };

  const getFeedbackStatus = (status) => {
    const map = { submitted: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300', skipped: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300', pending: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300' };
    return map[status] || 'bg-slate-100 dark:bg-slate-700/40 text-slate-700 dark:text-slate-400';
  };

  const formatStatus = (status) => (status || '').replace(/_/g, ' ');

  const cards = [
    { label: 'Total Students', value: stats?.totalStudents ?? 0, icon: <Users size={20} />, color: 'text-sky-600' },
    { label: 'Total Interviewers', value: stats?.totalInterviewers ?? 0, icon: <UserCheck size={20} />, color: 'text-violet-600' },
    { label: 'Total Interviews', value: stats?.totalBookings ?? 0, icon: <Calendar size={20} />, color: 'text-indigo-600' },
    { label: 'Pending Requests', value: stats?.pendingRequests ?? 0, icon: <Clock size={20} />, color: 'text-amber-600' },
    { label: 'Completed', value: stats?.completedInterviews ?? 0, icon: <CheckCircle size={20} />, color: 'text-emerald-600' }
  ];

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-8"><div className="liquid-glass-panel p-8 text-center text-slate-600">Loading admin dashboard...</div></div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Admin Dashboard</h1>
        <button onClick={fetchAll} className="px-4 py-2 bg-white/80 rounded-xl text-sm hover:bg-white transition">Refresh</button>
      </div>

      {error && <div className="liquid-glass-panel p-4 bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 text-sm">{error}</div>}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {cards.map(c => (
          <div key={c.label} className="liquid-glass-panel p-4 text-center">
            <div className={`flex justify-center mb-2 ${c.color}`}>{c.icon}</div>
            <p className="text-2xl font-bold">{c.value}</p>
            <p className="text-xs text-slate-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-white/40 pb-2">
        {['overview', 'bookings', 'interviewers', 'students', 'feedback', 'analytics'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-xl text-sm capitalize transition ${activeTab === tab ? 'bg-sky-600 text-white' : 'bg-white/70 text-slate-700 hover:bg-white/90'}`}>
            {tab}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="liquid-glass-panel p-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><BarChart3 size={20} /> Analytics</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white/70 rounded-xl p-4 text-center border border-white/60">
                <p className="text-3xl font-bold text-sky-700">{analytics?.interviewsThisWeek ?? 0}</p>
                <p className="text-sm text-slate-600 mt-1">Interviews This Week</p>
              </div>
              <div className="bg-white/70 rounded-xl p-4 text-center border border-white/60">
                <p className="text-3xl font-bold text-emerald-700">{analytics?.averageConfidence ?? '0'}</p>
                <p className="text-sm text-slate-600 mt-1">Average Confidence Score</p>
              </div>
              <div className="bg-white/70 rounded-xl p-4 text-center border border-white/60">
                <p className="text-lg font-bold text-violet-700 truncate">{analytics?.mostInteractiveInterviewer?.name || 'N/A'}</p>
                <p className="text-sm text-slate-600 mt-1">Most Interactive Interviewer ({analytics?.mostInteractiveInterviewer?.completedInterviews || 0} interviews)</p>
              </div>
            </div>
          </div>

          <div className="liquid-glass-panel p-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Brain size={20} /> AI Practice</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white/70 rounded-xl p-4 text-center border border-white/60">
                <p className="text-3xl font-bold text-indigo-700">{aiStats?.studentCount ?? 0}</p>
                <p className="text-sm text-slate-600 mt-1">Students Used AI Practice</p>
              </div>
              <div className="bg-white/70 rounded-xl p-4 text-center border border-white/60">
                <p className="text-3xl font-bold text-purple-700">{aiStats?.totalSessions ?? 0}</p>
                <p className="text-sm text-slate-600 mt-1">Total AI Practice Sessions</p>
              </div>
            </div>
            {aiStats?.topTopics?.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-semibold text-slate-600 mb-2">Popular Topics</p>
                <div className="flex flex-wrap gap-2">
                  {aiStats.topTopics.map(t => (
                    <span key={t.topic} className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs">{t.topic} ({t.count})</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="liquid-glass-panel p-6">
            <h2 className="text-xl font-semibold mb-4">Interviewer Status Overview</h2>
            <div className="space-y-3">
              {interviewers.map(int => {
                const intBookings = bookings.filter(b => b.interviewerId === int.id);
                const byStatus = (status) => intBookings.filter(b => b.status === status).length;
                return (
                  <div key={int.id} className="bg-white/70 rounded-xl p-4 border border-white/60 flex justify-between items-center">
                    <div>
                      <p className="font-bold">{int.name}</p>
                      <p className="text-xs text-slate-500">{int.email}</p>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <span className="px-2 py-1 bg-amber-100 rounded">{byStatus('pending') + byStatus('pending_payment')} pending</span>
                      <span className="px-2 py-1 bg-emerald-100 rounded">{byStatus('completed')} completed</span>
                      <span className={`px-2 py-1 rounded ${int.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{int.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* BOOKINGS TAB */}
      {activeTab === 'bookings' && (
        <div className="liquid-glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4">All Bookings</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/60">
                  <th className="text-left p-2">Student</th>
                  <th className="text-left p-2">Interviewer</th>
                  <th className="text-left p-2">Domain</th>
                  <th className="text-left p-2">Date/Time</th>
                  <th className="text-left p-2">Status</th>
                  <th className="text-left p-2">Payment</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map(b => (
                  <tr key={b.id} className="border-b border-white/40 hover:bg-white/30">
                    <td className="p-2 font-medium">{b.studentName}</td>
                    <td className="p-2">{b.interviewerName}</td>
                    <td className="p-2 text-slate-600">{b.domain || 'General'}</td>
                    <td className="p-2">{b.date} {b.slot}</td>
                    <td className="p-2"><span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(b.status)}`}>{formatStatus(b.status)}</span></td>
                    <td className="p-2">
                      {b.paymentStatus ? <span className={`px-2 py-1 rounded text-xs ${b.paymentStatus === 'verified' ? 'bg-emerald-100' : b.paymentStatus === 'failed' ? 'bg-rose-100' : 'bg-amber-100'}`}>{b.paymentStatus}</span>
                       : b.paymentProof ? <span className="text-xs text-slate-500">Uploaded</span> : <span className="text-xs text-slate-400">None</span>}
                    </td>
                    <td className="p-2">
                      <button onClick={() => openBookingModal(b)} className="text-sky-600 hover:underline text-xs">Manage</button>
                    </td>
                  </tr>
                ))}
                {bookings.length === 0 && <tr><td colSpan={7} className="p-4 text-center text-slate-400">No bookings found</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INTERVIEWERS TAB */}
      {activeTab === 'interviewers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => openInterviewerModal()} className="bg-sky-600 text-white px-4 py-2 rounded-xl text-sm">+ Add Interviewer</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {interviewers.map(int => (
              <div key={int.id} className="liquid-glass-panel p-4 space-y-2">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-violet-600 rounded-full flex items-center justify-center text-white font-bold">{int.name.charAt(0)}</div>
                    <div>
                      <p className="font-bold">{int.name}</p>
                      <p className="text-xs text-slate-500">{int.email}</p>
                      <p className="text-xs text-slate-500">{int.company || 'Independent'}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs ${int.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{int.status}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                  <span>{int.yearsOfExperience || 0} yrs exp</span>
                  {int.specialization && <span>Specialization: {int.specialization}</span>}
                  <span>{int.completedBookings || 0} completed</span>
                  <span>{int.pendingBookings || 0} pending</span>
                </div>
                <div className="flex gap-2 pt-2">
                  <button onClick={() => openInterviewerModal(int)} className="px-3 py-1 bg-white/80 rounded-lg text-xs">Edit</button>
                  <button onClick={() => handleToggleInterviewerStatus(int.id, int.status)} className="px-3 py-1 bg-amber-100 text-amber-800 rounded-lg text-xs">{int.status === 'active' ? 'Disable' : 'Enable'}</button>
                  <button onClick={() => handleDeleteInterviewer(int.id)} className="px-3 py-1 bg-rose-100 text-rose-800 rounded-lg text-xs">Remove</button>
                </div>
              </div>
            ))}
            {interviewers.length === 0 && <p className="text-slate-500 col-span-2 text-center py-8">No interviewers yet</p>}
          </div>
        </div>
      )}

      {/* STUDENTS TAB */}
      {activeTab === 'students' && (
        <div className="liquid-glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4">Student Management</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/60">
                  <th className="text-left p-2">Name</th>
                  <th className="text-left p-2">Email</th>
                  <th className="text-left p-2">College</th>
                  <th className="text-left p-2">Bookings</th>
                  <th className="text-left p-2">Resumes</th>
                  <th className="text-left p-2">AI Practice</th>
                  <th className="text-left p-2">Last Active</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map(s => (
                  <tr key={s.id} className="border-b border-white/40 hover:bg-white/30">
                    <td className="p-2 font-medium">{s.name}</td>
                    <td className="p-2 text-slate-600">{s.email}</td>
                    <td className="p-2 text-xs text-slate-500">{s.college || 'N/A'}</td>
                    <td className="p-2 text-center">{s.totalBookings || 0}</td>
                    <td className="p-2 text-center">{s.resumesCount || 0}</td>
                    <td className="p-2 text-center">{s.aiPracticeSessions || 0}</td>
                    <td className="p-2 text-xs text-slate-500">{s.lastActive ? new Date(s.lastActive).toLocaleDateString() : 'N/A'}</td>
                    <td className="p-2"><button onClick={() => handleDeleteStudent(s.id)} className="text-rose-600 hover:underline text-xs">Remove</button></td>
                  </tr>
                ))}
                {students.length === 0 && <tr><td colSpan={8} className="p-4 text-center text-slate-400">No students found</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FEEDBACK TAB */}
      {activeTab === 'feedback' && (
        <div className="liquid-glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4">Feedback Monitoring</h2>
          <div className="flex flex-wrap gap-2 mb-4">
            {['all', 'submitted', 'skipped', 'pending'].map(f => (
              <span key={f} className="px-3 py-1 bg-white/80 rounded-full text-xs text-slate-600 capitalize">{f}</span>
            ))}
          </div>
          <div className="space-y-3">
            {feedback.map(f => (
              <div key={f.id} className="bg-white/70 rounded-xl p-4 border border-white/60">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium">{f.domain} - {f.date}</p>
                    <p className="text-xs text-slate-500">Student: {f.studentName} | Interviewer: {f.interviewerName}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(f.status)}`}>{f.status}</span>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getFeedbackStatus(f.feedbackStatus)}`}>{f.feedbackStatus}</span>
                  </div>
                </div>
                {f.feedback ? (
                  <div className="mt-2 grid grid-cols-5 gap-2 text-xs bg-white/50 rounded-lg p-2">
                    <span>Tech: <strong>{f.feedback.technical}/10</strong></span>
                    <span>Comm: <strong>{f.feedback.communication}/10</strong></span>
                    <span>Beh: <strong>{f.feedback.behaviour}/10</strong></span>
                    <span>Conf: <strong>{f.feedback.confidence}/10</strong></span>
                    <span>Resume: <strong>{f.feedback.resumeScore}/10</strong></span>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-rose-600">No feedback submitted</p>
                )}
              </div>
            ))}
            {feedback.length === 0 && <p className="text-slate-400 text-center py-8">No feedback records</p>}
          </div>
        </div>
      )}

      {/* ANALYTICS TAB */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="liquid-glass-panel p-6">
            <h2 className="text-xl font-semibold mb-4">Interviewer Performance</h2>
            <div className="space-y-3">
              {(analytics?.interviewerMetrics || []).map((m, i) => (
                <div key={m.interviewerId} className="bg-white/70 rounded-xl p-3 border border-white/60">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-medium text-sm">{i + 1}. {m.name}</span>
                    <span className="text-xs text-slate-500">{m.completedInterviews} interviews | Avg conf: {m.avgConfidence}</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div className="bg-sky-500 h-2 rounded-full" style={{ width: `${Math.min(100, (m.completedInterviews / Math.max(1, analytics?.interviewerMetrics?.[0]?.completedInterviews || 1)) * 100)}%` }} />
                  </div>
                </div>
              ))}
              {(!analytics?.interviewerMetrics || analytics.interviewerMetrics.length === 0) && <p className="text-slate-400 text-center py-4">No interview data yet</p>}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="liquid-glass-panel p-6 text-center">
              <p className="text-4xl font-bold text-sky-700">{analytics?.interviewsThisWeek ?? 0}</p>
              <p className="text-sm text-slate-600 mt-2">Interviews This Week</p>
            </div>
            <div className="liquid-glass-panel p-6 text-center">
              <p className="text-4xl font-bold text-emerald-700">{analytics?.averageConfidence ?? '0'}</p>
              <p className="text-sm text-slate-600 mt-2">Average Confidence Score</p>
            </div>
            <div className="liquid-glass-panel p-6 text-center">
              <p className="text-lg font-bold text-violet-700 truncate">{analytics?.mostInteractiveInterviewer?.name || 'N/A'}</p>
              <p className="text-sm text-slate-600 mt-2">Most Active Interviewer</p>
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {showBookingModal && selectedBooking && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="liquid-glass-panel p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Manage Booking</h2>
            <div className="space-y-3 text-sm">
              <div className="bg-white/70 rounded-lg p-3">
                <p><strong>Student:</strong> {selectedBooking.studentName}</p>
                <p><strong>Interviewer:</strong> {selectedBooking.interviewerName}</p>
                <p><strong>Domain:</strong> {selectedBooking.domain || 'General'}</p>
                <p><strong>Status:</strong> <span className={`px-2 py-0.5 rounded text-xs ${getStatusColor(selectedBooking.status)}`}>{selectedBooking.status}</span></p>
                <p><strong>Date/Time:</strong> {selectedBooking.date} {selectedBooking.slot}</p>
                {selectedBooking.utiNumber && <p><strong>UTI Number:</strong> {selectedBooking.utiNumber}</p>}
                {selectedBooking.paymentProof && <p><strong>Payment Proof:</strong> <a href={selectedBooking.paymentProof} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline">View</a></p>}
                {selectedBooking.paymentStatus && <p><strong>Payment Status:</strong> <span className={`px-2 py-0.5 rounded text-xs ${selectedBooking.paymentStatus === 'verified' ? 'bg-emerald-100' : 'bg-amber-100'}`}>{selectedBooking.paymentStatus}</span></p>}
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-semibold">Update Status</h3>
                <div className="flex flex-wrap gap-2">
                  {['accepted', 'confirmed', 'completed', 'cancelled'].map(s => (
                    <button key={s} onClick={() => handleBookingAction(selectedBooking.id, s)} disabled={actionLoading === selectedBooking.id}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${selectedBooking.status === s ? 'bg-sky-600 text-white' : 'bg-white/80 text-slate-700 hover:bg-white'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold">Reschedule</h3>
                <input type="date" value={bookingAction.newDate} onChange={e => setBookingAction({ ...bookingAction, newDate: e.target.value })} className="glass-input text-sm" />
                <input type="text" value={bookingAction.newSlot} onChange={e => setBookingAction({ ...bookingAction, newSlot: e.target.value })} placeholder="Time slot (e.g. 10:00-12:00)" className="glass-input text-sm" />
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold">Reassign Interviewer</h3>
                <select value={bookingAction.newInterviewerId} onChange={e => setBookingAction({ ...bookingAction, newInterviewerId: e.target.value })} className="glass-input text-sm">
                  <option value="">Select interviewer...</option>
                  {interviewers.filter(i => i.id !== selectedBooking.interviewerId).map(i => (
                    <option key={i.id} value={i.id}>{i.name} ({i.email})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold">Admin Message</h3>
                <input type="text" value={bookingAction.message} onChange={e => setBookingAction({ ...bookingAction, message: e.target.value })} placeholder="Optional message..." className="glass-input text-sm" />
              </div>

              <div className="flex gap-2 pt-2">
                <button onClick={() => handleBookingAction(selectedBooking.id, selectedBooking.status, { newDate: bookingAction.newDate, newSlot: bookingAction.newSlot, newInterviewerId: bookingAction.newInterviewerId, message: bookingAction.message })} disabled={actionLoading === selectedBooking.id}
                  className="px-4 py-2 bg-sky-600 text-white rounded-xl text-sm">
                  {actionLoading === selectedBooking.id ? 'Saving...' : 'Save Changes'}
                </button>
                <button onClick={() => { setShowBookingModal(false); setSelectedBooking(null); }} className="px-4 py-2 bg-white/80 rounded-xl text-sm">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interviewer Modal */}
      {showInterviewerModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="liquid-glass-panel p-6 max-w-md w-full">
            <h2 className="text-xl font-bold mb-4">{editingInterviewer ? 'Edit Interviewer' : 'Add Interviewer'}</h2>
            <div className="space-y-3">
              <input type="text" placeholder="Name" value={interviewerForm.name} onChange={e => setInterviewerForm({ ...interviewerForm, name: e.target.value })} className="glass-input" required />
              <input type="email" placeholder="Email" value={interviewerForm.email} onChange={e => setInterviewerForm({ ...interviewerForm, email: e.target.value })} className="glass-input" required={!editingInterviewer} />
              {!editingInterviewer && <input type="password" placeholder="Password" value={interviewerForm.password} onChange={e => setInterviewerForm({ ...interviewerForm, password: e.target.value })} className="glass-input" required />}
              <input type="tel" placeholder="Phone" value={interviewerForm.phone} onChange={e => setInterviewerForm({ ...interviewerForm, phone: e.target.value })} className="glass-input" />
              <input type="text" placeholder="Company" value={interviewerForm.company} onChange={e => setInterviewerForm({ ...interviewerForm, company: e.target.value })} className="glass-input" />
              <input type="number" placeholder="Years of Experience" min="0" value={interviewerForm.yearsOfExperience} onChange={e => setInterviewerForm({ ...interviewerForm, yearsOfExperience: e.target.value })} className="glass-input" />
              <input type="text" placeholder="Specialization" value={interviewerForm.specialization} onChange={e => setInterviewerForm({ ...interviewerForm, specialization: e.target.value })} className="glass-input" />
              <div className="flex gap-2 pt-2">
                <button onClick={handleSaveInterviewer} className="px-4 py-2 bg-sky-600 text-white rounded-xl text-sm">{editingInterviewer ? 'Update' : 'Create'}</button>
                <button onClick={() => { setShowInterviewerModal(false); setEditingInterviewer(null); }} className="px-4 py-2 bg-white/80 rounded-xl text-sm">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}