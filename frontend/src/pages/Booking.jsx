import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../lib/apiClient';
import SlotSelector from '../components/SlotSelector';
import LiquidGlassPanel from '../components/LiquidGlassPanel';
import RippleButton from '../components/RippleButton';

export default function Booking() {
  const { interviewerId } = useParams();
  const navigate = useNavigate();
  const [interviewer, setInterviewer] = useState(null);
  const [formData, setFormData] = useState({ domain: '', slots: [{ date: '', time: '' }] });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/auth/interviewers').then(res => {
      const found = res.data.interviewers.find(i => i.id === interviewerId);
      setInterviewer(found);
    });
  }, [interviewerId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.slots.some(slot => !slot.date || !slot.time)) {
      return setError('All selected slots must have date and time.');
    }

    if (!file) {
      return setError('Please upload payment proof before sending interview request.');
    }

    const data = new FormData();
    data.append('interviewerId', interviewerId);
    data.append('domain', formData.domain);
    data.append('slots', JSON.stringify(formData.slots));
    data.append('paymentProof', file);

    try {
      setSubmitting(true);
      await api.post('/api/bookings', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      navigate('/student-dashboard');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Booking failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!interviewer) return <div className="p-8 text-center">Loading interviewer details...</div>;

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <LiquidGlassPanel className="p-8">
        <h1 className="text-2xl font-bold mb-6">Book Interview</h1>
        <div className="mb-6 flex items-center bg-white/60 p-4 rounded-2xl border border-white/70">
          <div className="w-12 h-12 bg-sky-600 rounded-full flex items-center justify-center text-white font-bold text-xl mr-4 uppercase">{interviewer.name.charAt(0)}</div>
          <div>
            <h2 className="text-lg font-bold">{interviewer.name}</h2>
            <p className="text-sm text-slate-600">{interviewer.company || 'Independent'}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm mb-1">Select Domain/Topic</label>
            <select required className="glass-input" onChange={e => setFormData({ ...formData, domain: e.target.value })}>
              <option value="">Choose topic...</option>
              <option value="General/HR">General / HR / Behavioral</option>
              <option value="Frontend Development">Frontend Development (React, JS)</option>
              <option value="Backend Development">Backend Development (Node, DB)</option>
              <option value="Data Structures & Algorithms">Data Structures & Algorithms</option>
            </select>
          </div>

          <div>
            <label className="block text-sm mb-2">Preferred Slots (pick one or more)</label>
            <SlotSelector selectedSlots={formData.slots} onChange={(slots) => setFormData({ ...formData, slots })} />
          </div>

          <div className="rounded-2xl border border-white/70 p-4 bg-white/60">
            <h3 className="font-semibold mb-1">Payment Proof (Required)</h3>
            <p className="text-sm text-slate-600 mb-3">Upload PDF/JPG/PNG up to 5MB.</p>
            <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={e => setFile(e.target.files?.[0] || null)} className="block w-full text-sm" required />
          </div>

          {error && <p className="text-rose-700 text-sm">{error}</p>}

          <RippleButton
            type="submit"
            disabled={!file || submitting}
            className="w-full bg-sky-600 text-white font-bold py-3 px-4 rounded-xl disabled:opacity-60"
          >
            {submitting ? 'Sending...' : 'Send Interview Request'}
          </RippleButton>
        </form>
      </LiquidGlassPanel>
    </div>
  );
}
