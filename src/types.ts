export interface Lender {
  id: number;
  name: string;
  priority: 'High' | 'Medium' | 'Low';
  receipts: number;
  setOffs: number;
  repayments: number;
  netPayable: number;
}

export interface Transaction {
  id: number;
  lender_id: number;
  lender_name?: string;
  type: 'RECEIPT' | 'SET_OFF' | 'REPAYMENT';
  amount: number;
  date: string;
  mode: string;
  notes: string;
}

export interface Expense {
  id: number;
  category: string;
  amount: number;
  date: string;
  notes: string;
}

export interface DashboardStats {
  totalReceipts: number;
  totalSetOffs: number;
  totalRepayments: number;
  netPayable: number;
  totalExpenses: number;
}
