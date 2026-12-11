import { budgetFor, periodFor } from './finance-model.js';

const validMoney = value => Number.isSafeInteger(value) && value >= 0;
const replace = (rows, key, row) => rows.some(item => item[key] === row[key])
  ? rows.map(item => item[key] === row[key] ? row : item) : [...rows, row];

function checkedPlan(finance, periodStart) {
  if (periodFor(finance.periodRules, periodStart).start !== periodStart) {
    throw new Error('Batas periode sudah berubah. Pilih kembali periodenya.');
  }
  return budgetFor(finance, periodStart);
}

export function saveBudgetPlan(finance, periodStart, total, shares) {
  const plan = checkedPlan(finance, periodStart);
  if (!validMoney(total)) throw new Error('Total anggaran harus rupiah bulat yang tidak negatif.');
  const ids = finance.categories.filter(category => category.role !== 'income').map(category => category.id);
  const categories = ids.map(categoryId => ({ categoryId, shareBps: shares[categoryId] }));
  if (categories.some(({ shareBps }) => !Number.isInteger(shareBps) || shareBps < 0 || shareBps > 10_000)
    || categories.reduce((sum, item) => sum + item.shareBps, 0) > 10_000) {
    throw new Error('Jumlah pembagian kategori tidak boleh melebihi 100%.');
  }
  return { ...finance, budgets: replace(finance.budgets, 'periodStart', { ...plan, total, categories }) };
}

export function renameBudgetCategory(finance, categoryId, name) {
  const category = finance.categories.find(item => item.id === categoryId && item.role !== 'income');
  if (!category) throw new Error('Kategori sudah tidak tersedia.');
  if (!name.trim()) throw new Error('Masukkan nama kategori.');
  return { ...finance, categories: replace(finance.categories, 'id', { ...category, name: name.trim() }) };
}

export function saveBudgetSubcategory(finance, periodStart, categoryId, draft, existingId, newId) {
  const plan = checkedPlan(finance, periodStart);
  const parent = finance.categories.find(item => item.id === categoryId && item.role !== 'income');
  const existing = existingId && finance.subcategories.find(item => item.id === existingId && item.categoryId === categoryId);
  if (!parent || (existingId && (!existing || existing.archivedOn))) throw new Error('Kategori atau subkategori sudah tidak aktif.');
  const name = draft.name.trim();
  if (!name || !validMoney(draft.amount)) throw new Error('Isi nama dan anggaran dalam rupiah bulat.');
  const subcategoryId = existing?.id || newId;
  if (!existing && finance.subcategories.some(item => item.id === subcategoryId)) throw new Error('ID subkategori sudah digunakan.');
  const subcategory = { id: subcategoryId, categoryId, name, icon: draft.icon, archivedOn: '' };
  const row = { subcategoryId, amount: draft.amount };
  if (draft.destination) {
    if (parent.role !== 'savings') throw new Error('Penautan hanya tersedia di kategori Tabungan.');
    const { type, id } = draft.destination;
    const records = type === 'goal' ? finance.goals : type === 'asset' ? finance.assets : [];
    const target = records.find(item => item.id === id);
    const savedTarget = plan.subcategories.find(item => item.subcategoryId === subcategoryId)?.destination;
    const sameTarget = savedTarget?.type === type && savedTarget.id === id;
    if (!target || (target.archivedOn && !sameTarget)) throw new Error('Pilih tujuan atau aset yang masih aktif.');
    row.destination = { type, id };
  }
  const categories = plan.categories.some(item => item.categoryId === categoryId) ? plan.categories
    : [...plan.categories, { categoryId, shareBps: 0 }];
  return {
    ...finance,
    subcategories: replace(finance.subcategories, 'id', subcategory),
    budgets: replace(finance.budgets, 'periodStart', {
      ...plan, categories, subcategories: replace(plan.subcategories, 'subcategoryId', row)
    })
  };
}

export function archiveBudgetSubcategory(finance, id, date) {
  const row = finance.subcategories.find(item => item.id === id && !item.archivedOn);
  if (!row) throw new Error('Subkategori sudah diarsipkan atau tidak tersedia.');
  return { ...finance, subcategories: replace(finance.subcategories, 'id', { ...row, archivedOn: date }) };
}
