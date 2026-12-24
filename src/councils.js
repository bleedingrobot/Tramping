// The regional council whose river gauges cover each area, for the areas whose gauges this site cannot read itself.
const NRC = ['Northland', 'https://www.nrc.govt.nz/'], WRC = ['Waikato', 'https://www.waikatoregion.govt.nz/'], BOP = ['Bay of Plenty', 'https://www.boprc.govt.nz/'], GDC = ['Gisborne', 'https://www.gdc.govt.nz/'],
  HB = ["Hawke's Bay", 'https://www.hbrc.govt.nz/'], HRC = ['Horizons', 'https://www.horizons.govt.nz/'], TRC = ['Taranaki', 'https://www.trc.govt.nz/'], GW = ['Greater Wellington', 'https://www.gw.govt.nz/'],
  MDC = ['Marlborough', 'https://www.marlborough.govt.nz/'], TDC = ['Tasman', 'https://www.tasman.govt.nz/'], WC = ['West Coast', 'https://www.wcrc.govt.nz/'], ECAN = ['Canterbury', 'https://www.ecan.govt.nz/'],
  ORC = ['Otago', 'https://www.orc.govt.nz/'], ES = ['Southland', 'https://www.es.govt.nz/'];
const COUNCILS = {
  tararua: [GW, HRC], aorangi: [GW], remutaka: [GW], ruahine: [HRC, HB], taranaki: [TRC], northland: [NRC], coromandel: [WRC, BOP], pureora: [WRC], raukumara: [GDC, BOP], 'te-urewera': [BOP, HB], kaweka: [HB, WRC], tongariro: [WRC, HRC], whanganui: [HRC],
  richmond: [MDC, TDC], kahurangi: [TDC, WC], 'nelson-lakes': [TDC, MDC], kaikoura: [MDC, ECAN], paparoa: [WC], 'lewis-pass': [ECAN, WC], 'arthurs-pass': [ECAN, WC], hokitika: [WC], canterbury: [ECAN], banks: [ECAN], aoraki: [ECAN], westland: [WC],
  ohau: [ECAN, ORC], aspiring: [ORC], otago: [ORC], catlins: [ORC, ES], fiordland: [ES], 'south-fiordland': [ES], southland: [ES], rakiura: [ES],
};
/** Links to the councils that measure an area's rivers, ready to go in a sentence. */
export const councilLinks = (region) => (COUNCILS[region] ?? []).map(([name, url]) => `<a href="${url}" target="_blank" rel="noopener">${name} council</a>`).join(' and ');
