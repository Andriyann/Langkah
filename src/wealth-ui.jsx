import { IconBadge } from './icons';
import { useMemo, useState } from 'react';
import { ArrowRight, Gem, History, Landmark, Plus, Target, TrendingUp } from 'lucide-react';
import { formatDate, integer, money, uid } from './model';
import { ASSET_KINDS, MAIN_GOAL_ID } from './finance-model';
import { goalName, useMobile } from './finance-ui';
import { addValuation, removeValuation, saveAdditionalGoal, saveAsset, savePrimaryGoal, setWealthArchived } from './wealth-actions';
import { GoalCompletion } from './finance-motion-ui';
import { AnimatedNumber, Card, DeleteButton, EditButton, Empty, Field, MoneyField, Progress, Select, TextArea, numberFrom } from './ui';

const assetLabels = {
  'term-savings': 'Tabungan berjangka', gold: 'Emas', securities: 'Saham, reksa dana, atau kripto',
  emergency: 'Dana darurat', 'business-capital': 'Modal usaha', property: 'Properti atau kendaraan', other: 'Lainnya'
};
const assetIcons = { 'term-savings': 'Vault', gold: 'Coins', securities: 'TrendingUp', emergency: 'ShieldCheck', 'business-capital': 'Briefcase', property: 'Building2', other: 'Gem' };
const shortDate = { day: 'numeric', month: 'short', year: 'numeric' };
const orderByDate = (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);
const metadata = () => ({ id: uid(), createdAt: new Date().toISOString() });
const targetKey = (type, id) => `${type}:${id}`;
const signed = value => `${value < 0 ? '−' : value > 0 ? '+' : ''}${money(Math.abs(value))}`;

function openGoalEditor(workspace, state, goal) {
  const primary = goal?.id === MAIN_GOAL_ID;
  const profile = primary ? state.profile : goal;
  workspace.form({
    title: primary ? 'Ubah Impian utama' : goal ? 'Ubah tujuan' : 'Tambah tujuan',
    content: <>
      <Field label="Nama tujuan" name="name" maxLength={100} defaultValue={profile?.name} required/>
      <MoneyField label="Target (Rp)" name="target" initial={profile?.target} required/>
      {primary && <MoneyField label="Target lanjutan (Rp)" name="next" initial={profile.next} required/>}
      <Field label="Tenggat" name="due" type="date" defaultValue={profile?.due}/>
      {primary && <small>Jika kosong, tenggat mengikuti tanggal lahir yang tersimpan di Impian.</small>}
      <TextArea label="Alasan" name="why" maxLength={1000} defaultValue={profile?.why}/>
      <MoneyField label="Saldo awal (Rp)" name="openingBalance" initial={goal?.openingBalance}/>
      <small>Saldo awal adalah dana yang sudah terkumpul sebelum dicatat di Langkah.</small>
    </>,
    save: form => {
      const entry = { ...form, target: numberFrom(form.target), openingBalance: numberFrom(form.openingBalance) };
      if (primary) return workspace.changeState(current =>
        savePrimaryGoal(current, { ...entry, next: numberFrom(form.next) }, profile, goal), 'Impian utama diperbarui.');
      return workspace.change(finance => saveAdditionalGoal(finance, entry, goal, uid()), goal ? 'Tujuan diperbarui.' : 'Tujuan ditambahkan.');
    }
  });
}

function openAssetEditor(workspace, asset) {
  workspace.form({
    title: asset ? 'Ubah aset' : 'Tambah aset',
    content: <>
      <Field label="Nama aset" name="name" maxLength={100} defaultValue={asset?.name} required/>
      <Select label="Jenis aset" name="kind" options={ASSET_KINDS.map(kind => [kind, assetLabels[kind]])}
        defaultValue={asset?.kind || 'term-savings'}/>
      <MoneyField label="Modal awal (Rp)" name="openingCapital" initial={asset?.openingCapital}/>
      <small>Isi modal sebelum alokasi dicatat di Langkah. Penilaian nilai pasar dicatat terpisah.</small>
    </>,
    save: form => workspace.change(finance =>
      saveAsset(finance, { ...form, openingCapital: numberFrom(form.openingCapital) }, asset, uid()),
    asset ? 'Aset diperbarui.' : 'Aset ditambahkan.')
  });
}

