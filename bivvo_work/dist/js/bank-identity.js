/* Identidade do banco: seleção explícita ou reconhecimento do nome, sem alterar dados financeiros. */
export const BANKS = [
 {
  "id": "nubank",
  "name": "Nubank",
  "aliases": [
   "nu bank",
   "nu",
   "nubank"
  ],
  "start": "#820AD1",
  "end": "#4b0677"
 },
 {
  "id": "itau",
  "name": "Itaú",
  "aliases": [
   "itau",
   "itaucard",
   "iti"
  ],
  "start": "#b44b00",
  "end": "#8e3600"
 },
 {
  "id": "inter",
  "name": "Inter",
  "aliases": [
   "banco inter",
   "inter"
  ],
  "start": "#c14c00",
  "end": "#8b3500"
 },
 {
  "id": "bradesco",
  "name": "Bradesco",
  "aliases": [
   "bradesco",
   "next bradesco"
  ],
  "start": "#cc092f",
  "end": "#850725"
 },
 {
  "id": "santander",
  "name": "Santander",
  "aliases": [
   "santander"
  ],
  "start": "#d00000",
  "end": "#8d0000"
 },
 {
  "id": "bancodobrasil",
  "name": "Banco do Brasil",
  "aliases": [
   "banco do brasil",
   "bb"
  ],
  "start": "#003d7a",
  "end": "#00264d"
 },
 {
  "id": "caixa",
  "name": "Caixa",
  "aliases": [
   "caixa economica",
   "caixa"
  ],
  "start": "#0066a1",
  "end": "#003c66"
 },
 {
  "id": "c6",
  "name": "C6 Bank",
  "aliases": [
   "c6 bank",
   "c6bank",
   "c6"
  ],
  "start": "#252525",
  "end": "#080808"
 },
 {
  "id": "picpay",
  "name": "PicPay",
  "aliases": [
   "picpay"
  ],
  "start": "#137d46",
  "end": "#07532b"
 },
 {
  "id": "mercadopago",
  "name": "Mercado Pago",
  "aliases": [
   "mercado pago",
   "mercadopago"
  ],
  "start": "#006b9c",
  "end": "#003f65"
 },
 {
  "id": "pagbank",
  "name": "PagBank",
  "aliases": [
   "pagbank",
   "pagseguro"
  ],
  "start": "#247129",
  "end": "#124518"
 },
 {
  "id": "neon",
  "name": "Neon",
  "aliases": [
   "neon"
  ],
  "start": "#007d91",
  "end": "#124454"
 },
 {
  "id": "next",
  "name": "Next",
  "aliases": [
   "next"
  ],
  "start": "#007b43",
  "end": "#024b2b"
 },
 {
  "id": "sicoob",
  "name": "Sicoob",
  "aliases": [
   "sicoob"
  ],
  "start": "#003b43",
  "end": "#002930"
 },
 {
  "id": "sicredi",
  "name": "Sicredi",
  "aliases": [
   "sicredi"
  ],
  "start": "#256f25",
  "end": "#154715"
 },
 {
  "id": "btg",
  "name": "BTG Pactual",
  "aliases": [
   "btg pactual",
   "btg"
  ],
  "start": "#001e62",
  "end": "#00113d"
 },
 {
  "id": "xp",
  "name": "XP",
  "aliases": [
   "xp investimentos",
   "xp"
  ],
  "start": "#292929",
  "end": "#080808"
 },
 {
  "id": "original",
  "name": "Banco Original",
  "aliases": [
   "banco original",
   "original"
  ],
  "start": "#187e47",
  "end": "#0b4f29"
 },
 {
  "id": "pan",
  "name": "Banco Pan",
  "aliases": [
   "banco pan",
   "pan"
  ],
  "start": "#006795",
  "end": "#004366"
 },
 {
  "id": "safra",
  "name": "Safra",
  "aliases": [
   "safra"
  ],
  "start": "#151d43",
  "end": "#080e27"
 },
 {
  "id": "digio",
  "name": "Digio",
  "aliases": [
   "digio"
  ],
  "start": "#00275c",
  "end": "#001b3b"
 },
 {
  "id": "bmg",
  "name": "BMG",
  "aliases": [
   "bmg"
  ],
  "start": "#bf4900",
  "end": "#863100"
 },
 {
  "id": "bv",
  "name": "Banco BV",
  "aliases": [
   "banco bv",
   "bv"
  ],
  "start": "#154bb4",
  "end": "#092a6c"
 },
 {
  "id": "cora",
  "name": "Cora",
  "aliases": [
   "cora"
  ],
  "start": "#bb1743",
  "end": "#7d0b2e"
 },
 {
  "id": "wise",
  "name": "Wise",
  "aliases": [
   "wise"
  ],
  "start": "#286313",
  "end": "#163d09"
 },
 {
  "id": "paypal",
  "name": "PayPal",
  "aliases": [
   "paypal"
  ],
  "start": "#003087",
  "end": "#001d55"
 }
];
const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function cardBank(card){
 if(card?.bankId==='none')return null;
 const explicit=BANKS.find(bank=>bank.id===card?.bankId);
 if(explicit)return explicit;
 const name=' '+normalized(card?.name)+' ';
 return BANKS.find(bank=>bank.aliases.some(alias=>name.includes(' '+alias+' ')))||null;
}
