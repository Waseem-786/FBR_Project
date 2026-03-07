// App State
let itemCount = 0;

// DOM Elements
const invoiceForm = document.getElementById('invoiceForm');
const addItemBtn = document.getElementById('addItemBtn');
const itemsContainer = document.getElementById('itemsContainer');
const submitBtn = document.getElementById('submitBtn');
const resetBtn = document.getElementById('resetBtn');
const responseSection = document.getElementById('responseSection');
const responseContent = document.getElementById('responseContent');
const statusBadge = document.getElementById('statusBadge');
const statusText = document.getElementById('statusText');
const resultModal = document.getElementById('resultModal');
const resultModalBody = document.getElementById('resultModalBody');
const closeResultModal = document.getElementById('closeResultModal');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  // Set today's date as default
  document.getElementById('invoiceDate').valueAsDate = new Date();

  // Generate and set invoice number
  generateInvoiceNumber();

  // Add first item by default
  addLineItem();

  // Add item button
  addItemBtn.addEventListener('click', addLineItem);

  // Reset button
  resetBtn.addEventListener('click', resetForm);

  // Form submission
  invoiceForm.addEventListener('submit', handleSubmit);

  // Check server health
  checkServerHealth();

  // Load transaction types from FBR
  fetchTransactionTypes();
});

/**
 * Generate auto-incrementing invoice number
 * Format: INV-YYYYMMDD-XXXX
 */
function generateInvoiceNumber() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const datePrefix = `${year}${month}${day}`;

  // Get last invoice number from localStorage
  const storageKey = 'fbr_last_invoice';
  const lastInvoiceData = localStorage.getItem(storageKey);

  let sequenceNumber = 1;

  if (lastInvoiceData) {
    try {
      const data = JSON.parse(lastInvoiceData);
      // Check if it's the same date
      if (data.datePrefix === datePrefix) {
        sequenceNumber = data.sequence + 1;
      }
      // If different date, start from 1
    } catch (e) {
      console.error('Error parsing invoice data:', e);
    }
  }

  // Format: INV-YYYYMMDD-0001
  const invoiceNumber = `INV-${datePrefix}-${String(sequenceNumber).padStart(4, '0')}`;

  // Set the invoice number in the form
  document.getElementById('invoiceNumber').value = invoiceNumber;

  // Store for next time (will be updated after successful submission)
  return { datePrefix, sequence: sequenceNumber, invoiceNumber };
}

/**
 * Update invoice counter after successful submission
 */
function updateInvoiceCounter(invoiceNumber) {
  try {
    // Extract date and sequence from invoice number
    if (match) {
      const datePrefix = match[1];
      const sequence = parseInt(match[2], 10);

      const storageKey = 'fbr_last_invoice';
      localStorage.setItem(storageKey, JSON.stringify({
        datePrefix,
        sequence,
        lastInvoice: invoiceNumber,
        timestamp: new Date().toISOString()
      }));
    }
  } catch (e) {
    console.error('Error updating invoice counter:', e);
  }
}

/**
 * Check if server is running
 */
async function checkServerHealth() {
  try {
    const response = await fetch('/api/health');
    const data = await response.json();

    if (data.status === 'OK') {
      updateStatus('Ready', 'success');
    }
  } catch (error) {
    updateStatus('Server Offline', 'error');
    showToast('Unable to connect to server. Please ensure the server is running.', 'error');
  }
}

/**
 * Update status badge
 */
function updateStatus(text, type = 'success') {
  statusText.textContent = text;

  const badge = statusBadge;
  badge.className = 'status-badge';

  if (type === 'error') {
    badge.style.background = 'rgba(239, 68, 68, 0.1)';
    badge.style.borderColor = 'rgba(239, 68, 68, 0.3)';
    badge.querySelector('.status-dot').style.background = '#ef4444';
  } else if (type === 'loading') {
    badge.style.background = 'rgba(59, 130, 246, 0.1)';
    badge.style.borderColor = 'rgba(59, 130, 246, 0.3)';
    badge.querySelector('.status-dot').style.background = '#3b82f6';
  } else {
    badge.style.background = 'rgba(16, 185, 129, 0.1)';
    badge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    badge.querySelector('.status-dot').style.background = '#10b981';
  }
}

/**
 * Add a new line item
 */