function openValuation(workspace, asset, summary, date) {
  workspace.form({
    title: 'Perbarui nilai aset', caption: 'Simpan penilaian',
    content: <>
      <strong>{asset.name}</strong>
      <Field label="Nilai aset (Rp)" name="value" inputMode="numeric" defaultValue={integer.format(summary.value)} required/>
      <Field label="Tanggal penilaian" name="date" type="date" defaultValue={date} max={date} required/>
      <small>Masukkan nilai pada akhir tanggal tersebut, termasuk alokasi hari itu. Alokasi setelah tanggal penilaian ditambahkan pada nilai tercatat.</small>
    </>,
    save: form => {
      const input = form.value.trim();
      if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(input)) throw new Error('Masukkan rupiah bulat, misalnya 2500000.');
      return workspace.change(finance => addValuation(finance, asset.id,
        { date: form.date, value: numberFrom(input) }, date, metadata()), 'Penilaian aset disimpan.');
    }
  });
}

function archive(workspace, type, id, date) {
  workspace.confirm({
    title: type === 'goal' ? 'Arsipkan tujuan?' : 'Arsipkan aset?',
    message: 'Alokasi dan riwayat yang tersimpan tetap tersedia. Untuk transaksi baru, pilih tujuan atau aset yang masih aktif.',
    caption: 'Arsipkan',
    run: () => workspace.change(finance => setWealthArchived(finance, type, id, date),
      type === 'goal' ? 'Tujuan diarsipkan.' : 'Aset diarsipkan.', undefined, true)
  });
}

function AllocationHistory({ rows, wallets, subcategories, target }) {
  const [limit, setLimit] = useState(8);
  return <section className="wealth-history">
    <h3>Riwayat alokasi</h3>
    {!rows.length && <Empty variant="goal">Belum ada alokasi.</Empty>}
    {!!rows.length && <ul className="records">{rows.slice(0, limit).map(tx => <li className="record" key={tx.id}>
      <div><strong>{tx.note || 'Alokasi'}</strong><small>{formatDate(tx.date, shortDate)}</small>
        <small>{wallets.get(tx.walletId)} → {subcategories.get(tx.subcategoryId) || 'Alokasi langsung'} → {target}</small></div>
      <strong>{money(tx.amount)}</strong>
    </li>)}</ul>}
    {rows.length > limit && <button className="button quiet" onClick={() => setLimit(value => value + 8)}>Lihat alokasi berikutnya</button>}
  </section>;
}

function ValuationHistory({ asset, confirm, change }) {
  const [limit, setLimit] = useState(8);
  const rows = useMemo(() => [...asset.valuations].sort(orderByDate), [asset.valuations]);
  const requestRemoval = item => confirm({
    title: 'Hapus penilaian?',
    message: 'Nilai aset akan dihitung ulang dari riwayat penilaian yang tersisa.',
    caption: 'Hapus',
    run: () => change(finance => removeValuation(finance, asset.id, item.id), 'Penilaian dihapus.', undefined, true)
  });
  return <section className="wealth-history">
    <h3><History size={16} aria-hidden="true"/>Riwayat penilaian</h3>
    {!rows.length && <Empty variant="goal">Belum ada penilaian manual.</Empty>}
    {!!rows.length && <ul className="records">{rows.slice(0, limit).map(item => <li className="record" key={item.id}>
      <div><strong>{money(item.value)}</strong><small>{formatDate(item.date, shortDate)}</small></div>
      {!asset.archivedOn && <DeleteButton label={`Hapus penilaian ${formatDate(item.date, shortDate)}`} onClick={() => requestRemoval(item)}/>}
    </li>)}</ul>}
    {rows.length > limit && <button className="button quiet" onClick={() => setLimit(value => value + 8)}>Lihat penilaian berikutnya</button>}
  </section>;
}

function GoalProgress({ goal, record, balance, due, goalFlash }) {
  return <>
    <div className="card-heading"><h2>{record.name}</h2><div className="record-actions">
      {goal.id === MAIN_GOAL_ID && <span className="tag">Impian utama</span>}
      <GoalCompletion id={goal.id} achieved={balance >= record.target} flash={goalFlash}/>
    </div></div>
    {record.why && <p className="muted wealth-why">{record.why}</p>}
    <p className="goal-number"><span><AnimatedNumber value={balance}/></span> <small>/ {money(record.target)}</small></p>
    <Progress value={balance} max={record.target} label={`Progres ${record.name}`}/>
    <dl className="wealth-metrics">
      <div><dt>Sisa target</dt><dd>{money(Math.max(0, record.target - balance))}</dd></div>
      <div><dt>Tenggat</dt><dd>{formatDate(due, shortDate)}</dd></div>
    </dl>
  </>;
}

