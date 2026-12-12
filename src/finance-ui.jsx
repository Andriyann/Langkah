import { walletBrand, walletBrands } from './wallet-brands';
import { Icon, IconBadge, transactionIcon, transactionTone } from './icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Banknote, ChevronRight, Coins, CreditCard, ListFilter, Plus, Search, Wallet } from 'lucide-react';
import { addDays, formatDate, integer, isDate, money, uid } from './model';
import { CATEGORY_ICONS, isCreditWallet, MAIN_GOAL_ID, summarizeFinance, TRANSACTION_TYPES, WALLET_COLORS, WALLET_KINDS } from './finance-model';
import {
  deleteWallet, filteredTransactions, linkedDestination, moveWalletHistory, moveWalletOrder, needsReconciliation,
  orderedWallets, reconcileWallet, saveTransaction, saveWallet, setWalletArchived, transactionImpact,
  transactionLabels, walletLabels, walletReferences
} from './finance-actions';
import { AnimatedNumber, Card, DeleteButton, EditButton, Empty, Field, MoneyField, Select, TextArea, numberFrom } from './ui';
import './finance.css';

const walletIcons = { bank: CreditCard, ewallet: Wallet, cash: Banknote, other: Coins };
const colorLabels = { forest: 'Hijau tua', lime: 'Limau', blue: 'Biru', violet: 'Ungu', amber: 'Kuning', rose: 'Merah muda', slate: 'Abu-abu' };
const shortDate = { day: 'numeric', month: 'short', year: 'numeric' };
const active = row => !row.archivedOn;
const options = (items, label = item => item.name) => items.map(item => [item.id, label(item)]);
const walletOption = wallet => wallet.name + (wallet.archivedOn ? ' · Arsip' : '');
const metadata = () => ({ id: uid(), createdAt: new Date().toISOString() });
const validAmount = value => {
  const raw = (value || '').trim();
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(raw)) throw new Error('Masukkan nominal rupiah bulat, misalnya 150000 atau -150000.');
  const amount = Number(raw.replaceAll('.', ''));
  if (!Number.isSafeInteger(amount)) throw new Error('Nominal melebihi batas rupiah yang didukung.');
  return amount;
};
export const destinationKey = destination => destination ? `${destination.type}:${destination.id}` : '';
export function decodeDestination(key) {
  if (!key) return undefined;
  const divider = key.indexOf(':');
  return { type: key.slice(0, divider), id: key.slice(divider + 1) };
}
export function goalName(goal, profile) {
  return goal.id === MAIN_GOAL_ID ? profile.name : goal.name;
}
export function destinationName(finance, destination, profile) {
  if (!destination) return '';
  if (destination.type === 'goal') {
    const goal = finance.goals.find(item => item.id === destination.id);
    return goal ? goalName(goal, profile) : '';
  }
  return finance.assets.find(item => item.id === destination.id)?.name || '';
}
const labelFor = (map, id) => map.get(id)?.name || '—';