function addLineItem() {
  itemCount++;

  const itemCard = document.createElement('div');
  itemCard.className = 'item-card';
  itemCard.dataset.itemId = itemCount;

  itemCard.innerHTML = `
    <input type="hidden" name="items[${itemCount}][saleTypeDescription]" id="saleTypeDesc_${itemCount}">
    <div class="item-header">
      <span class="item-number">Item #${itemCount}</span>
      <button type="button" class="remove-item-btn" onclick="removeLineItem(${itemCount})">
        ✕ Remove
      </button>
    </div>
    <div class="form-grid">
      <div class="form-group full-width">
        <label>Product Description <span class="required">*</span></label>
        <input type="text" name="items[${itemCount}][productDescription]" required placeholder="Enter product description">
      </div>
      <div class="form-group">
        <label>HS Code</label>
        <div style="display: flex; gap: 0.5rem; align-items: flex-end;">
          <div style="flex: 1;">
            <input type="text" name="items[${itemCount}][hsCode]" id="hsCode_${itemCount}" placeholder="Enter HS Code (e.g., 2202.1010)" autocomplete="off">
          </div>
          <button type="button" class="btn btn-secondary" id="getUom_${itemCount}" onclick="handleGetUOM(${itemCount})" style="white-space: nowrap;">
            Get UOM
          </button>
        </div>
      </div>
      <div class="form-group">
        <label>Material Type</label>
        <select name="items[${itemCount}][materialType]">
          <option value="FERT">FERT - Finished Product</option>
          <option value="HAWA">HAWA - Trading Goods</option>
          <option value="ROH">ROH - Raw Material</option>
        </select>
      </div>
      <div class="form-group">
        <label>UoM <span class="required">*</span></label>
        <select name="items[${itemCount}][uom]" id="uom_${itemCount}" required disabled title="Click 'Get UOM' button to load valid units">
          <option value="">Click 'Get UOM' to load options</option>
        </select>
        <small class="help-text" style="color: #f59e0b;">⚠️ Enter HS Code and click "Get UOM" button</small>
      </div>
      <div class="form-group">
        <label>Transaction Type <span class="required">*</span></label>
        <select name="items[${itemCount}][transactionType]" id="transType_${itemCount}" required disabled title="Loading transaction types...">
          <option value="">Loading...</option>
        </select>
      </div>
      <div class="form-group">
        <label>&nbsp;</label>
        <button type="button" class="btn btn-secondary" id="getRate_${itemCount}" onclick="handleGetRate(${itemCount})" style="width: 100%;" disabled>
          Get Rate
        </button>
        <small class="help-text" style="color: #6b7280;">Select transaction type and click to load rates</small>
      </div>
      <div class="form-group">
        <label>Tax Rate <span class="required">*</span></label>
        <select name="items[${itemCount}][taxRate]" id="taxRate_${itemCount}" required disabled title="Click 'Get Rate' button to load tax rates">
          <option value="">Click 'Get Rate' to load options</option>
        </select>
        <small class="help-text" style="color: #f59e0b;">⚠️ Click "Get Rate" button to load tax rates</small>
      </div>
      <div class="form-group">
        <label>Quantity <span class="required">*</span></label>
        <input type="number" step="0.01" name="items[${itemCount}][quantity]" id="quantity_${itemCount}" required placeholder="0">
      </div>
      <div class="form-group">
        <label>Volume Per Unit (cc)</label>
        <input type="number" step="0.01" name="items[${itemCount}][volumePerUnit]" id="volumePerUnit_${itemCount}" placeholder="For liter calculation">
      </div>
      <div class="form-group">
        <label>Total Value <span class="required">*</span></label>
        <input type="number" step="0.01" name="items[${itemCount}][totalValue]" id="totalValue_${itemCount}" required placeholder="0.00" oninput="calculateSalesTax(${itemCount})">
      </div>
      <div class="form-group">
        <label>Sales Tax</label>
        <input type="number" step="0.01" name="items[${itemCount}][salesTax]" id="salesTax_${itemCount}" placeholder="Auto-calculated" readonly>
      </div>
      <div class="form-group">
        <label>FED Payable</label>
        <input type="number" step="0.01" name="items[${itemCount}][fedPayable]" placeholder="0.00">
      </div>
      <div class="form-group">
        <label>Retail Price</label>
        <input type="number" step="0.01" name="items[${itemCount}][retailPrice]" placeholder="Optional">
      </div>
      <div class="form-group">
        <label>Further Tax</label>
        <input type="number" step="0.01" name="items[${itemCount}][furtherTax]" placeholder="0.00">
      </div>
      <div class="form-group">
        <label>Sales Tax Withheld</label>
        <input type="number" step="0.01" name="items[${itemCount}][salesTaxWithheld]" placeholder="0.00">
      </div>
      <div class="form-group">
        <label>Tax Classification</label>
        <input type="text" name="items[${itemCount}][taxClassification]" placeholder="e.g., 0 for zero-rated">
      </div>
      <div class="form-group">
        <label>SRO Schedule</label>
        <select name="items[${itemCount}][sroSchedule]" id="sroSchedule_${itemCount}" disabled>
          <option value="">Select SRO Schedule</option>
        </select>
        <small class="help-text" style="color: #6b7280;">Populates for rates other than 18%</small>
      </div>
      <div class="form-group">
        <label>SRO Item Serial No</label>
        <select name="items[${itemCount}][sroItemSerialNo]" id="sroItemSerialNo_${itemCount}" disabled>
          <option value="">Select SRO Item Serial No</option>
        </select>
        <small class="help-text" style="color: #6b7280;">Dependent on SRO Schedule selection</small>
      </div>
    </div>
  `;

  itemsContainer.appendChild(itemCard);

  // If transaction types are already loaded, populate the new dropdown
  if (transactionTypes && transactionTypes.length > 0) {
    populateTransactionTypeDropdown(itemCount);
  }
}

/**
 * Populate a single transaction type dropdown
 */
function populateTransactionTypeDropdown(itemId) {
  const select = document.getElementById(`transType_${itemId}`);
  if (!select) return;

  const options = '<option value="">Select Transaction Type</option>' +
    transactionTypes.map(type =>
      `<option value="${type.transactioN_TYPE_ID}" data-desc="${type.transactioN_DESC}">${type.transactioN_DESC}</option>`
    ).join('');

  select.innerHTML = options;
  select.disabled = false;

  // Enable the Get Rate button when a transaction type is selected
  select.addEventListener('change', () => {
    const getRateBtn = document.getElementById(`getRate_${itemId}`);
    const hiddenDesc = document.getElementById(`saleTypeDesc_${itemId}`);

    if (getRateBtn) {
      getRateBtn.disabled = !select.value;
    }

    if (hiddenDesc) {
      const selectedOption = select.options[select.selectedIndex];
      hiddenDesc.value = selectedOption && select.value
        ? (selectedOption.dataset.desc || selectedOption.text)
        : '';
    }
  });
}

/**
 * Remove a line item
 */
function removeLineItem(itemId) {
  const itemCard = document.querySelector(`[data-item-id="${itemId}"]`);
  if (itemCard) {
    itemCard.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => {
      itemCard.remove();

      // If no items left, add one
      if (itemsContainer.children.length === 0) {
        addLineItem();
      }
    }, 300);
  }
}

/**
 * Core logic to reset the form fields and items
 */
function performReset() {
  invoiceForm.reset();
  itemsContainer.innerHTML = '';
  itemCount = 0;
  addLineItem();
  responseSection.classList.add('hidden');
  document.getElementById('invoiceDate').valueAsDate = new Date();
  generateInvoiceNumber(); // Regenerate invoice number
}

/**
 * Reset form with confirmation
 */
function resetForm() {
  if (confirm('Are you sure you want to reset the form?')) {
    performReset();
    showToast('Form reset successfully', 'info');
  }
}

