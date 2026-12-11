const banks = [
  ['bca','BCA'], ['mandiri','Mandiri'], ['mandiri-livin',"Livin’ by Mandiri"], ['bri','BRI'], ['bni','BNI'],
  ['bsi','BSI'], ['btn','BTN'], ['jago','Bank Jago'], ['seabank','SeaBank'], ['blu-bca','blu by BCA Digital'],
  ['jenius','Jenius'], ['permata','Permata Bank'], ['cimb-niaga','CIMB Niaga'], ['danamon','Danamon'],
  ['mega','Bank Mega'], ['maybank','Maybank'], ['ocbc-nisp','OCBC NISP'], ['paninbank','PaninBank'],
  ['muamalat','Bank Muamalat'], ['superbank','Superbank'], ['bnc','BNC'], ['allo','Allo Bank'],
  ['krom','Krom'], ['bca-syariah','BCA Syariah']
];
const wallets = [
  ['gopay','GoPay'], ['ovo','OVO'], ['dana','DANA'], ['shopee-pay','ShopeePay'], ['linkaja','LinkAja'],
  ['doku','DOKU'], ['i-saku','i.saku'], ['astra-pay','AstraPay'], ['flip','Flip'], ['paypal','PayPal'], ['wise','Wise']
];
export const walletBrands = { bank: banks, ewallet: wallets };
const normalize = value => value.toLowerCase().replace(/[^a-z0-9]/g, '');
export function walletBrand(kind, name) {
  const normalized = normalize(name);
  const candidates = (walletBrands[kind] || []).flatMap(brand =>
    [brand[0], brand[1], 'bank ' + brand[1]].map(alias => [normalize(alias), brand]));
  return candidates.sort((a,b) => b[0].length - a[0].length)
    .find(([alias]) => normalized.startsWith(alias))?.[1];
}
