import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Users, Receipt, Wallet } from 'lucide-react';
import Dashboard from './components/Dashboard';
import Lenders from './components/Lenders';
import Expenses from './components/Expenses';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  // Global background sync to localStorage and Google Sheets
  useEffect(() => {
    const syncToLocal = async () => {
      try {
        const res = await fetch('/api/backup');
        if (res.ok) {
          const data = await res.json();
          // Only backup if there is actual data to prevent overwriting with empty state
          if (data.lenders.length > 0 || data.expenses.length > 0) {
            localStorage.setItem('propfund_local_backup', JSON.stringify(data));
            localStorage.setItem('propfund_backup_time', new Date().toISOString());
            
            // Auto-push to Google Sheets if configured
            const syncUrl = localStorage.getItem('google_sync_url');
            if (syncUrl) {
              const dashboardRes = await fetch('/api/dashboard');
              const dashboardData = await dashboardRes.json();
              const payload = { ...data, ui: dashboardJsonToPayload(dashboardData) };
              
              fetch(syncUrl, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              }).catch(e => console.error('Cloud auto-push failed', e));
            }
          }
        }
      } catch (err) {
        console.error('Background sync failed', err);
      }
    };

    const dashboardJsonToPayload = (json: any) => {
      return {
        stats: json.stats,
        lenders: json.lenders
      };
    };

    const tryCloudRestore = async () => {
      const syncUrl = localStorage.getItem('google_sync_url');
      if (!syncUrl) return;

      try {
        // Check if server is empty
        const dashRes = await fetch('/api/dashboard');
        const dashData = await dashRes.json();
        
        if (dashData.lenders.length === 0) {
          console.log('Server empty, attempting cloud restore...');
          const cloudRes = await fetch(syncUrl);
          const cloudData = await cloudRes.json();
          
          if (cloudData && !cloudData.error) {
            await fetch('/api/import', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(cloudData)
            });
            console.log('Cloud restore successful');
            // Refresh current view
            window.location.reload();
          }
        }
      } catch (err) {
        console.error('Cloud restore failed', err);
      }
    };

    const handleDataChange = () => {
      syncToLocal();
    };

    window.addEventListener('propfund-data-changed', handleDataChange);
    
    // Initial checks
    tryCloudRestore().then(() => syncToLocal());

    return () => window.removeEventListener('propfund-data-changed', handleDataChange);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Sidebar / Navigation */}
      <nav className="fixed top-0 left-0 h-full w-64 bg-white border-r border-slate-200 shadow-sm z-10 hidden md:block">
        <div className="p-6">
          <h1 className="text-xl font-bold text-indigo-900 flex items-center gap-2">
            <Wallet className="w-6 h-6 text-indigo-600" />
            PropFund Tracker
          </h1>
        </div>
        <div className="px-4 py-2 space-y-1">
          <NavItem 
            icon={<LayoutDashboard className="w-5 h-5" />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
          />
          <NavItem 
            icon={<Users className="w-5 h-5" />} 
            label="Fund Sources" 
            active={activeTab === 'lenders'} 
            onClick={() => setActiveTab('lenders')} 
          />
          <NavItem 
            icon={<Receipt className="w-5 h-5" />} 
            label="Expenses" 
            active={activeTab === 'expenses'} 
            onClick={() => setActiveTab('expenses')} 
          />
        </div>
      </nav>

      {/* Mobile Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full bg-white border-t border-slate-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10 flex justify-around p-3">
        <MobileNavItem 
          icon={<LayoutDashboard className="w-6 h-6" />} 
          label="Dash" 
          active={activeTab === 'dashboard'} 
          onClick={() => setActiveTab('dashboard')} 
        />
        <MobileNavItem 
          icon={<Users className="w-6 h-6" />} 
          label="Funds" 
          active={activeTab === 'lenders'} 
          onClick={() => setActiveTab('lenders')} 
        />
        <MobileNavItem 
          icon={<Receipt className="w-6 h-6" />} 
          label="Expenses" 
          active={activeTab === 'expenses'} 
          onClick={() => setActiveTab('expenses')} 
        />
      </nav>

      {/* Main Content */}
      <main className="md:ml-64 p-4 md:p-8 pb-24 md:pb-8 min-h-screen">
        <div className="max-w-5xl mx-auto">
          {activeTab === 'dashboard' && <Dashboard />}
          {activeTab === 'lenders' && <Lenders />}
          {activeTab === 'expenses' && <Expenses />}
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
        active 
          ? 'bg-indigo-50 text-indigo-700 font-medium' 
          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function MobileNavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 p-2 rounded-lg ${
        active ? 'text-indigo-600' : 'text-slate-500'
      }`}
    >
      {icon}
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  );
}
