const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

class PDFService {
    /**
     * Generate Invoice PDF
     * @param {Object} invoiceData - Full invoice request data
     * @param {Object} responseData - FBR response data
     * @param {Object} res - Express response object to stream to
     */
    async generateInvoicePDF(invoiceData, responseData, res) {
        try {
            const doc = new PDFDocument({ margin: 50 });

            // Set response headers for PDF download
            const filename = `Invoice_${invoiceData.invoiceNumber || 'Draft'}.pdf`;
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

            // Pipe PDF to response
            doc.pipe(res);

            // 1. Generate QR Code
            const qrCodeData = responseData?.fbr_invoice_number || invoiceData.invoiceNumber || 'N/A';
            const qrCodeBuffer = await QRCode.toBuffer(qrCodeData, {
                errorCorrectionLevel: 'M',
                type: 'png',
                margin: 1,
                width: 72 // 1 inch at 72 DPI
            });

            // 1. Header
            await this.generateHeader(doc, invoiceData);

            // 2. Client Info
            this.generateClientInfo(doc, invoiceData, responseData);

            // 3. Items Table
            const finalY = this.generateInvoiceTable(doc, invoiceData);

            // 4. Footer & QR Code
            this.generateFooter(doc, qrCodeBuffer, finalY);

            doc.end();

        } catch (error) {
            console.error('Error generating PDF:', error);
            res.status(500).send('Error generating PDF');
        }
    }

    async generateHeader(doc, invoiceData) {
        const logoPath = path.join(__dirname, '..', 'assets', 'fbr_logo.png');

        if (fs.existsSync(logoPath)) {
            doc.image(logoPath, 50, 40, { width: 80 });
        } else {
            // Draw FBR Logo Fallback
            this.drawFBRLogo(doc, 50, 40);
        }

        const sellerName = invoiceData.sellerBusinessName || invoiceData.seller?.businessName || 'Seller Name';
        const sellerNTN = invoiceData.sellerntnCnic || invoiceData.seller?.ntnCnic || 'N/A';
        const sellerAddress = invoiceData.selleraddress || invoiceData.seller?.address || 'Seller Address';

        doc
            .fillColor('#444444')
            .fontSize(20)
            .text('TAX INVOICE', 200, 45, { align: 'right' })
            .fontSize(10)
            .text(sellerName, 200, 65, { align: 'right' })
            .text(`NTN: ${sellerNTN}`, 200, 78, { align: 'right' })
            .text(sellerAddress, 200, 91, { align: 'right', width: 340 })
            .moveDown();
    }

    drawFBRLogo(doc, x, y) {
        // Simple representation of FBR Digital Invoicing Logo
        // 1. Arch and Sun
        doc.save();
        doc.translate(x, y);

        // Green Arch
        doc.lineWidth(2).strokeColor('#008000').moveTo(0, 15).quadraticCurveTo(20, -10, 40, 15).stroke();

        // Yellow Sun
        doc.circle(20, 0, 4).fillAndStroke('#FFD700', '#FFD700');

        // FBR Text
        doc.fillColor('#000000').font('Helvetica-Bold').fontSize(14).text('FBR', 5, 5);

        // Blue Box
        doc.rect(-5, 25, 55, 30).fill('#003399');

        // DIGITAL Text
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10).text('DIGITAL', -2, 28);

        // INVOICING SYSTEM Text
        doc.fontSize(4).text('INVOICING SYSTEM', -2, 42);

