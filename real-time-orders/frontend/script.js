let ordersState = [];
let editMode = false;
let activeEditId = null;
const API_BASE_URL = '/api/orders';

const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const clientCountText = document.getElementById('clientCountText');
const orderForm = document.getElementById('orderForm');
const customerNameInput = document.getElementById('customerName');
const productNameInput = document.getElementById('productName');
const statusSelect = document.getElementById('status');
const orderIdInput = document.getElementById('orderId');
const submitBtn = document.getElementById('submitBtn');
const submitBtnText = document.getElementById('submitBtnText');
const submitBtnSpinner = document.getElementById('submitBtnSpinner');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const formTitle = document.getElementById('formTitle');
const formSubtitle = document.getElementById('formSubtitle');

const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const ordersTableBody = document.getElementById('ordersTableBody');
const displayingCountText = document.getElementById('displayingCountText');

const countPending = document.getElementById('countPending');
const countShipped = document.getElementById('countShipped');
const countDelivered = document.getElementById('countDelivered');
const countTotal = document.getElementById('countTotal');

const loadingOverlay = document.getElementById('loadingOverlay');
const loadingMessage = document.getElementById('loadingMessage');

const customerNameError = document.getElementById('customerNameError');
const productNameError = document.getElementById('productNameError');

const socketHost = window.location.origin.includes('http') ? window.location.origin : 'http://localhost:5000';
const socket = io(socketHost, {
  reconnectionAttempts: 10,
  reconnectionDelay: 2000,
  timeout: 10000
});

document.addEventListener('DOMContentLoaded', () => {
  setupSocketListeners();
  setupFormHandlers();
  setupFilterHandlers();
  fetchInitialOrders();
});

const showToast = (title, message, type = 'info') => {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  toast.innerHTML = `
    <div class="toast-header">
      <span class="toast-title">${title}</span>
      <button class="toast-close">&times;</button>
    </div>
    <div class="toast-body">${message}</div>
  `;

  container.appendChild(toast);

  const closeBtn = toast.querySelector('.toast-close');
  closeBtn.addEventListener('click', () => {
    removeToast(toast);
  });

  setTimeout(() => {
    removeToast(toast);
  }, 4000);
};

const removeToast = (toast) => {
  if (toast.classList.contains('removing') || !toast.parentNode) return;
  toast.classList.add('removing');
  toast.addEventListener('animationend', () => {
    toast.remove();
  });
};

const showLoading = (message = 'Processing...') => {
  loadingMessage.textContent = message;
  loadingOverlay.classList.remove('hidden');
};

const hideLoading = () => {
  loadingOverlay.classList.add('hidden');
};

const setupSocketListeners = () => {
  socket.on('connect', () => {
    updateConnectionUI('connected', 'Connected');
    showToast('Socket Connected', 'Real-time sync established', 'success');
  });

  socket.on('disconnect', () => {
    updateConnectionUI('disconnected', 'Disconnected');
    showToast('Socket Disconnected', 'Real-time database sync lost', 'danger');
  });

  socket.on('reconnect_attempt', (attempt) => {
    updateConnectionUI('connecting', `Reconnecting (${attempt})...`);
  });

  socket.on('reconnect_failed', () => {
    updateConnectionUI('disconnected', 'Connection Failed');
    showToast('Connection Error', 'Reconnection attempts exhausted', 'danger');
  });

  socket.on('client-count', (count) => {
    clientCountText.textContent = count;
  });

  socket.on('order-update', (payload) => {
    handleIncomingDBChange(payload);
  });
};

const updateConnectionUI = (state, label) => {
  statusIndicator.className = `status-card ${state}`;
  statusText.textContent = label;
};