function GoalDetail({ item, state, financial, mainPlan, indexes, actions, goalFlash }) {
  const primary = item.id === MAIN_GOAL_ID;
  const record = primary ? state.profile : item;
  const balance = financial.goals.get(item.id);
  return <div className="finance-detail wealth-detail">
    <GoalProgress goal={item} {...{ record, balance }} due={primary ? mainPlan.due : item.due} goalFlash={goalFlash}/>
    <dl className="wealth-metrics">
      <div><dt>Saldo awal</dt><dd>{money(item.openingBalance)}</dd></div>
      <div><dt>Total alokasi masuk</dt><dd>{money(balance - item.openingBalance)}</dd></div>
      {primary && <div><dt>Rata-rata alokasi bulanan</dt><dd>{money(Math.round(financial.average))}</dd></div>}
    </dl>
    <div className="record-actions">
      {item.archivedOn ? <button className="button quiet" onClick={() => actions.restore()}>Aktifkan kembali</button> : <>
        <button className="button primary" onClick={() => actions.allocate()}><Plus size={17}/>Alokasikan dana</button>
        <EditButton label="Ubah" onClick={() => actions.edit()}/>
        {!primary && <button className="button quiet" onClick={() => actions.archive()}>Arsipkan</button>}
      </>}
    </div>
    <AllocationHistory key={item.id} rows={indexes.allocations.get(targetKey('goal', item.id)) || []} {...indexes} target={record.name}/>
  </div>;
}

function AssetDetail({ item, financial, indexes, actions }) {
  const current = financial.assets.get(item.id);
  return <div className="finance-detail wealth-detail">
    <div className="card-heading"><div><h2>{item.name}</h2><small>{assetLabels[item.kind]}</small></div>
      {item.archivedOn && <span className="tag">Arsip</span>}</div>
    <div><small>{current.valuation ? 'Nilai aset' : 'Nilai berdasarkan modal'}</small>
      <strong className="finance-detail-amount"><AnimatedNumber value={current.value}/></strong>
      {current.valuation && <small>Penilaian terakhir {formatDate(current.valuation.date, shortDate)}</small>}</div>
    <dl className="wealth-metrics">
      <div><dt>Modal awal</dt><dd>{money(item.openingCapital)}</dd></div>
      <div><dt>Modal masuk</dt><dd>{money(current.capital - item.openingCapital)}</dd></div>
      <div><dt>Total modal</dt><dd>{money(current.capital)}</dd></div>
      {current.profit !== null && <div><dt>Untung/rugi</dt><dd className={current.profit < 0 ? 'wealth-loss' : 'good'}>{signed(current.profit)}</dd></div>}
    </dl>
    <div className="record-actions">
      {item.archivedOn ? <button className="button quiet" onClick={() => actions.restore()}>Aktifkan kembali</button> : <>
        <button className="button primary" onClick={() => actions.appraise()}>Perbarui nilai</button>
        <button className="button quiet" onClick={() => actions.allocate()}><Plus size={16}/>Alokasikan dana</button>
        <EditButton label="Ubah" onClick={() => actions.edit()}/>
        <button className="button quiet" onClick={() => actions.archive()}>Arsipkan</button>
      </>}
    </div>
    <ValuationHistory key={item.id} asset={item} confirm={actions.confirm} change={actions.change}/>
    <AllocationHistory key={`allocation-${item.id}`} rows={indexes.allocations.get(targetKey('asset', item.id)) || []} {...indexes} target={item.name}/>
  </div>;
}

