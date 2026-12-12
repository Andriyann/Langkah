const outlines = {
  wallet: 'M18 28h42v27H18z M48 37h16v12H48z',
  transaction: 'M15 29h44m-8-7 8 7-8 7M63 49H19m8-7-8 7 8 7',
  budget: 'M20 55V40h9v15m8 0V30h9v25m8 0V20h9v35',
  goal: 'M40 22a17 17 0 1 0 0 34 17 17 0 1 0 0-34m0 9a8 8 0 1 0 0 16 8 8 0 1 0 0-16',
  debt: 'M15 56h15v-8h14v-8h14v-8h9 M16 60h48',
  receivable: 'M18 44h38m-9-9 9 9-9 9 M18 54h18',
  settled: 'M28 43l8 8 17-19 M40 23a19 19 0 1 0 0 38 19 19 0 1 0 0-38',
  report: 'M20 18v39h44M28 46l11-12 10 5 12-17'
};
export function EmptyArt({ variant = 'wallet' }) {
  return <svg className="empty-art" width="80" height="76" viewBox="0 0 80 76" aria-hidden="true">
    <rect x="5" y="5" width="70" height="66" rx="22" fill="currentColor" opacity=".08"/>
    <path d={outlines[variant] || outlines.wallet} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <g className="empty-sprout" fill="currentColor"><path d="M40 20C29 21 27 13 28 9c8-1 13 4 12 11M40 16C39 7 46 5 52 6c0 7-5 12-12 10"/><path d="M39 14h2v13h-2z"/></g>
  </svg>;
}