/**
 * Handle form submission
 */
async function handleSubmit(e) {
  e.preventDefault();

  // Update UI
  updateStatus('Processing...', 'loading');
  submitBtn.classList.add('loading');
  submitBtn.disabled = true;

  try {
    // Collect form data
    const formData = new FormData(invoiceForm);
    const data = collectFormData(formData);

    // Send to API
    const response = await fetch('/api/invoice/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    // Display response
    displayResponse(result, response.ok);

    // Update invoice counter and generate next invoice number (regardless of success/failure)
    updateInvoiceCounter(data.invoiceNumber);
    setTimeout(() => generateInvoiceNumber(), 500); // Generate next number

    if (result.success) {
      updateStatus('Invoice Generated', 'success');
      showToast(`FBR Invoice: ${result.data.fbrInvoiceNumber}`, 'success');

      // Reset form fields after successful generation
      setTimeout(() => {
        performReset();
      }, 2000); // Small delay so user can see the status change
    } else {
      updateStatus('Generation Failed', 'error');
      showToast(result.message || 'Failed to generate invoice', 'error');
    }

  } catch (error) {
    updateStatus('Error', 'error');
    showToast('Network error: ' + error.message, 'error');
    displayResponse({ error: error.message }, false);

    // Also increment on network errors
    updateInvoiceCounter(data.invoiceNumber);
    setTimeout(() => generateInvoiceNumber(), 500);
  } finally {
    submitBtn.classList.remove('loading');
    submitBtn.disabled = false;
  }
}

/**
 * Collect form data into structured object
 */
function collectFormData(formData) {
  const data = {
    invoiceNumber: formData.get('invoiceNumber'),
    invoiceType: formData.get('invoiceType'),
    invoiceDate: formData.get('invoiceDate'),
    invoiceRefNo: formData.get('referenceInvoiceNo') || '',
    sellerBusinessName: formData.get('sellerBusinessName'),
    sellerntnCnic: formData.get('sellerNTNCNIC'),
    sellerprovince: formData.get('sellerProvince'),
    selleraddress: formData.get('sellerAddress'),
    buyerbusinessName: formData.get('buyerBusinessName'),
    buyerntnCnic: formData.get('buyerNTNCNIC') || '',
    buyerprovince: formData.get('buyerProvince'),
    buyeraddress: formData.get('buyerAddress'),
    scenarioId: formData.get('scenarioId'),
    items: []
  };

  // Collect items
  const itemCards = document.querySelectorAll('.item-card');
  itemCards.forEach((card) => {
    const itemId = card.dataset.itemId;

    // Robust capture of sale type description
    let saleTypeDescription = formData.get(`items[${itemId}][saleTypeDescription]`);
    if (!saleTypeDescription) {
      const transTypeSelect = document.getElementById(`transType_${itemId}`);
      const selectedOption = transTypeSelect ? transTypeSelect.options[transTypeSelect.selectedIndex] : null;
      saleTypeDescription = selectedOption && transTypeSelect.value
        ? (selectedOption.dataset.desc || selectedOption.text)
        : '';
    }

    const item = {
      productDescription: formData.get(`items[${itemId}][productDescription]`),
      hsCode: formData.get(`items[${itemId}][hsCode]`) || '',
      materialType: formData.get(`items[${itemId}][materialType]`) || 'FERT',
      uom: formData.get(`items[${itemId}][uom]`),
      transactionType: formData.get(`items[${itemId}][transactionType]`) || '',
      saleTypeDescription: saleTypeDescription,
      taxRate: formData.get(`items[${itemId}][taxRate]`) || '',
      quantity: parseFloat(formData.get(`items[${itemId}][quantity]`)) || 0,
      volumePerUnit: parseFloat(formData.get(`items[${itemId}][volumePerUnit]`)) || 0,
      totalValue: parseFloat(formData.get(`items[${itemId}][totalValue]`)) || 0,
      salesTax: parseFloat(formData.get(`items[${itemId}][salesTax]`)) || 0,
      fedPayable: parseFloat(formData.get(`items[${itemId}][fedPayable]`)) || 0,
      retailPrice: parseFloat(formData.get(`items[${itemId}][retailPrice]`)) || 0,
      furtherTax: parseFloat(formData.get(`items[${itemId}][furtherTax]`)) || 0,
      salesTaxWithheld: parseFloat(formData.get(`items[${itemId}][salesTaxWithheld]`)) || 0,
      taxClassification: formData.get(`items[${itemId}][taxClassification]`) || '',
      sroItemSerialNo: formData.get(`items[${itemId}][sroItemSerialNo]`) || '',
      sroScheduleNo: '' // Default
    };

    // Capture SRO description if a selection is made
    const sroScheduleSelect = document.getElementById(`sroSchedule_${itemId}`);
    const sroItemSelect = document.getElementById(`sroItemSerialNo_${itemId}`);

    if (sroScheduleSelect && sroItemSelect && sroItemSelect.value) {
      const selectedSchedule = sroScheduleSelect.options[sroScheduleSelect.selectedIndex];
      item.sroScheduleNo = selectedSchedule.dataset.desc || '';
      item.sroItemSerialNo = sroItemSelect.options[sroItemSelect.selectedIndex].text || '';
    }

    data.items.push(item);
  });

  console.log('Final collected form data:', data);
  return data;
}

/**
 * Display API response
 */
function displayResponse(data, success) {
  // Show detailed response in the section as before (technical view)
  responseSection.classList.remove('hidden');
  responseContent.className = success ? 'response-content response-success' : 'response-content response-error';

  const formatted = JSON.stringify(data, null, 2)
    .replace(/"([^"]+)":/g, '<span class="response-key">"$1":</span>')
    .replace(/: "([^"]+)"/g, ': <span class="response-value">"$1"</span>');

  responseContent.innerHTML = `<pre>${formatted}</pre>`;

  // Show simplified user-friendly popup
  showResultModal(data, success);

  // Scroll to response section
  responseSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * Show simplified result modal
 */
