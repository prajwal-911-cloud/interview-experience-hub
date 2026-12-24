import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../lib/apiClient';
import InterviewRequestCard from '../components/InterviewRequestCard';
import ApprovalControls from '../components/ApprovalControls';
import ResumeViewer from '../components/ResumeViewer';
import NotificationItem from '../components/NotificationItem';

export default function DashboardInterviewer() {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [feedbackForm, setFeedbackForm] = useState({});
  const [resumeState, setResumeState] = useState({ studentId: '', studentName: '', resumes: [] });
  const [meetingLinks, setMeetingLinks] = useState({});
  const [uploadingBookingId, setUploadingBookingId] = useState(null);
  const [meetingLinkErrors, setMeetingLinkErrors] = useState({});
  const [meetingLinkSuccess, setMeetingLinkSuccess] = useState({});
  const [paymentModalBooking, setPaymentModalBooking] = useState(null);
  const [paymentActionLoading, setPaymentActionLoading] = useState(false);
  const [paymentActionMessage, setPaymentActionMessage] = useState('');

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    try {
      const res = await api.get('/api/bookings/my-bookings');
      setBookings(res.data.bookings || []);
    } catch (err) {
      console.error(getApiErrorMessage(err, 'Failed to load bookings.'));
    }
  };

  const handleStatusChange = async (id, status, selectedSlot, _meetingLink = '', message = '') => {
    try {
      const me = await api.get('/api/auth/me');
      if (me?.data?.user?.role !== 'interviewer' && me?.data?.user?.role !== 'admin') {
        alert('Your current session is not interviewer. Please login as interviewer to confirm slots.');
        navigate('/login');
        return;
      }
      await api.put(`/api/bookings/${id}/status`, { status, selectedSlot, message });
      fetchBookings();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Status update failed');
      if (msg === 'Students can only cancel bookings.') {
        alert('You are logged in as student. Please logout and login as interviewer.');
        navigate('/login');
        return;
      }
      alert(msg);
    }
  };

  const handleUploadMeetingLink = async (bookingId) => {
    const link = meetingLinks[bookingId]?.trim();

    if (!link) {
      setMeetingLinkErrors(prev => ({ ...prev, [bookingId]: 'Please paste a Google Meet link.' }));
      return;
    }

    if (!/^https?:\/\//i.test(link) || !link.includes('meet.google.com')) {
      setMeetingLinkErrors(prev => ({ ...prev, [bookingId]: 'Only valid Google Meet links are allowed.' }));
      return;
    }

    try {
      setUploadingBookingId(bookingId);
      setMeetingLinkErrors(prev => ({ ...prev, [bookingId]: '' }));
      setMeetingLinkSuccess(prev => ({ ...prev, [bookingId]: '' }));

      await api.put(`/api/bookings/${bookingId}/meeting-link`, { meetingLink: link });

      setMeetingLinks(prev => ({ ...prev, [bookingId]: '' }));
      setMeetingLinkSuccess(prev => ({ ...prev, [bookingId]: 'Google Meet link uploaded successfully.' }));
      await fetchBookings();
    } catch (error) {
      setMeetingLinkErrors(prev => ({
        ...prev,
        [bookingId]: getApiErrorMessage(error, 'Failed to upload Google Meet link.')
      }));
    } finally {
      setUploadingBookingId(null);
    }
  };

  const handleFeedbackSubmit = async (e, id) => {
    e.preventDefault();
    try {
      await api.post(`/api/bookings/${id}/feedback`, feedbackForm[id]);
      setFeedbackForm(prev => ({ ...prev, [id]: undefined }));
      fetchBookings();
    } catch (err) {
      console.error(getApiErrorMessage(err, 'Failed to submit feedback.'));
    }
  };

  const getPaymentStatusLabel = (status) => {
    if (status === 'verified') return 'Verified';
    if (status === 'rejected') return 'Not Confirmed';
    if (status === 'pending_verification') return 'Pending Verification';
    return 'Not Uploaded';
  };

  const getPaymentStatusClass = (status) => {
    if (status === 'verified') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'rejected') return 'text-rose-700 dark:text-rose-400';
    if (status === 'pending_verification') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  const handlePaymentVerification = async (bookingId, paymentStatus) => {
    try {
      setPaymentActionLoading(true);
      setPaymentActionMessage('');
      await api.put(`/api/bookings/${bookingId}/payment-verification`, { paymentStatus });
      setPaymentActionMessage(paymentStatus === 'verified' ? 'Payment confirmed successfully.' : 'Payment marked as not confirmed.');
      await fetchBookings();
      if (paymentStatus === 'verified') {
        setPaymentModalBooking(null);
      }
    } catch (error) {
      setPaymentActionMessage(getApiErrorMessage(error, 'Failed to update payment verification.'));
    } finally {
      setPaymentActionLoading(false);
    }
  };

  const updateFeedbackForm = (id, field, value) => {
    setFeedbackForm(prev => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }));
  };

  const openStudentResumes = async (studentId) => {
    try {
      const res = await api.get(`/api/bookings/students/${studentId}/resumes`);
      setResumeState({ studentId, studentName: res.data.student.name, resumes: res.data.resumes || [] });
    } catch (err) {
      alert(getApiErrorMessage(err, 'Unable to load student resumes'));
    }
  };

  const interviewerNotifications = bookings.flatMap(b => (b.notifications || []).filter(n => n.recipientRole === 'interviewer'));
  const confirmedBookings = bookings.filter(b => ['accepted', 'confirmed', 'meeting_link_uploaded'].includes(b.status));
  const getSlotLabel = (booking) => booking.selectedSlot?.label || `${booking.date || ''} ${booking.slot || ''}`.trim();

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Interviewer Dashboard</h1>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="liquid-glass-panel p-4 text-center"><p className="text-2xl font-bold text-sky-700 dark:text-sky-400">{bookings.length}</p><p className="text-sm text-slate-600 dark:text-slate-400">Total Requests</p></div>
        <div className="liquid-glass-panel p-4 text-center"><p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{bookings.filter(b => ['pending', 'pending_payment', 'pending_verification'].includes(b.status)).length}</p><p className="text-sm text-slate-600 dark:text-slate-400">Pending Approval</p></div>
        <div className="liquid-glass-panel p-4 text-center"><p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{confirmedBookings.length}</p><p className="text-sm text-slate-600 dark:text-slate-400">Confirmed</p></div>
        <div className="liquid-glass-panel p-4 text-center"><p className="text-2xl font-bold text-teal-700 dark:text-teal-400">{bookings.filter(b => b.status === 'completed').length}</p><p className="text-sm text-slate-600 dark:text-slate-400">Completed</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Interview Requests Queue</h2>
          {bookings.map(b => (
            <div key={b.id} className="space-y-3">
              <InterviewRequestCard booking={b}>
                <p className="text-sm text-slate-700 dark:text-slate-300 mb-2">Requested slots: {(b.preferredSlots || []).map(s => `${s.date} ${s.time}`).join(' | ')}</p>
                <p className={`text-sm mb-2 ${getPaymentStatusClass(b.paymentStatus)}`}>
                  Payment Status: {getPaymentStatusLabel(b.paymentStatus)}
                </p>
                {(b.paymentStatus === 'pending_verification' || b.paymentStatus === 'rejected') && b.paymentProof && (
                  <button
                    onClick={() => { setPaymentActionMessage(''); setPaymentModalBooking(b); }}
                    className="px-3 py-2 rounded-xl bg-sky-600 text-white text-sm mb-3"
                  >
                    Payment Verify
                  </button>
                )}
                <ApprovalControls booking={b} onSubmit={(status, selectedSlot, meetingLinkValue, message) => handleStatusChange(b.id, status, selectedSlot, meetingLinkValue, message)} />

                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => openStudentResumes(b.studentId)} className="px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-700/80 border border-white/80 dark:border-slate-600/50 text-sky-700 dark:text-sky-400 text-sm">View Student Resume</button>
                  {b.status === 'accepted' && <button onClick={() => setFeedbackForm(prev => ({ ...prev, [b.id]: {} }))} className="px-3 py-2 rounded-xl bg-sky-600 text-white text-sm">Complete & Give Feedback</button>}
                </div>

                {feedbackForm[b.id] && b.status === 'accepted' && (
                  <form onSubmit={(e) => handleFeedbackSubmit(e, b.id)} className="mt-4 rounded-xl bg-white/70 dark:bg-slate-700/70 border border-white/70 dark:border-slate-600/50 p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      {['technical', 'communication', 'behaviour', 'confidence', 'resumeScore'].map(field => (
                        <input key={field} type="number" min="1" max="10" required placeholder={`${field} (1-10)`} className="glass-input" onChange={(e) => updateFeedbackForm(b.id, field, e.target.value)} />
                      ))}
                    </div>
                    <textarea required rows="3" placeholder="Detailed comments" className="glass-input" onChange={(e) => updateFeedbackForm(b.id, 'comments', e.target.value)} />
                    <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm">Submit Feedback</button>
                  </form>
                )}
              </InterviewRequestCard>
            </div>
          ))}
          {bookings.length === 0 && <p className="text-slate-500 dark:text-slate-400">No bookings available.</p>}
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Notifications</h2>
          {interviewerNotifications.map(n => <NotificationItem key={n.id} notification={n} />)}
          {interviewerNotifications.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No notifications yet.</p>}
        </div>
      </div>

      {confirmedBookings.length > 0 && (
        <div className="liquid-glass-panel p-6">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">Google Meet Link Upload</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">Upload a separate Google Meet link for each confirmed student.</p>

          <div className="space-y-3 mt-4">
            {confirmedBookings.map(b => (
              <div key={b.id} className="bg-white/60 dark:bg-slate-800/60 rounded-xl p-4 border border-white/60 dark:border-slate-600/50">
                <p className="font-medium text-slate-800 dark:text-slate-200">{b.studentName || 'Student'}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Domain: {b.domain || 'General Interview'}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Slot: {getSlotLabel(b)}</p>
                <p className="text-sm mt-2 text-slate-700 dark:text-slate-300">
                  Status: {b.meetingLink ? 'Meeting Link Uploaded' : 'Waiting for Google Meet link upload'}
                </p>
                {b.meetingLink && b.status !== 'completed' && (
                  <button
                    onClick={() => handleStatusChange(b.id, 'completed', null, '', 'Interview marked as successful by interviewer.')}
                    className="mt-2 px-4 py-2 bg-emerald-600 text-white text-sm rounded-xl"
                  >
                    Interview Successful
                  </button>
                )}

                <div className="mt-3 space-y-2">
                  <input
                    type="url"
                    placeholder="Paste Google Meet link"
                    value={meetingLinks[b.id] || ''}
                    onChange={(e) => setMeetingLinks(prev => ({ ...prev, [b.id]: e.target.value }))}
                    className="w-full rounded-xl border border-white/50 dark:border-slate-600/50 bg-white/80 dark:bg-slate-700/80 px-3 py-2 text-sm"
                  />
                  <button
                    onClick={() => handleUploadMeetingLink(b.id)}
                    disabled={uploadingBookingId === b.id}
                    className="px-4 py-2 bg-sky-600 text-white text-sm rounded-xl disabled:opacity-60"
                  >
                    {uploadingBookingId === b.id ? 'Uploading...' : 'Upload Link'}
                  </button>
                  {meetingLinkErrors[b.id] && <p className="text-sm text-rose-700 dark:text-rose-400">{meetingLinkErrors[b.id]}</p>}
                  {meetingLinkSuccess[b.id] && <p className="text-sm text-emerald-700 dark:text-emerald-400">{meetingLinkSuccess[b.id]}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {resumeState.studentId && (
        <div>
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-3">Resume Review: {resumeState.studentName}</h2>
          <ResumeViewer studentId={resumeState.studentId} resumes={resumeState.resumes} onRated={() => openStudentResumes(resumeState.studentId)} />
        </div>
      )}

      {paymentModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPaymentModalBooking(null)} />
          <div className="relative w-full max-w-xl liquid-glass-panel p-5">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Payment Verification</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Student: {paymentModalBooking.studentName || 'Student'}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Payment Status: {getPaymentStatusLabel(paymentModalBooking.paymentStatus)}
            </p>
            {paymentModalBooking.paymentProofName && (
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">File: {paymentModalBooking.paymentProofName}</p>
            )}

            <div className="mt-4 rounded-xl border border-white/60 dark:border-slate-600/50 bg-white/60 dark:bg-slate-800/60 p-3">
              {paymentModalBooking.paymentProof?.toLowerCase().endsWith('.pdf') ? (
                <a
                  href={paymentModalBooking.paymentProof}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex px-4 py-2 rounded-xl bg-white/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-sm"
                >
                  Open Payment Proof
                </a>
              ) : (
                <img
                  src={paymentModalBooking.paymentProof}
                  alt="Payment proof"
                  className="w-full max-h-96 object-contain rounded-xl border border-white/60 dark:border-slate-600/50 bg-white"
                />
              )}
            </div>

            {paymentActionMessage && (
              <p className={`text-sm mt-3 ${paymentActionMessage.toLowerCase().includes('failed') ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {paymentActionMessage}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => handlePaymentVerification(paymentModalBooking.id, 'verified')}
                disabled={paymentActionLoading}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm disabled:opacity-60"
              >
                Confirm
              </button>
              <button
                onClick={() => handlePaymentVerification(paymentModalBooking.id, 'rejected')}
                disabled={paymentActionLoading}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm disabled:opacity-60"
              >
                Not Confirm
              </button>
              <button
                onClick={() => setPaymentModalBooking(null)}
                className="px-4 py-2 rounded-xl bg-white/80 dark:bg-slate-700/80 text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
