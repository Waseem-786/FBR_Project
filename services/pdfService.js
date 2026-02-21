const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

class PDFService {
    /**
     * Generate Invoice PDF
     * @param {Object} invoiceData - Full invoice request data
     * @param {Object} responseData - FBR response data
     * @param {Object} res - Express response object to stream to
     */
    generateInvoicePDF(invoiceData, responseData, res) {
        try {
            const doc = new PDFDocument({ margin: 50 });

            // Set response headers for PDF download
            const filename = `Invoice_${invoiceData.invoiceNumber || 'Draft'}.pdf`;
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

            // Pipe PDF to response
            doc.pipe(res);

            // 1. Header
            this.generateHeader(doc, invoiceData);

            // 2. Client Info
            this.generateClientInfo(doc, invoiceData, responseData);

            // 3. Items Table
            this.generateInvoiceTable(doc, invoiceData);

            // 4. Footer
            this.generateFooter(doc);

            doc.end();

        } catch (error) {
            console.error('Error generating PDF:', error);
            res.status(500).send('Error generating PDF');
        }
    }

    generateHeader(doc, invoiceData) {
        doc
            .fillColor('#444444')
            .fontSize(20)
            .text('TAX INVOICE', 50, 57)
            .fontSize(10)
            .text(invoiceData.seller?.businessName || 'Seller Name', 200, 50, { align: 'right' })
            .text(`NTN: ${invoiceData.seller?.ntnCnic || 'N/A'}`, 200, 65, { align: 'right' })
            .text(invoiceData.seller?.address || 'Seller Address', 200, 80, { align: 'right' })
            .moveDown();
    }

    generateClientInfo(doc, invoiceData, responseData) {
        doc
            .fillColor('#444444')
            .fontSize(20)
            .text('Invoice To', 50, 160);

        this.generateHr(doc, 185);

        const customerInformationTop = 200;

        doc
            .fontSize(10)
            .text('Invoice Number:', 50, customerInformationTop)
            .font('Helvetica-Bold')
            .text(invoiceData.invoiceNumber, 150, customerInformationTop)
            .font('Helvetica')
            .text('Invoice Date:', 50, customerInformationTop + 15)
            .text(invoiceData.invoiceDate, 150, customerInformationTop + 15)
            .text('FBR Invoice #:', 50, customerInformationTop + 30)
            .text(responseData?.fbr_invoice_number || 'Not Generated', 150, customerInformationTop + 30)

            .font('Helvetica-Bold')
            .text(invoiceData.buyer?.businessName || 'Buyer Name', 300, customerInformationTop)
            .font('Helvetica')
            .text(`NTN: ${invoiceData.buyer?.ntnCnic || 'N/A'}`, 300, customerInformationTop + 15)
            .text(invoiceData.buyer?.address || '', 300, customerInformationTop + 30)
            .moveDown();

        this.generateHr(doc, 252);
    }

    generateInvoiceTable(doc, invoiceData) {
        let i;
        const invoiceTableTop = 330;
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
        this.generateHr(doc, invoiceTableTop + 20);
        doc.font('Helvetica');

        let position = 0;
        let totalAmount = 0;
        let totalTax = 0;

        for (i = 0; i < items.length; i++) {
            const item = items[i];
            position = invoiceTableTop + (i + 1) * 30;
            this.generateTableRow(
                doc,
                position,
                i + 1,
                item.productDescription.substring(0, 30),
                item.hsCode,
                item.quantity,
                parseFloat(item.rate).toFixed(2),
                parseFloat(item.amount).toFixed(2)
            );

            this.generateHr(doc, position + 20);

            totalAmount += parseFloat(item.amount || 0);
            totalTax += parseFloat(item.taxAmount || 0);
        }

        const subtotalPosition = invoiceTableTop + (i + 1) * 30;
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

        const taxPosition = subtotalPosition + 20;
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

        const finalPosition = taxPosition + 25;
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
    }

    generateFooter(doc) {
        doc
            .fontSize(10)
            .text(
                'Payment is due within 15 days. Thank you for your business.',
                50,
                780,
                { align: 'center', width: 500 }
            );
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
