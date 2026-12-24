import LiquidGlassPanel from './LiquidGlassPanel';

const STATUS_CLASSES = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  accepted: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  confirmed: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  reschedule_requested: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  expired: 'bg-slate-200 text-slate-700 dark:bg-slate-700/40 dark:text-slate-400',
  completed: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  no_response: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  meeting_link_uploaded: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  payment_verified: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  reassigned: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300'
};

export function getStatusClass(status) {
  return STATUS_CLASSES[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-400';
}

function formatStatusLabel(status) {
  if (status === 'meeting_link_uploaded') return 'Meeting Link Uploaded';
  return (status || '').replace(/_/g, ' ');
}

export default function InterviewRequestCard({ booking, children }) {
  const statusClass = getStatusClass(booking.status);

  return (
    <LiquidGlassPanel className="p-5">
      <div className="flex justify-between gap-3 mb-2">
        <h3 className="font-semibold text-lg text-slate-900 dark:text-slate-100">{booking.studentName || 'Interview Request'}</h3>
        <span className={`text-xs px-2 py-1 rounded-full ${statusClass}`}>
          {formatStatusLabel(booking.status)}
        </span>
      </div>
      <p className="text-sm text-slate-700 dark:text-slate-300 mb-2">Topic: {booking.domain || 'General Interview'}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Created: {new Date(booking.createdAt).toLocaleString()}</p>
      {booking.approvalDeadlineAt && (
        <p className="text-xs text-rose-700 dark:text-rose-400 mb-3">Approval deadline: {new Date(booking.approvalDeadlineAt).toLocaleString()}</p>
      )}
      {children}
    </LiquidGlassPanel>
  );
}