const handleIncomingDBChange = (payload) => {
  const { operationType, data, timestamp } = payload;
  const formattedTime = new Date(timestamp).toLocaleTimeString();

  switch (operationType) {
    case 'insert':
      ordersState.unshift(data);
      showToast('Order Created', `Order for ${data.customer_name} added successfully!`, 'success');
      break;

    case 'update':
    case 'replace':
      const updateIndex = ordersState.findIndex(o => o._id === data._id);
      if (updateIndex !== -1) {
        ordersState[updateIndex] = data;
        showToast('Order Updated', `Order for ${data.customer_name} changed to "${data.status}"`, 'info');
      } else {
        ordersState.unshift(data);
      }
      break;

    case 'delete':
      ordersState = ordersState.filter(o => o._id !== data._id);
      showToast('Order Deleted', 'An order was removed from database', 'warning');
      if (editMode && activeEditId === data._id) {
        exitEditMode();
      }
      break;
  }

  debouncedRenderUI();
};

let renderTimeout = null;
const debouncedRenderUI = () => {
  if (renderTimeout) {
    clearTimeout(renderTimeout);
  }
  renderTimeout = setTimeout(() => {
    renderTable();
    updateStatistics();
  }, 100);
};

const fetchInitialOrders = async () => {
  try {
    const response = await fetch(API_BASE_URL);
    if (!response.ok) throw new Error('Network response failed');
    const result = await response.json();
    if (result.success) {
      ordersState = result.data;
      debouncedRenderUI();
    }
  } catch (error) {
    console.error('Failed to load orders:', error);
    showToast('Database Error', 'Could not load existing order records.', 'danger');
    ordersTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          <p style="color: var(--danger-color)">Failed to connect to database API</p>
        </td>
      </tr>
    `;
  }
};

const handleFormSubmit = async (e) => {
  e.preventDefault();
  
  if (!validateForm()) return;

  const payload = {
    customer_name: customerNameInput.value.trim(),
    product_name: productNameInput.value.trim(),
    status: statusSelect.value
  };

  try {
    toggleButtonLoading(true);
    let response;
    if (editMode) {
      response = await fetch(`${API_BASE_URL}/${activeEditId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      response = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.message || 'Operation failed');
    }

    orderForm.reset();
    if (editMode) {
      exitEditMode();
    }
  } catch (error) {
    console.error('API Error:', error);
    showToast('Request Failed', error.message, 'danger');
  } finally {
    toggleButtonLoading(false);
  }
};

const deleteOrder = async (id) => {
  if (!confirm('Are you sure you want to delete this order?')) return;
  
  showLoading('Deleting order record...');
  try {
    const response = await fetch(`${API_BASE_URL}/${id}`, {
      method: 'DELETE'
    });
    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.message || 'Failed to delete order');
    }
  } catch (error) {
    console.error('Delete API error:', error);
    showToast('Deletion Failed', error.message, 'danger');
  } finally {
    hideLoading();
  }
};

const enterEditMode = (order) => {
  editMode = true;
  activeEditId = order._id;
  
  customerNameInput.value = order.customer_name;
  productNameInput.value = order.product_name;
  statusSelect.value = order.status;
  
  formTitle.textContent = 'Edit Order';
  formSubtitle.textContent = `Modify details for order ID: ${order._id.substring(0, 8)}...`;
  submitBtnText.textContent = 'Save Changes';
  
  cancelEditBtn.classList.remove('hidden');
  customerNameInput.focus();
  
  if (window.innerWidth <= 1024) {
    orderForm.scrollIntoView({ behavior: 'smooth' });
  }
};

const exitEditMode = () => {
  editMode = false;
  activeEditId = null;
  orderForm.reset();
  
  formTitle.textContent = 'Create New Order';
  formSubtitle.textContent = 'Add a new order record into the database';
  submitBtnText.textContent = 'Create Order';
  
  cancelEditBtn.classList.add('hidden');
  clearErrors();
};

const toggleButtonLoading = (loading) => {
  if (loading) {
    submitBtn.disabled = true;
    submitBtnSpinner.classList.remove('hidden');
  } else {
    submitBtn.disabled = false;
    submitBtnSpinner.classList.add('hidden');
  }
};

