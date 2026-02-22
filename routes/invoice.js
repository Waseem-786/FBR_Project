const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const fbrService = require('../services/fbrService');
const databaseService = require('../services/databaseService');

/**
 * Validation middleware for invoice generation
 */
const validateInvoice = [
    // body('invoiceNumber').notEmpty().withMessage('Invoice number is required'), // Optional now
    body('invoiceType').notEmpty().withMessage('Invoice type is required'),
    body('invoiceDate').isISO8601().withMessage('Invalid date format'),
    body('sellerBusinessName').notEmpty().withMessage('Seller business name is required'),
    body('sellerntnCnic').notEmpty().withMessage('Seller NTN/CNIC is required'),
    body('sellerprovince').notEmpty().withMessage('Seller province is required'),
    body('selleraddress').notEmpty().withMessage('Seller address is required'),
    body('buyerbusinessName').notEmpty().withMessage('Buyer business name is required'),
    body('buyerprovince').notEmpty().withMessage('Buyer province is required'),
    body('buyeraddress').notEmpty().withMessage('Buyer address is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
    body('items.*.productDescription').notEmpty().withMessage('Product description is required'),
    body('items.*.quantity').isNumeric().withMessage('Quantity must be a number'),
    body('items.*.totalValue').isNumeric().withMessage('Total value must be a number')
];

/**
 * POST /api/invoice/generate
 * Generate FBR invoice
 */
router.post('/generate', validateInvoice, async (req, res) => {
    let requestId = null;

    try {
        // Validate request
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const invoiceData = req.body;

        // Auto-generate invoice number if missing
        if (!invoiceData.invoiceNumber) {
            invoiceData.invoiceNumber = 'INV-' + Date.now();
        }
        const customToken = req.body.customToken; // Optional custom bearer token

        // Save request to database
        try {
            const savedRequest = databaseService.saveRequest(invoiceData);
            requestId = savedRequest.id;
            console.log('Request saved to database with ID:', requestId);
        } catch (dbError) {
            console.error('Failed to save request to database:', dbError);
            // Continue with invoice generation even if database save fails
        }

        // Generate invoice
        const result = await fbrService.generateInvoice(invoiceData, customToken);

        // Save response to database
        if (requestId) {
            try {
                databaseService.saveResponse(requestId, {
                    fbrInvoiceNumber: result.fbrInvoiceNumber,
                    statusCode: result.statusCode,
                    error: result.error,
                    validationErrors: result.validationErrors,
                    rawResponse: result,
                    sentPayload: result.sentPayload
                });
                console.log('Response saved to database for request ID:', requestId);
            } catch (dbError) {
                console.error('Failed to save response to database:', dbError);
            }
        }

        // Return response
        if (result.fbrInvoiceNumber) {
            return res.status(200).json({
                success: true,
                message: 'Invoice generated successfully',
                data: {
                    fbrInvoiceNumber: result.fbrInvoiceNumber,
                    statusCode: result.statusCode,
                    retried: result.retried || false,
                    requestId: requestId // Return request ID for tracking
                }
            });
        } else {
            return res.status(400).json({
                success: false,
                message: 'Failed to generate invoice',
                error: result.error,
                validationErrors: result.validationErrors,
                statusCode: result.statusCode,
                requestId: requestId
            });
        }

    } catch (error) {
        console.error('Error generating invoice:', error);

        // Save error response to database if we have a requestId
        if (requestId) {
            try {
                databaseService.saveResponse(requestId, {
                    statusCode: 500,
                    error: error.message,
                    rawResponse: { error: error.message },
                    sentPayload: null
                });
            } catch (dbError) {
                console.error('Failed to save error response to database:', dbError);
            }
        }

        // Check if it's a known business error
        if (error.message.includes('already been generated')) {
            return res.status(409).json({
                success: false,
                message: error.message,
                requestId: requestId
            });
        }

        if (error.message.includes('Credit note invoices')) {
            return res.status(400).json({
                success: false,
                message: error.message,
                requestId: requestId
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            requestId: requestId
        });
    }
});

/**
 * GET /api/invoice/check/:vbeln
 * Check if invoice exists
 */
router.get('/check/:vbeln', async (req, res) => {
    try {
        const { vbeln } = req.params;
        const exists = await fbrService.checkInvoiceExists(vbeln);

        return res.status(200).json({
            success: true,
            exists: exists
        });

    } catch (error) {
        console.error('Error checking invoice:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * GET /api/invoice/log/:vbeln
 * Get invoice log
 */
router.get('/log/:vbeln', async (req, res) => {
    try {
        const { vbeln } = req.params;
        const log = await fbrService.getInvoiceLog(vbeln);

        if (log) {
            return res.status(200).json({
                success: true,
                data: log
            });
        } else {
            return res.status(404).json({
                success: false,
                message: 'Invoice log not found'
            });
        }

    } catch (error) {
        console.error('Error retrieving invoice log:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * GET /api/invoice/logs
 * Get all invoice logs
 */
router.get('/logs', async (req, res) => {
    try {
        const logger = require('../services/logger');
        const logs = await logger.getAllLogs();

        return res.status(200).json({
            success: true,
            data: logs
        });

    } catch (error) {
        console.error('Error retrieving logs:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * GET /api/invoice/history
 * Get all invoice requests with pagination and filters
 */
router.get('/history', async (req, res) => {
    try {
        const {
            limit = 50,
            offset = 0,
            invoiceNumber,
            dateFrom,
            dateTo,
            buyerName
        } = req.query;

        const filters = {
            limit: parseInt(limit),
            offset: parseInt(offset),
            invoiceNumber,
            dateFrom,
            dateTo,
            buyerName
        };

        const result = databaseService.getAllRequests(filters);

        return res.status(200).json({
            success: true,
            ...result
        });

    } catch (error) {
        console.error('Error retrieving request history:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * GET /api/invoice/request/:id
 * Get specific request with all responses
 */
router.get('/request/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const requestData = databaseService.getRequestWithResponses(parseInt(id));

        if (!requestData) {
            return res.status(404).json({
                success: false,
                message: 'Request not found'
            });
        }

        return res.status(200).json({
            success: true,
            data: requestData
        });

    } catch (error) {
        console.error('Error retrieving request details:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * GET /api/invoice/search
 * Search requests by invoice number
 */
router.get('/search', async (req, res) => {
    try {
        const { invoiceNumber } = req.query;

        if (!invoiceNumber) {
            return res.status(400).json({
                success: false,
                message: 'Invoice number is required'
            });
        }

        const results = databaseService.searchByInvoiceNumber(invoiceNumber);

        return res.status(200).json({
            success: true,
            data: results
        });

    } catch (error) {
        console.error('Error searching requests:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * GET /api/invoice/stats
 * Get database statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const stats = databaseService.getStatistics();

        return res.status(200).json({
            success: true,
            data: stats
        });

    } catch (error) {
        console.error('Error retrieving statistics:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * GET /api/invoice/uom/:hsCode
 * Get valid UOM options for a given HS Code from FBR API
 */
router.get('/uom/:hsCode', async (req, res) => {
    try {
        const { hsCode } = req.params;

        if (!hsCode) {
            return res.status(400).json({
                success: false,
                message: 'HS Code is required'
            });
        }

        // Call FBR HS_UOM API with annexure_id hardcoded to 3
        const axios = require('axios');
        const fbrApiUrl = `https://gw.fbr.gov.pk/pdi/v2/HS_UOM?hs_code=${hsCode}&annexure_id=3`;

        console.log(`Fetching UOM from: ${fbrApiUrl}`);

        const response = await axios.get(fbrApiUrl, {
            timeout: 10000, // 10 seconds timeout
            headers: {
                'Authorization': `Bearer ${process.env.FBR_BEARER_TOKEN}`
            }
        });

        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        console.error('Error fetching UOM from FBR:', error);

        // If FBR API fails, return empty array
        return res.status(200).json({
            success: true,
            data: [],
            message: 'Could not fetch UOM options from FBR'
        });
    }
});

/**
 * GET /api/invoice/document-types
 * Get valid document/invoice types from FBR API
 */
router.get('/document-types', async (req, res) => {
    try {
        // Call FBR Document Type API
        const axios = require('axios');
        const fbrApiUrl = 'https://gw.fbr.gov.pk/pdi/v1/doctypecode';

        const response = await axios.get(fbrApiUrl, {
            timeout: 10000 // 10 seconds timeout
        });

        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        console.error('Error fetching document types from FBR:', error);

        // If FBR API fails, return empty array
        return res.status(200).json({
            success: true,
            data: [],
            message: 'Could not fetch document types from FBR'
        });
    }
});

/**
 * GET /api/invoice/provinces
 * Get valid province codes from FBR API
 */
router.get('/provinces', async (req, res) => {
    try {
        // Call FBR Province API
        const axios = require('axios');
        const fbrApiUrl = 'https://gw.fbr.gov.pk/pdi/v1/provinces';

        const response = await axios.get(fbrApiUrl, {
            timeout: 10000 // 10 seconds timeout
        });

        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        console.error('Error fetching provinces from FBR:', error);

        // If FBR API fails, return empty array
        return res.status(200).json({
            success: true,
            data: [],
            message: 'Could not fetch provinces from FBR'
        });
    }
});

/**
 * GET /api/invoice/transaction-types
 * Get valid transaction types from FBR API
 */
router.get('/transaction-types', async (req, res) => {
    try {
        // Call FBR Transaction Type API
        const axios = require('axios');
        const fbrApiUrl = 'https://gw.fbr.gov.pk/pdi/v1/transtypecode';

        const response = await axios.get(fbrApiUrl, {
            timeout: 10000, // 10 seconds timeout
            headers: {
                'Authorization': `Bearer ${process.env.FBR_BEARER_TOKEN}`
            }
        });

        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        console.error('Error fetching transaction types from FBR:', error);

        // If FBR API fails, return empty array
        return res.status(200).json({
            success: true,
            data: [],
            message: 'Could not fetch transaction types from FBR'
        });
    }
});

/**
 * GET /api/invoice/tax-rates/:transTypeId
 * Get valid tax rates for a given transaction type from FBR API
 */
router.get('/tax-rates/:transTypeId', async (req, res) => {
    try {
        const { transTypeId } = req.params;

        if (!transTypeId) {
            return res.status(400).json({
                success: false,
                message: 'Transaction Type ID is required'
            });
        }

        // Get current date in DD-MMM-YYYY format
        const today = new Date();
        const day = today.getDate();
        const month = today.toLocaleString('en-US', { month: 'short' });
        const year = today.getFullYear();
        const dateStr = `${day}-${month}${year}`;

        // Call FBR Rate API with hardcoded originationSupplier=1
        const axios = require('axios');
        const fbrApiUrl = `https://gw.fbr.gov.pk/pdi/v2/SaleTypeToRate?date=${dateStr}&transTypeId=${transTypeId}&originationSupplier=1`;

        console.log(`Fetching tax rates from: ${fbrApiUrl}`);

        const response = await axios.get(fbrApiUrl, {
            timeout: 10000, // 10 seconds timeout
            headers: {
                'Authorization': `Bearer ${process.env.FBR_BEARER_TOKEN}`
            }
        });

        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        console.error('Error fetching tax rates from FBR:', error);

        // If FBR API fails, return empty array
        return res.status(200).json({
            success: true,
            data: [],
            message: 'Could not fetch tax rates from FBR'
        });
    }
});

/**
 * GET /api/invoice/sro-schedules
 * Get valid SRO options for a given rate ID from FBR API
 */
router.get('/sro-schedules', async (req, res) => {
    try {
        const { rateId, date } = req.query;

        if (!rateId) {
            return res.status(400).json({
                success: false,
                message: 'Rate ID is required'
            });
        }

        // Get date string (use provided or current)
        let dateStr = date;
        if (!dateStr) {
            const today = new Date();
            const day = today.getDate();
            const month = today.toLocaleString('en-US', { month: 'short' });
            const year = today.getFullYear();
            dateStr = `${day}-${month}${year}`;
        }

        // Call FBR SRO API with origination_supplier_csv=1
        const axios = require('axios');
        const fbrApiUrl = `https://gw.fbr.gov.pk/pdi/v1/SroSchedule?rate_id=${rateId}&date=${dateStr}&origination_supplier_csv=1`;

        console.log(`Fetching SRO schedules from: ${fbrApiUrl}`);

        const response = await axios.get(fbrApiUrl, {
            timeout: 10000, // 10 seconds timeout
            headers: {
                'Authorization': `Bearer ${process.env.FBR_BEARER_TOKEN}`
            }
        });

        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        console.error('Error fetching SRO schedules from FBR:', error);

        // If FBR API fails, return empty array
        return res.status(200).json({
            success: true,
            data: [],
            message: 'Could not fetch SRO schedules from FBR'
        });
    }
});




/**
 * GET /api/invoice/:id/pdf
 * Generate and download PDF for a specific invoice
 */
router.get('/:id/pdf', async (req, res) => {
    try {
        const { id } = req.params;
        const dbService = require('../services/databaseService');
        const pdfService = require('../services/pdfService');

        // Fetch invoice data
        const invoiceData = dbService.getRequestById(id);

        if (!invoiceData) {
            return res.status(404).send('Invoice not found');
        }

        // Fetch latest response to get FBR number
        const responses = dbService.getResponsesByRequestId(id);
        const latestResponse = responses && responses.length > 0 ? responses[0] : null;

        // Generate PDF
        await pdfService.generateInvoicePDF(invoiceData.request_payload, latestResponse, res);

    } catch (error) {
        console.error('Error generating PDF:', error);
        res.status(500).send('Error generating PDF');
    }
});

/**
 * GET /api/invoice/sro-items
 * Get valid SRO items for a given SRO ID from FBR API
 */
router.get('/sro-items', async (req, res) => {
    try {
        const { sro_id, date } = req.query;

        if (!sro_id) {
            return res.status(400).json({
                success: false,
                message: 'SRO ID is required'
            });
        }

        // Get date string (use provided or current)
        let dateStr = date;
        if (!dateStr) {
            const today = new Date();
            const year = today.getFullYear();
            const month = String(today.getMonth() + 1).padStart(2, '0');
            const day = String(today.getDate()).padStart(2, '0');
            dateStr = `${year}-${month}-${day}`;
        }

        // Call FBR SRO Item API
        const axios = require('axios');
        const fbrApiUrl = `https://gw.fbr.gov.pk/pdi/v2/SROItem?date=${dateStr}&sro_id=${sro_id}`;

        console.log(`Fetching SRO items from: ${fbrApiUrl}`);

        const response = await axios.get(fbrApiUrl, {
            timeout: 10000, // 10 seconds timeout
            headers: {
                'Authorization': `Bearer ${process.env.FBR_BEARER_TOKEN}`
            }
        });

        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        console.error('Error fetching SRO items from FBR:', error);

        // If FBR API fails, return empty array
        return res.status(200).json({
            success: true,
            data: [],
            message: 'Could not fetch SRO items from FBR'
        });
    }
});

module.exports = router;
