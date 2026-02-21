# FBR Invoice Integration System

A professional web application for generating and managing FBR (Federal Board of Revenue) invoices with full API integration.

## Features

- ✨ **Modern UI/UX** - Premium dark mode design with glassmorphism effects
- 🔄 **Dynamic Company Support** - Handle any company configuration dynamically
- 📋 **Multi-Item Invoices** - Add/remove line items as needed
- 🔐 **Secure API Integration** - Bearer token authentication with environment variables
- 📊 **Real-time Validation** - Client and server-side validation
- 📝 **Transaction Logging** - Complete audit trail of all invoice submissions
- ⚡ **Auto-retry Logic** - Automatic retry with unregistered buyer if needed
- 🎯 **Tax Calculations** - Automatic sales tax, FED, and other tax calculations

## Tech Stack

- **Backend**: Node.js, Express.js
- **Frontend**: HTML5, CSS3 (Vanilla), JavaScript (ES6+)
- **API Integration**: Axios
- **Validation**: Express-validator

## Prerequisites

Before installing the project, ensure you have the following installed on your target laptop:
- **Node.js**: [Download and install Node.js](https://nodejs.org/) (Version 16.x or higher recommended)
- **NPM**: Comes bundled with Node.js
- **Git**: (Optional) For cloning the repository

## Installation

1. **Clone or navigate to the project directory**
   ```bash
   cd FBR_Project
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   - Locate the `.env.example` file in the root directory.
   - Create a copy of it and rename the copy to `.env`.
   - Open `.env` and fill in your actual FBR API credentials:
   ```env
   FBR_API_URL=https://esp.fbr.gov.pk/api/v1/invoice
   FBR_BEARER_TOKEN=your_actual_token_here
   ```

4. **Database Initialization**
   - The application uses **SQLite**, so no separate database installation (like MySQL) is required.
   - The database file (`fbr_invoices.db`) will be automatically created in the `data/` folder upon the first run.

5. **Start the server**
   ```bash
   npm start
   ```
   
6. **Open your browser**
   Navigate to `http://localhost:3000`

## Features & Usage

### 1. Generating an Invoice
- Fill in the required fields (Business names, NTNs, Addresses).
- The system automatically detects **Buyer Registration Type** based on NTN/CNIC input.

### 2. Item Management
- Add multiple items to a single invoice.
- **Transaction Types**: Select a transaction type and click "Get Rate" to load valid tax rates from FBR.
- **Tax Rates & SROs**: Selection of a non-standard tax rate (other than 18%) automatically triggers the fetching of valid SRO Serial Numbers. Choose the appropriate SRO from the dynamic dropdown.

### 3. Invoice History
- Click the "History" tab to view all past requests and FBR responses.
- Each entry displays the full JSON payloads sent to and received from FBR for audit purposes.

### Generating an Invoice

1. **Fill in Invoice Information**
   - Invoice Number (required)
   - Invoice Type (Sale Invoice, Debit Note, etc.)
   - Invoice Date (defaults to today)
   - Reference Invoice Number (optional)

2. **Enter Seller Details**
   - Business Name
   - NTN/CNIC (7 or 13 digits)
   - Province
   - Complete Address

3. **Enter Buyer Details**
   - Business Name
   - NTN/CNIC (optional - determines registration type)
   - Province
   - Complete Address

4. **Add Line Items**
   - Click "Add Item" to add more products
   - Fill in product details:
     - Description (required)
     - HS Code
     - Quantity and UoM
     - Pricing and tax information

5. **Optional: Custom API Token**
   - Expand "API Configuration" section
   - Enter a custom bearer token to override the default

6. **Submit**
   - Click "Generate FBR Invoice"
   - View the response with FBR invoice number

## API Endpoints

### POST `/api/invoice/generate`
Generate a new FBR invoice

**Request Body:**
```json
{
  "invoiceNumber": "INV-2024-001",
  "invoiceType": "ZBNS",
  "invoiceDate": "2024-02-01",
  "seller": { ... },
  "buyer": { ... },
  "items": [ ... ],
  "customToken": "optional_token"
}
```

### GET `/api/invoice/check/:vbeln`
Check if an invoice already exists

### GET `/api/invoice/log/:vbeln`
Retrieve log for a specific invoice

### GET `/api/invoice/logs`
Get all invoice logs

### GET `/api/health`
Health check endpoint

## Project Structure

```
FBR_Project/
├── config/
│   └── company.js          # Company and mapping configurations
├── services/
│   ├── dataTransformer.js  # Data transformation logic
│   ├── fbrService.js       # FBR API integration
│   └── logger.js           # Transaction logging
├── routes/
│   └── invoice.js          # API routes
├── public/
│   ├── css/
│   │   └── style.css       # Premium styling
│   ├── js/
│   │   └── app.js          # Frontend logic
│   └── index.html          # Main UI
├── logs/
│   └── invoices.json       # Transaction logs
├── .env                    # Environment configuration
├── .env.example            # Environment template
├── package.json
└── server.js               # Express server
```

## Configuration

### Environment Variables

- `PORT` - Server port (default: 3000)
- `NODE_ENV` - Environment (development/production)
- `FBR_API_URL` - FBR API endpoint
- `FBR_BEARER_TOKEN` - Default bearer token
- `COMPANY_*` - Optional company presets

### Dynamic Company Support

The application supports any company configuration:
- Enter seller details directly in the form
- Or pre-configure companies in `.env` file
- All tax calculations and validations adapt automatically

## Features in Detail

### Automatic Tax Calculations
- Sales tax (18% or custom)
- FED (Federal Excise Duty)
- Further tax and withheld tax
- Zero-rated goods handling

### Buyer Registration Detection
- Automatically detects if buyer is registered (NTN) or unregistered (CNIC)
- 7-digit NTN = Registered
- 13-digit CNIC = Unregistered
- Auto-retry logic if registration type mismatch occurs

### Transaction Logging
All invoice submissions are logged with:
- Invoice number (VBELN)
- FBR invoice number (if successful)
- Status code
- Error messages
- Timestamp

## License

ISC

## Support

For issues or questions, please refer to the FBR API documentation and ensure your bearer token is valid.