export function useMobile() {
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const query = matchMedia('(max-width: 760px)');
    const change = event => setMobile(event.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return mobile;
}

function WalletIcon({ wallet }) {
  const brand = walletBrand(wallet.kind, wallet.name);
  if (brand) return <span className="wallet-brand" aria-hidden="true"><img src={`/wallet-logos/${brand[0]}.svg`} alt=""/></span>;
  return <IconBadge name={{ bank: 'Landmark', ewallet: 'Smartphone', cash: 'Banknote', other: 'Wallet', credit:'CreditCard', paylater:'CalendarClock' }[wallet.kind]} tone="wallet"/>;
}

function WalletIdentityFields({ wallet }) {
  const [kind, setKind] = useState(wallet?.kind || 'bank');
  const [name, setName] = useState(wallet?.name || '');
  const brand = walletBrand(kind, name);
  return <>
    <Select label="Jenis dompet" name="kind" options={WALLET_KINDS.map(value => [value, walletLabels[value]])}
      value={kind} onChange={event => setKind(event.target.value)}/>
    {walletBrands[kind] && <div className="wallet-provider">
      <WalletIcon wallet={{kind, name}}/>
      <Select label={kind === 'bank' ? 'Pilih bank' : 'Pilih e-wallet'} value={brand?.[0] || ''}
        options={[[ '', 'Pilih penyedia atau isi nama sendiri' ], ...walletBrands[kind]]}
        onChange={event => {
          const provider = walletBrands[kind].find(([id]) => id === event.target.value);
          if (provider) setName(provider[1]);
          else setName('');
        }}/>
    </div>}
    <Field label="Nama dompet" name="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} required/>
    <MoneyField key={isCreditWallet({kind}) ? 'credit' : 'cash'} label={isCreditWallet({kind}) ? 'Tagihan awal (Rp)' : 'Saldo awal (Rp)'}
      name="opening" initial={isCreditWallet({kind}) ? Math.max(0,-(wallet?.openingBalance || 0)) : wallet?.openingBalance} signed={!isCreditWallet({kind})}/>
    {isCreditWallet({kind}) && <small>Isi tagihan yang sudah ada. Belanja baru dicatat sebagai pengeluaran, pembayaran sebagai transfer ke dompet ini.</small>}
  </>;
}

export function openWalletEditor(workspace, wallet) {
  workspace.form({
    title: wallet ? 'Ubah dompet' : 'Tambah dompet',
    content: <>
      <WalletIdentityFields wallet={wallet}/>
      <Select label="Warna" name="color" options={WALLET_COLORS.map(color => [color, colorLabels[color]])} defaultValue={wallet?.color || 'forest'}/>
    </>,
    save: form => workspace.change(finance => saveWallet(finance, {
      ...form, openingBalance: (isCreditWallet(form) ? -1 : 1) * validAmount(form.opening || '0')
    }, wallet, uid()), wallet ? 'Dompet diperbarui.' : 'Dompet ditambahkan.')
  });
}

function ReconcileFields({ balance }) {
  const [actual, setActual] = useState(balance);
  const difference = actual - balance;
  return <>
    <p className="muted">Saldo tercatat {money(balance)}.</p>
    <MoneyField label="Saldo yang ditemukan (Rp)" name="actual" initial={balance} onValue={setActual} signed required/>
    {difference !== undefined && <p role="status">{difference === 0 ? 'Saldo cocok. Tanggal pencocokan akan diperbarui.'
      : `Penyesuaian yang akan dicatat: ${difference < 0 ? '−' : '+'}${money(Math.abs(difference))}.`}</p>}
  </>;
}

function openReconciliation(workspace, wallet, balance, date) {
  workspace.form({
    title: 'Cocokkan saldo', caption: 'Simpan pencocokan',
    content: <ReconcileFields balance={balance}/>,
    save: form => workspace.change(finance => reconcileWallet(finance, wallet.id, date, validAmount(form.actual), balance, metadata()),
      'Pencocokan saldo disimpan.')
  });
}

function WalletRemoval({ wallet, finance, financial }) {
  const [strategy, setStrategy] = useState('archive');
  const [targetId, setTargetId] = useState('');
  const validTargets = isCreditWallet(wallet) ? [] : orderedWallets(finance.wallets.filter(item => active(item) && !isCreditWallet(item) && item.id !== wallet.id));
  const related = walletReferences(finance, wallet.id);
  const target = validTargets.find(item => item.id === targetId);
  const collision = target && related.some(tx => tx.type === 'transfer' && (tx.walletId === target.id || tx.toWalletId === target.id));
  return <>
    <p>{related.length} transaksi terkait dengan {wallet.name}. Pilih cara menyimpan riwayatnya.</p>
    <Select label="Tindakan" name="strategy" value={strategy} onChange={event => setStrategy(event.target.value)}
      options={validTargets.length ? [['archive', 'Arsipkan'], ['move', 'Pindahkan riwayat']] : [['archive', 'Arsipkan']]}/>
    {strategy === 'archive'
      ? <p className="muted">Dompet tetap ada dalam riwayat dan total saldo.</p>
      : <>
        <Select label="Dompet penerima" name="targetId" required value={targetId} onChange={event => setTargetId(event.target.value)}
          options={[[ '', 'Pilih dompet tujuan' ], ...options(validTargets)]}/>
        {target && <p role="status">{collision ? 'Ada transfer antara kedua dompet tersebut. Pilih dompet lain atau arsipkan.'
          : `Pratinjau saldo ${target.name}: ${money(financial.wallets.get(target.id) + financial.wallets.get(wallet.id))}.`}</p>}
      </>}
  </>;
}

function requestWalletRemoval(workspace, finance, financial, wallet, date) {
  if (!wallet.openingBalance && !walletReferences(finance, wallet.id).length) {
    workspace.confirm({
      title: 'Hapus dompet?', message: `Dompet ${wallet.name} akan dihapus.`, caption: 'Hapus',
      run: () => workspace.change(current => deleteWallet(current, wallet.id), 'Dompet dihapus.', undefined, true)
    });
    return;
  }
  workspace.form({
    title: 'Kelola riwayat dompet', caption: 'Terapkan',
    content: <WalletRemoval {...{ wallet, finance, financial }}/>,
    save: form => form.strategy === 'move'
      ? workspace.change(current => moveWalletHistory(current, wallet.id, form.targetId), 'Riwayat dan saldo awal dipindahkan.', undefined, true)
      : workspace.change(current => setWalletArchived(current, wallet.id, date), 'Dompet diarsipkan.', undefined, true)
  });
}

function WalletDetail({ wallet, group, financial, date, actions }) {
  const balance = financial.wallets.get(wallet.id);
  const credit = isCreditWallet(wallet);
  const needsCheck = needsReconciliation(wallet, date);
  const position = group.findIndex(item => item.id === wallet.id);
  return <div className="finance-detail">
    <div className="finance-heading"><WalletIcon wallet={wallet}/><div><h2>{wallet.name}</h2><small>{walletLabels[wallet.kind]}</small></div></div>
    <div><p className="muted">{credit ? 'Tagihan saat ini' : 'Saldo saat ini'}</p><strong className="finance-detail-amount">{money(credit ? -balance : balance)}</strong>
      {!credit && balance < 0 && <small className="wallet-negative">Saldo tercatat negatif. Periksa transaksi atau cocokkan saldo dompet.</small>}</div>
    {active(wallet) ? <>
      {credit ? <div className="wallet-check">
        <IconBadge name="CreditCard" tone="warning"/><div><strong>{balance < 0 ? 'Tagihan terbuka' : 'Tidak ada tagihan'}</strong>
          <small>Belanja baru menambah tagihan.</small></div>
        {balance < 0 && <button className="button primary" onClick={() => actions.pay(wallet, -balance)}>Bayar tagihan</button>}
      </div> : <div className="wallet-check" data-needs-check={needsCheck}>
        <IconBadge name={needsCheck ? 'AlertTriangle' : 'CheckCircle2'} tone={needsCheck ? 'warning' : 'income'}/>
        <div><strong>{needsReconciliation(wallet, date) ? 'Perlu dicek' : 'Saldo sesuai'}</strong>
          <small>{wallet.lastReconciledOn === date ? 'Terakhir dicek hari ini' : wallet.lastReconciledOn ? formatDate(wallet.lastReconciledOn, shortDate) : 'Belum pernah dicocokkan'}</small></div>
        <button className="button primary" onClick={() => actions.reconcile(wallet, balance)}>Sesuaikan</button>
      </div>}
      <div className="record-actions wallet-actions">
        <EditButton label="Ubah" onClick={() => actions.edit(wallet)}/>
        <DeleteButton label="Hapus dompet" onClick={() => actions.remove(wallet)}/>
        <button className="button quiet icon-button" aria-label="Naikkan urutan" disabled={position <= 0} onClick={() => actions.order(wallet, -1)}><ArrowUp size={17}/></button>
        <button className="button quiet icon-button" aria-label="Turunkan urutan" disabled={position < 0 || position >= group.length - 1} onClick={() => actions.order(wallet, 1)}><ArrowDown size={17}/></button>
      </div>
    </> : <button className="button quiet" onClick={() => actions.unarchive(wallet)}>Aktifkan kembali</button>}
  </div>;
}

export function WalletPage({ finance, financial, date, workspace, record }) {
  const mobile = useMobile();
  const [selected, setSelected] = useState('');
  const wallets = orderedWallets(finance.wallets);
  const available = wallets.filter(active), archived = wallets.filter(item => !active(item));
  const detail = wallets.find(item => item.id === selected) || available[0] || archived[0];
  const groupFor = wallet => available.filter(item => item.kind === wallet.kind);
  const actions = {
    edit: wallet => openWalletEditor(workspace, wallet),
    remove: wallet => requestWalletRemoval(workspace, finance, financial, wallet, date),
    pay: (wallet, amount) => record(undefined, {type:'transfer',toWalletId:wallet.id,amount}),
    reconcile: (wallet, balance) => openReconciliation(workspace, wallet, balance, date),
    order: (wallet, offset) => workspace.immediate(current => moveWalletOrder(current, wallet.id, offset), 'Urutan dompet diperbarui.'),
    unarchive: wallet => workspace.immediate(current => setWalletArchived(current, wallet.id, ''), 'Dompet diaktifkan.')
  };
  function choose(wallet) {
    setSelected(wallet.id);
    if (!mobile) return;
    workspace.detail('Detail dompet', dismiss => <WalletDetail wallet={wallet} group={groupFor(wallet)} {...{ financial, date }}
      actions={Object.fromEntries(Object.entries(actions).map(([key, action]) => [key, (...args) => dismiss(() => action(...args))]))}/>);
  }
  const rows = entries => <ul className="finance-rows">{entries.map(wallet => <li key={wallet.id}>
    <button className="finance-row" aria-pressed={!mobile && detail?.id === wallet.id} onClick={() => choose(wallet)}>
      <WalletIcon wallet={wallet}/><span><strong>{wallet.name}</strong><small>
        {wallet.archivedOn ? 'Arsip' : isCreditWallet(wallet) ? 'Tagihan' : needsReconciliation(wallet, date) ? 'Perlu dicek' : 'Saldo sesuai'}</small></span>
      <strong className="finance-row-amount">{money(financial.wallets.get(wallet.id) * (isCreditWallet(wallet) ? -1 : 1))}</strong><ChevronRight size={16} aria-hidden="true"/>
    </button>
  </li>)}</ul>;
  return <>
    <Card className="feature-card"><div className="card-heading"><div><h2>Total saldo dompet</h2>
      <strong className="metric-value"><AnimatedNumber value={financial.walletTotal}/></strong>
      <small>{available.length} dompet aktif{archived.length ? ` · ${archived.length} arsip` : ''}</small></div>
      <button className="button primary" onClick={() => openWalletEditor(workspace)}><Plus size={17}/>Tambah dompet</button>
    </div></Card>
    <div className="finance-split">
      <div className="page-stack">
        {WALLET_KINDS.map(kind => {
          const entries = available.filter(item => item.kind === kind);
          return entries.length > 0 && <Card key={kind}><h2>{walletLabels[kind]}</h2>{rows(entries)}</Card>;
        })}
        {!available.length && <Card><Empty>Belum ada dompet aktif.</Empty></Card>}
        {archived.length > 0 && <Card><h2 className="themed-heading"><IconBadge name="Archive" tone="neutral" size={16}/>Dompet arsip</h2>{rows(archived)}</Card>}
      </div>
      {!mobile && detail && <Card className="finance-detail-panel"><WalletDetail wallet={detail}
        group={groupFor(detail)} {...{ financial, date, actions }}/></Card>}
    </div>
  </>;
}

const categoryEmoji = { shopping: '🛍️', home: '🏠', heart: '💚', book: '📚', coffee: '☕', gift: '🎁',
  transport: '🚌', target: '🎯', leaf: '🌱', income: '💰', wallet: '👛', other: '📌' };
const noteEmoji = [['☕','Kopi'], ['🍜','Makan'], ['🛒','Belanja'], ['🚗','Perjalanan'], ['⚡','Listrik'],
  ['💚','Kesehatan'], ['🎁','Hadiah'], ['💰','Gaji'], ['🌱','Tabungan'], ['🏠','Rumah'], ['🎉','Perayaan'], ['📚','Belajar']];

function TransactionFields({ finance, profile, date, lastWalletId, original, draft }) {
  const wallets = orderedWallets(finance.wallets.filter(row => active(row) || row.id === original?.walletId || row.id === original?.toWalletId));
  const firstType = original?.type || draft?.type || 'expense';
  const canSource = (wallet, kind) => kind === 'expense' || !isCreditWallet(wallet);
  const preferred = wallets.find(wallet => active(wallet) && wallet.id === lastWalletId && canSource(wallet,firstType))
    || wallets.find(wallet => active(wallet) && canSource(wallet,firstType));
  const [amount, setAmount] = useState(original?.amount || draft?.amount || 0);
  const [amountVersion, resetAmount] = useState(0);
  const [search, setSearch] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [direction, setDirection] = useState(original?.direction || 'increase');
  const [toWallet, setToWallet] = useState(original?.toWalletId || draft?.toWalletId || '');
  const [customDate, setCustomDate] = useState(false);
  const [note, setNote] = useState(original?.note || '');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [type, setType] = useState(original?.type || draft?.type || 'expense');
  const [walletId, setWallet] = useState(original?.walletId || preferred?.id || '');
  const [entryDate, setDate] = useState(original?.date || date);
  const [subcategoryId, setSubcategory] = useState(original?.subcategoryId || '');
  const [destination, setDestination] = useState(destinationKey(original?.destination || draft?.destination));
  const balances = useMemo(() => summarizeFinance(finance, date).wallets, [finance, date]);
  const previewBalance = id => {
    const applies = original && original.date <= date && [original.walletId, original.toWalletId].includes(id);
    const previous = applies ? transactionImpact(original, id) : 0;
    const next = entryDate <= date ? transactionImpact({ type, amount, direction, toWalletId: toWallet }, id) : 0;
    return BigInt(balances.get(id) || 0) - BigInt(previous) + BigInt(next);
  };
  const isCategorized = ['income', 'expense', 'allocation'].includes(type);
  const categories = new Map(finance.categories.map(item => [item.id, item.role]));
  const subcategories = finance.subcategories.filter(item => {
    if (!active(item) && item.id !== original?.subcategoryId) return false;
    const role = categories.get(item.categoryId);
    return type === 'income' ? role === 'income' : type === 'allocation' ? role === 'savings' : role !== 'income';
  });
  const selected = addingCategory ? undefined : subcategories.find(item => item.id === subcategoryId);
  const link = isDate(entryDate) && selected ? linkedDestination(finance, selected.id, entryDate) : undefined;
  const unchangedExpense = original?.type === 'expense' && original.date === entryDate && original.subcategoryId === selected?.id;
  const activeDestination = type === 'allocation' ? decodeDestination(destination)
    : type === 'expense' && !unchangedExpense && !isCreditWallet(wallets.find(wallet => wallet.id === walletId)) ? link : undefined;
  const destinationOptions = [
    ...finance.goals.filter(item => active(item) || original?.destination?.type === 'goal' && item.id === original.destination.id)
      .map(item => [`goal:${item.id}`, `Tujuan · ${goalName(item, profile)}`]),
    ...finance.assets.filter(item => active(item) || original?.destination?.type === 'asset' && item.id === original.destination.id)
      .map(item => [`asset:${item.id}`, `Aset · ${item.name}`])
  ];
  function chooseSubcategory(id) {
    setSubcategory(id);
    if (type === 'allocation' && isDate(entryDate)) {
      const next = linkedDestination(finance, id, entryDate);
      if (next) setDestination(destinationKey(next));
    }
  }
  function chooseType(next) {
    if (next === type) return;
    setType(next);
    if (!canSource(wallets.find(wallet => wallet.id === walletId),next)) {
      setWallet(wallets.find(wallet => active(wallet) && canSource(wallet,next))?.id || '');
    }
    setSubcategory('');
    setAddingCategory(false);
  }
  return <div className="transaction-editor">
    <input type="hidden" name="type" value={type}/>
    <div className="transaction-type-options" role="group" aria-label="Jenis transaksi">
      {(type === 'allocation' || type === 'adjustment' ? [type] : ['expense', 'income', 'transfer']).map(kind =>
        <button type="button" key={kind} className="transaction-chip" aria-pressed={type === kind} onClick={() => chooseType(kind)}>
          <Icon name={transactionIcon[kind]} size={16}/>{transactionLabels[kind]}
        </button>)}
    </div>
    <div className="transaction-amount" data-tone={transactionTone[type]}>
      <MoneyField key={amountVersion} label="Nominal (Rp)" name="amount" initial={amount} onValue={setAmount} required initialFocus/>
      <div className="transaction-choices">
        {[10000, 50000, 100000].map(value => <button type="button" className="transaction-chip" key={value} onClick={() => {
          if (Number.isSafeInteger(amount + value)) { setAmount(amount + value); resetAmount(version => version + 1); }
        }}>+{value / 1000} rb</button>)}
      </div>
    </div>
    {type === 'adjustment' && <Select label="Arah penyesuaian" name="direction"
      options={[[ 'increase', 'Tambah saldo' ], [ 'decrease', 'Kurangi saldo' ]]} value={direction} onChange={event => setDirection(event.target.value)}/>}
    {isCategorized && <div className="transaction-section">
      <input type="hidden" name="subcategoryId" value={selected?.id || ''}/>
      <div className="transaction-category-heading"><strong>Subkategori</strong>
        <button type="button" className="button quiet" aria-expanded={addingCategory} onClick={() => setAddingCategory(!addingCategory)}>
          {addingCategory ? 'Batal buat' : '+ Buat subkategori'}
        </button>
      </div>
      {addingCategory ? <div className="transaction-category-draft">
        <Field label="Nama subkategori baru" name="newCategoryName" defaultValue={search.trim()} maxLength={80} required/>
        <Select label="Kategori induk" name="newCategoryParent" required options={finance.categories
          .filter(item => type === 'income' ? item.role === 'income' : type === 'allocation' ? item.role === 'savings' : item.role !== 'income')
          .map(item => [item.id, item.name])}/>
        <Select label="Ikon subkategori" name="newCategoryIcon" defaultValue="other"
          options={CATEGORY_ICONS.map((key, index) => [key, categoryEmoji[key] + ' ' + ['Dompet','Belanja','Rumah','Kesehatan','Belajar','Kopi','Hadiah','Transportasi','Target','Tabungan','Pemasukan','Lainnya'][index]])}/>
        <small>Subkategori baru disimpan bersama transaksi ini.</small>
      </div> : <>
      <Field label="Cari subkategori" type="search" value={search} onChange={event => setSearch(event.target.value)}/>
      <div className="transaction-choices" role="group" aria-label="Subkategori">
        {subcategories.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase())).map(item => <button type="button" key={item.id} className="transaction-chip"
          aria-pressed={selected?.id === item.id} onClick={() => chooseSubcategory(selected?.id === item.id ? '' : item.id)}>
          <span aria-hidden="true">{categoryEmoji[item.icon] || '📌'}</span><span>{item.name}</span>
        </button>)}
      </div></>}
    </div>}
    {(type === 'transfer' ? [['Dompet asal', 'walletId', walletId, setWallet], ['Dompet tujuan', 'toWalletId', toWallet, setToWallet]]
      : [['Dompet', 'walletId', walletId, setWallet]]).map(([label, key, value, update], index) => <div className="transaction-section" key={key}>
      {index === 1 && <button type="button" className="button quiet" disabled={!walletId || !toWallet || isCreditWallet(wallets.find(wallet => wallet.id === toWallet))} onClick={() => { setWallet(toWallet); setToWallet(walletId); }}>⇄ Tukar dompet</button>}
      <strong>{label}</strong>
      <input type="hidden" name={key} value={value}/>
      <div className="transaction-wallet-rail" role="group" aria-label={label}>
        {wallets.filter(wallet => key === 'walletId' ? canSource(wallet,type) : wallet.id !== walletId).map(wallet => <button type="button" key={wallet.id} className="transaction-chip transaction-wallet-option" aria-pressed={value === wallet.id}
          onClick={() => update(wallet.id)}>
          <WalletIcon wallet={wallet}/><span className="transaction-wallet-copy">{wallet.name}<small>{isCreditWallet(wallet) ? 'Tagihan · ' : ''}{money((balances.get(wallet.id) || 0) * (isCreditWallet(wallet) ? -1 : 1))}</small></span>
        </button>)}
      </div>
    </div>)}
    {type === 'transfer' && walletId && walletId === toWallet && <p className="error" role="status">Pilih dompet tujuan yang berbeda.</p>}
    <div className="transaction-choices" role="group" aria-label="Tanggal transaksi">
      {[['Hari ini', date], ['Kemarin', addDays(date, -1)]].map(([label, value]) => <button type="button" key={label} className="transaction-chip"
        aria-pressed={!customDate && entryDate === value} onClick={() => { setCustomDate(false); setDate(value); }}>{label}</button>)}
      <button type="button" className="transaction-chip" aria-expanded={customDate} onClick={() => setCustomDate(!customDate)}>Pilih tanggal</button>
    </div>
    {customDate ? <Field label="Tanggal" type="date" name="date" required value={entryDate} onChange={event => setDate(event.target.value)}/>
      : <input type="hidden" name="date" value={entryDate}/>}
    {type === 'allocation' && <Select label="Tujuan atau aset" name="destination" required value={destination}
      onChange={event => setDestination(event.target.value)} options={[[ '', 'Pilih tujuan atau aset' ], ...destinationOptions]}/>}
    {activeDestination && <p className="finance-path" role="status">
      {wallets.find(item => item.id === walletId)?.name || 'Dompet'} → {selected?.name || 'Alokasi langsung'} → {destinationName(finance, activeDestination, profile)}
      {type === 'expense' && ' · Dicatat sebagai alokasi'}
    </p>}
    <div className="transaction-section">
      <TextArea label="Catatan" name="note" maxLength={500} value={note} placeholder="Misalnya, makan siang"
        onChange={event => setNote(event.target.value)}/>
      <button type="button" className="button quiet" aria-expanded={emojiOpen} onClick={() => setEmojiOpen(!emojiOpen)}>
        <span aria-hidden="true">☺</span> {emojiOpen ? 'Tutup emoji' : 'Tambah emoji'}
      </button>
      {emojiOpen && <div className="transaction-emojis" role="group" aria-label="Emoji catatan">
        {noteEmoji.map(([emoji, label]) => <button key={emoji} type="button" className="transaction-chip"
          aria-label={`Sisipkan emoji ${label}`} onClick={() => {
            const next = note ? `${note} ${emoji}` : emoji;
            if (next.length <= 500) setNote(next);
          }}>{emoji}</button>)}
      </div>}
    </div>
    <details><summary>Tambah detail</summary>
      <div className="transaction-choices">{['allocation', 'adjustment'].map(kind => <button type="button" key={kind}
        className="transaction-chip" aria-pressed={type === kind} onClick={() => chooseType(type === kind ? 'expense' : kind)}>{transactionLabels[kind]}</button>)}</div><Field label="Tag (pisahkan dengan koma)" name="tags" maxLength={300} defaultValue={original?.tags.join(', ')}/></details>
    {amount > 0 && walletId && (type !== 'transfer' || (toWallet && toWallet !== walletId)) && <div className="muted">
      {(type === 'transfer' ? [walletId, toWallet] : [walletId]).map(id => <p key={id}>
        Saldo {wallets.find(wallet => wallet.id === id)?.name} setelah ini · {money(previewBalance(id))}
      </p>)}
    </div>}
  </div>;
}