function showResultModal(data, success) {
  const fbrInvoiceNumber = data.data?.fbrInvoiceNumber || data.fbrInvoiceNumber || data.fbr_invoice_number;
  const requestId = data.data?.requestId || data.requestId;
  const message = data.message || (success ? 'Invoice generated successfully' : 'Failed to generate invoice');

  let html = '';

  if (success) {
    html = `
      <div class="result-icon success-text text-center">✓</div>
      <h2 class="result-title success-text">${message}</h2>
      ${fbrInvoiceNumber ? `
        <div class="detail-label mt-4">FBR Invoice Number</div>
        <div class="result-fbr-number">${fbrInvoiceNumber}</div>
      ` : ''}
      ${requestId ? `
        <div class="mt-4">
          <a href="/api/invoice/${requestId}/pdf" target="_blank" class="btn btn-primary btn-xl">
            <span>📄</span> Download PDF Invoice
          </a>
        </div>
      ` : ''}
    `;
  } else {
    html = `
      <div class="result-icon error-text text-center">✕</div>
      <h2 class="result-title error-text">Generation Error</h2>
      <div class="detail-item mt-4">
        <div class="detail-value" style="color: #ef4444;">${data.error || data.message || 'An unexpected error occurred'}</div>
      </div>
      <div class="mt-4">
        <button type="button" class="btn btn-outline" style="width: 100%;" onclick="document.getElementById('resultModal').classList.add('hidden')">
          Close and Fix
        </button>
      </div>
    `;
  }

  resultModalBody.innerHTML = html;
  resultModal.classList.remove('hidden');
}

/**
 * Show toast notification
 */
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';

  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <span class="toast-message">${message}</span>
  `;

  const container = document.getElementById('toastContainer');
  container.appendChild(toast);

  // Auto remove after 5 seconds
  setTimeout(() => {
    toast.style.animation = 'slideInRight 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 5000);
}

// Add CSS for slideOut animation
const style = document.createElement('style');
style.textContent = `
  @keyframes slideOut {
    to {
      opacity: 0;
      transform: translateX(-20px);
    }
  }
`;
document.head.appendChild(style);

// ============================================
// HISTORY TAB FUNCTIONALITY
// ============================================

// History State
let currentPage = 0;
const recordsPerPage = 20;
let currentFilters = {};

// Initialize history tab events
document.addEventListener('DOMContentLoaded', () => {
  // Tab switching
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // History buttons
  const refreshHistoryBtn = document.getElementById('refreshHistoryBtn');
  const applyFiltersBtn = document.getElementById('applyFiltersBtn');
  const clearFiltersBtn = document.getElementById('clearFiltersBtn');
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');
  const closeModal = document.getElementById('closeModal');

  if (refreshHistoryBtn) refreshHistoryBtn.addEventListener('click', loadHistory);
  if (applyFiltersBtn) applyFiltersBtn.addEventListener('click', applyFilters);
  if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', clearFilters);
  if (prevPageBtn) prevPageBtn.addEventListener('click', previousPage);
  if (nextPageBtn) nextPageBtn.addEventListener('click', nextPage);
  if (closeModal) closeModal.addEventListener('click', closeDetailModal);
  if (closeResultModal) closeResultModal.addEventListener('click', () => {
    resultModal.classList.add('hidden');
  });

  // Close modal on outside click
  const modal = document.getElementById('detailModal');
  const resModal = document.getElementById('resultModal');

  window.addEventListener('click', (e) => {
    if (e.target === modal) closeDetailModal();
    if (e.target === resModal) resModal.classList.add('hidden');
  });
});

/**
 * Switch between tabs
 */
function switchTab(tabName) {
  // Update tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  // Show/hide content
  const formTab = document.querySelector('.main-content');
  const historyTab = document.getElementById('historyTab');

  if (tabName === 'form') {
    formTab.classList.remove('hidden');
    historyTab.classList.add('hidden');
  } else {
    formTab.classList.add('hidden');
    historyTab.classList.remove('hidden');
    // Load history when switching to history tab
    loadHistory();
    loadStatistics();
  }
}

/**
 * Load invoice history
 */
async function loadHistory() {
  try {
    const queryParams = new URLSearchParams({
      limit: recordsPerPage,
      offset: currentPage * recordsPerPage,
      ...currentFilters
    });

    const response = await fetch(`/api/invoice/history?${queryParams}`);
    const result = await response.json();

    if (result.success) {
      displayHistoryTable(result.data, result.total);
      updatePagination(result.total);
    } else {
      showToast('Failed to load history', 'error');
    }
  } catch (error) {
    console.error('Error loading history:', error);
    showToast('Error loading history: ' + error.message, 'error');
  }
}

/**
 * Display history table
 */
function displayHistoryTable(data, total) {
  const tbody = document.getElementById('historyTableBody');

  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center">No records found</td></tr>';
    return;
  }

  tbody.innerHTML = data.map(record => {
    const status = record.latestResponse?.is_success
      ? '<span class="status-badge-sm status-success">Success</span>'
      : '<span class="status-badge-sm status-error">Failed</span>';

    const fbrNumber = record.latestResponse?.fbr_invoice_number || '-';
    const timestamp = new Date(record.created_at).toLocaleString();

    return `
      <tr>
        <td>${record.id}</td>
        <td>${record.invoice_number}</td>
        <td>${record.invoice_date}</td>
        <td>${record.buyer_name}</td>
        <td>${record.total_items}</td>
        <td>${status}</td>
        <td>${fbrNumber}</td>
        <td>${timestamp}</td>
        <td>
          <button class="action-btn" onclick="viewDetails(${record.id})">View</button>
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * View detailed information
 */
async function viewDetails(requestId) {
  try {
    const response = await fetch(`/api/invoice/request/${requestId}`);
    const result = await response.json();

    if (result.success) {
      displayDetailModal(result.data);
    } else {
      showToast('Failed to load details', 'error');
    }
  } catch (error) {
    console.error('Error loading details:', error);
    showToast('Error loading details: ' + error.message, 'error');
  }
}

/**
 * Display detail modal
 */
