// Province mapping from SAP codes to FBR province names
const provinceMapping = {
  '01': 'PUNJAB',
  '02': 'SINDH',
  '03': 'KHYBER PAKHTUNKHWA',
  '04': 'BALOCHISTAN',
  '05': 'CAPITAL TERRITORY',
  '06': 'GILGIT BALTISTAN',
  '07': 'AZAD KASHMIR'
};

// Load predefined companies from environment variables
function loadPredefinedCompanies() {
  const companies = {};
  let index = 1;
  
  while (process.env[`COMPANY_${index}`]) {
    const config = process.env[`COMPANY_${index}`].split('|');
    if (config.length === 5) {
      const [bukrs, name, ntn, province, address] = config;
      companies[bukrs] = {
        bukrs,
        sellerBusinessName: name,
        sellerNTNCNIC: ntn,
        sellerProvince: province,
        sellerAddress: address
      };
    }
    index++;
  }
  
  return companies;
}

// Invoice type mapping
const invoiceTypeMapping = {
  // Sale Invoices
  'ZBNS': 'Sale Invoice',
  'ZBUL': 'Sale Invoice',
  'ZBWL': 'Sale Invoice',
  'ZBWS': 'Sale Invoice',
  'ZCCR': 'Sale Invoice',
  'ZEMS': 'Sale Invoice',
  'ZHAQ': 'Sale Invoice',
  'ZHDS': 'Sale Invoice',
  'ZHDT': 'Sale Invoice',
  'ZHEP': 'Sale Invoice',
  'ZHNS': 'Sale Invoice',
  'ZHSM': 'Sale Invoice',
  'ZHSR': 'Sale Invoice',
  'ZTWH': 'Sale Invoice',
  'ZBDS': 'Sale Invoice',
  'ZBMS': 'Sale Invoice',
  'ZBMT': 'Sale Invoice',
  'ZBRM': 'Sale Invoice',
  'ZBSM': 'Sale Invoice',
  'ZBSR': 'Sale Invoice',
  'ZBFN': 'Sale Invoice',
  'ZBSB': 'Sale Invoice',
  'ZBUN': 'Sale Invoice',
  'ZCRM': 'Sale Invoice',
  'ZFBN': 'Sale Invoice',
  'ZNAQ': 'Sale Invoice',
  'ZNDS': 'Sale Invoice',
  'ZNDT': 'Sale Invoice',
  'ZNEP': 'Sale Invoice',
  'ZNMS': 'Sale Invoice',
  'ZNMT': 'Sale Invoice',
  'ZNNS': 'Sale Invoice',
  'ZNNT': 'Sale Invoice',
  'ZNSM': 'Sale Invoice',
  'ZNSR': 'Sale Invoice',
  'ZPDN': 'Sale Invoice',
  'ZTWF': 'Sale Invoice',
  
  // Credit Notes (Type 4)
  'ZHCQ': '4',
  'ZHCR': '4',
  'ZHSA': '4',
  'ZNCD': '4',
  'ZBRE': '4',
  'ZBRS': '4',
  'ZNRE': '4',
  'ZNRS': '4',
  'ZCBL': '4',
  'ZCHD': '4',
  'ZCBS': '4',
  'ZSHR': '4',
  'ZCNT': '4',
  
  // Debit Notes
  'ZCCM': 'Debit Note',
  'ZBCC': 'Debit Note',
  'ZNCC': 'Debit Note'
};

// UOM mapping
const uomMapping = {
  'EA': 'Pieces',
  'PC': 'Pieces',
  'CS': 'Carton',
  'KG': 'KG',
  'L': 'Liter',
  'OZ': 'Liter',
  'MND': 'KG'
};

module.exports = {
  provinceMapping,
  loadPredefinedCompanies,
  invoiceTypeMapping,
  uomMapping
};
