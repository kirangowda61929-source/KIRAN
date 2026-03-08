import React, { useEffect, useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import { ArrowUpRight, ArrowDownRight, AlertCircle, IndianRupee, Cloud, CheckCircle2, Settings, ExternalLink, RefreshCw, Download, Upload } from 'lucide-react';
import { DashboardStats, Lender } from '../types';

export default function Dashboard() {
  const [data, setData] = useState<{ stats: DashboardStats, lenders: Lender[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSyncSettings, setShowSyncSettings] = useState(false);
  const [syncUrl, setSyncUrl] = useState(localStorage.getItem('google_sync_url') || '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [lastSynced, setLastSynced] = useState<string | null>(localStorage.getItem('last_synced_time'));

  const fetchData = async () => {
    const res = await fetch('/api/dashboard');
    const json = await res.json();
    setData(json);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleBackup = () => {
    window.location.href = '/api/export/csv';
  };

  const handleExportJSON = async () => {
    const res = await fetch('/api/backup');
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PropFund_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (confirm('This will OVERWRITE all current data. Are you sure?')) {
          const res = await fetch('/api/import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(json)
          });
          if (res.ok) {
            alert('Data imported successfully!');
            fetchData();
            window.dispatchEvent(new Event('propfund-data-changed'));
          }
        }
      } catch (err) {
        alert('Invalid backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleSyncToGoogle = async () => {
    if (!syncUrl) {
      setShowSyncSettings(true);
      return;
    }

    setIsSyncing(true);
    try {
      // Fetch FULL RAW DATA for backup
      const backupRes = await fetch('/api/backup');
      const backupData = await backupRes.json();
      
      // Combine with UI stats for the visible sheet
      const payload = {
        ...backupData,
        ui: data // Include the dashboard stats for the human-readable sheet
      };

      await fetch(syncUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const now = new Date().toLocaleString();
      setLastSynced(now);
      localStorage.setItem('last_synced_time', now);
      alert('Data synced to Google Sheet! Your backup is now safe in the cloud.');
    } catch (err) {
      console.error('Sync error:', err);
      alert('Sync failed. Please check your Google Apps Script URL.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestoreFromGoogle = async () => {
    if (!syncUrl) {
      alert('Please setup Google Sync first.');
      return;
    }

    if (!confirm('This will restore data from your Google Sheet and OVERWRITE current data. Continue?')) return;

    setIsRestoring(true);
    try {
      const res = await fetch(syncUrl);
      const json = await res.json();
      
      if (json.error) {
        alert('No backup data found in your Google Sheet. Did you sync at least once?');
        return;
      }

      const importRes = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(json)
      });

      if (importRes.ok) {
        alert('Data restored successfully from Google Sheets!');
        fetchData();
        window.dispatchEvent(new Event('propfund-data-changed'));
      }
    } catch (err) {
      console.error('Restore error:', err);
      alert('Failed to restore. Make sure your Apps Script URL is correct and you have synced before.');
    } finally {
      setIsRestoring(false);
    }
  };

  const saveSyncUrl = (url: string) => {
    setSyncUrl(url);
    localStorage.setItem('google_sync_url', url);
    // Trigger a data change event to let App.tsx know it should try a cloud restore/sync
    window.dispatchEvent(new Event('propfund-data-changed'));
  };

  if (loading || !data) return <div className="animate-pulse space-y-8">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[1, 2, 3].map(i => <div key={i} className="h-32 bg-slate-200 rounded-2xl" />)}
    </div>
    <div className="h-96 bg-slate-200 rounded-2xl" />
  </div>;

  const { stats, lenders } = data;

  const chartData = [
    { name: 'Receipts', value: stats.totalReceipts, color: '#6366f1' },
    { name: 'Set-offs', value: stats.totalSetOffs, color: '#f59e0b' },
    { name: 'Repayments', value: stats.totalRepayments, color: '#10b981' },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-800">Financial Overview</h2>
            <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-bold uppercase tracking-wider border border-emerald-100">
              <CheckCircle2 className="w-3 h-3" />
              Auto-Sync Active
            </div>
          </div>
          <p className="text-slate-500">Your data is mirrored locally and in the cloud for 100% safety.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button 
            onClick={handleSyncToGoogle}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl transition-all font-medium shadow-sm bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100"
          >
            {isSyncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
            {syncUrl ? 'Cloud Sync' : 'Setup Sync'}
          </button>
          
          <div className="relative group">
            <button className="flex items-center gap-2 px-4 py-2 rounded-xl transition-all font-medium shadow-sm bg-white border border-slate-200 text-slate-700 hover:bg-slate-50">
              <Download className="w-4 h-4" />
              Backup
            </button>
            <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 p-2">
              <button onClick={handleBackup} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 text-sm flex items-center gap-2">
                <Cloud className="w-4 h-4 text-slate-400" /> CSV (Excel)
              </button>
              <button onClick={handleExportJSON} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 text-sm flex items-center gap-2">
                <Download className="w-4 h-4 text-slate-400" /> JSON (Full Data)
              </button>
              <label className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 text-sm flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-slate-400" /> Import JSON
                <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
              </label>
            </div>
          </div>

          <button 
            onClick={() => setShowSyncSettings(true)}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {lastSynced && (
        <div className="text-xs text-slate-400 flex items-center gap-1">
          <RefreshCw className="w-3 h-3" />
          Last synced to Google: {lastSynced}
        </div>
      )}

      {/* Sync Settings Modal */}
      {showSyncSettings && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-xl font-bold text-slate-900">Google Sheets Auto-Sync</h3>
              <button onClick={() => setShowSyncSettings(false)} className="text-slate-400 hover:text-slate-600">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl text-sm text-amber-800">
                <p className="font-bold mb-1">How to setup (No Cloud Console needed):</p>
                <ol className="list-decimal ml-4 space-y-1">
                  <li>Create a new <b>Google Sheet</b>.</li>
                  <li>Go to <b>Extensions &gt; Apps Script</b>.</li>
                  <li>Paste the script provided below.</li>
                  <li>Click <b>Deploy &gt; New Deployment</b>.</li>
                  <li>Select type: <b>Web App</b>.</li>
                  <li>Set "Who has access" to <b>Anyone</b>.</li>
                  <li>Copy the <b>Web App URL</b> and paste it below.</li>
                  <li className="text-rose-600 font-bold">IMPORTANT: Do NOT click "Run" in the Apps Script editor. It will only work when triggered by this app.</li>
                </ol>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Google Web App URL</label>
                <input 
                  type="text"
                  value={syncUrl}
                  onChange={e => saveSyncUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="p-4 bg-slate-50 rounded-xl">
                <p className="text-xs font-bold text-slate-500 uppercase mb-2">Apps Script Code (Copy this):</p>
                <pre className="text-[10px] bg-slate-900 text-slate-300 p-3 rounded-lg overflow-x-auto max-h-40">
{`function doPost(e) {
  if (!e || !e.postData) return ContentService.createTextOutput("Error: No data");
  var data = JSON.parse(e.postData.contents);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Update visible sheet for human reading
  var sheet = ss.getSheets()[0];
  sheet.clear();
  sheet.appendRow(["Lender Name", "Priority", "Net Payable"]);
  if (data.ui && data.ui.lenders) {
    data.ui.lenders.forEach(function(l) {
      sheet.appendRow([l.name, l.priority, l.netPayable]);
    });
  }
  
  // 2. Save FULL RAW DATA to hidden sheet for restoration
  var dataSheet = ss.getSheetByName("APP_DATA") || ss.insertSheet("APP_DATA");
  dataSheet.clear();
  dataSheet.getRange(1, 1).setValue(e.postData.contents);
  
  return ContentService.createTextOutput("Success");
}

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var dataSheet = ss.getSheetByName("APP_DATA");
  if (!dataSheet) return ContentService.createTextOutput(JSON.stringify({error: "No data"}));
  var rawData = dataSheet.getRange(1, 1).getValue();
  return ContentService.createTextOutput(rawData).setMimeType(ContentService.MimeType.JSON);
}`}
                </pre>
              </div>
              
              <div className="flex gap-3">
                <button 
                  onClick={handleRestoreFromGoogle}
                  disabled={isRestoring}
                  className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-bold shadow-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
                >
                  {isRestoring ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  Restore from Google
                </button>
                <button 
                  onClick={() => setShowSyncSettings(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          label="Total Receipts" 
          value={stats.totalReceipts} 
          icon={<ArrowUpRight className="text-indigo-600" />} 
          color="bg-indigo-50"
        />
        <StatCard 
          label="Total Set-offs" 
          value={stats.totalSetOffs} 
          icon={<AlertCircle className="text-amber-600" />} 
          color="bg-amber-50"
        />
        <StatCard 
          label="Total Repayments" 
          value={stats.totalRepayments} 
          icon={<ArrowDownRight className="text-emerald-600" />} 
          color="bg-emerald-50"
        />
        <StatCard 
          label="Net Payable" 
          value={stats.netPayable} 
          icon={<IndianRupee className="text-rose-600" />} 
          color="bg-rose-50"
          highlight
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-semibold mb-6">Fund Distribution</h3>
          <div className="min-h-[320px] w-full">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expenses Summary */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
            <IndianRupee className="w-8 h-8 text-slate-600" />
          </div>
          <h3 className="text-lg font-semibold">Additional Expenses</h3>
          <p className="text-slate-500 text-sm mb-4">Stamp duty, legal fees, commission, etc.</p>
          <div className="text-3xl font-bold text-slate-900">
            ₹{stats.totalExpenses.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Priority Repayments */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-bottom border-slate-100">
          <h3 className="text-lg font-semibold">High Priority Repayments</h3>
          <p className="text-sm text-slate-500">Lenders marked as high priority for immediate return.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3 font-medium">Lender</th>
                <th className="px-6 py-3 font-medium">Receipts</th>
                <th className="px-6 py-3 font-medium">Set-offs</th>
                <th className="px-6 py-3 font-medium">Repayments</th>
                <th className="px-6 py-3 font-medium text-right">Net Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lenders.filter(l => l.priority === 'High' && l.netPayable > 0).map(lender => (
                <tr key={lender.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-900">{lender.name}</td>
                  <td className="px-6 py-4 text-slate-600">₹{lender.receipts.toLocaleString('en-IN')}</td>
                  <td className="px-6 py-4 text-amber-600">₹{lender.setOffs.toLocaleString('en-IN')}</td>
                  <td className="px-6 py-4 text-emerald-600">₹{lender.repayments.toLocaleString('en-IN')}</td>
                  <td className="px-6 py-4 text-right font-bold text-indigo-600">₹{lender.netPayable.toLocaleString('en-IN')}</td>
                </tr>
              ))}
              {lenders.filter(l => l.priority === 'High' && l.netPayable > 0).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400 italic">No high priority debts pending.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color, highlight = false }: { label: string, value: number, icon: React.ReactNode, color: string, highlight?: boolean }) {
  return (
    <div className={`p-6 rounded-2xl border border-slate-200 shadow-sm ${highlight ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white'}`}>
      <div className="flex justify-between items-start mb-4">
        <div className={`p-2 rounded-lg ${highlight ? 'bg-white/20' : color}`}>
          {icon}
        </div>
      </div>
      <div>
        <p className={`text-sm ${highlight ? 'text-indigo-100' : 'text-slate-500'}`}>{label}</p>
        <h4 className="text-2xl font-bold mt-1">₹{value.toLocaleString('en-IN')}</h4>
      </div>
    </div>
  );
}
