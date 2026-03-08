import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, X } from 'lucide-react';
import { Lender, Transaction } from '../types';

export default function Lenders() {
  const [lenders, setLenders] = useState<Lender[]>([]);
  const [selectedLender, setSelectedLender] = useState<Lender | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showAddLender, setShowAddLender] = useState(false);
  const [showAddTransaction, setShowAddTransaction] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  // Form states
  const [newLender, setNewLender] = useState({ name: '', priority: 'Medium' });
  const [newTx, setNewTx] = useState({
    type: 'RECEIPT',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    mode: 'UPI',
    notes: ''
  });

  const fetchData = async () => {
    setLoading(true);
    const res = await fetch('/api/dashboard');
    const data = await res.json();
    setLenders(data.lenders);
    setLoading(false);
  };

  const fetchTransactions = async (lenderId: number) => {
    const res = await fetch('/api/transactions');
    const data = await res.json();
    setTransactions(data.filter((t: Transaction) => t.lender_id === lenderId));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddLender = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/lenders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newLender)
    });
    setNewLender({ name: '', priority: 'Medium' });
    setShowAddLender(false);
    fetchData();
    window.dispatchEvent(new Event('propfund-data-changed'));
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLender) return;

    const url = editingTx ? `/api/transactions/${editingTx.id}` : '/api/transactions';
    const method = editingTx ? 'PUT' : 'POST';

    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newTx,
        lender_id: selectedLender.id,
        amount: parseFloat(newTx.amount)
      })
    });

    setNewTx({
      type: 'RECEIPT',
      amount: '',
      date: new Date().toISOString().split('T')[0],
      mode: 'UPI',
      notes: ''
    });
    setShowAddTransaction(false);
    setEditingTx(null);
    fetchData();
    fetchTransactions(selectedLender.id);
    window.dispatchEvent(new Event('propfund-data-changed'));
  };

  const handleDeleteTransaction = async (id: number) => {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
    if (selectedLender) {
      fetchData();
      fetchTransactions(selectedLender.id);
    }
    window.dispatchEvent(new Event('propfund-data-changed'));
  };

  const startEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setNewTx({
      type: tx.type as any,
      amount: tx.amount.toString(),
      date: tx.date,
      mode: tx.mode || '',
      notes: tx.notes || ''
    });
    setShowAddTransaction(true);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Fund Sources</h2>
          <p className="text-slate-500">Manage lenders, set-offs, and repayments.</p>
        </div>
        <button 
          onClick={() => setShowAddLender(true)}
          className="flex items-center justify-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Add New Lender
        </button>
      </header>

      {/* Lenders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {lenders.map(lender => (
          <div 
            key={lender.id}
            className={`p-6 rounded-2xl border transition-all cursor-pointer ${
              selectedLender?.id === lender.id 
                ? 'border-indigo-600 bg-indigo-50/30 shadow-md ring-1 ring-indigo-600' 
                : 'border-slate-200 bg-white hover:border-slate-300 shadow-sm'
            }`}
            onClick={() => {
              setSelectedLender(lender);
              fetchTransactions(lender.id);
            }}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-bold text-lg text-slate-900">{lender.name}</h3>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                  lender.priority === 'High' ? 'bg-rose-100 text-rose-700' :
                  lender.priority === 'Medium' ? 'bg-amber-100 text-amber-700' :
                  'bg-slate-100 text-slate-700'
                }`}>
                  {lender.priority} Priority
                </span>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 uppercase font-medium">Net Payable</p>
                <p className="text-xl font-bold text-indigo-600">₹{lender.netPayable.toLocaleString('en-IN')}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-100">
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Receipts</p>
                <p className="text-sm font-semibold">₹{lender.receipts.toLocaleString('en-IN')}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Set-offs</p>
                <p className="text-sm font-semibold text-amber-600">₹{lender.setOffs.toLocaleString('en-IN')}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Repaid</p>
                <p className="text-sm font-semibold text-emerald-600">₹{lender.repayments.toLocaleString('en-IN')}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Selected Lender Details */}
      {selectedLender && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Transaction History: {selectedLender.name}</h3>
              <p className="text-sm text-slate-500">Detailed record of all receipts, set-offs, and repayments.</p>
            </div>
            <button 
              onClick={() => setShowAddTransaction(true)}
              className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-xl hover:bg-slate-50 transition-colors shadow-sm text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Transaction
            </button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium">Mode</th>
                  <th className="px-6 py-3 font-medium">Amount</th>
                  <th className="px-6 py-3 font-medium">Notes</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 text-sm text-slate-600">{tx.date}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                        tx.type === 'RECEIPT' ? 'bg-indigo-100 text-indigo-700' :
                        tx.type === 'SET_OFF' ? 'bg-amber-100 text-amber-700' :
                        'bg-emerald-100 text-emerald-700'
                      }`}>
                        {tx.type.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">{tx.mode}</td>
                    <td className={`px-6 py-4 text-sm font-bold ${
                      tx.type === 'RECEIPT' ? 'text-slate-900' :
                      tx.type === 'SET_OFF' ? 'text-amber-600' :
                      'text-emerald-600'
                    }`}>
                      ₹{tx.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 max-w-xs truncate">{tx.notes || '-'}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => startEditTransaction(tx)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteTransaction(tx.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-slate-400 italic">No transactions found for this lender.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Lender Modal */}
      {showAddLender && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-xl font-bold text-slate-900">Add New Fund Source</h3>
            </div>
            <form onSubmit={handleAddLender} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Lender Name</label>
                <input 
                  type="text" 
                  required
                  value={newLender.name}
                  onChange={e => setNewLender({...newLender, name: e.target.value})}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none"
                  placeholder="e.g. Mr. ABC"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Repayment Priority</label>
                <select 
                  value={newLender.priority}
                  onChange={e => setNewLender({...newLender, priority: e.target.value as any})}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none"
                >
                  <option value="High">High (Repay First)</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button 
                  type="button"
                  onClick={() => setShowAddLender(false)}
                  className="flex-1 px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-medium shadow-sm"
                >
                  Save Lender
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Transaction Modal */}
      {showAddTransaction && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-xl font-bold text-slate-900">
                {editingTx ? 'Edit Transaction' : `Add Transaction for ${selectedLender?.name}`}
              </h3>
              <button 
                onClick={() => {
                  setShowAddTransaction(false);
                  setEditingTx(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddTransaction} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Transaction Type</label>
                <select 
                  value={newTx.type}
                  onChange={e => setNewTx({...newTx, type: e.target.value as any})}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none"
                >
                  <option value="RECEIPT">Receipt (Money Received)</option>
                  <option value="SET_OFF">Set-off (Adjust Previous Dues)</option>
                  <option value="REPAYMENT">Repayment (Money Returned)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Amount (₹)</label>
                  <input 
                    type="number" 
                    required
                    value={newTx.amount}
                    onChange={e => setNewTx({...newTx, amount: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                  <input 
                    type="date" 
                    required
                    value={newTx.date}
                    onChange={e => setNewTx({...newTx, date: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Payment Mode</label>
                <input 
                  type="text" 
                  value={newTx.mode}
                  onChange={e => setNewTx({...newTx, mode: e.target.value})}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none"
                  placeholder="UPI, Cash, Bank Transfer..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
                <textarea 
                  value={newTx.notes}
                  onChange={e => setNewTx({...newTx, notes: e.target.value})}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none resize-none"
                  rows={2}
                  placeholder="Additional details..."
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button 
                  type="button"
                  onClick={() => {
                    setShowAddTransaction(false);
                    setEditingTx(null);
                  }}
                  className="flex-1 px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-medium shadow-sm"
                >
                  {editingTx ? 'Update Transaction' : 'Save Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
