const dataTransformer = require('./services/dataTransformer');

const testData = {
    invoiceNumber: "INV-TEST-001",
    invoiceType: "Sale Invoice", // Will be mapped, assuming "Sale Invoice" maps to itself or similar in mapInvoiceType logic, or we check the mapping.
    // Wait, the user input "invoiceType": "Sale Invoice" in their example. 
    // In dataTransformer, it uses `this.mapInvoiceType(invoiceType)`.
    // I need to check `config/company.js` to see what "Sale Invoice" maps to.
    // If the user passes "Sale Invoice", and mapInvoiceType expects a code like "F2", it might fail or default.
    // However, for this test, I'll assume the input maps correctly or I'll mock the mapper if needed.
    // Let's assume the user sends the raw data that *results* in "Sale Invoice".
    // Actually, the user example shows the *output* JSON. 
    // I need to construct an *input* object that results in that output.

    invoiceDate: "2025-07-15",
    sellerBusinessName: "Haidri Beverages Pvt Ltd",
    sellerntnCnic: "0656921", // Input might have dashes or not, user output has no dashes.
    sellerprovince: "CAPITAL TERRITORY",
    selleraddress: "CDA Industrial triangle, Kahuta Rd, Islamabad",

    buyerbusinessName: "BS Marketing Rawalakot",
    buyerntnCnic: "A349946-8", // key in input matches typical input
    buyerprovince: "PUNJAB",
    buyeraddress: "CHANDNI CHOWK, HAJEERA ROAD",
    buyerRegistrationType: "Registered",

    invoiceRefNo: "",

    items: [
        {
            hsCode: "2202.1010",
            productDescription: "7-UP - 1500 ML P(6)",
            rate: 18, // The transformer calculates this or takes it? 
            // determineSaleTypeAndRate returns rate.
            // I need to provider materialType and taxClassification to get the right rate.
            // User output says "saleType": "3rd Schedule Goods".
            // Logic: if (materialType === 'HAWA' || materialType === 'FERT') -> 3rd Schedule.
            materialType: "HAWA",

            uom: "Liter", // mapUOM will handle this.
            quantity: 260.000,
            totalValue: 160144.92, // This is valueSalesExcludingST in the transformer logic logic: const valueSalesExcludingST = parseFloat(item.totalValue);
            salesTax: 28826.09,
            fedPayable: 32028.98,
            retailPrice: 160144.92, // fixedNotifiedValueOrRetailPrice
            furtherTax: 0,
            extraTax: 0,
            salesTaxWithheld: 0,
            discount: 0
        }
    ]
};

// Mocking some config if necessary or just relying on the file.
// The file requires '../config/company', which might fail if I run this in isolation without that file.
// I will check if config/company exists. 
// It was imported in dataTransformer.js: const { provinceMapping, invoiceTypeMapping, uomMapping } = require('../config/company');

try {
    const result = dataTransformer.transformInvoiceData(testData);
    console.log(JSON.stringify(result, null, 4));
} catch (error) {
    console.error(error);
}
