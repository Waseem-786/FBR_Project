const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Database file path
const DB_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DB_DIR, 'fbr_invoices.db');

// Ensure data directory exists
if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
    console.log('Created data directory:', DB_DIR);
}

// Initialize database
let db;

try {
    db = new Database(DB_PATH, {
        verbose: process.env.NODE_ENV === 'development' ? console.log : null
    });
    console.log('Connected to SQLite database:', DB_PATH);

    // Enable foreign keys
    db.pragma('foreign_keys = ON');

    // Create tables if they don't exist
    initializeTables();

    console.log('Database initialized successfully');
} catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
}

/**
 * Initialize database tables
 */
function initializeTables() {
    // Invoice Requests Table
    const createRequestsTable = `
        CREATE TABLE IF NOT EXISTS invoice_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            invoice_number TEXT NOT NULL,
            invoice_type TEXT,
            invoice_date TEXT,
            seller_name TEXT,
            seller_ntn TEXT,
            buyer_name TEXT,
            buyer_ntn TEXT,
            buyer_registration_type TEXT,
            scenario_id TEXT,
            total_items INTEGER DEFAULT 0,
            request_payload TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `;

    // Invoice Responses Table
    const createResponsesTable = `
        CREATE TABLE IF NOT EXISTS invoice_responses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            request_id INTEGER NOT NULL,
            fbr_invoice_number TEXT,
            status_code INTEGER,
            response_payload TEXT,
            error_message TEXT,
            validation_errors TEXT,
            is_success BOOLEAN DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (request_id) REFERENCES invoice_requests(id) ON DELETE CASCADE
        )
    `;

    // Create indexes for better query performance
    const createIndexes = `
        CREATE INDEX IF NOT EXISTS idx_invoice_number ON invoice_requests(invoice_number);
        CREATE INDEX IF NOT EXISTS idx_invoice_date ON invoice_requests(invoice_date);
        CREATE INDEX IF NOT EXISTS idx_buyer_name ON invoice_requests(buyer_name);
        CREATE INDEX IF NOT EXISTS idx_created_at ON invoice_requests(created_at);
        CREATE INDEX IF NOT EXISTS idx_request_id ON invoice_responses(request_id);
        CREATE INDEX IF NOT EXISTS idx_fbr_invoice_number ON invoice_responses(fbr_invoice_number);
    `;

    try {
        db.exec(createRequestsTable);
        db.exec(createResponsesTable);
        db.exec(createIndexes);

        // Add sent_fbr_payload column if it doesn't exist (migration)
        try {
            db.exec(`ALTER TABLE invoice_responses ADD COLUMN sent_fbr_payload TEXT`);
            console.log('Added sent_fbr_payload column to invoice_responses table');
        } catch (alterError) {
            // Column already exists, ignore error
            if (!alterError.message.includes('duplicate column')) {
                console.warn('Note: sent_fbr_payload column may already exist');
            }
        }

        console.log('Database tables created/verified successfully');
    } catch (error) {
        console.error('Error creating database tables:', error);
        throw error;
    }
}

/**
 * Close database connection
 */
function closeDatabase() {
    if (db) {
        db.close();
        console.log('Database connection closed');
    }
}

// Handle cleanup on process exit
process.on('exit', closeDatabase);
process.on('SIGINT', () => {
    closeDatabase();
    process.exit(0);
});

module.exports = db;
