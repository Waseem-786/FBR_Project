const fs = require('fs').promises;
const path = require('path');

/**
 * Simple file-based logging service
 */
class Logger {
    constructor() {
        this.logsDir = path.join(__dirname, '..', 'logs');
        this.logsFile = path.join(this.logsDir, 'invoices.json');
        this.init();
    }

    /**
     * Initialize logs directory and file
     */
    async init() {
        try {
            await fs.mkdir(this.logsDir, { recursive: true });

            // Check if logs file exists
            try {
                await fs.access(this.logsFile);
            } catch {
                // Create empty logs file
                await fs.writeFile(this.logsFile, JSON.stringify([], null, 2));
            }
        } catch (error) {
            console.error('Failed to initialize logger:', error);
        }
    }

    /**
     * Read all logs
     */
    async readLogs() {
        try {
            const data = await fs.readFile(this.logsFile, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            console.error('Failed to read logs:', error);
            return [];
        }
    }

    /**
     * Write logs
     */
    async writeLogs(logs) {
        try {
            await fs.writeFile(this.logsFile, JSON.stringify(logs, null, 2));
        } catch (error) {
            console.error('Failed to write logs:', error);
        }
    }

    /**
     * Log invoice transaction
     */
    async logInvoice(logData) {
        const logs = await this.readLogs();

        // Check if log for this invoice already exists
        const existingIndex = logs.findIndex(log => log.vbeln === logData.vbeln);

        const logEntry = {
            vbeln: logData.vbeln,
            fbrInvoiceNumber: logData.fbrInvoiceNumber,
            statusCode: logData.statusCode,
            error: logData.error || null,
            validationErrors: logData.validationErrors || [],
            creationDate: new Date().toISOString().split('T')[0],
            creationTime: new Date().toISOString().split('T')[1].split('.')[0]
        };

        if (existingIndex !== -1) {
            // Update existing log
            logs[existingIndex] = logEntry;
        } else {
            // Add new log
            logs.push(logEntry);
        }

        await this.writeLogs(logs);
        return logEntry;
    }

    /**
     * Get log for specific invoice
     */
    async getLog(vbeln) {
        const logs = await this.readLogs();
        return logs.find(log => log.vbeln === vbeln) || null;
    }

    /**
     * Get all logs
     */
    async getAllLogs() {
        return await this.readLogs();
    }
}

module.exports = new Logger();
