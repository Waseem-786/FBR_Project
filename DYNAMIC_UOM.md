# Manual UOM Button - Update ✅

## Summary

Updated the UOM (Unit of Measure) functionality to use a **manual button click** instead of automatic fetching. The submit button is now disabled until all UOM fields are properly filled.

## Changes Made

### 1. Added "Get UOM" Button
- **Location**: Next to HS Code input field for each line item
- **Purpose**: User must click this button to fetch valid UOM options
- **Validation**: Checks if HS Code is entered before making API call

### 2. UOM Dropdown Behavior
- **Initial State**: Disabled with message "Click 'Get UOM' to load options"
- **After Button Click**: Enabled with fetched UOM options from FBR API
- **Warning Message**: Orange help text reminds user to click button

### 3. Submit Button Control
- **Disabled by default** if any UOM field is empty
- **Only enabled** when ALL items have valid UOM selected
- **Visual feedback**: Button opacity 0.5 when disabled, 1.0 when enabled
- **Tooltip**: Shows message when disabled

## How It Works

### User Flow
1. User enters **HS Code** (e.g., `5904.9000`)
2. User clicks **"Get UOM"** button
3. System validates HS Code is not empty
4. If valid:
   - Button shows "Loading..." and is disabled
   - API call to FBR to fetch valid UOM options
   - UOM dropdown is populated and enabled
   - Success toast shows number of options found
   - Button returns to "Get UOM" state
5. User selects a UOM from the dropdown
6. Submit button becomes enabled (if all items have UOM selected)

### Validation Rules
- ✅ HS Code must not be empty
- ✅ All UOM dropdowns must have a selection
- ✅ Submit button disabled until all validations pass

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Empty HS Code | Error toast, red border on input, focus on HS Code field |
| API timeout/error | Uses default UOM list, error toast |
| No UOM found | Uses default UOM list, info toast |
| FBR API success | Populates with specific UOM options, success toast |

## Visual Changes

### "Get UOM" Button States
- **Normal**: Blue/secondary button with "Get UOM" text
- **Loading**: Disabled, shows "Loading..." text
- **After load**: Returns to normal state

### Submit Button States
- **Disabled**: Opacity 0.5, cursor not-allowed, tooltip explains why
- **Enabled**: Full opacity, normal cursor, no tooltip

## Files Modified

- `public/js/app.js`:
  - Updated `addLineItem()` - Added Get UOM button HTML
  - Added `handleGetUOM()` - Validates and triggers UOM fetch
  - Updated `fetchUOMOptions()` - Manages button states
  - Renamed `resetUOMDropdown()` to `populateDefaultUOM()`
  - Added `validateFormSubmission()` - Controls submit button state
  - Added UOM change listener on each item

## API Endpoint (Unchanged)

```
GET /api/invoice/uom/:hsCode
```

Hardcoded `annexure_id=3` as requested.

## Testing

1. **Open**: http://localhost:3000
2. **Observe**: Submit button is disabled (faded)
3. **Add item**: Default item appears
4. **Try to submit**: Hovering shows "Please select UOM..." tooltip
5. **Click "Get UOM" without HS Code**: Error toast appears
6. **Enter HS Code**: e.g., `5904.9000`
7. **Click "Get UOM"**: Button shows "Loading..."
8. **Wait**: UOM dropdown populates, button resets
9. **Select UOM**: Choose from dropdown
10. **Observe**: Submit button becomes enabled
11. **Submit**: Form can now be submitted

---

**The UOM flow is now fully manual and validated! Submit button only works when all UOM fields are properly filled. 🎉**
