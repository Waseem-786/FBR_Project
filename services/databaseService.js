const db = require('../config/database');

/**
 * Database Service for Invoice Request/Response Management
 */
class DatabaseService {

    /**
     * Save an invoice request to the database
     * @param {Object} requestData - The invoice request data
     * @returns {Object} - { id, success }
     */
    saveRequest(requestData) {
        try {
            const {
                invoiceNumber,
                invoiceType,
                invoiceDate,
                seller,
                buyer,
                items,
                scenarioId
            } = requestData;

            const stmt = db.prepare(`
                INSERT INTO invoice_requests (
                    invoice_number,
                    invoice_type,
                    invoice_date,
                    seller_name,
                    seller_ntn,
                    buyer_name,
                    buyer_ntn,
                    buyer_registration_type,
                    scenario_id,
                    total_items,
                    request_payload
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);

            const result = stmt.run(
                invoiceNumber || '',
                invoiceType || '',
                invoiceDate || '',
                seller?.businessName || requestData.sellerBusinessName || '',
                seller?.ntnCnic || requestData.sellerntnCnic || '',
                buyer?.businessName || requestData.buyerbusinessName || '',
                buyer?.ntnCnic || requestData.buyerntnCnic || '',
                buyer?.registrationType || requestData.buyerRegistrationType || '',
                scenarioId || '',
                items?.length || 0,
                JSON.stringify(requestData)
            );

            return {
                id: result.lastInsertRowid,
                success: true
            };

        } catch (error) {
            console.error('Error saving request to database:', error);
            throw error;
        }
    }

    /**
     * Save an invoice response to the database
     * @param {Number} requestId - The request ID
     * @param {Object} responseData - The FBR API response
     * @returns {Object} - { id, success }
     */
    saveResponse(requestId, responseData) {
        try {
            const {
                fbrInvoiceNumber,
                statusCode,
                error,
                validationErrors,
                rawResponse,
                sentPayload
            } = responseData;

            const isSuccess = fbrInvoiceNumber ? 1 : 0;

            const stmt = db.prepare(`
                INSERT INTO invoice_responses (
                    request_id,
                    fbr_invoice_number,
                    status_code,
                    response_payload,
                    error_message,
                    validation_errors,
                    is_success,
                    sent_fbr_payload
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);

            const result = stmt.run(
                requestId,
                fbrInvoiceNumber || null,
                statusCode || 0,
                JSON.stringify(rawResponse || responseData),
                error || null,
                validationErrors ? JSON.stringify(validationErrors) : null,
                isSuccess,
                sentPayload ? JSON.stringify(sentPayload) : null
            );

            return {
                id: result.lastInsertRowid,
                success: true
            };

        } catch (error) {
            console.error('Error saving response to database:', error);
            throw error;
        }
    }

    /**
     * Get a specific request by ID
     * @param {Number} id - Request ID
     * @returns {Object} - Request data
     */
    getRequestById(id) {
        try {
            const stmt = db.prepare('SELECT * FROM invoice_requests WHERE id = ?');
            const request = stmt.get(id);

            if (request && request.request_payload) {
                request.request_payload = JSON.parse(request.request_payload);
            }

            return request;
        } catch (error) {
            console.error('Error fetching request:', error);
            throw error;
        }
    }

    /**
     * Get all responses for a specific request
     * @param {Number} requestId - Request ID
     * @returns {Array} - Array of responses
     */
    getResponsesByRequestId(requestId) {
        try {
            const stmt = db.prepare('SELECT * FROM invoice_responses WHERE request_id = ? ORDER BY created_at DESC');
            const responses = stmt.all(requestId);

            return responses.map(response => {
                if (response.response_payload) {
                    response.response_payload = JSON.parse(response.response_payload);
                }
                if (response.validation_errors) {
                    response.validation_errors = JSON.parse(response.validation_errors);
                }
                if (response.sent_fbr_payload) {
                    response.sent_fbr_payload = JSON.parse(response.sent_fbr_payload);
                }
                return response;
            });
        } catch (error) {
            console.error('Error fetching responses:', error);
            throw error;
        }
    }

    /**
     * Get request with all its responses
     * @param {Number} id - Request ID
     * @returns {Object} - Request with responses
     */
    getRequestWithResponses(id) {
        try {
            const request = this.getRequestById(id);
            if (!request) {
                return null;
            }

            const responses = this.getResponsesByRequestId(id);
            return {
                ...request,
                responses
            };
        } catch (error) {
            console.error('Error fetching request with responses:', error);
            throw error;
        }
    }

    /**
     * Get all requests with optional filters
     * @param {Object} filters - { limit, offset, invoiceNumber, dateFrom, dateTo, buyerName }
     * @returns {Object} - { data, total, limit, offset }
     */
    getAllRequests(filters = {}) {
        try {
            const {
                limit = 50,
                offset = 0,
                invoiceNumber,
                dateFrom,
                dateTo,
                buyerName
            } = filters;

            let whereClause = [];
            let params = [];

            if (invoiceNumber) {
                whereClause.push('invoice_number LIKE ?');
                params.push(`%${invoiceNumber}%`);
            }

            if (dateFrom) {
                whereClause.push('invoice_date >= ?');
                params.push(dateFrom);
            }

            if (dateTo) {
                whereClause.push('invoice_date <= ?');
                params.push(dateTo);
            }

            if (buyerName) {
                whereClause.push('buyer_name LIKE ?');
                params.push(`%${buyerName}%`);
            }

            const whereSQL = whereClause.length > 0 ? 'WHERE ' + whereClause.join(' AND ') : '';

            // Get total count
            const countStmt = db.prepare(`SELECT COUNT(*) as count FROM invoice_requests ${whereSQL}`);
            const { count: total } = countStmt.get(...params);

            // Get paginated results
            const dataStmt = db.prepare(`
                SELECT 
                    id,
                    invoice_number,
                    invoice_type,
                    invoice_date,
                    seller_name,
                    buyer_name,
                    buyer_registration_type,
                    scenario_id,
                    total_items,
                    created_at
                FROM invoice_requests 
                ${whereSQL}
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?
            `);

            const data = dataStmt.all(...params, limit, offset);

            // Get latest response status for each request
            const requestsWithStatus = data.map(request => {
                const latestResponse = db.prepare(`
                    SELECT fbr_invoice_number, status_code, is_success, error_message
                    FROM invoice_responses 
                    WHERE request_id = ? 
                    ORDER BY created_at DESC 
                    LIMIT 1
                `).get(request.id);

                return {
                    ...request,
                    latestResponse
                };
            });

            return {
                data: requestsWithStatus,
                total,
                limit,
                offset
            };

        } catch (error) {
            console.error('Error fetching all requests:', error);
            throw error;
        }
    }

    /**
     * Search requests by invoice number
     * @param {String} invoiceNumber - Invoice number to search
     * @returns {Array} - Matching requests
     */
    searchByInvoiceNumber(invoiceNumber) {
        try {
            const stmt = db.prepare(`
                SELECT * FROM invoice_requests 
                WHERE invoice_number LIKE ?
                ORDER BY created_at DESC
            `);
            return stmt.all(`%${invoiceNumber}%`);
        } catch (error) {
            console.error('Error searching by invoice number:', error);
            throw error;
        }
    }

    /**
     * Get statistics
     * @returns {Object} - Database statistics
     */
    getStatistics() {
        try {
            const stats = db.prepare(`
                SELECT 
                    COUNT(*) as total_requests,
                    COUNT(DISTINCT invoice_number) as unique_invoices,
                    SUM(CASE WHEN created_at >= date('now', '-7 days') THEN 1 ELSE 0 END) as last_7_days,
                    SUM(CASE WHEN created_at >= date('now', '-30 days') THEN 1 ELSE 0 END) as last_30_days
                FROM invoice_requests
            `).get();

            const successStats = db.prepare(`
                SELECT 
                    COUNT(*) as total_responses,
                    SUM(is_success) as successful_responses,
                    COUNT(*) - SUM(is_success) as failed_responses
                FROM invoice_responses
            `).get();

            return {
                ...stats,
                ...successStats,
                success_rate: successStats.total_responses > 0
                    ? ((successStats.successful_responses / successStats.total_responses) * 100).toFixed(2)
                    : 0
            };
        } catch (error) {
            console.error('Error fetching statistics:', error);
            throw error;
        }
    }
}

module.exports = new DatabaseService();