export function openTransactionEditor(workspace, state, date, lastWalletId, original, draft) {
  const { finance, profile } = state;
  if (!original && !finance.wallets.some(active)) {
    openWalletEditor(workspace);
    workspace.notify('Tambahkan dompet aktif untuk mulai mencatat transaksi.');
    return;
  }
  workspace.form({
    title: original ? 'Ubah transaksi' : 'Catat transaksi',
    content: <TransactionFields {...{ finance, profile, date, lastWalletId, original, draft }}/>,
    save: form => {
      const transaction = metadata();
      const amount = numberFrom(form.amount);
      if (!Number.isSafeInteger(amount) || amount < 1) throw new Error('Nominal harus lebih dari nol.');
      const saved = workspace.change(current => {
        let subcategoryId = form.subcategoryId;
        let next = current;
        if (form.newCategoryName !== undefined) {
          const name = form.newCategoryName.trim();
          if (!name) throw new Error('Isi nama subkategori baru.');
          const categoryId = form.newCategoryParent;
          const existing = current.subcategories.find(item => active(item) && item.categoryId === categoryId
            && item.name.toLocaleLowerCase('id-ID') === name.toLocaleLowerCase('id-ID'));
          subcategoryId = existing?.id || uid();
          if (!existing) next = { ...current, subcategories: [...current.subcategories,
            { id: subcategoryId, categoryId, name, icon: form.newCategoryIcon, archivedOn: '' }] };
        }
        return saveTransaction(next, {
        ...form, subcategoryId, amount, tags: original && form.tags === original.tags.join(', ') ? original.tags
          : form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
        destination: decodeDestination(form.destination)
      }, original, transaction);
      }, original ? 'Transaksi diperbarui.' : 'Transaksi dicatat.', form.walletId);
      if (saved && !original) workspace.showAllocation(transaction.id);
      return saved;
    }
  });
}

