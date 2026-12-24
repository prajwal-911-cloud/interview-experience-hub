export default function SlotSelector({ selectedSlots, onChange }) {
  const options = [
    '10:00-12:00',
    '12:00-14:00',
    '15:00-17:00',
    '18:00-20:00'
  ];

  const updateSlot = (index, field, value) => {
    const next = [...selectedSlots];
    next[index] = { ...next[index], [field]: value };
    onChange(next);
  };

  const addSlot = () => onChange([...selectedSlots, { date: '', time: '' }]);
  const removeSlot = (index) => onChange(selectedSlots.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      {selectedSlots.map((slot, index) => (
        <div key={`slot-${index}`} className="grid grid-cols-12 gap-2 items-end">
          <div className="col-span-5">
            <label className="block text-xs mb-1 text-slate-700 dark:text-slate-300">Date</label>
            <input
              type="date"
              required
              value={slot.date}
              onChange={(e) => updateSlot(index, 'date', e.target.value)}
              className="w-full rounded-xl border border-white/50 dark:border-slate-600/50 bg-white/70 dark:bg-slate-700/70 px-3 py-2"
            />
          </div>
          <div className="col-span-5">
            <label className="block text-xs mb-1 text-slate-700 dark:text-slate-300">Time Slot</label>
            <select
              required
              value={slot.time}
              onChange={(e) => updateSlot(index, 'time', e.target.value)}
              className="w-full rounded-xl border border-white/50 dark:border-slate-600/50 bg-white/70 dark:bg-slate-700/70 px-3 py-2"
            >
              <option value="">Select</option>
              {options.map((time) => <option value={time} key={time}>{time}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <button type="button" onClick={() => removeSlot(index)} className="w-full rounded-xl border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 py-2 text-sm">
              Remove
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={addSlot} className="rounded-xl border border-sky-200 dark:border-sky-700 text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-900/20 px-3 py-2 text-sm">
        + Add another slot
      </button>
    </div>
  );
}
