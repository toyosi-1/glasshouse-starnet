import { useState, type FormEvent } from 'react';
import { X, Wrench, Loader2, CheckCircle } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { uploadFile } from '../../lib/db';
import AppOverlay from './AppOverlay';
import ImageUpload from './ImageUpload';
import { SearchableSelect } from './SearchableSelect';
import type { FaultReport, Priority } from '../../types';

const FAULT_CATEGORIES = [
  'Electrical', 'Plumbing', 'HVAC', 'Mechanical', 'Structural',
  'Safety & security', 'Elevator & lifts', 'Cleaning & waste', 'ICT & network', 'General',
];

const PRIORITIES: { value: Priority; label: string; hint: string }[] = [
  { value: 'low', label: 'Low', hint: 'Routine — schedule when convenient' },
  { value: 'medium', label: 'Medium', hint: 'Should be fixed soon' },
  { value: 'high', label: 'High', hint: 'Affecting operations today' },
  { value: 'critical', label: 'Critical', hint: 'Safety risk or operations stopped' },
];

interface Props {
  siteId?: string;
  onClose: () => void;
  onLogged?: (fault: FaultReport) => void;
}

export default function LogFaultDialog({ siteId, onClose, onLogged }: Props) {
  const { currentUser, sites, assets, createFault, activeSiteId } = useStore();
  const effectiveSiteId = siteId ?? activeSiteId ?? currentUser?.siteId;
  const site = sites.find(s => s.id === effectiveSiteId);
  const siteAssets = assets.filter(a => a.siteId === effectiveSiteId);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [priority, setPriority] = useState<Priority>('medium');
  const [location, setLocation] = useState('');
  const [assetId, setAssetId] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [logged, setLogged] = useState<FaultReport | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!effectiveSiteId) { setError('No facility selected. Pick a facility first.'); return; }
    setSaving(true);
    setError('');
    try {
      const asset = siteAssets.find(a => a.id === assetId);
      let photoUrl: string | undefined;
      if (photos[0]) photoUrl = await uploadFile(`faults/${currentUser?.id ?? 'staff'}/${Date.now()}-${photos[0].name}`, photos[0]);
      const fault = await createFault({
        siteId: effectiveSiteId, title: title.trim(), description: description.trim(), category,
        location: location.trim() || undefined, assetId: asset?.id, assetName: asset?.name,
        priority, photoUrl,
      });
      if (!fault) throw new Error('You must be signed in to log a fault.');
      setLogged(fault);
      onLogged?.(fault);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log the fault. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setTitle(''); setCategory('General'); setPriority('medium'); setLocation('');
    setAssetId(''); setDescription(''); setPhotos([]); setLogged(null); setError('');
  };

  return (
    <AppOverlay className="items-center justify-center" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form onSubmit={submit} className="card w-full max-w-lg mx-auto p-5" onClick={e => e.stopPropagation()}>
        {logged ? (
          <div className="text-center py-6">
            <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center" style={{ background: 'var(--green-bg)' }}>
              <CheckCircle size={26} style={{ color: 'var(--green)' }} />
            </div>
            <h2 className="section-title mt-4 text-base">Fault logged</h2>
            <p className="page-subtitle mt-1">
              <span className="mono" style={{ color: 'var(--green)' }}>{logged.faultNumber}</span> — {logged.title}
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--gh-muted)' }}>Supervisors have been notified. Track progress in the fault log.</p>
            <div className="flex items-center justify-center gap-3 mt-5">
              <button type="button" className="btn-ghost" onClick={reset}>Log another</button>
              <button type="button" className="btn-acc" onClick={onClose}>Done</button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="kpi-ico i-amber" style={{ marginBottom: 0 }}><Wrench size={14} /></div>
                <div>
                  <h2 className="section-title">Log a fault</h2>
                  <p className="card-sub">{site ? site.name : 'Select a facility in the top bar first'}</p>
                </div>
              </div>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close"><X size={14} /></button>
            </div>

            <div className="space-y-3.5">
              <div className="form-field">
                <label htmlFor="fault-title">What's wrong? <span className="req">*</span></label>
                <input id="fault-title" className="input" required value={title} onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. AC unit leaking in server room" maxLength={140} autoFocus />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-field">
                  <label htmlFor="fault-category">Category</label>
                  <SearchableSelect id="fault-category" className="select" value={category}
                    onChange={e => setCategory(e.target.value)}>
                    {FAULT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </SearchableSelect>
                </div>
                <div className="form-field">
                  <label htmlFor="fault-priority">Priority</label>
                  <SearchableSelect id="fault-priority" className="select" value={priority}
                    onChange={e => setPriority(e.target.value as Priority)}>
                    {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </SearchableSelect>
                </div>
              </div>
              <p className="text-[11px] -mt-1" style={{ color: 'var(--gh-muted)' }}>{PRIORITIES.find(p => p.value === priority)?.hint}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-field">
                  <label htmlFor="fault-location">Location</label>
                  <input id="fault-location" className="input" value={location} onChange={e => setLocation(e.target.value)}
                    placeholder="e.g. 2nd floor · Server room" maxLength={120} />
                </div>
                <div className="form-field">
                  <label htmlFor="fault-asset">Linked asset <span style={{ color: 'var(--gh-muted)' }}>(optional)</span></label>
                  <SearchableSelect id="fault-asset" className="select" value={assetId}
                    onChange={e => setAssetId(e.target.value)}>
                    <option value="">None</option>
                    {siteAssets.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </SearchableSelect>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="fault-description">Details</label>
                <textarea id="fault-description" className="input" rows={3} value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="What happened, when you noticed it, anything that helps the team fix it faster." />
              </div>

              <div className="form-field">
                <label>Photo <span style={{ color: 'var(--gh-muted)' }}>(optional)</span></label>
                <ImageUpload maxFiles={1} onUpload={files => setPhotos(prev => [...prev, ...files].slice(0, 1))} />
              </div>

              {error && <div className="err-banner">{error}</div>}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
                <button type="submit" className="btn-acc" disabled={saving || !title.trim()}>
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  {saving ? 'Logging…' : 'Log fault'}
                </button>
              </div>
            </div>
          </>
        )}
      </form>
    </AppOverlay>
  );
}
