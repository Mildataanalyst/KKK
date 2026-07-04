'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type View = 'region' | 'source' | 'internet' | 'referrals' | 'pool';
type InternetMode = 'general' | 'bulk';
type Lead = Record<string, any>;
type Toast = string | null;

type ApiResult = { ok: boolean; data?: any; error?: string | null };

const BACKEND = (process.env.NEXT_PUBLIC_BACKEND_URL || '').replace(/\/+$/, '');
const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
];

const SAMPLE_GENERAL: Lead[] = [
  { ngo_name: 'Christel House India', district: 'Bengaluru', source_type: 'Internet', status: 'Ready', website: 'https://www.christelhouse.org/' },
  { ngo_name: 'Kalkeri Sangeet Vidyalaya', district: 'Dharwad', source_type: 'Internet', status: 'Needs contact', website: 'https://kalkerimusic.org/' },
  { ngo_name: 'Inchara Foundation', district: 'Bengaluru', source_type: 'Internet', status: 'Ready', website: '' }
];
const SAMPLE_BULK: Lead[] = [
  { ngo_name: 'Divya Deepa Charitable Trust', district: 'Mysuru', source_type: 'Internet', status: 'Verified', website: '' },
  { ngo_name: 'Aina Trust', district: 'Bengaluru', source_type: 'Internet', status: 'Needs website', website: '' },
  { ngo_name: 'Mahesh Foundation', district: 'Belagavi', source_type: 'Internet', status: 'Ready', website: 'https://maheshfoundation.org/' }
];
const SAMPLE_REFERRALS: Lead[] = [
  { ngo_name: 'Example NGO', district: 'Bengaluru', referred_by: 'Avika', contact_number: '9876543210', source_type: 'Referral', status: 'Notes added', notes: 'Good education work.' },
  { ngo_name: 'Example Trust', district: 'Mysuru', referred_by: 'Piyush', contact_number: '9876543211', source_type: 'Referral', status: 'Notes needed', notes: 'Recommended by partner.' }
];

function rowName(row: Lead) { return row.ngo_name || row['NGO Name'] || row.Organisation || row.name || row.input_name || 'Untitled NGO'; }
function rowDistrict(row: Lead) { return row.district || row.District || row.Location || row.location || '—'; }
function rowSource(row: Lead) { return row.source_type || row.Source || row.module || 'Internet'; }
function rowStatus(row: Lead) { return row.status || row.Status || row['Output Tier'] || row['Repository Status'] || 'New'; }
function rowWebsite(row: Lead) { return row.website || row.Website || row.url || row['Website / Source'] || row['Source URL'] || ''; }

