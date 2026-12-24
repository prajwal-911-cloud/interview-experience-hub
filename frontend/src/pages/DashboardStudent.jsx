import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../lib/apiClient';
import InterviewRequestCard from '../components/InterviewRequestCard';
import NotificationItem from '../components/NotificationItem';
import ResumeUploadPanel from '../components/ResumeUploadPanel';
import StarRating from '../components/StarRating';
import SlotSelector from '../components/SlotSelector';

let lastStudentDashboardFetchAt = 0;

export default function DashboardStudent() {
  const [bookings, setBookings] = useState([]);
  const [interviewers, setInterviewers] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [reassignBookingId, setReassignBookingId] = useState(null);
  const [newInterviewerId, setNewInterviewerId] = useState('');
  const [newSlots, setNewSlots] = useState([{ date: '', time: '' }]);
  const [reassignError, setReassignError] = useState('');
  const [reassignLoading, setReassignLoading] = useState(false);

  const [cancelConfirmBookingId, setCancelConfirmBookingId] = useState(null);
  const [feedbackBookingId, setFeedbackBookingId] = useState(null);
  const [studentFeedbackForm, setStudentFeedbackForm] = useState({ rating: '', comments: '' });
  const [studentFeedbackError, setStudentFeedbackError] = useState('');
  const [studentFeedbackLoading, setStudentFeedbackLoading] = useState(false);
  const [acceptedPopup, setAcceptedPopup] = useState(null);

  useEffect(() => {
    const now = Date.now();
    if (now - lastStudentDashboardFetchAt < 800) return;
    lastStudentDashboardFetchAt = now;
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setPageError('');

    const [bookingsResult, interviewersResult, resumesResult] = await Promise.allSettled([
      api.get('/api/bookings/my-bookings'),
      api.get('/api/auth/interviewers'),
      api.get('/api/bookings/resumes/me')
    ]);

    if (bookingsResult.status === 'fulfilled') {
      setBookings(bookingsResult.value?.data?.bookings || []);
    } else {
      setBookings([]);
      setPageError(prev => prev || getApiErrorMessage(bookingsResult.reason, 'Could not load bookings.'));
    }

    if (interviewersResult.status === 'fulfilled') {
      setInterviewers(interviewersResult.value?.data?.interviewers || []);
    } else {
      setInterviewers([]);
    }

    if (resumesResult.status === 'fulfilled') {
      setResumes(resumesResult.value?.data?.resumes || []);
    } else {
      setResumes([]);
    }

    setLoading(false);
  };

  const feedbackBookings = bookings.filter(b => b.feedback);
  const notifications = bookings.flatMap(b => (b.notifications || []).filter(n => n.recipientRole === 'student'));
  const getPaymentStatusLabel = (status) => {
    if (status === 'verified') return 'Payment Verified';
    if (status === 'rejected') return 'Payment Not Confirmed';
    if (status === 'pending_verification') return 'Pending Verification';
    return 'Not Uploaded';
  };
  const getPaymentStatusClass = (status) => {
    if (status === 'verified') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'rejected') return 'text-rose-700 dark:text-rose-400';
    if (status === 'pending_verification') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  useEffect(() => {
    const acceptedNotifications = notifications.filter(n => n.type === 'booking_accepted');
    if (acceptedNotifications.length === 0) return;

    const latest = [...acceptedNotifications].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    const seenKey = 'ieh_seen_booking_accepted_notifications';
    const seenRaw = window.sessionStorage.getItem(seenKey);
    const seen = seenRaw ? JSON.parse(seenRaw) : [];
    if (seen.includes(latest.id)) return;

    setAcceptedPopup(latest);
    window.sessionStorage.setItem(seenKey, JSON.stringify([...seen, latest.id]));
  }, [notifications]);

  const reassignableBookings = bookings.filter(b =>
    ['cancelled_by_interviewer', 'no_response'].includes(b.status) && b.paymentStatus === 'verified'
  );
  const confirmedMeetingBookings = bookings.filter(b =>
    ['confirmed', 'accepted', 'meeting_link_uploaded', 'completed'].includes(b.status)
  );

  const cancellableStatuses = ['pending', 'pending_payment', 'pending_verification', 'accepted', 'confirmed', 'meeting_link_uploaded'];

  const handleCancelBooking = async (bookingId) => {
    try {
      await api.put(`/api/bookings/${bookingId}/status`, { status: 'cancelled' });
      setCancelConfirmBookingId(null);
      fetchData();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Cancellation failed.'));
    }
  };

  const handleReassign = async (bookingId) => {
    if (!newInterviewerId) return setReassignError('Please select an interviewer.');
    if (newSlots.some(s => !s.date || !s.time)) return setReassignError('All slots must have date and time.');
    setReassignError('');
    setReassignLoading(true);
    try {
      await api.post(`/api/bookings/${bookingId}/reassign`, { newInterviewerId, newSlots });
      setReassignBookingId(null);
      setNewInterviewerId('');
      setNewSlots([{ date: '', time: '' }]);
      fetchData();
    } catch (err) {
      setReassignError(getApiErrorMessage(err, 'Reassignment failed.'));
    }
    setReassignLoading(false);
  };

  const openReassign = (bookingId) => {
    setReassignBookingId(bookingId);
    setNewInterviewerId('');
    setNewSlots([{ date: '', time: '' }]);
    setReassignError('');
  };

  const openFeedbackPopup = (bookingId) => {
    setFeedbackBookingId(bookingId);
    setStudentFeedbackForm({ rating: '', comments: '' });
    setStudentFeedbackError('');
  };

  const closeFeedbackPopup = () => {
    setFeedbackBookingId(null);
    setStudentFeedbackForm({ rating: '', comments: '' });
    setStudentFeedbackError('');
  };

  const submitStudentFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackBookingId) return;
    if (!studentFeedbackForm.rating) {
      setStudentFeedbackError('Please provide a rating.');
      return;
    }
    setStudentFeedbackError('');
    setStudentFeedbackLoading(true);
    try {
      await api.post(`/api/bookings/${feedbackBookingId}/student-feedback`, studentFeedbackForm);
      closeFeedbackPopup();
      fetchData();
    } catch (err) {
      setStudentFeedbackError(getApiErrorMessage(err, 'Failed to submit feedback.'));
    } finally {
      setStudentFeedbackLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Student Dashboard</h1>
        <Link to="/practice" className="bg-emerald-600 text-white px-4 py-2 rounded-xl">AI Practice Module</Link>
      </div>

      {loading && <div className="liquid-glass-panel p-4 text-sm text-slate-600 dark:text-slate-400">Loading dashboard data...</div>}
      {pageError && <div className="liquid-glass-panel p-4 text-sm text-rose-700 dark:text-rose-400">{pageError}</div>}

      {confirmedMeetingBookings.length > 0 && (
        <div className="liquid-glass-panel p-5">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-4">Interview Meeting Link</h2>
          <div className="space-y-3">
            {confirmedMeetingBookings.map(b => {
              const interviewerName = b.interviewerName || interviewers.find(i => i.id === b.interviewerId)?.name || 'Interviewer';
              const slotLabel = b.selectedSlot?.label || `${b.date} ${b.slot}`;
              return (
                <div key={`meeting-${b.id}`} className="bg-white/60 dark:bg-slate-800/60 rounded-xl p-4 border border-white/60 dark:border-slate-600/50">
                  <p className="font-medium text-slate-800 dark:text-slate-200">{interviewerName}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{slotLabel}</p>
                  {b.meetingLink ? (
                    <div className="mt-2">
                      <p className="text-sm text-emerald-700 dark:text-emerald-400">Google Meet Link Uploaded</p>
                      <a
                        href={b.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center mt-2 px-4 py-2 rounded-xl text-sm ${b.status === 'completed' ? 'bg-slate-400 text-white pointer-events-none opacity-60' : 'bg-sky-600 text-white'}`}
                        aria-disabled={b.status === 'completed'}
                      >
                        Join Meeting
                      </a>
                      {b.status === 'completed' && !b.studentFeedback && (
                        <button
                          onClick={() => openFeedbackPopup(b.id)}
                          className="inline-flex items-center mt-2 ml-2 bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm"
                        >
                          Interview Successful
                        </button>
                      )}
                      {b.studentFeedback && (
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">Feedback submitted. Thank you.</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">Waiting for interviewer to upload Google Meet link.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {feedbackBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/40" onClick={closeFeedbackPopup} />
          <div className="relative w-full max-w-md liquid-glass-panel p-5">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Interview Feedback</h3>
            <form onSubmit={submitStudentFeedback} className="mt-3 space-y-3">
              <div>
                <label className="text-sm text-slate-700 dark:text-slate-300">Rating (1-5)</label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={studentFeedbackForm.rating}
                  onChange={(e) => setStudentFeedbackForm(prev => ({ ...prev, rating: e.target.value }))}
                  className="glass-input text-sm mt-1"
                  required
                />
              </div>
              <div>
                <label className="text-sm text-slate-700 dark:text-slate-300">Comments</label>
                <textarea
                  rows="3"
                  value={studentFeedbackForm.comments}
                  onChange={(e) => setStudentFeedbackForm(prev => ({ ...prev, comments: e.target.value }))}
                  className="glass-input text-sm mt-1"
                  placeholder="Share your interview experience"
                />
              </div>
              {studentFeedbackError && <p className="text-sm text-rose-700 dark:text-rose-400">{studentFeedbackError}</p>}
              <div className="flex gap-2">
                <button type="submit" disabled={studentFeedbackLoading} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm disabled:opacity-60">
                  {studentFeedbackLoading ? 'Submitting...' : 'Submit Feedback'}
                </button>
                <button type="button" onClick={closeFeedbackPopup} className="bg-white/80 dark:bg-slate-700/80 px-4 py-2 rounded-xl text-sm">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {acceptedPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setAcceptedPopup(null)} />
          <div className="relative w-full max-w-md liquid-glass-panel p-5">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Booking Accepted</h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">Your interview booking has been accepted.</p>
            <button
              onClick={() => setAcceptedPopup(null)}
              className="mt-4 px-4 py-2 rounded-xl bg-sky-600 text-white text-sm"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Reassignment Section */}
      {reassignableBookings.length > 0 && (
        <div className="liquid-glass-panel p-5 border border-amber-300 dark:border-amber-600/50 bg-amber-50/40 dark:bg-amber-900/10">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-1 flex items-center gap-2">
            Reassign Alternative Interviewer
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">Your previous interviewer cancelled or did not respond within 6 hours. Choose another interviewer — your payment remains valid.</p>
          <div className="space-y-3">
            {reassignableBookings.map(b => (
              <div key={b.id} className="bg-white/60 dark:bg-slate-800/60 rounded-xl p-3 border border-white/60 dark:border-slate-600/50">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{b.domain} with {b.interviewerName} — {b.date}</p>
                <p className="text-xs text-rose-600 dark:text-rose-400 mb-2">Status: {b.status.replace('_', ' ')}</p>
                {reassignBookingId !== b.id ? (
                  <button onClick={() => openReassign(b.id)} className="text-sm bg-violet-600 text-white px-3 py-1.5 rounded-lg">Reassign Interviewer</button>
                ) : (
                  <div className="mt-3 space-y-3">
                    <select value={newInterviewerId} onChange={e => setNewInterviewerId(e.target.value)} className="glass-input text-sm">
                      <option value="">Select new interviewer...</option>
                      {interviewers.filter(i => i.id !== b.interviewerId).map(i => (
                        <option key={i.id} value={i.id}>{i.name} — {i.company || 'Independent'}</option>
                      ))}
                    </select>
                    <SlotSelector selectedSlots={newSlots} onChange={slots => setNewSlots(slots)} />
                    {reassignError && <p className="text-xs text-rose-600 dark:text-rose-400">{reassignError}</p>}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleReassign(b.id)}
                        disabled={reassignLoading}
                        className="text-sm bg-violet-600 text-white px-4 py-2 rounded-xl disabled:opacity-50"
                      >
                        {reassignLoading ? 'Reassigning...' : 'Confirm Reassignment'}
                      </button>
                      <button onClick={() => setReassignBookingId(null)} className="text-sm bg-white/80 dark:bg-slate-700/80 px-4 py-2 rounded-xl">Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Interview Requests & Status</h2>
          {bookings.map(b => (
            <div key={b.id}>
              <InterviewRequestCard booking={b}>
                <p className="text-sm text-slate-700 dark:text-slate-300">Preferred Slots: {(b.preferredSlots || []).map(s => `${s.date} ${s.time}`).join(', ') || `${b.date} ${b.slot}`}</p>
                <p className={`text-sm mt-1 ${getPaymentStatusClass(b.paymentStatus)}`}>
                  Payment Status: {getPaymentStatusLabel(b.paymentStatus)}
                </p>
                {b.selectedSlot && <p className="text-sm text-emerald-700 dark:text-emerald-400 mt-1">Accepted Slot: {b.selectedSlot.date} {b.selectedSlot.time}</p>}
                {b.interviewerMessage && <p className="text-sm mt-2 bg-white/70 dark:bg-slate-700/50 rounded p-2 text-slate-700 dark:text-slate-300">Message: {b.interviewerMessage}</p>}

                {/* Cancel Button */}
                {cancellableStatuses.includes(b.status) && (
                  <div className="mt-3">
                    {cancelConfirmBookingId === b.id ? (
                      <div className="bg-rose-50 dark:bg-rose-900/20 rounded-xl p-4 border border-rose-200 dark:border-rose-800/50">
                        <p className="text-sm text-rose-800 dark:text-rose-300 font-medium mb-3">Amount will not be refunded. Are you sure you want to cancel this interview?</p>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleCancelBooking(b.id)}
                            className="text-sm bg-rose-600 text-white px-4 py-2 rounded-xl"
                          >
                            Yes Cancel
                          </button>
                          <button
                            onClick={() => setCancelConfirmBookingId(null)}
                            className="text-sm bg-white/80 dark:bg-slate-700/80 px-4 py-2 rounded-xl"
                          >
                            Go Back
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setCancelConfirmBookingId(b.id)}
                        className="text-sm bg-rose-600 text-white px-4 py-2 rounded-xl hover:bg-rose-700 transition"
                      >
                        Cancel Interview
                      </button>
                    )}
                  </div>
                )}
              </InterviewRequestCard>
            </div>
          ))}
          {!loading && bookings.length === 0 && <p className="text-slate-500 dark:text-slate-400">No bookings yet.</p>}
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Notifications</h2>
          <div className="space-y-2">
            {notifications.map(n => <NotificationItem key={n.id} notification={n} />)}
            {!loading && notifications.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No notifications yet.</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-4">Available Interviewers</h2>
          <div className="space-y-4">
            {interviewers.map(int => (
              <div key={int.id} className="liquid-glass-panel p-4 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200">{int.name}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{int.company || 'Independent Tech Professional'}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-500 mt-1">Experience: {int.yearsOfExperience ?? 'N/A'} years</p>
                </div>
                <Link to={`/book/${int.id}`} className="bg-sky-600 text-white px-4 py-2 rounded-xl text-sm ml-4">Book Slot</Link>
              </div>
            ))}
            {!loading && interviewers.length === 0 && <p className="text-slate-500 dark:text-slate-400">No interviewers available yet.</p>}
          </div>
        </div>

        <div className="space-y-4">
          <ResumeUploadPanel onUploaded={fetchData} />
          <div className="liquid-glass-panel p-4">
            <h3 className="text-lg font-semibold mb-3 text-slate-800 dark:text-slate-200">Uploaded Resumes</h3>
            <div className="space-y-3">
              {resumes.map(resume => {
                const latestRating = resume.ratings?.[resume.ratings.length - 1];
                return (
                  <div key={resume.id} className="rounded-xl border border-white/60 dark:border-slate-600/50 bg-white/60 dark:bg-slate-700/60 p-3">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{resume.fileName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Uploaded: {new Date(resume.uploadedAt).toLocaleString()}</p>
                    {latestRating ? (
                      <div className="mt-2">
                        <p className="text-sm text-slate-700 dark:text-slate-300">Latest rating by {latestRating.ratedByName} on {new Date(latestRating.ratedAt).toLocaleString()}</p>
                        <StarRating value={latestRating.rating} readOnly />
                        {latestRating.feedback && <p className="text-sm mt-1 italic text-slate-700 dark:text-slate-300">{latestRating.feedback}</p>}
                      </div>
                    ) : <p className="text-sm text-amber-700 dark:text-amber-400 mt-2">Rating pending</p>}
                  </div>
                );
              })}
              {!loading && resumes.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No resumes uploaded yet.</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="liquid-glass-panel p-5">
        <h2 className="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-100">Feedback Board</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h3 className="font-semibold mb-2 text-slate-700 dark:text-slate-300">Interview Feedback</h3>
            <div className="space-y-3">
              {feedbackBookings.map(b => (
                <div key={b.id} className="rounded-xl border border-white/60 dark:border-slate-600/50 bg-white/60 dark:bg-slate-700/60 p-3">
                  <p className="font-medium text-slate-800 dark:text-slate-200">{b.domain || 'General'} - {b.date}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Tech {b.feedback?.technical}/10, Comm {b.feedback?.communication}/10, Beh {b.feedback?.behaviour}/10, Conf {b.feedback?.confidence}/10</p>
                </div>
              ))}
              {!loading && feedbackBookings.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No interview feedback yet.</p>}
            </div>
          </div>
          <div>
            <h3 className="font-semibold mb-2 text-slate-700 dark:text-slate-300">Resume Ratings</h3>
            <div className="space-y-3">
              {resumes.flatMap(r => (r.ratings || []).map(rate => ({ resumeName: r.fileName, ...rate }))).map(item => (
                <div key={item.id} className="rounded-xl border border-white/60 dark:border-slate-600/50 bg-white/60 dark:bg-slate-700/60 p-3">
                  <p className="font-medium text-slate-800 dark:text-slate-200">{item.resumeName}</p>
                  <StarRating value={item.rating} readOnly />
                  <p className="text-xs text-slate-500 dark:text-slate-400">By {item.ratedByName} on {new Date(item.ratedAt).toLocaleString()}</p>
                  {item.feedback && <p className="text-sm italic mt-1 text-slate-700 dark:text-slate-300">{item.feedback}</p>}
                </div>
              ))}
              {!loading && resumes.flatMap(r => r.ratings || []).length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No resume ratings yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
