/* ==========================================================
   CrimeWatch data layer
   ----------------------------------------------------------
   DEMO: every count below is SAMPLE DATA, generated from a fixed
   seed so the explorer has realistic-looking shapes to work with.
   They are NOT official SAPS figures and must not be quoted.

   The structure mirrors the SAPS annual crime statistics release
   (financial years April–March, 9 provinces, crime categories as
   grouped by SAPS). Going live means replacing `buildSample()`
   with a loader for the official SAPS tables (saps.gov.za/services/crimestats.php).
   ========================================================== */
(function () {
  const SAMPLE = true;

  const PROVINCES = [
    { id: 'EC',  name: 'Eastern Cape' },
    { id: 'FS',  name: 'Free State' },
    { id: 'GP',  name: 'Gauteng' },
    { id: 'KZN', name: 'KwaZulu-Natal' },
    { id: 'LP',  name: 'Limpopo' },
    { id: 'MP',  name: 'Mpumalanga' },
    { id: 'NC',  name: 'Northern Cape' },
    { id: 'NW',  name: 'North West' },
    { id: 'WC',  name: 'Western Cape' },
  ];

  // Sample population base (millions), used only to turn sample counts into rates.
  const POP = { EC: 7.2, FS: 2.96, GP: 15.1, KZN: 12.4, LP: 6.6, MP: 5.1, NC: 1.36, NW: 3.8, WC: 7.4 };

  const CATEGORIES = [
    { id: 'contact', name: 'Contact crimes', types: [
      ['murder', 'Murder', 42], ['attempted-murder', 'Attempted murder', 40],
      ['sexual', 'Sexual offences', 85], ['assault-gbh', 'Assault with intent to inflict GBH', 255],
      ['common-assault', 'Common assault', 270], ['common-robbery', 'Common robbery', 70],
      ['robbery-agg', 'Robbery with aggravating circumstances', 230] ] },
    { id: 'contact-related', name: 'Contact-related crimes', types: [
      ['arson', 'Arson', 6], ['mdp', 'Malicious damage to property', 170] ] },
    { id: 'property', name: 'Property-related crimes', types: [
      ['burglary-res', 'Burglary at residential premises', 250], ['burglary-nonres', 'Burglary at non-residential premises', 85],
      ['theft-mv', 'Theft of motor vehicle', 55], ['theft-from-mv', 'Theft out of or from motor vehicle', 165],
      ['stock-theft', 'Stock theft', 40] ] },
    { id: 'other-serious', name: 'Other serious crimes', types: [
      ['other-theft', 'All theft not mentioned elsewhere', 470], ['commercial', 'Commercial crime', 140],
      ['shoplifting', 'Shoplifting', 95] ] },
    { id: 'police-action', name: 'Detected by police action', types: [
      ['firearms', 'Illegal possession of firearms and ammunition', 27], ['drugs', 'Drug-related crime', 200],
      ['dui', 'Driving under the influence', 75] ] },
  ];

  const PERIODS = [];
  for (let y = 2015; y <= 2024; y++) PERIODS.push(`${y}/${String(y + 1).slice(2)}`);

  const TYPES = [];
  CATEGORIES.forEach((c) => c.types.forEach(([id, name, base]) => TYPES.push({ id, name, base, category: c.id })));

  // Seeded RNG so the sample never changes between visits.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildSample() {
    const rnd = mulberry32(20261215);
    const counts = {}; // counts[typeId][provId][periodIndex]
    TYPES.forEach((t) => {
      const slope = (rnd() - 0.5) * 0.06;
      const lockdownHit = t.category === 'police-action' ? 0.7 : (t.id === 'murder' ? 0.92 : 0.8);
      counts[t.id] = {};
      PROVINCES.forEach((p) => {
        const mult = 0.55 + rnd() * 1.05;
        counts[t.id][p.id] = PERIODS.map((_, i) => {
          const pop = POP[p.id] * Math.pow(1.013, i - 7);
          let v = t.base * mult * pop * 10 * Math.pow(1 + slope, i);
          if (i === 5) v *= lockdownHit; // 2020/21 dip in the sample
          v *= 0.95 + rnd() * 0.1;
          return Math.round(v);
        });
      });
    });
    return counts;
  }

  const counts = buildSample();

  function population(provId, periodIdx) {
    if (provId === 'ZA') return PROVINCES.reduce((s, p) => s + population(p.id, periodIdx), 0);
    return POP[provId] * Math.pow(1.013, periodIdx - 7) * 1e6;
  }

  function count(typeId, provId, periodIdx) {
    if (provId === 'ZA') return PROVINCES.reduce((s, p) => s + counts[typeId][p.id][periodIdx], 0);
    return counts[typeId][provId][periodIdx];
  }

  function rate(typeId, provId, periodIdx) {
    return (count(typeId, provId, periodIdx) / population(provId, periodIdx)) * 1e5;
  }

  window.CW_DATA = { SAMPLE, PROVINCES, CATEGORIES, PERIODS, TYPES, count, rate, population };
})();
