// Debug-friendly script.js for SmartTrac portal
// - logs status, shows friendly messages in the table area if something fails
// - uses a small fallback dataset so you can confirm rendering works

console.log('[SmartTrac] script.js starting...');

const ticketsHead = document.getElementById('ticketsHead');
const ticketsBody = document.getElementById('ticketsBody');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const severityFilter = document.getElementById('severityFilter');

function domCheck() {
  const missing = [];
  if (!ticketsHead) missing.push('ticketsHead (thead id)');
  if (!ticketsBody) missing.push('ticketsBody (tbody id)');
  if (!searchInput) missing.push('searchInput (input id)');
  if (!statusFilter) missing.push('statusFilter (select id)');
  if (!severityFilter) missing.push('severityFilter (select id)');
  if (missing.length) {
    console.error('[SmartTrac] Missing DOM elements:', missing.join(', '));
    // Show message in body area if possible
    if (ticketsBody) {
      ticketsBody.innerHTML = `<tr><td colspan="50" style="padding:16px;color:#9a1e1e;">
        Error: Missing elements: ${missing.join(', ')}. Check your HTML IDs.
      </td></tr>`;
    } else {
      // fallback alert
      console.warn('Missing table elements and cannot display error row.');
    }
    return false;
  }
  return true;
}

if (!domCheck()) {
  // stop further execution if DOM not correct
  throw new Error('Required DOM elements missing - see console log');
}

// utilities
function safePadId(val) {
  if (val == null || val === '') return '#000';
  let s = String(val).trim();
  if (s.startsWith('#')) return s;
  if (s.endsWith('.0')) s = s.slice(0, -2);
  if (/^\d+$/.test(s)) return `#${s.padStart(3,'0')}`;
  return `#${s}`;
}

function renderHeader(keys) {
  ticketsHead.innerHTML = '';
  const tr = document.createElement('tr');
  keys.forEach(k => {
    const th = document.createElement('th');
    th.innerText = (k || '').replace(/_/g, ' ');
    tr.appendChild(th);
  });
  ticketsHead.appendChild(tr);
}

function createCell(key, val) {
  if (!key) return document.createTextNode(val || '');
  const lowKey = key.toLowerCase();
  if (lowKey === 'severity') {
    const span = document.createElement('span');
    span.className = `priority ${(String(val||'').toLowerCase()).replace(/\s+/g,'')}`;
    span.innerText = val || '';
    return span;
  }
  if (lowKey.includes('status')) {
    const span = document.createElement('span');
    span.className = `status ${(String(val||'').toLowerCase()).replace(/\s+/g,'-')}`;
    span.innerText = val || '';
    return span;
  }
  return document.createTextNode(val || '');
}

function renderRows(records, keys) {
  ticketsBody.innerHTML = '';
  if (!records || records.length === 0) {
    ticketsBody.innerHTML = '<tr><td colspan="50" style="padding:16px;color:#666;">No tickets to display.</td></tr>';
    return;
  }
  records.forEach(rec => {
    const tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    tr.addEventListener('click', () => {
      // simple modal fallback: console log details
      console.log('Ticket clicked:', rec);
      // If modal exists, show fields (non-critical)
      const modal = document.getElementById('ticketModal');
      const modalContent = document.getElementById('modalContent');
      if (modal && modalContent) {
        let html = '<h3>Ticket Details</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">';
        Object.keys(rec).forEach(k => {
          html += `<div style="background:#fcfff9;padding:8px;border-radius:6px;"><strong>${k}</strong><div>${rec[k]}</div></div>`;
        });
        html += '</div>';
        modalContent.innerHTML = html;
        modal.style.display = 'block';
      } else {
        alert('Ticket details logged to console. Open devtools console to view.');
      }
    });

    keys.forEach(k => {
      const td = document.createElement('td');
      const val = rec[k] !== undefined ? rec[k] : '';
      td.appendChild(createCell(k,val));
      if (String(val).length > 140) td.classList.add('long');
      tr.appendChild(td);
    });
    ticketsBody.appendChild(tr);
  });
}

// fallback sample data (used if fetch fails)
const sampleData = [
  { Ticket_ID: '#001', DateLogged: '2025-12-01', CSC_Status: 'Open', AssignedTo: 'John Doe', Severity: 'Sev1', Summary: 'Sample ticket A' },
  { Ticket_ID: '#002', DateLogged: '2025-12-02', CSC_Status: 'Closed', AssignedTo: 'Jane Smith', Severity: 'Sev2', Summary: 'Sample ticket B' }
];

function handleData(raw) {
  console.log('[SmartTrac] raw data loaded — items:', (raw||[]).length);
  // normalize to array of objects
  let arr = Array.isArray(raw) ? raw : (raw && raw.records ? raw.records : []);
  if (!Array.isArray(arr) || arr.length === 0) {
    console.warn('[SmartTrac] No records in JSON — falling back to sample data.');
    arr = sampleData;
  }

  // ensure IDs and Severity exist
  arr = arr.map(item => {
    const obj = {};
    Object.keys(item).forEach(k => obj[k] = item[k] === null || item[k] === undefined ? '' : item[k]);
    // find ticket id column heuristically
    const idKey = Object.keys(obj).find(k => /ticket.*id/i.test(k)) || Object.keys(obj)[0];
    obj[idKey] = safePadId(obj[idKey]);
    if (!obj['Severity']) obj['Severity'] = 'Sev2';
    // remove Priority if present
    if (obj.Priority) delete obj.Priority;
    return obj;
  });

  // build keys order: id, Severity, rest
  const sample = arr[0] || {};
  const keys = Object.keys(sample);
  const idKey = keys.find(k => /ticket.*id/i.test(k)) || keys[0];
  const rest = keys.filter(k => k !== idKey && k !== 'Severity');
  const ordered = [idKey, 'Severity', ...rest.filter(k => k !== 'Severity')];

  renderHeader(ordered);
  renderRows(arr, ordered);
}

// Attempt fetch tickets.json
console.log('[SmartTrac] attempting to fetch tickets.json from root...');
fetch('tickets.json', { cache: 'no-store' })
  .then(resp => {
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
    }
    return resp.json();
  })
  .then(json => {
    console.log('[SmartTrac] tickets.json fetched successfully');
    handleData(json);
  })
  .catch(err => {
    console.error('[SmartTrac] Failed to fetch or parse tickets.json:', err);
    // show friendly error inside table area
    ticketsBody.innerHTML = `<tr><td colspan="50" style="padding:16px;color:#9a1e1e;">
      Could not load tickets.json (see console). Using sample data so you can preview the table.
    </td></tr>`;
    // use fallback sample after a short timeout so user sees message
    setTimeout(() => handleData(sampleData), 1100);
  });
const container = document.getElementById('scrollContainer');
let scrollInterval;