function displayDetailModal(data) {
  const modalBody = document.getElementById('modalBody');
  const modal = document.getElementById('detailModal');

  const request = data.request_payload;
  const responses = data.responses || [];
  const latestResponse = responses[0];

  modalBody.innerHTML = `
    <div class="detail-section">
      <h3>Request Information</h3>
      <div class="detail-grid">
        <div class="detail-item">
          <div class="detail-label">Invoice Number</div>
          <div class="detail-value">${data.invoice_number}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Invoice Date</div>
          <div class="detail-value">${data.invoice_date}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Seller</div>
          <div class="detail-value">${data.seller_name}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Buyer</div>
          <div class="detail-value">${data.buyer_name}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Buyer Registration</div>
          <div class="detail-value">${data.buyer_registration_type}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Scenario ID</div>
          <div class="detail-value">${data.scenario_id}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Total Items</div>
          <div class="detail-value">${data.total_items}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Created At</div>
          <div class="detail-value">${new Date(data.created_at).toLocaleString()}</div>
        </div>
      </div>
    </div>

    ${latestResponse ? `
    <div class="detail-section">
      <h3>Response Information</h3>
      <div class="detail-grid">
        <div class="detail-item">
          <div class="detail-label">Status</div>
          <div class="detail-value">
            ${latestResponse.is_success
        ? '<span class="status-badge-sm status-success">Success</span>'
        : '<span class="status-badge-sm status-error">Failed</span>'}
          </div>
        </div>
        <div class="detail-item">
          <div class="detail-label">FBR Invoice Number</div>
          <div class="detail-value">${latestResponse.fbr_invoice_number || '-'}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Status Code</div>
          <div class="detail-value">${latestResponse.status_code}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Response Time</div>
          <div class="detail-value">${new Date(latestResponse.created_at).toLocaleString()}</div>
        </div>
      </div>
      ${latestResponse.error_message ? `
        <div class="detail-item" style="margin-top: 1rem;">
          <div class="detail-label">Error Message</div>
          <div class="detail-value" style="color: #ef4444;">${latestResponse.error_message}</div>
        </div>
      ` : ''}
    </div>
    ` : ''}

    <div class="detail-section">
      <h3>Request Payload (Original Input)</h3>
      <div class="json-display">${JSON.stringify(request, null, 2).replace(/"sroItemSerialNo":/gi, '"sroItemSerialNo":')}</div>
    </div>

    ${latestResponse && latestResponse.sent_fbr_payload ? `
    <div class="detail-section">
      <h3>FBR Request Payload (Sent to FBR)</h3>
      <div class="json-display">${JSON.stringify(latestResponse.sent_fbr_payload, null, 2).replace(/"sroItemSerialNo":/gi, '"sroItemSerialNo":')}</div>
    </div>
    ` : ''}

    ${latestResponse ? `
    <div class="detail-section">
      <h3>FBR Response Payload</h3>
      <div class="json-display">${JSON.stringify(latestResponse.response_payload, null, 2)}</div>
    </div>
    ` : ''}

    <div class="detail-section" style="border-top: 1px solid #eee; padding-top: 20px; text-align: right;">
      <a href="/api/invoice/${data.id}/pdf" target="_blank" class="btn btn-primary">
        <span>📄</span> Download PDF Invoice
      </a>
    </div>
  `;

  modal.classList.remove('hidden');
}

/**
 * Close detail modal
 */
function closeDetailModal() {
  const modal = document.getElementById('detailModal');
  modal.classList.add('hidden');
}

/**
 * Apply filters
 */
function applyFilters() {
  currentFilters = {};
  currentPage = 0;

  const invoiceNumber = document.getElementById('searchInvoiceNumber').value.trim();
  const buyerName = document.getElementById('searchBuyerName').value.trim();
  const dateFrom = document.getElementById('searchDateFrom').value;
  const dateTo = document.getElementById('searchDateTo').value;

  if (invoiceNumber) currentFilters.invoiceNumber = invoiceNumber;
  if (buyerName) currentFilters.buyerName = buyerName;
  if (dateFrom) currentFilters.dateFrom = dateFrom;
  if (dateTo) currentFilters.dateTo = dateTo;

  loadHistory();
}

/**
 * Clear filters
 */
function clearFilters() {
  currentFilters = {};
  currentPage = 0;

  document.getElementById('searchInvoiceNumber').value = '';
  document.getElementById('searchBuyerName').value = '';
  document.getElementById('searchDateFrom').value = '';
  document.getElementById('searchDateTo').value = '';

  loadHistory();
}

/**
 * Previous page
 */
function previousPage() {
  if (currentPage > 0) {
    currentPage--;
    loadHistory();
  }
}

/**
 * Next page
 */
function nextPage() {
  currentPage++;
  loadHistory();
}

/**
 * Update pagination
 */
function updatePagination(total) {
  const totalPages = Math.ceil(total / recordsPerPage);
  const pageInfo = document.getElementById('pageInfo');
  const prevBtn = document.getElementById('prevPageBtn');
  const nextBtn = document.getElementById('nextPageBtn');

  pageInfo.textContent = `Page ${currentPage + 1} of ${totalPages} (Total: ${total})`;

  prevBtn.disabled = currentPage === 0;
  nextBtn.disabled = currentPage >= totalPages - 1 || totalPages === 0;
}

/**
 * Load statistics
 */
async function loadStatistics() {
  try {
    const response = await fetch('/api/invoice/stats');
    const result = await response.json();

    if (result.success) {
      const stats = result.data;
      document.getElementById('totalRequests').textContent = stats.total_requests || 0;
      document.getElementById('successfulRequests').textContent = stats.successful_responses || 0;
      document.getElementById('failedRequests').textContent = stats.failed_responses || 0;
      document.getElementById('successRate').textContent = stats.success_rate + '%' || '0%';
    }
  } catch (error) {
    console.error('Error loading statistics:', error);
  }
}

// ============================================
// DYNAMIC UOM FUNCTIONALITY
// ============================================

/**
 * Handle Get UOM button click
 */