        doc.restore();
    }

    generateClientInfo(doc, invoiceData, responseData) {
        doc
            .fillColor('#444444')
            .fontSize(16)
            .text('Invoice To', 50, 135);

        this.generateHr(doc, 155);

        const customerInformationTop = 165;
        const buyerName = invoiceData.buyerbusinessName || invoiceData.buyer?.businessName || 'Buyer Name';
        const buyerNTN = invoiceData.buyerntnCnic || invoiceData.buyer?.ntnCnic || 'N/A';
        const buyerAddress = invoiceData.buyeraddress || invoiceData.buyer?.address || '';

        doc
            .fontSize(10)
            .text('Invoice Number:', 50, customerInformationTop)
            .font('Helvetica-Bold')
            .text(invoiceData.invoiceNumber || 'N/A', 150, customerInformationTop)
            .font('Helvetica')
            .text('Invoice Date:', 50, customerInformationTop + 13)
            .text(invoiceData.invoiceDate || 'N/A', 150, customerInformationTop + 13)
            .text('FBR Invoice #:', 50, customerInformationTop + 26)
            .text(responseData?.fbrInvoiceNumber || responseData?.fbr_invoice_number || 'Not Generated', 150, customerInformationTop + 26)

            .font('Helvetica-Bold')
            .text(buyerName, 380, customerInformationTop)
            .font('Helvetica')
            .text(`NTN: ${buyerNTN}`, 380, customerInformationTop + 13)
            .text(buyerAddress, 380, customerInformationTop + 26, { width: 170 })
            .moveDown();

        this.generateHr(doc, 215);
    }

    generateInvoiceTable(doc, invoiceData) {
        let i;
        const invoiceTableTop = 240;
        const items = invoiceData.items || [];

        doc.font('Helvetica-Bold');
        this.generateTableRow(
            doc,
            invoiceTableTop,
            "Item",
            "Description",
            "HS Code",
            "Qty",
            "Rate",
            "Amount"
        );
        this.generateHr(doc, invoiceTableTop + 15);
        doc.font('Helvetica');

        let position = 0;
        let totalAmount = 0;
        let totalTax = 0;

        for (i = 0; i < items.length; i++) {
            const item = items[i];
            position = invoiceTableTop + (i + 1) * 25;

            // In request_payload, totalValue is the amount. Rate needs to be calculated or taken from taxRate if that's what user meant
            const itemAmount = parseFloat(item.totalValue || item.amount || 0);
            const itemQty = parseFloat(item.quantity || 1);
            const itemRate = item.rate ? parseFloat(item.rate) : (itemAmount / itemQty);
            const itemTax = parseFloat(item.salesTax || item.taxAmount || 0);

            this.generateTableRow(
                doc,
                position,
                i + 1,
                (item.productDescription || '').substring(0, 30),
                item.hsCode || '',
                itemQty.toFixed(2),
                itemRate.toFixed(2),
                itemAmount.toFixed(2)
            );

            this.generateHr(doc, position + 18);

            totalAmount += itemAmount;
            totalTax += itemTax;
        }

        const subtotalPosition = invoiceTableTop + (i + 1) * 25;
        this.generateTableRow(
            doc,
            subtotalPosition,
            "",
            "",
            "Subtotal",
            "",
            "",
            totalAmount.toFixed(2)
        );

        const taxPosition = subtotalPosition + 15;
        this.generateTableRow(
            doc,
            taxPosition,
            "",
            "",
            "Tax",
            "",
            "",
            totalTax.toFixed(2)
        );

        const finalPosition = taxPosition + 20;
        doc.font('Helvetica-Bold');
        this.generateTableRow(
            doc,
            finalPosition,
            "",
            "",
            "Total",
            "",
            "",
            (totalAmount + totalTax).toFixed(2)
        );
        doc.font('Helvetica');

        return finalPosition + 25;
    }

    generateFooter(doc, qrCodeBuffer, y) {
        // QR Code placement (Right after table)
        if (qrCodeBuffer) {
            const qrY = Math.min(y + 10, 700); // Ensure it doesn't go off page if table is long
            doc.image(qrCodeBuffer, 480, qrY, { width: 72, height: 72 }); // 1x1 inch
            doc.fontSize(8).text('Scan to verify', 480, qrY + 75, { align: 'center', width: 72 });
        }
    }

    generateTableRow(doc, y, item, description, unitCost, quantity, lineTotal, tax) {
        doc
            .fontSize(10)
            .text(item, 50, y)
            .text(description, 100, y)
            .text(unitCost, 280, y, { width: 90, align: 'right' })
            .text(quantity, 370, y, { width: 90, align: 'right' })
            .text(lineTotal, 400, y, { width: 90, align: 'right' })
            .text(tax, 0, y, { align: 'right' });
    }

    generateHr(doc, y) {
        doc
            .strokeColor("#aaaaaa")
            .lineWidth(1)
            .moveTo(50, y)
            .lineTo(550, y)
            .stroke();
    }
}

module.exports = new PDFService();
