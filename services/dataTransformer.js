const { provinceMapping, invoiceTypeMapping, uomMapping } = require('../config/company');

/**
 * Transform invoice data from user input to FBR API format
 */
class DataTransformer {

    /**
     * Format date to YYYY-MM-DD
     */
    formatDate(dateString) {
        const date = new Date(dateString);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    /**
     * Clean NTN/CNIC by removing dashes
     */
    cleanNTNCNIC(value) {
        if (!value) return '';
        return value.replace(/-/g, '');
    }

    /**
     * Determine buyer registration type based on NTN/CNIC
     */
    determineBuyerRegistrationType(ntnCnic) {
        const cleaned = this.cleanNTNCNIC(ntnCnic);
        const len = cleaned.length;

        // If 7 or 9 digits, it's NTN (Registered)
        if (len === 7 || len === 9) {
            return 'Registered';
        }
        // If 13 digits, it's CNIC (Unregistered)
        return 'Unregistered';
    }

    /**
     * Process buyer NTN/CNIC
     */
    processBuyerNTNCNIC(ntnCnic) {
        const cleaned = this.cleanNTNCNIC(ntnCnic);
        const len = cleaned.length;

        // If NTN with 9 digits, take first 7
        if (len === 9) {
            return cleaned.substring(0, 7);
        }

        // For unregistered (CNIC), keep full 13 digits or empty
        return cleaned;
    }

    /**
     * Calculate quantity in liters if UoM is Liter
     */
    calculateQuantityInLiters(quantity, volumePerUnit) {
        if (!volumePerUnit) return quantity;
        const ccFactor = volumePerUnit; // Volume in cc
        const cc = ccFactor * quantity;
        const quantityInLiters = cc * 6; // As per ABAP logic
        return quantityInLiters;
    }

    /**
     * Map invoice type from FKART
     */
    mapInvoiceType(fkart) {
        return invoiceTypeMapping[fkart] || fkart || 'Sale Invoice';
    }

    /**
     * Map UOM
     */
    mapUOM(vrkme, gewei) {
        // Priority: check gewei first
        if (gewei === 'OZ') return 'Liter';
        if (gewei === 'MND' || gewei === 'KG') return 'KG';

        // List of valid FBR UOM values that should be preserved as-is
        const validFBRUOMs = [
            'Liter', 'KG', 'Pieces', 'Square Metre', 'Cubic Metre', 'Meter',
            'Gram', 'Kilogram', 'Ton', 'Box', 'Carton', 'Dozen', 'Pack',
            'Packet', 'Set', 'Unit', 'Bottle', 'Can', 'Bag', 'Each'
        ];

        // If the input is already a valid FBR UOM, preserve it
        if (validFBRUOMs.includes(vrkme)) {
            return vrkme;
        }

        // Otherwise, try to map it using the mapping table
        return uomMapping[vrkme] || 'Pieces';
    }

    /**
     * Calculate sales tax
     */
    calculateSalesTax(valueSalesExcludingST, taxRate = 18) {
        return (valueSalesExcludingST * taxRate) / 100;
    }

    /**
     * Handle duplicate product descriptions by adding stars
     */
    handleDuplicateDescriptions(items) {
        const descriptionCounter = {};

        return items.map(item => {
            const desc = item.productDescription;

            if (descriptionCounter[desc]) {
                descriptionCounter[desc]++;
                const stars = '*'.repeat(descriptionCounter[desc]);
                return {
                    ...item,
                    productDescription: `${desc}${stars}`
                };
            } else {
                descriptionCounter[desc] = 1;
                return item;
            }
        });
    }

    /**
     * Transform complete invoice data to FBR format
     */
    transformInvoiceData(invoiceData) {
        let {
            invoiceNumber,
            invoiceType,
            invoiceDate,
            seller,
            buyer,
            items,
            referenceInvoiceNo,
            invoiceRefNo // Handle new field name
        } = invoiceData;

        // Support flattened structure (reconstruct objects if missing)
        if (!seller) {
            seller = {
                businessName: invoiceData.sellerBusinessName,
                ntnCnic: invoiceData.sellerntnCnic,
                province: invoiceData.sellerprovince,
                address: invoiceData.selleraddress
            };
        }

        if (!buyer) {
            buyer = {
                businessName: invoiceData.buyerbusinessName,
                ntnCnic: invoiceData.buyerntnCnic,
                province: invoiceData.buyerprovince,
                address: invoiceData.buyeraddress,
                registrationType: invoiceData.buyerRegistrationType
            };
        }

        // Use invoiceRefNo if referenceInvoiceNo is missing
        if (!referenceInvoiceNo && invoiceRefNo) {
            referenceInvoiceNo = invoiceRefNo;
        }

        // Map invoice type
        const mappedInvoiceType = this.mapInvoiceType(invoiceType);

        // Skip if credit note type 4
        if (mappedInvoiceType === '4') {
            throw new Error('Credit note invoices (Type 4) are not processed');
        }

        // Process buyer NTN/CNIC
        const buyerNTNCNIC = this.processBuyerNTNCNIC(buyer.ntnCnic);
        const buyerRegistrationType = this.determineBuyerRegistrationType(buyer.ntnCnic);

        // Format date
        const formattedDate = this.formatDate(invoiceDate);

        // Process items
        const processedItems = items.map(item => {
            const uom = this.mapUOM(item.uom, item.weightUnit);
            let quantity = parseFloat(item.quantity);

            // Calculate quantity in liters if applicable
            if (uom === 'Liter' && item.volumePerUnit) {
                quantity = this.calculateQuantityInLiters(quantity, item.volumePerUnit);
            }

            // Direct pass-through of sale type, rate and SRO info from frontend
            const saleType = item.saleTypeDescription || '';
            const rate = item.taxRate ? (item.taxRate + '%') : '';
            const sroScheduleNo = item.sroScheduleNo || '';
            const sroItemSerialNo = item.sroItemSerialNo || '';

            // Calculate sales tax
            const valueSalesExcludingST = parseFloat(item.totalValue);
            let salesTaxApplicable = parseFloat(item.salesTax || 0);

            // Manual tax calculation if tax classification is present
            if (item.taxClassification && item.taxClassification !== '0') {
                const taxRateNum = parseFloat(item.taxRate) || 18;
                const manualTax = this.calculateSalesTax(valueSalesExcludingST, taxRateNum);
                const diff = manualTax - salesTaxApplicable;

                // If difference is within ±1, use manual calculation
                if (diff >= -1 && diff <= 1) {
                    salesTaxApplicable = manualTax;
                }
            }

            const fedPayable = parseFloat(item.fedPayable || 0);
            const furtherTax = parseFloat(item.furtherTax || 0);
            let extraTax;
            console.log(invoiceData.scenarioId);
            if (invoiceData.scenarioId === "SN028") {
                extraTax = item.extraTax === null ? null : parseFloat(item.extraTax);
                extraTax = "";
            } else {
                extraTax = parseFloat(item.extraTax || 0);
            }
            const salesTaxWithheldAtSource = parseFloat(item.salesTaxWithheld || 0);

            // Calculate total values (Sum of ValueExcl + Taxes)
            const totalValues = valueSalesExcludingST + salesTaxApplicable + fedPayable + furtherTax + extraTax;

            // Ordered strictly as per user requirement
            return {
                hsCode: item.hsCode || '',
                productDescription: item.productDescription,
                rate: rate,
                uoM: uom,
                quantity: quantity,
                totalValues: totalValues,
                valueSalesExcludingST: valueSalesExcludingST,
                salesTaxApplicable: salesTaxApplicable,
                fixedNotifiedValueOrRetailPrice: parseFloat(item.retailPrice || valueSalesExcludingST),
                salesTaxWithheldAtSource: salesTaxWithheldAtSource,
                extraTax: extraTax,
                furtherTax: furtherTax,
                sroScheduleNo: sroScheduleNo,
                fedPayable: fedPayable,
                discount: parseFloat(item.discount || 0),
                saleType: saleType,
                sroItemSerialNo: sroItemSerialNo
            };
        });

        // Handle duplicate product descriptions
        const itemsWithUniqueDescriptions = this.handleDuplicateDescriptions(processedItems);

        // Use scenarioId directly from frontend
        const scenarioId = invoiceData.scenarioId || 'SN001';

        // Build FBR payload - Ordered strictly as per user requirement
        const payload = {
            invoiceType: mappedInvoiceType,
            invoiceDate: formattedDate,
            sellerNTNCNIC: this.cleanNTNCNIC(seller.ntnCnic),
            sellerBusinessName: seller.businessName,
            sellerAddress: seller.address,
            sellerProvince: seller.province,
            buyerNTNCNIC: buyerNTNCNIC,
            buyerBusinessName: buyer.businessName,
            invoiceRefNo: referenceInvoiceNo || '',
            buyerProvince: buyer.province,
            buyerAddress: buyer.address,
            buyerRegistrationType: buyerRegistrationType,
            scenarioId: scenarioId,
            items: itemsWithUniqueDescriptions
        };

        return payload;
    }
}

module.exports = new DataTransformer();
