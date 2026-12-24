// The regional council whose river gauges cover each area, for the areas whose gauges this site cannot read itself.
const NRC = ['Northland', 'https://www.nrc.govt.nz/riversandrain'], WRC = ['Waikato', 'https://waikatoregion.govt.nz/environmental-maps-and-data/?dt=Flow'], BOP = ['Bay of Plenty', 'https://www.boprc.govt.nz/living-in-the-bay/emergencies/flood-room/'], GDC = ['Gisborne', 'https://www.gdc.govt.nz/environment/maps-and-data'],
  HB = ["Hawke's Bay", 'https://hbrc.govt.nz/environment/environmental-data/telemetry'], HRC = ['Horizons', 'https://envirodata.horizons.govt.nz/'], TRC = ['Taranaki', 'https://www.trc.govt.nz/'], GW = ['Greater Wellington', 'https://www.gw.govt.nz/'],
  MDC = ['Marlborough', 'https://www.marlborough.govt.nz/environment/rivers-lakes-and-wetlands/flows-and-levels'], TDC = ['Tasman', 'https://tasman.govt.nz/my-region/environment/environmental-data/river-flow'], WC = ['West Coast', 'https://www.wcrc.govt.nz/'], ECAN = ['Canterbury', 'https://www.ecan.govt.nz/data/riverflow'],
  ORC = ['Otago', 'https://www.orc.govt.nz/environment/water-care/water-data'], ES = ['Southland', 'https://envdata.es.govt.nz'];
const COUNCILS = {
  tararua: [GW, HRC], aorangi: [GW], remutaka: [GW], ruahine: [HRC, HB], taranaki: [TRC], northland: [NRC], coromandel: [WRC, BOP], pureora: [WRC], raukumara: [GDC, BOP], 'te-urewera': [BOP, HB], kaweka: [HB, WRC], tongariro: [WRC, HRC], whanganui: [HRC],
  richmond: [MDC, TDC], kahurangi: [TDC, WC], 'nelson-lakes': [TDC, MDC], kaikoura: [MDC, ECAN], paparoa: [WC], 'lewis-pass': [ECAN, WC], 'arthurs-pass': [ECAN, WC], hokitika: [WC], canterbury: [ECAN], banks: [ECAN], aoraki: [ECAN], westland: [WC],
  ohau: [ECAN, ORC], aspiring: [ORC], otago: [ORC], catlins: [ORC, ES], fiordland: [ES], 'south-fiordland': [ES], southland: [ES], rakiura: [ES],
};
/** Links to the councils that measure an area's rivers, ready to go in a sentence. */
export const councilLinks = (region) => (COUNCILS[region] ?? []).map(([name, url]) => `<a href="${url}" target="_blank" rel="noopener">${name} council</a>`).join(' and ');