function TransactionDetail({ entry, indexes, profile, finance, edit, remove, viewLoan }) {
  const { wallets, subcategories } = indexes;
  const loan = finance.loans.find(item => item.id === entry.loanId);
  const amount = transactionImpact(entry, entry.walletId, loan);
  const destination = destinationName(finance, entry.destination, profile);
  return <div className="finance-detail">
    <div><h2>{entry.note || transactionLabels[entry.type]}</h2><small>{transactionLabels[entry.type]}</small></div>
    <strong className="finance-detail-amount" data-positive={amount > 0}>
      {amount > 0 ? '+' : amount < 0 ? '−' : ''}{money(entry.amount)}
    </strong>
    <dl className="finance-facts">
      <div><dt>Tanggal</dt><dd>{formatDate(entry.date, shortDate)}</dd></div>
      <div><dt>{entry.toWalletId ? 'Dompet asal' : 'Dompet'}</dt><dd>{labelFor(wallets, entry.walletId)}</dd></div>
      {entry.toWalletId && <div><dt>Dompet tujuan</dt><dd>{labelFor(wallets, entry.toWalletId)}</dd></div>}
      {entry.subcategoryId && <div><dt>Subkategori</dt><dd>{labelFor(subcategories, entry.subcategoryId)}</dd></div>}
      {destination && <div><dt>Alokasi ke</dt><dd>{destination}</dd></div>}
      {entry.tags.length > 0 && <div><dt>Tag</dt><dd>{entry.tags.join(', ')}</dd></div>}
    </dl>
    {loan ? <button className="button quiet" onClick={() => viewLoan(loan.id)}>Lihat pinjaman</button>
      : <div className="record-actions"><EditButton label="Ubah" onClick={() => edit(entry)}/>
        <DeleteButton label="Hapus transaksi" onClick={() => remove(entry)}/></div>}
  </div>;
}