const validateForm = () => {
  let isValid = true;
  clearErrors();

  const customerVal = customerNameInput.value.trim();
  const productVal = productNameInput.value.trim();

  if (!customerVal) {
    customerNameError.textContent = 'Customer name cannot be empty';
    isValid = false;
  } else if (customerVal.length < 2) {
    customerNameError.textContent = 'Customer name must be at least 2 characters';
    isValid = false;
  }

  if (!productVal) {
    productNameError.textContent = 'Product name cannot be empty';
    isValid = false;
  }

  return isValid;
};

const clearErrors = () => {
  customerNameError.textContent = '';
  productNameError.textContent = '';
};

const renderTable = () => {
  const searchQuery = searchInput.value.toLowerCase().trim();
  const filterVal = statusFilter.value;

  const filteredOrders = ordersState.filter(order => {
    const matchesSearch = 
      order.customer_name.toLowerCase().includes(searchQuery) ||
      order.product_name.toLowerCase().includes(searchQuery) ||
      order._id.toLowerCase().includes(searchQuery);

    const matchesStatus = filterVal === 'all' || order.status === filterVal;

    return matchesSearch && matchesStatus;
  });

  if (filteredOrders.length === 0) {
    ordersTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          <p>${ordersState.length === 0 ? 'No orders in database. Add one to get started!' : 'No matching records found'}</p>
        </td>
      </tr>
    `;
    displayingCountText.textContent = `Showing 0 of ${ordersState.length} orders`;
    return;
  }

  const rowsHtml = filteredOrders.map(order => {
    const dateStr = formatTimestamp(order.updated_at);
    
    return `
      <tr id="row-${order._id}" class="order-row">
        <td class="row-customer-name">${escapeHtml(order.customer_name)}</td>
        <td class="row-product-name">${escapeHtml(order.product_name)}</td>
        <td>
          <span class="badge badge-${order.status}">${order.status}</span>
        </td>
        <td class="time-cell" title="${new Date(order.updated_at).toLocaleString()}">${dateStr}</td>
        <td>
          <div class="action-buttons">
            <button class="btn-icon btn-edit" title="Edit Order" data-id="${order._id}">✏️</button>
            <button class="btn-icon btn-delete" title="Delete Order" data-id="${order._id}">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  ordersTableBody.innerHTML = rowsHtml;
  displayingCountText.textContent = `Showing ${filteredOrders.length} of ${ordersState.length} orders`;

  ordersTableBody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const orderId = e.currentTarget.getAttribute('data-id');
      const order = ordersState.find(o => o._id === orderId);
      if (order) enterEditMode(order);
    });
  });

  ordersTableBody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const orderId = e.currentTarget.getAttribute('data-id');
      deleteOrder(orderId);
    });
  });
};

const updateStatistics = () => {
  const counts = { pending: 0, shipped: 0, delivered: 0 };
  
  ordersState.forEach(o => {
    if (counts.hasOwnProperty(o.status)) {
      counts[o.status]++;
    }
  });

  countPending.textContent = counts.pending;
  countShipped.textContent = counts.shipped;
  countDelivered.textContent = counts.delivered;
  countTotal.textContent = ordersState.length;
};

const formatTimestamp = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  
  if (isNaN(date.getTime())) return 'Unknown time';

  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);

  if (diffSecs < 10) return 'Just now';
  if (diffSecs < 60) return `${diffSecs}s ago`;
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const escapeHtml = (unsafeStr) => {
  if (typeof unsafeStr !== 'string') return '';
  return unsafeStr
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

const setupFormHandlers = () => {
  orderForm.addEventListener('submit', handleFormSubmit);
  cancelEditBtn.addEventListener('click', exitEditMode);
};

const setupFilterHandlers = () => {
  searchInput.addEventListener('input', debouncedRenderUI);
  statusFilter.addEventListener('change', renderTable);
};
