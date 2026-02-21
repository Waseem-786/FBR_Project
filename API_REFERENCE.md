# FBR API Reference

## Official FBR Endpoints

### Sandbox (Testing)
Use these endpoints for development and testing:

**POST Invoice Data**
```
https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb
```

**Validate Invoice Data**
```
https://gw.fbr.gov.pk/di_data/v1/di/validateinvoicedata_sb
```

### Production
Use these endpoints for live transactions:

**POST Invoice Data**
```
https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata
```

**Validate Invoice Data**
```
https://gw.fbr.gov.pk/di_data/v1/di/validateinvoicedata
```

## Authentication

All requests require Bearer token authentication:

```http
Authorization: Bearer your_token_here
Content-Type: application/json
```

## Request Format

### Sample JSON Payload

```json
{
  "invoiceType": "Sale Invoice",
  "invoiceDate": "yyyy-MM-dd",
  "sellerNTNCNIC": "0000000000000",
  "sellerBusinessName": "Your Business Name",
  "sellerProvince": "Seller Province",
  "sellerAddress": "Seller Address",
  "buyerNTNCNIC": "0000000000000",
  "buyerBusinessName": "Buyer Business Name",
  "buyerProvince": "Buyer Province",
  "buyerAddress": "Buyer Address",
  "buyerRegistrationType": "Registered",
  "invoiceRefNo": "",
  "scenarioId": "SN001",
  "items": [
    {
      "hsCode": "0000.0000",
      "productDescription": "Product Name",
      "rate": "18%",
      "uoM": "Liter",
      "quantity": 100,
      "totalValues": 5000,
      "valueSalesExcludingST": 5000,
      "fixedNotifiedValueOrRetailPrice": 5000,
      "salesTaxApplicable": 900,
      "salesTaxWithheldAtSource": 0,
      "extraTax": 0,
      "furtherTax": 0,
      "sroScheduleNo": "0",
      "fedPayable": 0,
      "discount": 0,
      "saleType": "3rd Schedule Goods",
      "sroItemSerialNo": "1"
    }
  ]
}
```

## Field Descriptions

### Invoice Level

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `invoiceType` | string | Yes | Sale Invoice, Debit Note, etc. |
| `invoiceDate` | string | Yes | Format: yyyy-MM-dd |
| `sellerNTNCNIC` | string | Yes | 7-digit NTN |
| `sellerBusinessName` | string | Yes | Company name |
| `sellerProvince` | string | Yes | Province name |
| `sellerAddress` | string | Yes | Complete address |
| `buyerNTNCNIC` | string | Conditional | NTN (7 digits) or CNIC (13 digits) |
| `buyerBusinessName` | string | Yes | Buyer name |
| `buyerProvince` | string | Yes | Province name |
| `buyerAddress` | string | Yes | Complete address |
| `buyerRegistrationType` | string | Yes | "Registered" or "Unregistered" |
| `invoiceRefNo` | string | No | Reference invoice number |
| `scenarioId` | string | Yes | Scenario identifier (SN001-SN008) |

### Item Level

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `hsCode` | string | No | HS Code (e.g., 2202.1010) |
| `productDescription` | string | Yes | Product name |
| `rate` | string | Yes | Tax rate (e.g., "18%", "0%") |
| `uoM` | string | Yes | Unit of Measure |
| `quantity` | number | Yes | Quantity |
| `totalValues` | number | Yes | Total value |
| `valueSalesExcludingST` | number | Yes | Value excluding sales tax |
| `fixedNotifiedValueOrRetailPrice` | number | Yes | Retail price |
| `salesTaxApplicable` | number | Yes | Sales tax amount |
| `salesTaxWithheldAtSource` | number | No | Withheld tax |
| `extraTax` | number | No | Additional tax |
| `furtherTax` | number | No | Further tax |
| `sroScheduleNo` | string | No | SRO schedule number |
| `fedPayable` | number | No | FED amount |
| `discount` | number | No | Discount amount |
| `saleType` | string | Yes | Type of sale |
| `sroItemSerialNo` | string | No | SRO item serial |

## Scenario IDs

| Scenario | Description |
|----------|-------------|
| SN001 | Registered buyer - standard rate |
| SN002 | Unregistered buyer - standard rate |
| SN007 | Zero-rated goods |
| SN008 | 3rd Schedule Goods (HAWA/FERT) |

## Response Format

### Success Response
```json
{
  "statusCode": 200,
  "invoiceNumber": "FBRINV123456789"
}
```

### Error Response
```json
{
  "statusCode": 400,
  "error": "Error description",
  "validationResponse": {
    "error": "Detailed error",
    "invoiceStatuses": [
      {
        "itemsNo": "1",
        "error": "Item error description"
      }
    ]
  }
}
```

## Sample Code (C#)

```csharp
using System.Net.Http;
using Newtonsoft.Json;

HttpClient client = new HttpClient();
client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "your_token");
StringContent content = new StringContent(
    JsonConvert.SerializeObject(objinvoice), 
    Encoding.UTF8, 
    "application/json"
);

HttpResponseMessage response = await client.PostAsync(
    "https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb", 
    content
);

if (response.IsSuccessStatusCode)
{
    Console.WriteLine(await response.Content.ReadAsStringAsync());
}
```

## Testing with Our Application

1. Update `.env` file:
   ```env
   FBR_API_URL=https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb
   FBR_BEARER_TOKEN=your_actual_token
   ```

2. Start the server:
   ```bash
   npm start
   ```

3. Open http://localhost:3000 and submit an invoice

4. The application automatically formats your data to match the FBR API requirements

## Notes

- Always use sandbox endpoints for testing
- Ensure your bearer token is valid and not expired
- Date format must be exactly `yyyy-MM-dd`
- All numeric fields should be properly formatted
- Province names must match FBR's province list exactly
