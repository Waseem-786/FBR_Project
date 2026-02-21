const axios = require('axios');
const dataTransformer = require('./dataTransformer');
const logger = require('./logger');

/**
 * FBR API Integration Service
 */
class FBRService {
    constructor() {
        this.apiUrl = process.env.FBR_API_URL;
        this.bearerToken = process.env.FBR_BEARER_TOKEN;
    }

    /**
     * Check if invoice already exists in logs
     */
    async checkInvoiceExists(vbeln) {
        try {
            const log = await logger.getLog(vbeln);
            return log !== null;
        } catch (error) {
            return false;
        }
    }

    /**
     * Generate FBR invoice
     */
    async generateInvoice(invoiceData, customToken = null) {
        let payload = null;
        try {
            // Check if invoice already exists
            const exists = await this.checkInvoiceExists(invoiceData.invoiceNumber);
            if (exists) {
                throw new Error('FBR Invoice has already been generated for this invoice number');
            }

            // Transform data to FBR format
            payload = dataTransformer.transformInvoiceData(invoiceData);

            // Use custom token if provided, otherwise use default from env
            const token = customToken || this.bearerToken;

            // Make API request to FBR
            const response = await axios.post(this.apiUrl, payload, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                timeout: 15000 // 15 seconds timeout
            });

            // Process response
            const result = {
                statusCode: response.status,
                fbrInvoiceNumber: response.data.invoiceNumber || null,
                error: null,
                validationErrors: [],
                sentPayload: payload
            };

            // Check for errors in response
            if (!result.fbrInvoiceNumber) {
                result.error = response.data.validationResponse?.error ||
                    response.data.errorMessage ||
                    'Unknown error occurred';

                // Extract validation errors
                if (response.data.validationResponse?.invoiceStatuses) {
                    result.validationErrors = response.data.validationResponse.invoiceStatuses.map(status => ({
                        itemNo: status.itemsNo,
                        error: status.error
                    }));
                }
            }

            // Log the transaction
            await logger.logInvoice({
                vbeln: invoiceData.invoiceNumber,
                fbrInvoiceNumber: result.fbrInvoiceNumber,
                statusCode: result.statusCode,
                error: result.error,
                validationErrors: result.validationErrors
            });

            // If error occurred but buyer was registered incorrectly, retry with unregistered
            if (result.error && (
                result.error.includes('Provided scenario not valid for unregistered user') ||
                result.error.includes('Provided Registration type does not match with Buyer\'s profile')
            )) {
                return await this.retryWithUnregisteredBuyer(invoiceData, customToken);
            }

            return result;

        } catch (error) {
            // Handle axios errors
            if (error.response) {
                const errorResult = {
                    statusCode: error.response.status,
                    fbrInvoiceNumber: null,
                    error: error.response.data?.validationResponse?.error ||
                        error.response.data?.errorMessage ||
                        error.response.statusText,
                    validationErrors: [],
                    sentPayload: payload
                };

                // Log error
                await logger.logInvoice({
                    vbeln: invoiceData.invoiceNumber,
                    fbrInvoiceNumber: null,
                    statusCode: errorResult.statusCode,
                    error: errorResult.error,
                    validationErrors: []
                });

                return errorResult;
            }

            // Network or other errors
            throw error;
        }
    }

    /**
     * Retry invoice generation with buyer as unregistered
     */
    async retryWithUnregisteredBuyer(invoiceData, customToken = null) {
        // Modify invoice data to set buyer as unregistered
        const modifiedData = {
            ...invoiceData,
            buyer: {
                ...invoiceData.buyer,
                ntnCnic: '' // Clear NTN/CNIC for unregistered
            }
        };

        // Transform and send again
        const payload = dataTransformer.transformInvoiceData(modifiedData);
        const token = customToken || this.bearerToken;

        try {
            const response = await axios.post(this.apiUrl, payload, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                timeout: 15000
            });

            const result = {
                statusCode: response.status,
                fbrInvoiceNumber: response.data.invoiceNumber || null,
                error: null,
                validationErrors: [],
                retried: true,
                sentPayload: payload
            };

            if (!result.fbrInvoiceNumber) {
                result.error = response.data.validationResponse?.error ||
                    response.data.errorMessage ||
                    'Unknown error occurred';

                if (response.data.validationResponse?.invoiceStatuses) {
                    result.validationErrors = response.data.validationResponse.invoiceStatuses.map(status => ({
                        itemNo: status.itemsNo,
                        error: status.error
                    }));
                }
            }

            // Update log with retry result
            await logger.logInvoice({
                vbeln: invoiceData.invoiceNumber,
                fbrInvoiceNumber: result.fbrInvoiceNumber,
                statusCode: result.statusCode,
                error: result.error,
                validationErrors: result.validationErrors
            });

            return result;

        } catch (error) {
            if (error.response) {
                return {
                    statusCode: error.response.status,
                    fbrInvoiceNumber: null,
                    error: error.response.data?.validationResponse?.error ||
                        error.response.data?.errorMessage ||
                        error.response.statusText,
                    validationErrors: [],
                    retried: true,
                    sentPayload: payload
                };
            }
            throw error;
        }
    }

    /**
     * Get invoice log
     */
    async getInvoiceLog(vbeln) {
        return await logger.getLog(vbeln);
    }
}

module.exports = new FBRService();
