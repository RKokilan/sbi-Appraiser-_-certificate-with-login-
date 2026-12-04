const ALLOWED_CUSTOMERS = [
  { name: 'kokilan', mobile: '7373254532' },
  { name: 'babu', mobile: '9443526661' }
];

let branchEditable = false;
let rateEditable = false;

const STORAGE_KEYS = {
  branch: 'sbi_appraiser_branch_v3',
  rates: 'sbi_appraiser_rates_v3',
  auth: 'sbi_appraiser_auth_v2'
};

const initialRows = [
  { desc: '', gross: '', stone: '', purity: '', net: '' },
  { desc: '', gross: '', stone: '', purity: '', net: '' },
  { desc: '', gross: '', stone: '', purity: '', net: '' },
  { desc: '', gross: '', stone: '', purity: '', net: '' },
  { desc: '', gross: '', stone: '', purity: '', net: '' },
  { desc: '', gross: '', stone: '', purity: '', net: '' },
  { desc: '', gross: '', stone: '', purity: '', net: '' }
];

function normalizeName(val) {
  return String(val || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeMobile(val) {
  return String(val || '').replace(/\D/g, '');
}

function mergeCustomersFromJson() {
  try {
    fetch('./customers.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (list) {
        if (Array.isArray(list)) {
          list.forEach(function (item) {
            if (item && item.name && item.mobile) {
              const exists = ALLOWED_CUSTOMERS.some(function (c) {
                return (
                  normalizeName(c.name) === normalizeName(item.name) &&
                  normalizeMobile(c.mobile) === normalizeMobile(item.mobile)
                );
              });
              if (!exists) {
                ALLOWED_CUSTOMERS.push({
                  name: item.name,
                  mobile: item.mobile
                });
              }
            }
          });
        }
      })
      .catch(function () {});
  } catch (e) {}
}

function setCookieData(name, valueStr, days) {
  try {
    const expires = new Date(Date.now() + days * 86400000).toUTCString();
    document.cookie =
      encodeURIComponent(name) +
      '=' +
      encodeURIComponent(valueStr) +
      '; expires=' +
      expires +
      '; path=/; SameSite=Lax';
  } catch (e) {}
}

function getCookieData(name) {
  try {
    const target = encodeURIComponent(name) + '=';
    const parts = document.cookie ? document.cookie.split(';') : [];
    for (let i = 0; i < parts.length; i++) {
      let part = parts[i].trim();
      if (part.indexOf(target) === 0) {
        return decodeURIComponent(part.substring(target.length));
      }
    }
  } catch (e) {}
  return null;
}

function writePersistentData(key, obj) {
  const raw = JSON.stringify(obj);
  try {
    localStorage.setItem(key, raw);
  } catch (e) {}
  setCookieData(key, raw, 365);
  try {
    let winStore = {};
    if (window.name && window.name.startsWith('{')) {
      winStore = JSON.parse(window.name);
    }
    winStore[key] = obj;
    window.name = JSON.stringify(winStore);
  } catch (e) {}
}

function readPersistentData(key) {
  try {
    const lsVal = localStorage.getItem(key);
    if (lsVal) return JSON.parse(lsVal);
  } catch (e) {}
  try {
    const ckVal = getCookieData(key);
    if (ckVal) return JSON.parse(ckVal);
  } catch (e) {}
  try {
    if (window.name && window.name.startsWith('{')) {
      const winStore = JSON.parse(window.name);
      if (winStore && winStore[key]) return winStore[key];
    }
  } catch (e) {}
  return null;
}

function isCustomerAllowed(nameInput, mobileInput) {
  const cleanName = normalizeName(nameInput);
  const cleanMobile = normalizeMobile(mobileInput);
  if (!cleanName || !cleanMobile) return false;

  return ALLOWED_CUSTOMERS.some(function (cust) {
    return (
      normalizeName(cust.name) === cleanName &&
      normalizeMobile(cust.mobile) === cleanMobile
    );
  });
}

function setAppUnlockedState(unlocked) {
  const overlay = document.getElementById('customerGateOverlay');
  const wrapper = document.getElementById('appContentWrapper');

  if (unlocked) {
    if (overlay) overlay.classList.add('hidden');
    if (wrapper) {
      wrapper.classList.remove('app-locked');
      wrapper.classList.add('app-unlocked');
    }
  } else {
    if (overlay) overlay.classList.remove('hidden');
    if (wrapper) {
      wrapper.classList.remove('app-unlocked');
      wrapper.classList.add('app-locked');
    }
  }
}

function handleCustomerUnlock(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  const nameEl = document.getElementById('gateName');
  const mobileEl = document.getElementById('gateMobile');
  const errorEl = document.getElementById('gateError');

  const enteredName = nameEl ? nameEl.value : '';
  const enteredMobile = mobileEl ? mobileEl.value : '';

  if (isCustomerAllowed(enteredName, enteredMobile)) {
    if (errorEl) errorEl.textContent = '';
    writePersistentData(STORAGE_KEYS.auth, {
      verified: true,
      name: normalizeName(enteredName),
      mobile: normalizeMobile(enteredMobile)
    });
    setAppUnlockedState(true);
    resizeAllRows();
    calculateAll();
  } else {
    if (errorEl) {
      errorEl.textContent = 'Name or mobile number does not match.';
    }
  }

  return false;
}

function checkExistingCustomerAuth() {
  const savedAuth = readPersistentData(STORAGE_KEYS.auth);
  if (
    savedAuth &&
    savedAuth.verified === true &&
    isCustomerAllowed(savedAuth.name, savedAuth.mobile)
  ) {
    setAppUnlockedState(true);
    return true;
  }
  setAppUnlockedState(false);
  return false;
}

function syncFooterBranch(nameVal, codeVal) {
  const fName = document.getElementById('footerBranchName');
  const fCode = document.getElementById('footerBranchCode');
  if (fName) fName.value = nameVal || '';
  if (fCode) fCode.value = codeVal || '';
}

function saveBranchToStorage() {
  const bName = document.getElementById('branchName');
  const bCode = document.getElementById('branchCode');
  if (!bName || !bCode) return;

  const data = {
    branchName: bName.value,
    branchCode: bCode.value
  };
  writePersistentData(STORAGE_KEYS.branch, data);
  syncFooterBranch(bName.value, bCode.value);
}

function saveRatesToStorage() {
  const r22 = document.getElementById('rate22');
  const r20 = document.getElementById('rate20');
  const r18 = document.getElementById('rate18');
  if (!r22 || !r20 || !r18) return;

  const data = {
    rate22: r22.value,
    rate20: r20.value,
    rate18: r18.value
  };
  writePersistentData(STORAGE_KEYS.rates, data);
}

function toggleBranchEdit() {
  branchEditable = !branchEditable;
  const bName = document.getElementById('branchName');
  const bCode = document.getElementById('branchCode');
  const btn = document.getElementById('editBranchBtn');

  if (bName) bName.readOnly = !branchEditable;
  if (bCode) bCode.readOnly = !branchEditable;
  if (btn) {
    btn.textContent = branchEditable ? 'Save Branch' : 'Edit Branch';
  }

  syncFooterBranch(bName ? bName.value : '', bCode ? bCode.value : '');

  if (!branchEditable) {
    saveBranchToStorage();
  } else if (bName) {
    bName.focus();
  }
}

function toggleRateEdit() {
  rateEditable = !rateEditable;
  const r22 = document.getElementById('rate22');
  const r20 = document.getElementById('rate20');
  const r18 = document.getElementById('rate18');
  const btn = document.getElementById('editRateBtn');

  if (r22) r22.readOnly = !rateEditable;
  if (r20) r20.readOnly = !rateEditable;
  if (r18) r18.readOnly = !rateEditable;
  if (btn) {
    btn.textContent = rateEditable ? 'Save Rate' : 'Edit Rate';
  }

  if (!rateEditable) {
    saveRatesToStorage();
    calculateAll();
  } else if (r22) {
    r22.focus();
  }
}

function resizeRowHeight(row) {
  if (!row) return;
  const input = row.querySelector('.desc');
  if (!input) return;

  const text = input.value || '';
  const trimmedLen = text.trim().length;
  const lines = Math.max(1, Math.ceil(trimmedLen / 20));
  const rowHeight = Math.max(30, lines * 22 + 8);

  input.style.height = '24px';
  row.style.height = rowHeight + 'px';

  const oldWrappedView = row.querySelector('.desc-wrapped-view');
  if (oldWrappedView) {
    oldWrappedView.style.display = 'none';
    oldWrappedView.textContent = '';
  }
}

function resizeAllRows() {
  document.querySelectorAll('#tableBody tr').forEach(function (row) {
    resizeRowHeight(row);
  });
}

function applyPrintFormatting() {
  document.querySelectorAll('#tableBody tr').forEach(function (row) {
    const input = row.querySelector('.desc');
    const colBox = row.querySelector('.desc-col-box');
    if (!input || !colBox) return;

    const oldWrappedView = row.querySelector('.desc-wrapped-view');
    if (oldWrappedView) {
      oldWrappedView.style.display = 'none';
      oldWrappedView.textContent = '';
    }

    const val = input.value || '';
    let printOut = colBox.querySelector('.js-print-desc');
    if (!printOut) {
      printOut = document.createElement('div');
      printOut.className = 'js-print-desc';
      colBox.appendChild(printOut);
    }

    printOut.textContent = val;
    printOut.style.display = 'block';
    printOut.style.visibility = 'visible';
    printOut.style.opacity = '1';
    printOut.style.textAlign = 'left';
    printOut.style.fontSize = '12.5px';
    printOut.style.fontWeight = '800';
    printOut.style.lineHeight = '1.35';
    printOut.style.whiteSpace = 'normal';
    printOut.style.wordBreak = 'break-word';
    printOut.style.overflowWrap = 'anywhere';
    printOut.style.color = '#000';
    printOut.style.padding = '2px 0';

    input.style.setProperty('display', 'none', 'important');
    row.style.height = 'auto';
  });

  const branchEls = document.querySelectorAll(
    '.branch-line, .branch-line input, .branch-line span, .place-line, .place-line input, .place-line span, #branchName, #branchCode, #footerBranchName, #footerBranchCode'
  );
  branchEls.forEach(function (el) {
    el.dataset.origFontSize = el.style.fontSize || '';
    el.style.fontSize = '15px';
  });
}

function restoreAfterPrint() {
  document.querySelectorAll('#tableBody tr').forEach(function (row) {
    const input = row.querySelector('.desc');
    const colBox = row.querySelector('.desc-col-box');
    if (!input || !colBox) return;

    const printOut = colBox.querySelector('.js-print-desc');
    if (printOut) {
      printOut.style.display = 'none';
    }

    input.style.removeProperty('display');
  });

  const branchEls = document.querySelectorAll(
    '.branch-line, .branch-line input, .branch-line span, .place-line, .place-line input, .place-line span, #branchName, #branchCode, #footerBranchName, #footerBranchCode'
  );
  branchEls.forEach(function (el) {
    el.style.fontSize = el.dataset.origFontSize || '';
  });

  resizeAllRows();
}

function addRow(data) {
  const rowData = data || { desc: '', gross: '', stone: '', purity: '', net: '' };
  const tbody = document.getElementById('tableBody');
  const tr = document.createElement('tr');

  tr.innerHTML =
    '<td class="sl-no"></td>' +
    '<td>' +
      '<div class="desc-wrapper">' +
        '<div class="desc-col-box">' +
          '<input type="text" class="desc" list="ornamentList" value="' + (rowData.desc || '') + '" placeholder="Select / Type Item" oninput="resizeRowHeight(this.closest(\'tr\')); calculateAll();" />' +
        '</div>' +
        '<div class="row-btns no-print">' +
          '<button type="button" class="btn-green" title="Increase Qty" onclick="adjustCount(this, 1)">+</button>' +
          '<button type="button" class="btn-red" title="Decrease Qty" onclick="adjustCount(this, -1)">-</button>' +
          '<button type="button" class="btn-dark" title="Delete Row" onclick="deleteRow(this)">x</button>' +
        '</div>' +
      '</div>' +
    '</td>' +
    '<td><input type="number" class="gross" value="' + (rowData.gross || '') + '" step="0.001" oninput="calculateAll()" /></td>' +
    '<td><input type="number" class="stone" value="' + (rowData.stone || '') + '" step="0.001" oninput="calculateAll()" /></td>' +
    '<td>' +
      '<select class="purity" onchange="calculateAll()">' +
        '<option value="" ' + (rowData.purity === '' ? 'selected' : '') + '></option>' +
        '<option value="22" ' + (rowData.purity === '22' ? 'selected' : '') + '>22</option>' +
        '<option value="20" ' + (rowData.purity === '20' ? 'selected' : '') + '>20</option>' +
        '<option value="18" ' + (rowData.purity === '18' ? 'selected' : '') + '>18</option>' +
      '</select>' +
    '</td>' +
    '<td><input type="number" class="net" value="' + (rowData.net || '') + '" step="0.001" oninput="calculateAll()" /></td>' +
    '<td class="market-val"></td>';

  tbody.appendChild(tr);
  resizeRowHeight(tr);
  updateSerialNumbers();
  calculateAll();
}

function adjustCount(btn, change) {
  const row = btn.closest('tr');
  const input = row.querySelector('.desc');
  const text = input.value.trim();
  if (!text) return;

  const match = text.match(/^(.*?)\s*-\s*(\d+)$/);
  if (match) {
    const name = match[1];
    const count = Math.max(1, parseInt(match[2], 10) + change);
    input.value = name + ' - ' + count;
  } else if (change > 0) {
    input.value = text + ' - 1';
  }
  resizeRowHeight(row);
  calculateAll();
}

function deleteRow(btn) {
  btn.closest('tr').remove();
  updateSerialNumbers();
  calculateAll();
}

function shuffleRows() {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  const rows = Array.from(tbody.querySelectorAll('tr'));
  if (rows.length < 2) return;

  const rowDataList = rows.map(function (row) {
    return {
      desc: row.querySelector('.desc') ? row.querySelector('.desc').value : '',
      gross: row.querySelector('.gross') ? row.querySelector('.gross').value : '',
      stone: row.querySelector('.stone') ? row.querySelector('.stone').value : '',
      purity: row.querySelector('.purity') ? row.querySelector('.purity').value : '',
      net: row.querySelector('.net') ? row.querySelector('.net').value : ''
    };
  });

  const filledIndices = [];
  rowDataList.forEach(function (item, idx) {
    if (
      item.desc.trim() !== '' ||
      item.gross.trim() !== '' ||
      item.stone.trim() !== '' ||
      item.purity.trim() !== '' ||
      item.net.trim() !== ''
    ) {
      filledIndices.push(idx);
    }
  });

  if (filledIndices.length < 2) {
    alert('Please fill at least 2 rows to shuffle order.');
    return;
  }

  const shuffledValues = filledIndices.map(function (idx) {
    return {
      desc: rowDataList[idx].desc,
      gross: rowDataList[idx].gross,
      stone: rowDataList[idx].stone,
      purity: rowDataList[idx].purity,
      net: rowDataList[idx].net
    };
  });

  const originalSnapshot = JSON.stringify(shuffledValues);
  let attempts = 0;

  do {
    for (let i = shuffledValues.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = shuffledValues[i];
      shuffledValues[i] = shuffledValues[j];
      shuffledValues[j] = temp;
    }
    attempts++;
  } while (JSON.stringify(shuffledValues) === originalSnapshot && attempts < 25);

  filledIndices.forEach(function (rowIdx, pos) {
    const targetRow = rows[rowIdx];
    const data = shuffledValues[pos];

    const descEl = targetRow.querySelector('.desc');
    const grossEl = targetRow.querySelector('.gross');
    const stoneEl = targetRow.querySelector('.stone');
    const purityEl = targetRow.querySelector('.purity');
    const netEl = targetRow.querySelector('.net');

    if (descEl) {
      descEl.value = data.desc;
      descEl.setAttribute('value', data.desc);
    }
    if (grossEl) {
      grossEl.value = data.gross;
      grossEl.setAttribute('value', data.gross);
    }
    if (stoneEl) {
      stoneEl.value = data.stone;
      stoneEl.setAttribute('value', data.stone);
    }
    if (purityEl) {
      purityEl.value = data.purity;
    }
    if (netEl) {
      netEl.value = data.net;
      netEl.setAttribute('value', data.net);
    }

    resizeRowHeight(targetRow);
  });

  updateSerialNumbers();
  calculateAll();
}

function updateSerialNumbers() {
  const rows = document.querySelectorAll('#tableBody tr');
  rows.forEach(function (row, idx) {
    const slCell = row.querySelector('.sl-no');
    if (slCell) slCell.textContent = idx + 1;
  });
}

function calculateAll() {
  const r22El = document.getElementById('rate22');
  const r20El = document.getElementById('rate20');
  const r18El = document.getElementById('rate18');

  const rates = {
    '22': r22El ? (parseFloat(r22El.value) || 0) : 0,
    '20': r20El ? (parseFloat(r20El.value) || 0) : 0,
    '18': r18El ? (parseFloat(r18El.value) || 0) : 0
  };

  let totalQty = 0;
  let totalGross = 0;
  let totalStone = 0;
  let totalNet = 0;
  let totalValue = 0;

  const rows = document.querySelectorAll('#tableBody tr');
  rows.forEach(function (row) {
    const descEl = row.querySelector('.desc');
    const grossEl = row.querySelector('.gross');
    const stoneEl = row.querySelector('.stone');
    const purityEl = row.querySelector('.purity');
    const netEl = row.querySelector('.net');
    const valCell = row.querySelector('.market-val');

    const descText = descEl ? descEl.value.trim() : '';
    const gross = grossEl ? (parseFloat(grossEl.value) || 0) : 0;
    const stone = stoneEl ? (parseFloat(stoneEl.value) || 0) : 0;
    const purity = purityEl ? purityEl.value.trim() : '';
    const net = netEl ? (parseFloat(netEl.value) || 0) : 0;

    if (descText !== '') {
      const qtyMatch = descText.match(/-\s*(\d+)\s*$/);
      totalQty += qtyMatch ? parseInt(qtyMatch[1], 10) : 1;
    }

    if (net > 0 && rates[purity]) {
      const val = net * rates[purity];
      if (valCell) valCell.textContent = val.toFixed(2);
      totalValue += val;
    } else {
      if (valCell) valCell.textContent = '';
    }

    totalGross += gross;
    totalStone += stone;
    totalNet += net;
  });

  const qtyEl = document.getElementById('totalQty');
  const grossEl = document.getElementById('totalGross');
  const stoneEl = document.getElementById('totalStone');
  const netEl = document.getElementById('totalNet');
  const valEl = document.getElementById('totalValue');

  if (qtyEl) qtyEl.textContent = totalQty > 0 ? totalQty : '';
  if (grossEl) grossEl.textContent = totalGross > 0 ? totalGross.toFixed(3) : '';
  if (stoneEl) stoneEl.textContent = totalStone > 0 ? totalStone.toFixed(3) : '';
  if (netEl) netEl.textContent = totalNet > 0 ? totalNet.toFixed(3) : '';
  if (valEl) valEl.textContent = totalValue > 0 ? totalValue.toFixed(2) : '';
}

function applySavedSettingsToUI() {
  const savedBranch = readPersistentData(STORAGE_KEYS.branch);
  if (savedBranch) {
    const bName = document.getElementById('branchName');
    const bCode = document.getElementById('branchCode');
    if (bName && savedBranch.branchName !== undefined) bName.value = savedBranch.branchName;
    if (bCode && savedBranch.branchCode !== undefined) bCode.value = savedBranch.branchCode;
    syncFooterBranch(
      bName ? bName.value : '',
      bCode ? bCode.value : ''
    );
  }

  const savedRates = readPersistentData(STORAGE_KEYS.rates);
  if (savedRates) {
    const r22 = document.getElementById('rate22');
    const r20 = document.getElementById('rate20');
    const r18 = document.getElementById('rate18');
    if (r22 && savedRates.rate22 !== undefined) r22.value = savedRates.rate22;
    if (r20 && savedRates.rate20 !== undefined) r20.value = savedRates.rate20;
    if (r18 && savedRates.rate18 !== undefined) r18.value = savedRates.rate18;
  }
}

function resetForm() {
  document.getElementById('ledgerNo').value = '';
  document.getElementById('accNo').value = '';
  document.getElementById('custName').value = '';
  document.getElementById('guardianName').value = '';
  document.getElementById('custAddress').value = '';
  document.getElementById('scrutinyDate').value = '';
  document.getElementById('footerDate').value = '';

  const tbody = document.getElementById('tableBody');
  tbody.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    addRow(initialRows[i] || { desc: '', gross: '', stone: '', purity: '', net: '' });
  }

  applySavedSettingsToUI();
  resizeAllRows();
  calculateAll();
}

function loadSavedSettings() {
  try {
    applySavedSettingsToUI();

    const tbody = document.getElementById('tableBody');
    if (tbody && tbody.children.length === 0) {
      for (let i = 0; i < 7; i++) {
        addRow(initialRows[i] || { desc: '', gross: '', stone: '', purity: '', net: '' });
      }
    }

    resizeAllRows();
    calculateAll();

    const gateForm = document.getElementById('customerGateForm');
    if (gateForm) {
      gateForm.addEventListener('submit', handleCustomerUnlock);
    }

    const submitBtn = document.getElementById('gateSubmitBtn');
    if (submitBtn) {
      submitBtn.addEventListener('click', function (e) {
        handleCustomerUnlock(e);
      });
    }

    checkExistingCustomerAuth();
    mergeCustomersFromJson();
  } catch (err) {
    console.error('Error loading saved settings:', err);
  }
}

window.addEventListener('DOMContentLoaded', loadSavedSettings);
window.addEventListener('beforeprint', applyPrintFormatting);
window.addEventListener('afterprint', restoreAfterPrint);