async function handleGetUOM(itemId) {
  const hsCodeInput = document.getElementById(`hsCode_${itemId}`);
  const hsCode = hsCodeInput ? hsCodeInput.value.trim() : '';

  // Validate HS Code is not empty
  if (!hsCode) {
    showToast('Please enter HS Code first!', 'error');
    if (hsCodeInput) {
      hsCodeInput.focus();
      hsCodeInput.style.borderColor = '#ef4444';
      setTimeout(() => {
        hsCodeInput.style.borderColor = '';
      }, 2000);
    }
    return;
  }

  // Fetch UOM options
  await fetchUOMOptions(hsCode, itemId);
}

/**
 * Fetch UOM options from FBR API based on HS Code
 */
async function fetchUOMOptions(hsCode, itemId) {
  const uomSelect = document.getElementById(`uom_${itemId}`);
  const getUomBtn = document.getElementById(`getUom_${itemId}`);

  if (!uomSelect) return;

  // Show loading state
  if (getUomBtn) {
    getUomBtn.disabled = true;
    getUomBtn.textContent = 'Loading...';
  }
  uomSelect.disabled = true;
  uomSelect.innerHTML = '<option value="">Loading UOM options...</option>';

  try {
    const response = await fetch(`/api/invoice/uom/${encodeURIComponent(hsCode)}`);
    const result = await response.json();

    if (result.success && result.data && result.data.length > 0) {
      // Populate with FBR options
      uomSelect.innerHTML = '<option value="">Select Unit</option>';
      result.data.forEach(uom => {
        const option = document.createElement('option');
        option.value = uom.description;
        option.textContent = uom.description;
        uomSelect.appendChild(option);
      });
      uomSelect.disabled = false;

      // Auto-select the first valid option
      if (result.data.length > 0) {
        uomSelect.value = result.data[0].description;
      }

      // Show success toast
      showToast(`✓ Loaded ${result.data.length} valid UOM option(s) for HS Code: ${hsCode}`, 'success');
    } else {
      // No options found, show default options
      populateDefaultUOM(itemId);
      showToast('No specific UOM found for this HS Code. Using default options.', 'info');
    }
  } catch (error) {
    console.error('Error fetching UOM options:', error);
    populateDefaultUOM(itemId);
    showToast('Failed to fetch UOM options. Using default options.', 'error');
  } finally {
    // Reset button state
    if (getUomBtn) {
      getUomBtn.disabled = false;
      getUomBtn.textContent = 'Get UOM';
    }
    validateFormSubmission();
  }
}

/**
 * Populate UOM dropdown with default options
 */
function populateDefaultUOM(itemId) {
  const uomSelect = document.getElementById(`uom_${itemId}`);

  if (!uomSelect) return;

  uomSelect.disabled = false;
  uomSelect.innerHTML = `
    <option value="">Select Unit</option>
    <option value="EA">EA - Each</option>
    <option value="PC">PC - Pieces</option>
    <option value="PCS">PCS - Pieces</option>
    <option value="CS">CS - Carton</option>
    <option value="CTN">CTN - Carton</option>
    <option value="L">L - Liter</option>
    <option value="LTR">LTR - Liter</option>
    <option value="KG">KG - Kilogram</option>
    <option value="GM">GM - Gram</option>
    <option value="MT">MT - Metric Ton</option>
    <option value="M">M - Meter</option>
    <option value="CM">CM - Centimeter</option>
    <option value="M2">M2 - Square Meter</option>
    <option value="M3">M3 - Cubic Meter</option>
    <option value="BOX">BOX - Box</option>
    <option value="BAG">BAG - Bag</option>
    <option value="BTL">BTL - Bottle</option>
    <option value="CAN">CAN - Can</option>
    <option value="DOZ">DOZ - Dozen</option>
    <option value="PKT">PKT - Packet</option>
    <option value="PAK">PAK - Pack</option>
    <option value="SET">SET - Set</option>
    <option value="UNIT">UNIT - Unit</option>
  `;
}

/**
 * Validate if form is ready for submission
 * Checks if all UOM dropdowns have valid selections
 */
function validateFormSubmission() {
  const submitBtn = document.getElementById('submitBtn');
  if (!submitBtn) return;

  const itemCards = document.querySelectorAll('.item-card');
  let allValid = true;

  itemCards.forEach(card => {
    const itemId = card.dataset.itemId;
    const uomSelect = document.getElementById(`uom_${itemId}`);

    if (uomSelect) {
      const uomValue = uomSelect.value.trim();
      if (!uomValue || uomValue === '') {
        allValid = false;
      }
    }
  });

  // Enable/disable submit button
  if (allValid && itemCards.length > 0) {
    submitBtn.disabled = false;
    submitBtn.style.opacity = '1';
    submitBtn.title = '';
  } else {
    submitBtn.disabled = true;
    submitBtn.style.opacity = '0.5';
    submitBtn.title = 'Please select UOM for all items by clicking "Get UOM" button';
  }
}

// Run validation and automatic fetches on page load
// Run validation and automatic fetches on page load
document.addEventListener('DOMContentLoaded', () => {
  validateFormSubmission();
});

// ============================================
// DYNAMIC PROVINCE FUNCTIONALITY
// ============================================

/**
 * Handle Get Provinces button click
 */
