import { BarChart3, ClipboardList, FileBarChart, HeartPulse, LineChart, Warehouse } from 'lucide-react';

/** The six approved premium seller tools (spec §19). Manual data entry only. */
export const SELLER_TOOLS = [
  { key: 'sales-dashboard', label: 'seller.salesDashboard', desc: 'seller.salesDashboardDesc', icon: BarChart3, dataset: 'sales' },
  { key: 'sales-graph', label: 'seller.salesGraph', desc: 'seller.salesGraphDesc', icon: LineChart, dataset: 'sales' },
  { key: 'business-reports', label: 'seller.businessReports', desc: 'seller.businessReportsDesc', icon: FileBarChart, dataset: 'sales' },
  { key: 'inventory', label: 'seller.inventory', desc: 'seller.inventoryDesc', icon: Warehouse, dataset: 'inventory' },
  { key: 'orders', label: 'seller.orders', desc: 'seller.ordersDesc', icon: ClipboardList, dataset: 'orders' },
  { key: 'account-health', label: 'seller.health', desc: 'seller.healthDesc', icon: HeartPulse, dataset: 'health' },
];
