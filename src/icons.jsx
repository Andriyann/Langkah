import { LayoutDashboard, Wallet, ArrowLeftRight, PieChart, Target, BarChart3, ArrowDownLeft, ArrowUpRight, PiggyBank, Gauge, Home, Sparkles, CheckCircle2, AlertTriangle, XCircle, CircleDashed, Landmark, Smartphone, Banknote, Scale, Sprout, Vault, Coins, TrendingUp, ShieldCheck, Briefcase, Building2, Car, Gem, CalendarDays, Receipt, House, Trophy, HandCoins, Handshake, CalendarClock, Archive, ArchiveRestore, BatteryCharging, BookHeart, Calculator, ClipboardPenLine, LayoutGrid, MapPinHouse, WalletCards, CalendarCheck, CalendarRange, ChartColumnIncreasing, ChartLine, ChartNoAxesCombined, ChartSpline, CircleDollarSign, CircleGauge, ClipboardCheck, ClipboardList, Compass, Contact, DatabaseBackup, FileArchive, Flag, FlaskConical, FolderArchive, Footprints, HeartPulse, Hourglass, KeyRound, LibraryBig, ListChecks, ListOrdered, ListTodo, Medal, Milestone, NotebookPen, Palette, Repeat2, Route, ScanSearch, Settings, Signpost, SlidersHorizontal, Stars, Sunrise, Waves } from 'lucide-react';

const registry = { LayoutDashboard, Wallet, ArrowLeftRight, PieChart, Target, BarChart3, ArrowDownLeft, ArrowUpRight, PiggyBank, Gauge, Home, Sparkles, CheckCircle2, AlertTriangle, XCircle, CircleDashed, Landmark, Smartphone, Banknote, Scale, Sprout, Vault, Coins, TrendingUp, ShieldCheck, Briefcase, Building2, Car, Gem, CalendarDays, Receipt, House, Trophy, HandCoins, Handshake, CalendarClock, Archive, ArchiveRestore, BatteryCharging, BookHeart, Calculator, ClipboardPenLine, LayoutGrid, MapPinHouse, WalletCards, CalendarCheck, CalendarRange, ChartColumnIncreasing, ChartLine, ChartNoAxesCombined, ChartSpline, CircleDollarSign, CircleGauge, ClipboardCheck, ClipboardList, Compass, Contact, DatabaseBackup, FileArchive, Flag, FlaskConical, FolderArchive, Footprints, HeartPulse, Hourglass, KeyRound, LibraryBig, ListChecks, ListOrdered, ListTodo, Medal, Milestone, NotebookPen, Palette, Repeat2, Route, ScanSearch, Settings, Signpost, SlidersHorizontal, Stars, Sunrise, Waves };
export function Icon({ name, size = 20 }) {
  const Component = registry[name] || Sprout;
  return <Component className="app-icon" size={[16, 20, 24].includes(size) ? size : 20} strokeWidth={1.75} aria-hidden="true"/>;
}
export function IconBadge({ name, tone = 'neutral', size = 20 }) {
  return <span className="icon-badge" data-tone={tone}><Icon name={name} size={size}/></span>;
}
export const transactionIcon = { income: 'ArrowDownLeft', expense: 'ArrowUpRight', transfer: 'ArrowLeftRight', adjustment: 'Scale', allocation: 'Sprout', loan: 'HandCoins' };
export const transactionTone = { income: 'income', expense: 'expense', transfer: 'info', adjustment: 'warning', allocation: 'saving', loan: 'asset' };
export function BudgetStatus({ budgeted, spent }) {
  const [label, name, tone] = !budgeted ? ['Belum diatur', 'CircleDashed', 'neutral']
    : spent > budgeted ? ['Lewat', 'XCircle', 'expense']
    : spent / budgeted >= .8 ? ['Waspada', 'AlertTriangle', 'warning']
    : ['Aman', 'CheckCircle2', 'income'];
  return <span className="icon-status" data-tone={tone}><Icon name={name} size={16}/>{label}</span>;
}
