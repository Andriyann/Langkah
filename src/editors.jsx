import { useState } from 'react';
import { buckets, categories, expenseCategories, streams, tracks, weekStart } from './model';
import { Field, MoneyField, Select, TextArea, numberFrom } from './ui';

function TransactionFields({ item, date }) {
  const [type, setType] = useState(item.type || 'income');
  const options = type === 'income' ? streams : type === 'expense' ? expenseCategories : buckets.slice(0, 1);
  return <>
    <Select label="Jenis transaksi" name="type" options={[['income', 'Pemasukan'], ['expense', 'Pengeluaran'], ['allocation', 'Alokasi ke Impian']]} value={type} onChange={event => setType(event.target.value)}/>
    <MoneyField label="Nominal (Rp)" name="amount" initial={item.amount} required/>
    <Select key={type} label="Sumber atau kategori" name="category" options={options} defaultValue={type === item.type ? item.category : options[0]}/>
    <Field label="Tanggal" type="date" name="date" defaultValue={item.date || date} max={date} required/>
    <TextArea label="Catatan" name="note" defaultValue={item.note} maxLength={500}/>
  </>;
}

const nameField = (item, label) => <Field label={label} name="name" defaultValue={item.name} maxLength={250} required/>;
const clean = form => Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
function required(value, message = 'Isi kolom wajib terlebih dahulu.') {
  if (!value) throw new Error(message);
  return value;
}
const stepDefaults = { cue: '', category: 'Diri', track: tracks[2], minutes: 2, repeat: 'once', date: '' };

export function quickStep(name) {
  return editors.steps.parse({ ...stepDefaults, name: name.trim() }, {});
}

const editors = {
  profile: {
    title: 'Edit impian utama',
    fields: (item, date) => <>
      {nameField(item, 'Judul impian')}
      <TextArea label="Alasan utama" name="why" defaultValue={item.why} maxLength={1000}/>
      <Field label="Tanggal lahir" name="birth" type="date" defaultValue={item.birth} max={date}/>
      <Field label="Tenggat khusus (opsional)" name="due" type="date" defaultValue={item.due}/>
      <small>Jika tenggat kosong, Langkah menggunakan ulang tahun ke-24.</small>
      <MoneyField label="Target utama (Rp)" name="target" initial={item.target} required/>
      <MoneyField label="Target lanjutan (Rp)" name="next" initial={item.next} required/>
    </>,
    parse: form => {
      required(form.name);
      const target = required(numberFrom(form.target), 'Target utama harus lebih dari nol.');
      const next = numberFrom(form.next);
      if (next < target) throw new Error('Target lanjutan harus setidaknya sebesar target utama.');
      return { ...form, target, next };
    }
  },
  opening: {
    title: 'Saldo awal pos dana',
    fields: item => <>{buckets.map((bucket, index) => <MoneyField key={bucket} label={`${bucket} (Rp)`} name={String(index)} initial={item[index]}/>)}
      <small>Masukkan saldo sebelum transaksi yang kamu catat di Langkah.</small></>,
    parse: form => buckets.map((_, index) => numberFrom(form[index]))
  },
  steps: {
    title: 'Langkah',
    fields: item => <>{nameField(item, 'Tindakan kecil')}
      <Field label="Pemicu atau waktu pelaksanaan" name="cue" defaultValue={item.cue} maxLength={250}/>
      <Select label="Kategori" name="category" options={categories} defaultValue={item.category || stepDefaults.category}/>
      <Select label="Jalur aksi" name="track" options={tracks} defaultValue={item.track || stepDefaults.track}/>
      <Field label="Estimasi durasi (menit)" name="minutes" type="number" min="1" max="1440" defaultValue={item.minutes || stepDefaults.minutes} required/>
      <Select label="Ulangi" name="repeat" options={[[ 'once', 'Sekali' ], [ 'daily', 'Setiap hari' ]]} defaultValue={item.repeat || stepDefaults.repeat}/>
      <Field label="Tanggal mulai (opsional)" name="date" type="date" defaultValue={item.date}/>
    </>,
    parse: (form, item) => ({ ...form, name: required(form.name), minutes: +form.minutes, done: item.done || [] })
  },
  supporting: {
    title: 'Impian pendukung',
    fields: item => nameField(item, 'Target karier, pendidikan, atau bisnis'),
    parse: (form, item) => ({ name: required(form.name), done: item.done || false })
  },
  transactions: {
    title: 'Transaksi',
    fields: (item, date) => <TransactionFields item={item} date={date}/>,
    parse: form => ({ ...form, amount: required(numberFrom(form.amount), 'Nominal harus lebih dari nol.') })
  },
  phases: {
    title: 'Fase hidup',
    fields: item => <>{nameField(item, 'Nama fase')}<div className="two-col">
      <Field label="Dari usia" name="start" type="number" min="1" max="120" defaultValue={item.start || 22} required/>
      <Field label="Sampai usia" name="end" type="number" min="1" max="120" defaultValue={item.end || 24} required/>
    </div><TextArea label="Fokus fase" name="detail" defaultValue={item.detail} maxLength={1000}/></>,
    parse: form => {
      const start = +form.start, end = +form.end;
      if (start > end) throw new Error('Usia akhir harus sama dengan atau setelah usia awal.');
      return { ...form, name: required(form.name), start, end };
    }
  },
  principles: {
    title: 'Prinsip hidup',
    fields: item => nameField(item, 'Prinsip'),
    parse: form => ({ name: required(form.name) })
  },
  reviews: {
    title: 'Refleksi mingguan',
    fields: (item, date) => <>
      <Field label="Minggu yang ditinjau" name="date" type="date" defaultValue={item.date || weekStart(date)} max={date} required/>
      <TextArea label="Kemenangan minggu ini" name="win" defaultValue={item.win} maxLength={2000} required/>
      <TextArea label="Kebocoran waktu atau uang minggu ini" name="learn" defaultValue={item.learn} maxLength={2000}/>
      <TextArea label="1 perbaikan untuk minggu depan" name="next" defaultValue={item.next} maxLength={2000}/>
    </>,
    parse: form => ({ ...form, win: required(form.win), date: weekStart(form.date) })
  },
  lessons: {
    title: 'Pelajaran hidup',
    fields: (item, date) => <>{nameField(item, 'Judul pelajaran')}
      <Field label="Tanggal" name="date" type="date" defaultValue={item.date || date} max={date} required/>
      <TextArea label="Catatan" name="detail" defaultValue={item.detail} maxLength={4000}/>
    </>,
    parse: form => ({ ...form, name: required(form.name) })
  }
};

export function editorConfig(section, item, date, { update, remove, setSection }) {
  const editor = editors[section];
  const standalone = section === 'profile' || section === 'opening';
  return {
    title: standalone ? editor.title : `${item.id ? 'Edit' : 'Tambah'} ${editor.title.toLowerCase()}`,
    content: editor.fields(item, date),
    save: raw => {
      const value = editor.parse(clean(raw), item);
      return standalone ? setSection(section, value) : update(section, { ...value, id: item.id });
    },
    remove: item.id ? () => remove(section, item.id) : undefined
  };
}