async function handleGetProvinces() {
  const sellerProvinceSelect = document.getElementById('sellerProvince');
  const buyerProvinceSelect = document.getElementById('buyerProvince');
  const getProvincesBtn = document.getElementById('getProvincesBtn');

  if (!sellerProvinceSelect || !buyerProvinceSelect) return;

  // Show loading state
  if (getProvincesBtn) {
    getProvincesBtn.disabled = true;
    getProvincesBtn.textContent = 'Loading...';
  }

  sellerProvinceSelect.disabled = true;
  sellerProvinceSelect.innerHTML = '<option value="">Loading provinces...</option>';

  buyerProvinceSelect.disabled = true;
  buyerProvinceSelect.innerHTML = '<option value="">Loading provinces...</option>';

  try {
    const response = await fetch('/api/invoice/provinces');
    const result = await response.json();

    if (result.success && result.data && result.data.length > 0) {
      // Create options HTML
      let optionsHtml = '<option value="">Select Province</option>';
      result.data.forEach(province => {
        // Use description as value to match existing logic
        optionsHtml += `<option value="${province.stateProvinceDesc}" data-code="${province.stateProvinceCode}">${province.stateProvinceDesc}</option>`;
      });

      // Populate both dropdowns
      sellerProvinceSelect.innerHTML = optionsHtml;
      sellerProvinceSelect.disabled = false;

      buyerProvinceSelect.innerHTML = optionsHtml;
      buyerProvinceSelect.disabled = false;

      // Show success toast
      showToast(`✓ Loaded ${result.data.length} provinces from FBR`, 'success');
    } else {
      // No options found, show default options
      populateDefaultProvinces();
      showToast('Could not fetch provinces from FBR. Using default options.', 'info');
    }
  } catch (error) {
    console.error('Error fetching provinces:', error);
    populateDefaultProvinces();
    showToast('Failed to fetch provinces. Using default options.', 'error');
  } finally {
    // Reset button state
    if (getProvincesBtn) {
      getProvincesBtn.disabled = false;
      getProvincesBtn.textContent = 'Get Provinces';
    }
  }
}

/**
 * Populate province dropdowns with default options
 */
function populateDefaultProvinces() {
  const sellerProvinceSelect = document.getElementById('sellerProvince');
  const buyerProvinceSelect = document.getElementById('buyerProvince');

  if (!sellerProvinceSelect || !buyerProvinceSelect) return;

  const defaultOptions = `
    <option value="">Select Province</option>
    <option value="PUNJAB">Punjab</option>
    <option value="SINDH">Sindh</option>
    <option value="KHYBER PAKHTUNKHWA">Khyber Pakhtunkhwa</option>
    <option value="BALOCHISTAN">Balochistan</option>
    <option value="CAPITAL TERRITORY">Capital Territory</option>
    <option value="GILGIT BALTISTAN">Gilgit Baltistan</option>
    <option value="AZAD KASHMIR">Azad Kashmir</option>
  `;

  sellerProvinceSelect.disabled = false;
  sellerProvinceSelect.innerHTML = defaultOptions;

  buyerProvinceSelect.disabled = false;
  buyerProvinceSelect.innerHTML = defaultOptions;
}

// ============================================
// TRANSACTION TYPE AND TAX RATE FUNCTIONALITY
// ============================================

// Store transaction types and rates globally
let transactionTypes = [];
let taxRatesCache = {}; // Cache rates by item ID

/**
 * Fetch Transaction Types from FBR API
 */
async function fetchTransactionTypes() {
  try {
    const response = await fetch('/api/invoice/transaction-types');
    const result = await response.json();

    if (result.success && result.data && result.data.length > 0) {
      transactionTypes = result.data;

      // Populate all existing transaction type dropdowns
      populateAllTransactionTypeDropdowns();

      showToast(`✓ Loaded ${result.data.length} transaction types from FBR`, 'success');
    } else {
      showToast('Could not fetch transaction types from FBR.', 'info');
      // Set default option for all dropdowns
      document.querySelectorAll('[id^="transType_"]').forEach(select => {
        select.disabled = false;
        select.innerHTML = '<option value="">Select Transaction Type</option>';
      });
    }
  } catch (error) {
    console.error('Error fetching transaction types:', error);
    showToast('Failed to fetch transaction types.', 'error');
  }
}

/**
 * Populate all transaction type dropdowns with fetched data
 */
function populateAllTransactionTypeDropdowns() {
  const itemCards = document.querySelectorAll('.item-card');
  itemCards.forEach(card => {
    const itemId = card.dataset.itemId;
    populateTransactionTypeDropdown(itemId);
  });
}

/**
 * Handle Get Rate button click
 */
async function handleGetRate(itemId) {
  const transTypeSelect = document.getElementById(`transType_${itemId}`);
  const transTypeId = transTypeSelect ? transTypeSelect.value : '';

  // Validate Transaction Type is selected
  if (!transTypeId) {
    showToast('Please select a transaction type first!', 'error');
    if (transTypeSelect) {
      transTypeSelect.focus();
      transTypeSelect.style.borderColor = '#ef4444';
      setTimeout(() => {
        transTypeSelect.style.borderColor = '';
      }, 2000);
    }
    return;
  }

  // Fetch tax rates
  await fetchTaxRates(transTypeId, itemId);
}

/**
 * Fetch Tax Rates from FBR API based on Transaction Type
 */
async function fetchTaxRates(transTypeId, itemId) {
  const taxRateSelect = document.getElementById(`taxRate_${itemId}`);
  const getRateBtn = document.getElementById(`getRate_${itemId}`);

  if (!taxRateSelect) return;

  // Show loading state
  if (getRateBtn) {
    getRateBtn.disabled = true;
    getRateBtn.textContent = 'Loading...';
  }
  taxRateSelect.disabled = true;
  taxRateSelect.innerHTML = '<option value="">Loading tax rates...</option>';

  try {
    const response = await fetch(`/api/invoice/tax-rates/${encodeURIComponent(transTypeId)}`);
    const result = await response.json();

    if (result.success && result.data && result.data.length > 0) {
      // Store rates in cache for this item
      taxRatesCache[itemId] = result.data;

      // Populate with FBR options - store rate value as the value
      taxRateSelect.innerHTML = '<option value="">Select Tax Rate</option>';
      result.data.forEach(rate => {
        const option = document.createElement('option');
        option.value = rate.ratE_VALUE; // Store the numeric rate value
        option.textContent = `${rate.ratE_DESC} (${rate.ratE_VALUE}%)`;
        option.dataset.rateId = rate.ratE_ID;
        taxRateSelect.appendChild(option);
      });
      taxRateSelect.disabled = false;

      // Add event listener to recalculate sales tax and fetch SROs when rate changes
      taxRateSelect.addEventListener('change', () => {
        calculateSalesTax(itemId);

        const selectedOption = taxRateSelect.options[taxRateSelect.selectedIndex];
        const rateValue = parseFloat(taxRateSelect.value) || 0;
        const rateId = selectedOption.dataset.rateId;

        if (rateValue !== 18 && rateId) {
          fetchSroSchedules(rateId, itemId);
        } else {
          // Reset SRO dropdowns if 18% or no selection
          const sroScheduleSelect = document.getElementById(`sroSchedule_${itemId}`);
          const sroItemSelect = document.getElementById(`sroItemSerialNo_${itemId}`);
          if (sroScheduleSelect) {
            sroScheduleSelect.innerHTML = '<option value="">Select SRO Schedule</option>';
            sroScheduleSelect.disabled = true;
          }
          if (sroItemSelect) {
            sroItemSelect.innerHTML = '<option value="">Select SRO Item Serial No</option>';
            sroItemSelect.disabled = true;
          }
        }
      });

      // Show success toast
      showToast(`✓ Loaded ${result.data.length} tax rate option(s)`, 'success');
    } else {
      // No options found
      taxRateSelect.innerHTML = '<option value="">No rates available</option>';
      showToast('No specific tax rates found for this transaction type.', 'info');
    }
  } catch (error) {
    console.error('Error fetching tax rates:', error);
    taxRateSelect.innerHTML = '<option value="">Error loading rates</option>';
    showToast('Failed to fetch tax rates.', 'error');
  } finally {
    // Reset button state
    if (getRateBtn) {
      getRateBtn.disabled = false;
      getRateBtn.textContent = 'Get Rate';
    }
  }
}