const initialFilters = { search: '', time: 'all', wallet: '', type: '', subcategory: '', tag: '', from: '', to: '' };

export function TransactionsPage({ finance, profile, financial, workspace, record, initialView, viewLoan }) {
  const mobile = useMobile();
  const [filters, setFilters] = useState(() => initialView?.date
    ? { ...initialFilters, time: 'custom', from: initialView.date, to: initialView.date } : initialFilters);
  const loans = useMemo(() => new Map(finance.loans.map(item => [item.id,item])), [finance.loans]);
  const [selected, setSelected] = useState(initialView?.entryId || '');
  const [limit, setLimit] = useState(50);
  const [showFilters, setShowFilters] = useState(Boolean(initialView?.date));
  const shownInitialDetail = useRef(false);
  const indexes = useMemo(() => ({
    wallets: new Map(finance.wallets.map(item => [item.id, item])),
    subcategories: new Map(finance.subcategories.map(item => [item.id, item]))
  }), [finance.wallets, finance.subcategories]);
  const ordered = useMemo(() => [...finance.transactions].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)), [finance.transactions]);
  const tags = useMemo(() => [...new Set(ordered.flatMap(item => item.tags))].sort((a, b) => a.localeCompare(b, 'id')), [ordered]);
  const filtered = useMemo(() => filteredTransactions(ordered, filters, financial.currentPeriod),
    [ordered, filters, financial.currentPeriod]);
  const groups = useMemo(() => {
    const days = new Map();
    for (const [index, entry] of filtered.entries()) {
      if (!days.has(entry.date)) days.set(entry.date, { date: entry.date, rows: [], total: 0n });
      const day = days.get(entry.date);
      if (index < limit) day.rows.push(entry);
      day.total += BigInt(transactionImpact(entry, filters.wallet, loans.get(entry.loanId)));
    }
    return [...days.values()].filter(day => day.rows.length);
  }, [filtered, filters.wallet, limit]);
  const invalidRange = filters.time === 'custom' && filters.from && filters.to && filters.from > filters.to;
  const entry = filtered.find(item => item.id === selected) || filtered[0];
  const filter = key => ({ value: filters[key], onChange: event => {
    setFilters(previous => ({ ...previous, [key]: event.target.value }));
    setLimit(50);
  }});
  const detailProps = { indexes, profile, finance, viewLoan, edit: record, remove: item => workspace.removeTransaction(item.id) };
  function choose(item) {
    setSelected(item.id);
    if (mobile) workspace.detail('Detail transaksi', dismiss => <TransactionDetail entry={item} {...detailProps}
      viewLoan={id => dismiss(() => viewLoan(id))} edit={row => dismiss(() => record(row))} remove={row => dismiss(() => workspace.removeTransaction(row.id))}/>);
  }
  useEffect(() => {
    if (shownInitialDetail.current) return;
    shownInitialDetail.current = true;
    if (mobile && initialView?.entryId && entry?.id === initialView.entryId) choose(entry);
  }, [entry, mobile, initialView]);
  return <>
    <div className="finance-toolbar">
      <Field label="Cari catatan"><div className="finance-search"><Search size={16} aria-hidden="true"/>
        <input placeholder="Cari catatan transaksi" {...filter('search')}/></div></Field>
      <button className="button quiet" aria-expanded={showFilters} onClick={() => setShowFilters(value => !value)}><ListFilter size={17}/>Filter</button>
    </div>
    <div className="finance-filters" data-expanded={showFilters}>
      <Select label="Waktu" options={[[ 'all', 'Semua waktu' ], [ 'current', 'Periode ini' ], [ 'custom', 'Rentang tanggal' ]]} {...filter('time')}/>
      <Select label="Dompet" options={[[ '', 'Semua dompet' ], ...options(orderedWallets(finance.wallets), walletOption)]} {...filter('wallet')}/>
      <Select label="Jenis" options={[[ '', 'Semua jenis' ], ...[...TRANSACTION_TYPES, 'loan'].map(item => [item, transactionLabels[item]])]} {...filter('type')}/>
      <Select label="Subkategori" options={[[ '', 'Semua subkategori' ], ...options(finance.subcategories)]} {...filter('subcategory')}/>
      <Select label="Tag" options={[[ '', 'Semua tag' ], ...tags]} {...filter('tag')}/>
      {filters.time === 'custom' && <>
        <Field label="Dari tanggal" type="date" {...filter('from')}/>
        <Field label="Sampai tanggal" type="date" {...filter('to')}/>
      </>}
      <button className="button quiet" onClick={() => { setFilters(initialFilters); setLimit(50); }}>Reset filter</button>
    </div>
    <div className="finance-split">
      <div className="page-stack">
        {!groups.length && <Card><Empty variant="transaction">{invalidRange ? 'Tanggal awal harus sama dengan atau sebelum tanggal akhir.' : 'Belum ada transaksi untuk pilihan ini.'}</Empty></Card>}
        {groups.map(group => <Card key={group.date}>
          <div className="card-heading"><h2>{formatDate(group.date, shortDate)}</h2>
            <strong aria-label="Total bersih harian" data-positive={group.total > 0n}>{group.total > 0n ? '+' : ''}{money(group.total)}</strong></div>
          <ul className="finance-rows">{group.rows.map(item => {
            const amount = transactionImpact(item, filters.wallet, loans.get(item.loanId));
            const destination = item.toWalletId ? ` → ${labelFor(indexes.wallets, item.toWalletId)}` : '';
            return <li key={item.id}><button className="finance-row" aria-pressed={!mobile && item.id === entry?.id} onClick={() => choose(item)}>
              <IconBadge name={transactionIcon[item.loanId ? 'loan' : item.type]} tone={transactionTone[item.loanId ? 'loan' : item.type]}/>
              <span><strong>{item.note || transactionLabels[item.type]}</strong>
                <small>{labelFor(indexes.wallets, item.walletId)}{destination}{item.subcategoryId && ` · ${labelFor(indexes.subcategories, item.subcategoryId)}`}</small></span>
              <strong className="finance-row-amount" data-positive={amount > 0}>{amount > 0 ? '+' : amount < 0 ? '−' : ''}{money(item.amount)}</strong>
              <ChevronRight size={16} aria-hidden="true"/>
            </button></li>;
          })}</ul>
        </Card>)}
        {filtered.length > limit && <button className="button quiet" onClick={() => setLimit(value => value + 50)}>Lihat transaksi berikutnya</button>}
      </div>
      {!mobile && entry && <Card className="finance-detail-panel"><TransactionDetail {...detailProps} entry={entry}/></Card>}
    </div>
  </>;
}

