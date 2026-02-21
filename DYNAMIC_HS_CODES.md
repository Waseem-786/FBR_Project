# Dynamic HS Codes - Searchable & Auto-fetched ✅

## Summary

Implemented a **searchable HS Code** field that automatically fetches valid item codes from the FBR API. Users can now type to search by code or description, ensuring accuracy and ease of use.

## How It Works

### User Flow
1. **Page Load**: 
   - Application automatically fetches all valid HS Codes from FBR in the background.
   - Success notification shows when codes are loaded (e.g., "✓ Loaded 4500 HS Codes").
2. **Data Entry**:
   - User clicks into the **HS Code** field.
   - User starts typing (e.g., "Milk" or "0401").
   - A dropdown list appears filtering matches in real-time.
3. **Selection**:
   - User selects the correct HS Code from the list.
   - The field is populated with the selected code (e.g., `0401.1000`).
4. **Validation**:
   - "Get UOM" button still works to fetch specific units for the selected HS Code.

### Features
- ✅ **Searchable Datalist**: Type-ahead search for both Code and Description
- ✅ **Auto-fetch**: Loads data silently on page start
- ✅ **Performance**: Limits rendering to prevent browser lag while searching
- ✅ **Real-time Data**: Fetches current `itemdesccode` from FBR API
- ✅ **Integration**: Works seamlessly with existing "Get UOM" functionality

## API Implementation

### Backend Endpoint
**Route:** `GET /api/invoice/item-codes`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "hS_CODE": "0401.1000",
      "description": "Milk and cream, not concentrated..."
    },
    ...
  ]
}
```

### Frontend Integration
- **File**: `public/js/app.js`
- **Component**: `<input list="hsCodeList">` + `<datalist id="hsCodeList">`
- **Function**: `fetchItemCodes()`
- **Behavior**: Creates and populates datalist on load.

## User Experience Improvements

| Feature | Old Behavior | New Behavior |
|---------|--------------|--------------|
| **Invoice Types** | Click button to load | **Auto-loads on page start** |
| **HS Code** | Manual typing, no validation helper | **Searchable list with descriptions** |
| **Provinces** | Click button to load | **Click button to load** (kept manual as requested) |

## Files Modified

- `routes/invoice.js` - Added `/api/invoice/item-codes` endpoint
- `public/js/app.js` - Added `fetchItemCodes()` and updated `addLineItem()` for datalist
- `public/js/app.js` - Updated `DOMContentLoaded` to auto-fetch resources

## Example Usage

1. **Refresh** http://localhost:3000
2. **Observe**: Toasts appear for "Invoice Types" and "HS Codes" loading.
3. **Add Item**: Click "Add Line Item"
4. **Search**: Type "Rice" in HS Code field
5. **Select**: Choose `1006.3010` from dropdown
6. **Get UOM**: Click "Get UOM" to fetch units for Rice

---

**HS Code selection is now faster, easier, and error-proof! 🚀**