/**
 * Calculate Sales Tax based on Total Value and Selected Tax Rate
 */
function calculateSalesTax(itemId) {
  const totalValueInput = document.getElementById(`totalValue_${itemId}`);
  const taxRateSelect = document.getElementById(`taxRate_${itemId}`);
  const salesTaxInput = document.getElementById(`salesTax_${itemId}`);

  if (!totalValueInput || !taxRateSelect || !salesTaxInput) return;

  const totalValue = parseFloat(totalValueInput.value) || 0;
  const taxRate = parseFloat(taxRateSelect.value) || 0;

  // Calculate sales tax: totalValue * (taxRate / 100)
  const salesTax = totalValue * (taxRate / 100);

  // Update sales tax field
  salesTaxInput.value = salesTax.toFixed(2);
}






/**
 * Fetch SRO Schedules from FBR API based on Rate ID
 */
async function fetchSroSchedules(rateId, itemId) {
  const sroScheduleSelect = document.getElementById(`sroSchedule_${itemId}`);
  const sroItemSelect = document.getElementById(`sroItemSerialNo_${itemId}`);

  if (!sroScheduleSelect) return;

  sroScheduleSelect.disabled = true;
  sroScheduleSelect.innerHTML = '<option value="">Loading SRO schedules...</option>';

  if (sroItemSelect) {
    sroItemSelect.disabled = true;
    sroItemSelect.innerHTML = '<option value="">Select SRO Item Serial No</option>';
  }

  try {
    const response = await fetch(`/api/invoice/sro-schedules?rateId=${encodeURIComponent(rateId)}`);
    const result = await response.json();

    if (result.success && result.data && result.data.length > 0) {
      sroScheduleSelect.innerHTML = '<option value="">Select SRO Schedule</option>';
      result.data.forEach(sro => {
        const option = document.createElement('option');
        option.value = sro.srO_ID;
        option.textContent = sro.srO_DESC;
        option.dataset.sroId = sro.srO_ID;
        option.dataset.desc = sro.srO_DESC;
        option.dataset.serNo = sro.serNo;
        sroScheduleSelect.appendChild(option);
      });
      sroScheduleSelect.disabled = false;

      // Handle schedule selection
      sroScheduleSelect.addEventListener('change', () => {
        const sroId = sroScheduleSelect.value;
        if (sroId) {
          fetchSroItems(sroId, itemId);
        } else {
          if (sroItemSelect) {
            sroItemSelect.disabled = true;
            sroItemSelect.innerHTML = '<option value="">Select SRO Item Serial No</option>';
          }
        }
      });

      showToast(`✓ Loaded ${result.data.length} SRO schedule(s)`, 'success');
    } else {
      sroScheduleSelect.innerHTML = '<option value="">No SROs available for this rate</option>';
      showToast('No SRO schedules found for this tax rate.', 'info');
    }
  } catch (error) {
    console.error('Error fetching SRO schedules:', error);
    sroScheduleSelect.innerHTML = '<option value="">Error loading SROs</option>';
    showToast('Failed to fetch SRO schedules.', 'error');
  }
}

/**
 * Fetch SRO Items from FBR API based on SRO ID
 */
async function fetchSroItems(sroId, itemId) {
  const sroItemSelect = document.getElementById(`sroItemSerialNo_${itemId}`);
  if (!sroItemSelect) return;

  sroItemSelect.disabled = true;
  sroItemSelect.innerHTML = '<option value="">Loading items...</option>';

  try {
    const response = await fetch(`/api/invoice/sro-items?sro_id=${encodeURIComponent(sroId)}`);
    const result = await response.json();

    if (result.success && result.data && result.data.length > 0) {
      sroItemSelect.innerHTML = '<option value="">Select SRO Item Serial No</option>';
      result.data.forEach(item => {
        const option = document.createElement('option');
        option.value = item.srO_ITEM_ID;
        option.textContent = item.srO_ITEM_DESC;
        option.dataset.itemId = item.srO_ITEM_ID;
        sroItemSelect.appendChild(option);
      });
      sroItemSelect.disabled = false;
      showToast(`✓ Loaded ${result.data.length} SRO item(s)`, 'success');
    } else {
      sroItemSelect.innerHTML = '<option value="">No items available for this SRO</option>';
      showToast('No SRO items found for this schedule.', 'info');
    }
  } catch (error) {
    console.error('Error fetching SRO items:', error);
    sroItemSelect.innerHTML = '<option value="">Error loading items</option>';
    showToast('Failed to fetch SRO items.', 'error');
  }
}

// ============================================
// HS CODE AUTOCOMPLETE REMOVED
// The FBR HS code endpoint requires authentication that is not available
// ============================================