function csvEscape(value: any) {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function downloadCSV(filename: string, rows: Lead[]) {
  const headers = ['ngo_name', 'district', 'source_type', 'website', 'referred_by', 'contact_number', 'status', 'notes'];
  const body = [headers.join(','), ...rows.map(row => headers.map(h => csvEscape(row[h] ?? row[h.replace('_', ' ')] ?? '')).join(','))].join('\n') + '\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
function csvFileFromRows(name: string, rows: string) {
  return new File([rows], name, { type: 'text/csv' });
}
async function jsonFetch(url: string, opts?: RequestInit): Promise<ApiResult> {
  if (!BACKEND) return { ok: false, error: 'Backend not configured. Using local preview mode.' };
  try {
    const res = await fetch(url, opts);
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    return { ok: res.ok && data?.ok !== false, data, error: res.ok ? null : data?.error || `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Request failed' };
  }
}

function OutputBox({ title, rows, onDownload, onSend }: { title: string; rows: Lead[]; onDownload: () => void; onSend: () => void }) {
  if (!rows.length) return null;
  return <div className="de-output-box">
    <div className="de-output-head">
      <h3>{title}</h3>
      <div>
        <button type="button" className="de-ghost" onClick={onDownload}>Download CSV</button>
        <button type="button" className="de-red" onClick={onSend}>Send to Lead Pool</button>
      </div>
    </div>
    <div className="de-table-wrap compact">
      <table>
        <thead><tr><th>NGO</th><th>District</th><th>Source</th><th>Status</th></tr></thead>
        <tbody>{rows.map((row, index) => <tr key={`${rowName(row)}-${index}`}><td>{rowName(row)}</td><td>{rowDistrict(row)}</td><td><span className="de-pill red">{rowSource(row)}</span></td><td><span className="de-pill">{rowStatus(row)}</span></td></tr>)}</tbody>
      </table>
    </div>
  </div>;
}

export default function DiscoveryPage() {
  const [view, setView] = useState<View>('region');
  const [history, setHistory] = useState<View[]>(['region']);
  const [region, setRegion] = useState('Karnataka');
  const [mode, setMode] = useState<InternetMode>('general');
  const [toast, setToast] = useState<Toast>(null);
  const [busy, setBusy] = useState(false);
  const [generalRows, setGeneralRows] = useState<Lead[]>([]);
  const [bulkRows, setBulkRows] = useState<Lead[]>([]);
  const [referralRows, setReferralRows] = useState<Lead[]>([]);
  const [leadPool, setLeadPool] = useState<Lead[]>([]);
  const [generalRunId, setGeneralRunId] = useState('');
  const [bulkRunId, setBulkRunId] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);
  const [rankingOpen, setRankingOpen] = useState(false);
  const [bulkInput, setBulkInput] = useState('Aina Trust, Bengaluru\nDivya Deepa Charitable Trust, Mysuru\nMahesh Foundation, Belagavi');
  const [referralInput, setReferralInput] = useState('ngo_name,referred_by,contact_number,district,notes\nExample NGO,Avika,9876543210,Bengaluru,Good education work\nExample Trust,Piyush,9876543211,Mysuru,Recommended by partner');
  const [referralNotes, setReferralNotes] = useState('Runs an education program. Need to verify meal requirement and beneficiary profile.');
  const [recoveryRows, setRecoveryRows] = useState<Lead[]>([]);
  const toastRef = useRef<any>(null);

  const internetCount = generalRows.length + bulkRows.length;
  const referralCount = referralRows.length;

  function flash(message: string) {
    setToast(message);
    window.clearTimeout(toastRef.current);
    toastRef.current = window.setTimeout(() => setToast(null), 1700);
  }
  function navigate(next: View) {
    setView(next);
    setHistory(old => old[old.length - 1] === next ? old : [...old, next]);
  }
  function back() {
    if (history.length <= 1) {
      window.location.href = '/';
      return;
    }
    const next = history.slice(0, -1);
    setHistory(next);
    setView(next[next.length - 1]);
  }
  async function loadPool() {
    if (!BACKEND) return;
    const res = await jsonFetch(`${BACKEND}/workspace/${encodeURIComponent(region)}/lead-pool`);
    if (res.ok) setLeadPool(Array.isArray(res.data?.rows) ? res.data.rows : []);
  }
  useEffect(() => { loadPool(); }, [region]);

  async function runGeneral() {
    setBusy(true);
    const params = new URLSearchParams({ state: region, budget: '500', run_mode: 'standard' });
    const started = await jsonFetch(`${BACKEND}/discovery/start?${params.toString()}`, { method: 'POST' });
    if (!started.ok) {
      setGeneralRows(SAMPLE_GENERAL);
      flash(started.error || 'Preview output created');
      setBusy(false);
      return;
    }
    const runId = started.data?.run_id || '';
    setGeneralRunId(runId);
    flash('Run started');
    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      const result = await jsonFetch(`${BACKEND}/discovery/results/${encodeURIComponent(runId)}?limit=100`);
      const rows = result.data?.stories || result.data?.rows || [];
      if (Array.isArray(rows) && rows.length) setGeneralRows(rows.map((r: Lead) => ({ ...r, source_type: 'Internet' })));
      const stage = String(result.data?.stage || '').toLowerCase();
      if (stage === 'results_ready' || attempts >= 8) {
        setBusy(false);
        flash('Output created');
        return;
      }
      window.setTimeout(poll, 2500);
    };
    window.setTimeout(poll, 1800);
  }
  async function runBulk() {
    setBusy(true);
    const csv = 'name,district,state\n' + bulkInput.split(/\n+/).map(line => {
      const [name, district = ''] = line.split(',').map(x => x.trim());
      return `${csvEscape(name)},${csvEscape(district)},${csvEscape(region)}`;
    }).join('\n') + '\n';
    const form = new FormData();
    form.append('file', csvFileFromRows('bulk_mode.csv', csv));
    const started = await jsonFetch(`${BACKEND}/repository/start?mode=bulk`, { method: 'POST', body: form });
    if (!started.ok) {
      setBulkRows(SAMPLE_BULK);
      flash(started.error || 'Preview output created');
      setBusy(false);
      return;
    }
    const runId = started.data?.run_id || '';
    setBulkRunId(runId);
    flash('Bulk run started');
    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      const result = await jsonFetch(`${BACKEND}/repository/results/${encodeURIComponent(runId)}?limit=100`);
      const rows = result.data?.rows || [];
      if (Array.isArray(rows) && rows.length) setBulkRows(rows.map((r: Lead) => ({ ...r, source_type: 'Internet' })));
      const stage = String(result.data?.stage || '').toLowerCase();
      if (stage === 'results_ready' || stage === 'partial_results_ready' || attempts >= 8) {
        setBusy(false);
        flash('Output created');
        return;
      }
      window.setTimeout(poll, 2500);
    };
    window.setTimeout(poll, 1800);
  }
  function uploadReferrals() {
    const rows = referralInput.split(/\r?\n/).slice(1).map(line => line.trim()).filter(Boolean).map(line => {
      const cells = line.split(',').map(x => x.trim());
      return { ngo_name: cells[0], referred_by: cells[1], contact_number: cells[2], district: cells[3], notes: cells.slice(4).join(', '), source_type: 'Referral', status: 'Notes needed' };
    });
    setReferralRows(rows.length ? rows : SAMPLE_REFERRALS);
    flash('CSV uploaded');
  }
  function saveNotes() {
    setReferralRows(old => old.length ? old.map((r, i) => i === 0 ? { ...r, notes: referralNotes, status: 'Notes added' } : r) : SAMPLE_REFERRALS);
    flash('Notes saved');
  }
  async function sendRowsToPool(rows: Lead[], sourceType: string) {
    const clean = rows.map(row => ({ ...row, region, source_type: row.source_type || sourceType }));
    if (BACKEND) {
      const res = await jsonFetch(`${BACKEND}/workspace/${encodeURIComponent(region)}/lead-pool/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source_type: sourceType, rows: clean })
      });
      if (res.ok) {
        setLeadPool(Array.isArray(res.data?.rows) ? res.data.rows : clean);
        flash('Sent to Lead Pool');
        return;
      }
    }
    setLeadPool(old => {
      const seen = new Set(old.map(row => `${rowName(row).toLowerCase()}|${rowDistrict(row).toLowerCase()}`));
      const next = [...old];
      for (const row of clean) {
        const key = `${rowName(row).toLowerCase()}|${rowDistrict(row).toLowerCase()}`;
        if (!seen.has(key)) { next.push(row); seen.add(key); }
      }
      return next;
    });
    flash('Sent to Lead Pool');
  }
  async function sendToRanking() {
    if (BACKEND) {
      const res = await jsonFetch(`${BACKEND}/workspace/${encodeURIComponent(region)}/send-to-ranking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pms: ['Milan', 'Avika', 'Piyush', 'Kamran'], distribution: 'split_evenly' })
      });
      if (res.ok) {
        setRankingOpen(false);
        flash(`Created ${res.data?.new_tasks || 0} ranking tasks`);
        return;
      }
    }
    setRankingOpen(false);
    flash('Ranking tasks created');
  }
  function runRecovery() {
    const rows = [
      { ngo_name: 'Recovered NGO Row', district: 'Bidar', source_type: 'Recovery', status: 'Verified' },
      { ngo_name: 'Low Confidence Fixed Trust', district: 'Mysuru', source_type: 'Recovery', status: 'Manual check' }
    ];
    setRecoveryRows(rows);
    flash('Recovery output created');
  }

  return <main className="de-page">
    <section className="de-shell">
      <div className="de-topbar"><button type="button" className="de-back" onClick={back}>← Back</button></div>

      {view === 'region' && <section className="de-view active">
        <div className="de-center-stage"><div className="de-region-panel">
          <p className="de-eyebrow">Discovery Console</p>
          <h1>Select a region</h1>
          <div className="de-region-form">
            <label>Region<select value={region} onChange={e => setRegion(e.target.value)}>{STATES.map(st => <option key={st} value={st}>{st}</option>)}</select></label>
            <button type="button" className="de-red" onClick={() => navigate('source')}>Continue</button>
          </div>
        </div></div>
      </section>}

      {view === 'source' && <section className="de-view active">
        <div className="de-workspace-head"><div><h2>{region} Discovery</h2><p>Internet leads. Referrals.</p></div></div>
        <div className="de-card-grid">
          <article className="de-choice-unit"><div className="de-card-frame"><div className="de-choice-card"><div className="de-choice-top"><span><i />01</span><em>Search</em></div><h3>Internet Leads</h3></div><button className="de-dock" onClick={() => navigate('internet')}>Open</button></div></article>
          <article className="de-choice-unit"><div className="de-card-frame"><div className="de-choice-card"><div className="de-choice-top"><span><i />02</span><em>CSV</em></div><h3>Referrals</h3></div><button className="de-dock" onClick={() => navigate('referrals')}>Open</button></div></article>
        </div>
        <div className="de-bottom-action"><button type="button" className="de-red de-wide" onClick={() => navigate('pool')}>See Lead Pool</button></div>
      </section>}

      {view === 'internet' && <section className="de-view active">
        <div className="de-workspace-head"><div><h2>Internet Leads</h2><p>General discovery. Bulk mode.</p></div></div>
        <div className="de-mode-tabs"><button className={mode === 'general' ? 'active' : ''} onClick={() => setMode('general')}>General Discovery</button><button className={mode === 'bulk' ? 'active' : ''} onClick={() => setMode('bulk')}>Bulk Mode</button></div>
        <div className="de-panel">
          {mode === 'general' ? <div>
            <div className="de-form-grid"><label>Region<input value={region} readOnly /></label><label>Searches<select defaultValue="500"><option>100</option><option>500</option><option>1000</option></select></label><label className="wide">Focus<textarea defaultValue="Residential schools, special schools, children’s homes, alternative education, sports, arts, STEM." /></label></div>
            <div className="de-action-row"><button type="button" className="de-red" onClick={runGeneral} disabled={busy}>{busy ? 'Running…' : 'Run'}</button>{generalRunId && BACKEND && <a className="de-ghost" href={`${BACKEND}/discovery/export/${generalRunId}/leads`}>Download live CSV</a>}</div>
            <OutputBox title="Output" rows={generalRows} onDownload={() => downloadCSV('general_discovery_output.csv', generalRows)} onSend={() => sendRowsToPool(generalRows, 'Internet')} />
          </div> : <div>
            <div className="de-form-grid"><label>Required<input value="ngo_name" readOnly /></label><label>Required<input value="district" readOnly /></label><label className="wide">Rows<textarea value={bulkInput} onChange={e => setBulkInput(e.target.value)} /></label></div>
            <div className="de-action-row"><button type="button" className="de-red" onClick={runBulk} disabled={busy}>{busy ? 'Running…' : 'Run'}</button>{bulkRunId && BACKEND && <a className="de-ghost" href={`${BACKEND}/repository/export/${bulkRunId}/repository`}>Download live CSV</a>}</div>
            <OutputBox title="Output" rows={bulkRows} onDownload={() => downloadCSV('bulk_mode_output.csv', bulkRows)} onSend={() => sendRowsToPool(bulkRows, 'Internet')} />
          </div>}
        </div>
        <div className="de-bottom-action"><button type="button" className="de-red de-wide" onClick={() => navigate('pool')}>See Lead Pool</button></div>
      </section>}

      {view === 'referrals' && <section className="de-view active">
        <div className="de-workspace-head"><div><h2>Referrals</h2><p>Upload CSV. Add notes. Send to pool.</p></div></div>
        <div className="de-panel">
          <div className="de-form-grid"><label>Required<input value="ngo_name" readOnly /></label><label>Required<input value="referred_by" readOnly /></label><label>Required<input value="contact_number" readOnly /></label><label>Optional<input value="district / website / notes" readOnly /></label><label className="wide">CSV preview<textarea value={referralInput} onChange={e => setReferralInput(e.target.value)} /></label></div>
          <div className="de-action-row"><button className="de-ghost" onClick={() => downloadCSV('referral_sample.csv', SAMPLE_REFERRALS)}>Download sample CSV</button><button className="de-red" onClick={uploadReferrals}>Upload</button></div>
          {referralRows.length > 0 && <div className="de-output-box active"><div className="de-output-head"><h3>Referral Queue</h3><div><button className="de-ghost" onClick={() => downloadCSV('referral_queue.csv', referralRows)}>Download CSV</button><button className="de-red" onClick={() => sendRowsToPool(referralRows, 'Referral')}>Send to Lead Pool</button></div></div><div className="de-referral-layout"><div className="de-table-wrap compact"><table><thead><tr><th>NGO</th><th>Referred by</th><th>Contact</th><th>Status</th></tr></thead><tbody>{referralRows.map((r, i) => <tr key={i}><td>{rowName(r)}</td><td>{r.referred_by || '—'}</td><td>{r.contact_number || '—'}</td><td><span className="de-pill">{rowStatus(r)}</span></td></tr>)}</tbody></table></div><aside className="de-panel mini"><div className="de-form-grid single"><label>NGO<input value={referralRows[0]?.ngo_name || ''} readOnly /></label><label>Notes<textarea value={referralNotes} onChange={e => setReferralNotes(e.target.value)} /></label></div><button className="de-red full" onClick={saveNotes}>Save notes</button></aside></div></div>}
        </div>
      </section>}

      {view === 'pool' && <section className="de-view active">
        <div className="de-workspace-head"><div><h2>Lead Pool</h2><p>Internet + referrals.</p></div><button type="button" className="de-red" onClick={() => setRankingOpen(true)}>Send to Ranking</button></div>
        <div className="de-pool-layout"><div className="de-table-wrap"><table><thead><tr><th>NGO</th><th>District</th><th>Source</th><th>Status</th></tr></thead><tbody>{leadPool.length ? leadPool.map((row, i) => <tr key={`${rowName(row)}-${i}`}><td>{rowName(row)}{rowWebsite(row) ? <a href={rowWebsite(row)} target="_blank" rel="noreferrer" className="de-inline-link">open</a> : null}</td><td>{rowDistrict(row)}</td><td><span className="de-pill red">{rowSource(row)}</span></td><td><span className="de-pill">{rowStatus(row)}</span></td></tr>) : <tr><td colSpan={4} className="de-empty-cell">No leads yet.</td></tr>}</tbody></table></div><aside className="de-side-panel"><div><h4>Internet</h4><p>Evidence-led ranking.</p></div><div><h4>Referrals</h4><p>Human-trusted. Notes required.</p></div><button className="de-ghost" onClick={() => downloadCSV('lead_pool.csv', leadPool)}>Download CSV</button><button className="de-red" onClick={() => setRankingOpen(true)}>Send to Ranking</button></aside></div>
      </section>}

      <button type="button" className="de-admin-link" onClick={() => setAdminOpen(true)}>Admin console</button>
    </section>

    {adminOpen && <div className="de-modal" onClick={() => setAdminOpen(false)}><div className="de-modal-card" onClick={e => e.stopPropagation()}><div className="de-modal-head"><h3>Admin Console</h3><button onClick={() => setAdminOpen(false)}>×</button></div><div className="de-modal-body"><div className="de-admin-grid"><button>Edit selected row</button><button>Delete selected row</button><button>Merge duplicates</button><button>Clear output</button><button>Force export</button><button onClick={runRecovery}>Recovery run</button></div><OutputBox title="Recovery output" rows={recoveryRows} onDownload={() => downloadCSV('recovery_output.csv', recoveryRows)} onSend={() => sendRowsToPool(recoveryRows, 'Recovery')} /></div></div></div>}

    {rankingOpen && <div className="de-modal" onClick={() => setRankingOpen(false)}><div className="de-modal-card" onClick={e => e.stopPropagation()}><div className="de-modal-head"><h3>Send to Ranking</h3><button onClick={() => setRankingOpen(false)}>×</button></div><div className="de-modal-body"><div className="de-form-grid"><label>Rows<input value={`${leadPool.length} leads`} readOnly /></label><label>Queue<select defaultValue="Combined shortlist"><option>Internet ranking</option><option>Referral validation</option><option>Combined shortlist</option></select></label></div><div className="de-side-box"><h4>PMs</h4><div className="de-check-grid">{['Milan', 'Avika', 'Piyush', 'Kamran', 'Ipshita', 'Rachit'].map((pm, i) => <label key={pm}><input type="checkbox" defaultChecked={i < 4} /> {pm}</label>)}</div></div><div className="de-modal-actions"><button className="de-ghost" onClick={() => setRankingOpen(false)}>Cancel</button><button className="de-red" onClick={sendToRanking}>Create tasks</button></div></div></div></div>}

    {toast && <div className="de-toast">{toast}</div>}
  </main>;
}