export function WealthPage({ state, date, financial, mainPlan, workspace, recordAllocation, goPage, goalFlash }) {
  const { finance, profile } = state;
  const [type, setType] = useState('goal');
  const [selected, setSelected] = useState('');
  const mobile = useMobile();
  const indexes = useMemo(() => {
    const allocations = new Map();
    for (const tx of finance.transactions) {
      if (tx.type !== 'allocation' || tx.date > date) continue;
      const key = targetKey(tx.destination.type, tx.destination.id);
      if (!allocations.has(key)) allocations.set(key, []);
      allocations.get(key).push(tx);
    }
    for (const list of allocations.values()) list.sort(orderByDate);
    return {
      allocations, wallets: new Map(finance.wallets.map(item => [item.id, item.name])),
      subcategories: new Map(finance.subcategories.map(item => [item.id, item.name]))
    };
  }, [finance.transactions, finance.wallets, finance.subcategories, date]);
  const mainGoal = finance.goals.find(item => item.id === MAIN_GOAL_ID);
  const records = type === 'goal' ? finance.goals : finance.assets;
  const active = records.filter(item => !item.archivedOn);
  const archived = records.filter(item => item.archivedOn);
  const focus = records.find(item => item.id === selected) || (type === 'goal' ? mainGoal : active[0] || archived[0]);
  const nameOf = item => type === 'goal' ? goalName(item, profile) : item.name;
  function detail(item, dismiss) {
    const after = operation => dismiss ? dismiss(operation) : operation();
    const target = { type, id: item.id };
    const actions = {
      edit: () => after(() => type === 'goal' ? openGoalEditor(workspace, state, item) : openAssetEditor(workspace, item)),
      allocate: () => after(() => recordAllocation(target)),
      archive: () => after(() => archive(workspace, type, item.id, date)),
      restore: () => after(() => workspace.immediate(current => setWealthArchived(current, type, item.id, ''), 'Catatan diaktifkan.')),
      appraise: () => after(() => openValuation(workspace, item, financial.assets.get(item.id), date)),
      confirm: config => after(() => workspace.confirm(config)),
      change: workspace.change
    };
    return type === 'goal' ? <GoalDetail {...{ item, state, financial, mainPlan, indexes, actions, goalFlash }}/>
      : <AssetDetail {...{ item, financial, indexes, actions }}/>;
  }
  function choose(item) {
    setSelected(item.id);
    if (mobile) workspace.detail(type === 'goal' ? 'Detail tujuan' : 'Detail aset', dismiss => detail(item, dismiss));
  }
  function rows(items) {
    return <ul className="finance-rows">{items.map(item => {
      const iconName = type === 'goal' ? (item.id === MAIN_GOAL_ID ? 'Flag' : 'ClipboardPenLine') : assetIcons[item.kind];
      const balance = type === 'goal' ? financial.goals.get(item.id) : financial.assets.get(item.id).value;
      return <li key={item.id}><button className="finance-row" aria-pressed={!mobile && focus?.id === item.id} onClick={() => choose(item)}>
        <IconBadge name={iconName} tone={type === 'goal' ? 'goal' : 'asset'}/>
        <span><strong>{nameOf(item)}</strong><small>{type === 'asset' ? assetLabels[item.kind] : item.id === MAIN_GOAL_ID ? 'Impian utama' : 'Tujuan tambahan'}</small></span>
        <strong className="finance-row-amount">{money(balance)}</strong><ArrowRight size={16} aria-hidden="true"/>
      </button></li>;
    })}</ul>;
  }
  return <>
    <Card className="feature-card wealth-hero">
      <GoalProgress goal={mainGoal} record={profile} balance={financial.mainGoalBalance} due={mainPlan.due} goalFlash={goalFlash}/>
      <div className="record-actions">
        <button className="button primary" onClick={() => recordAllocation({ type: 'goal', id: MAIN_GOAL_ID })}><Plus size={17}/>Alokasi ke Impian</button>
        <button className="button quiet" onClick={() => openGoalEditor(workspace, state, mainGoal)}>Ubah Impian utama</button>
      </div>
      <div className="wealth-shortcuts">
        <button className="button quiet" onClick={() => goPage('Hari ini')}>Hari ini</button>
        <button className="button quiet" onClick={() => goPage('Impian')}>Impian</button>
        <button className="button quiet" onClick={() => goPage('Simulasi')}>Simulasi</button>
      </div>
    </Card>
    <div className="card-heading">
      <div className="record-actions" role="group" aria-label="Tampilan daftar">
        <button className="button quiet wealth-toggle" aria-pressed={type === 'goal'} onClick={() => { setType('goal'); setSelected(''); }}>Tujuan</button>
        <button className="button quiet wealth-toggle" aria-pressed={type === 'asset'} onClick={() => { setType('asset'); setSelected(''); }}>Aset</button>
      </div>
      <button className="button primary" onClick={() => type === 'goal' ? openGoalEditor(workspace, state) : openAssetEditor(workspace)}>
        <Plus size={17}/>{type === 'goal' ? 'Tambah tujuan' : 'Tambah aset'}
      </button>
    </div>
    <div className="finance-split">
      <div className="page-stack">
        <Card><h2>{type === 'goal' ? 'Daftar tujuan' : 'Daftar aset'}</h2>
          {active.length ? rows(active) : <Empty variant="goal">Belum ada aset aktif.</Empty>}</Card>
        {!!archived.length && <Card><h2 className="themed-heading"><IconBadge name="FolderArchive" tone="neutral" size={16}/>Arsip</h2>{rows(archived)}</Card>}
      </div>
      {!mobile && focus && <Card className="finance-detail-panel">{detail(focus)}</Card>}
    </div>
  </>;
}