export function FinanceNavigation({ value, select, record, dueCount = 0 }) {
  const menu = useRef(null);
  useEffect(() => {
    const rail = menu.current;
    const active = rail.querySelector('[aria-current=page]');
    if (!active) return;
    const place = () => {
      rail.style.setProperty('--tab-x', active.offsetLeft + 'px');
      rail.style.setProperty('--tab-width', active.offsetWidth + 'px');
      rail.style.setProperty('--tab-y', active.offsetTop + 'px');
      rail.style.setProperty('--tab-height', active.offsetHeight + 'px');
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(rail);
    for (const tab of rail.querySelectorAll('[role="tab"]')) observer.observe(tab);
    const frame = requestAnimationFrame(() => {
      const viewport = rail.getBoundingClientRect(), bounds = active.getBoundingClientRect();
      if (bounds.left >= viewport.left + 4 && bounds.right <= viewport.right - 4) return;
      const reduce = document.documentElement.classList.contains('quiet-motion')
        || matchMedia('(prefers-reduced-motion: reduce)').matches;
      rail.scrollTo({ left: rail.scrollLeft + bounds.left - viewport.left - (viewport.width - bounds.width) / 2,
        behavior: reduce ? 'instant' : 'smooth' });
    });
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [value]);
  return <>
    <div className="finance-nav-row">
      <nav className="finance-nav" aria-label="Menu Keuangan" role="tablist" ref={menu} onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const tabs = [...menu.current.querySelectorAll('[role="tab"]')];
        const current = tabs.indexOf(document.activeElement);
        if (current < 0) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
          : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus();
        tabs[next].click();
      }}>
        {['Ringkasan', 'Dompet', 'Transaksi', 'Budget', 'Tujuan & Aset', 'Utang & Piutang', 'Laporan'].map(tab => <button className="button quiet" key={tab}
          role="tab" tabIndex={value === tab ? 0 : -1} aria-selected={value === tab} aria-current={value === tab ? 'page' : undefined} onClick={() => select(tab)}><Icon name={{ Ringkasan: 'LayoutDashboard', Dompet: 'Wallet', Transaksi: 'ListOrdered', Budget: 'PieChart', 'Tujuan & Aset': 'Target', Laporan: 'BarChart3', 'Utang & Piutang': 'HandCoins' }[tab]}/>{tab}{tab === 'Utang & Piutang' && dueCount > 0 &&
          <span className="tag" aria-label={`${dueCount} pinjaman perlu perhatian`}>{dueCount}</span>}</button>)}
      </nav>
      <button className="button primary finance-record" onClick={() => record()}><Plus size={17}/>Catat transaksi</button>
    </div>
  </>;
}
