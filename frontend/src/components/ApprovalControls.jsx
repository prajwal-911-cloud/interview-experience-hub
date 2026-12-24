import { useState } from 'react';
import RippleButton from './RippleButton';

export default function ApprovalControls({ booking, onSubmit }) {
  const [selectedSlot, setSelectedSlot] = useState(booking.selectedSlot || booking.preferredSlots?.[0] || null);
  const [message, setMessage] = useState(booking.interviewerMessage || '');
  const [slotError, setSlotError] = useState('');

  const pendingStatuses = ['pending', 'pending_payment', 'pending_verification'];
  const isPaymentVerified = booking.paymentStatus === 'verified';

  const handleAccept = () => {
    if (!selectedSlot?.date || !selectedSlot?.time) {
      setSlotError('You must select one slot from the student\'s preferred slots before confirming.');
      return;
    }
    setSlotError('');
    onSubmit('accepted', selectedSlot, '', message);
  };

  if (!pendingStatuses.includes(booking.status)) return null;

  return (
    <div className="space-y-3 bg-white/60 dark:bg-slate-800/60 rounded-2xl p-3 border border-white/60 dark:border-slate-600/50">
      <div>
        <p className="text-sm font-medium mb-2 text-slate-700 dark:text-slate-200">Student Preferred Slots — select ONE to confirm:</p>
        <div className="space-y-1">
          {booking.preferredSlots?.map((slot, idx) => (
            <label key={`slot-${booking.id}-${slot.date}-${slot.time}-${idx}`} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="radio"
                name={`slot-${booking.id}`}
                checked={selectedSlot?.date === slot.date && selectedSlot?.time === slot.time}
                onChange={() => { setSelectedSlot(slot); setSlotError(''); }}
                className="accent-sky-600"
              />
              <span>{slot.date} {slot.time}</span>
              {selectedSlot?.date === slot.date && selectedSlot?.time === slot.time && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium ml-1">✓ Selected</span>
              )}
            </label>
          ))}
        </div>
        {slotError && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{slotError}</p>}
      </div>

      <textarea
        placeholder="Message to student (optional)"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={2}
        className="w-full rounded-xl border border-white/50 dark:border-slate-600/50 bg-white/80 dark:bg-slate-700/80 px-3 py-2 text-sm"
      />

      <div className="flex flex-wrap gap-2">
        <RippleButton
          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium disabled:opacity-60"
          onClick={handleAccept}
          disabled={!isPaymentVerified}
        >
          Confirm Slot
        </RippleButton>
        <RippleButton className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium" onClick={() => onSubmit('reschedule_requested', null, '', message)}>
          Request Reschedule
        </RippleButton>
        <RippleButton className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium" onClick={() => onSubmit('rejected', null, '', message)}>
          Reject
        </RippleButton>
      </div>
      {!isPaymentVerified && (
        <p className="text-xs text-rose-600 dark:text-rose-400">Verify payment before accepting this booking.</p>
      )}
    </div>
  );
}
