/**
 * Content Script for Salesforce CRM Data Extractor (Bundled Version)
 * This is the bundled content script that runs on Salesforce pages
 */

// ============= Object Detector =============
const OBJECT_TYPES = {
    LEAD: 'Lead',
    CONTACT: 'Contact',
    ACCOUNT: 'Account',
    OPPORTUNITY: 'Opportunity',
    TASK: 'Task',
    UNKNOWN: 'Unknown',
};

const VIEW_TYPES = {
    LIST_VIEW: 'ListView',
    RECORD_DETAIL: 'RecordDetail',
    KANBAN: 'Kanban',
    UNKNOWN: 'Unknown',
};

const URL_PATTERNS = {
    [OBJECT_TYPES.LEAD]: [/\/lightning\/o\/Lead\//i, /\/lightning\/r\/Lead\//i, /\/00Q[a-zA-Z0-9]{12,15}/i],
    [OBJECT_TYPES.CONTACT]: [/\/lightning\/o\/Contact\//i, /\/lightning\/r\/Contact\//i, /\/003[a-zA-Z0-9]{12,15}/i],
    [OBJECT_TYPES.ACCOUNT]: [/\/lightning\/o\/Account\//i, /\/lightning\/r\/Account\//i, /\/001[a-zA-Z0-9]{12,15}/i],
    [OBJECT_TYPES.OPPORTUNITY]: [/\/lightning\/o\/Opportunity\//i, /\/lightning\/r\/Opportunity\//i, /\/006[a-zA-Z0-9]{12,15}/i],
    [OBJECT_TYPES.TASK]: [/\/lightning\/o\/Task\//i, /\/lightning\/r\/Task\//i, /\/00T[a-zA-Z0-9]{12,15}/i],
};

function detectObjectTypeFromUrl(url) {
    if (!url) return OBJECT_TYPES.UNKNOWN;
    for (const [objectType, patterns] of Object.entries(URL_PATTERNS)) {
        for (const pattern of patterns) {
            if (pattern.test(url)) return objectType;
        }
    }
    return OBJECT_TYPES.UNKNOWN;
}

function detectViewType(url) {
    if (!url) return VIEW_TYPES.UNKNOWN;
    if (url.includes('/list?')) return VIEW_TYPES.LIST_VIEW;
    if (url.includes('kanban') || url.includes('pipeline')) return VIEW_TYPES.KANBAN;
    if (/\/r\/\w+\/[a-zA-Z0-9]{15,18}\/view/i.test(url)) return VIEW_TYPES.RECORD_DETAIL;
    if (/\/lightning\/o\/\w+\//.test(url)) return VIEW_TYPES.LIST_VIEW;
    return VIEW_TYPES.UNKNOWN;
}

function detectCurrentObject() {
    const url = window.location.href;
    const objectType = detectObjectTypeFromUrl(url);
    return { objectType, viewType: detectViewType(url), url };
}

// ============= Status Indicator (Shadow DOM) =============
const INDICATOR_STYLES = `
  :host { all: initial; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
  .container { position: fixed; top: 20px; right: 20px; z-index: 999999; }
  .indicator { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-radius: 12px;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); box-shadow: 0 10px 40px rgba(0,0,0,0.3);
    color: white; font-size: 14px; animation: slideIn 0.3s ease-out; }
  @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
  @keyframes slideOut { from { transform: translateX(0); opacity: 1; } to { transform: translateX(100%); opacity: 0; } }
  .indicator.hiding { animation: slideOut 0.3s ease-in forwards; }
  .spinner { width: 24px; height: 24px; border: 3px solid rgba(255,255,255,0.2); border-top-color: #00a1e0;
    border-radius: 50%; animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .content { flex: 1; } .title { font-weight: 600; font-size: 14px; color: #fff; }
  .message { font-size: 12px; color: rgba(255,255,255,0.7); }
  .count { background: rgba(0,161,224,0.2); color: #00a1e0; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; }
  .indicator.success { border-left: 4px solid #2e844a; } .indicator.success .title { color: #4ade80; }
  .indicator.error { border-left: 4px solid #ea001e; } .indicator.error .title { color: #f87171; }
  .indicator.extracting { border-left: 4px solid #00a1e0; }
`;

class StatusIndicator {
    constructor() { this.container = null; this.shadowRoot = null; }

    init() {
        const existing = document.getElementById('sf-extractor-indicator');
        if (existing) existing.remove();
        this.container = document.createElement('div');
        this.container.id = 'sf-extractor-indicator';
        this.shadowRoot = this.container.attachShadow({ mode: 'closed' });
        const style = document.createElement('style');
        style.textContent = INDICATOR_STYLES;
        this.shadowRoot.appendChild(style);
        const indicatorContainer = document.createElement('div');
        indicatorContainer.className = 'container';
        indicatorContainer.id = 'indicator-container';
        this.shadowRoot.appendChild(indicatorContainer);
        document.body.appendChild(this.container);
    }

    getContainer() { if (!this.shadowRoot) this.init(); return this.shadowRoot.getElementById('indicator-container'); }

    showExtracting(objectType, message = 'Extracting data...') {
        const container = this.getContainer();
        container.innerHTML = `<div class="indicator extracting"><div class="spinner"></div>
      <div class="content"><div class="title">Extracting ${objectType}</div><div class="message">${message}</div></div></div>`;
    }

    showSuccess(objectType, count) {
        const container = this.getContainer();
        container.innerHTML = `<div class="indicator success">
      <svg style="width:24px;height:24px;fill:#4ade80" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
      <div class="content"><div class="title">${objectType} Extracted</div><div class="message">Extraction complete</div></div>
      <div class="count">${count} records</div></div>`;
        setTimeout(() => this.hide(), 3000);
    }

    showError(objectType, message) {
        const container = this.getContainer();
        container.innerHTML = `<div class="indicator error">
      <svg style="width:24px;height:24px;fill:#f87171" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
      <div class="content"><div class="title">${objectType} Error</div><div class="message">${message}</div></div></div>`;
        setTimeout(() => this.hide(), 5000);
    }

    hide() {
        if (this.container) { this.container.remove(); this.container = null; this.shadowRoot = null; }
    }
}

const statusIndicator = new StatusIndicator();

// ============= Base Extractor =============
class BaseExtractor {
    constructor(objectType) { this.objectType = objectType; }

    async waitForElement(selector, timeout = 3000) {
        return new Promise((resolve) => {
            const el = document.querySelector(selector);
            if (el) return resolve(el);
            const observer = new MutationObserver(() => {
                const el = document.querySelector(selector);
                if (el) { observer.disconnect(); resolve(el); }
            });
            observer.observe(document.body, { childList: true, subtree: true });
            setTimeout(() => { observer.disconnect(); resolve(null); }, timeout);
        });
    }

    getTableHeaders() {
        const headerMap = {};
        // Specific selector for the header row in standard list views
        const headers = Array.from(document.querySelectorAll('th, [role="columnheader"]'));

        headers.forEach((h, i) => {
            // Get visible text, ignoring hidden assistive text
            const clone = h.cloneNode(true);
            clone.querySelectorAll('.slds-assistive-text, .assistiveText').forEach(el => el.remove());
            const text = clone.textContent?.trim() || '';
            const cleanText = text.toLowerCase();

            // Explicit mapping
            if (cleanText.includes('name')) headerMap['name'] = i;
            else if (cleanText.includes('email')) headerMap['email'] = i;
            else if (cleanText.includes('phone')) headerMap['phone'] = i;
            else if (cleanText.includes('company')) headerMap['company'] = i;
            else if (cleanText.includes('account') && !cleanText.includes('owner')) headerMap['account name'] = i;
            else if (cleanText.includes('title')) headerMap['title'] = i;
            else if (cleanText.includes('source')) headerMap['lead source'] = i;
            else if (cleanText.includes('status')) headerMap['status'] = i;
            else if (cleanText.includes('owner')) headerMap['owner'] = i;
            else if (cleanText.includes('mailing')) headerMap['mailing address'] = i;
            else if (cleanText.includes('industry')) headerMap['industry'] = i;
            else if (cleanText.includes('type')) headerMap['type'] = i;
            else if (cleanText.includes('website')) headerMap['website'] = i;
            else if (cleanText.includes('revenue')) headerMap['annual revenue'] = i;
            else if (cleanText.includes('amount')) headerMap['amount'] = i;
            else if (cleanText.includes('stage')) headerMap['stage'] = i;
            else if (cleanText.includes('probability')) headerMap['probability'] = i;
            else if (cleanText.includes('close')) headerMap['close date'] = i;
            else if (cleanText.includes('forecast')) headerMap['forecast category'] = i;
            else if (cleanText.includes('subject')) headerMap['subject'] = i;
            else if (cleanText.includes('due')) headerMap['due date'] = i;
            else if (cleanText.includes('priority')) headerMap['priority'] = i;
            else if (cleanText.includes('related')) headerMap['related to'] = i;
            else if (cleanText.includes('assigned') || cleanText.includes('assignee')) headerMap['assigned to'] = i;

            // Map by index as fallback
            headerMap[i] = cleanText;
        });

        return headerMap;
    }

    getCellValue(row, headerMap, headerName) {
        const target = headerName.toLowerCase();
        let idx = -1;

        // Try exact keys first
        if (headerMap[target] !== undefined) {
            idx = headerMap[target];
        } else {
            // Fuzzy search for the best column index
            for (const [key, value] of Object.entries(headerMap)) {
                if (isNaN(key) && key.includes(target)) {
                    idx = value;
                    break;
                }
            }
        }

        if (idx === -1) return '';

        const cells = row.querySelectorAll('th, td, [role="gridcell"], [role="rowheader"]');
        const cell = cells[idx];
        if (!cell) return '';

        // Try to get name from title attribute first (often has full name in links)
        const link = cell.querySelector('a');
        if (link && link.title) return link.title.trim();
        if (link && link.textContent && link.textContent.trim().length > 3) return link.textContent.trim();

        // Clone node to safely remove assistive text
        const clonedCell = cell.cloneNode(true);
        clonedCell.querySelectorAll('.slds-assistive-text, .assistiveText, button').forEach(el => el.remove());

        let text = clonedCell.textContent?.trim() || '';

        // Remove trailing "Edit" if it somehow survived
        text = text.replace(/Edit$/i, '').trim();

        return text;
    }

    extractRecordIdFromElement(el) {
        const dataId = el.getAttribute('data-recordid') || el.getAttribute('data-row-key-value');
        if (dataId) return dataId;
        const link = el.querySelector('a[href*="/r/"]');
        if (link) { const m = link.getAttribute('href')?.match(/\/r\/\w+\/([a-zA-Z0-9]{15,18})/); if (m) return m[1]; }
        return null;
    }

    generateId() { return `ext_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`; }
    parseCurrency(str) { if (!str) return null; const v = parseFloat(str.replace(/[^0-9.-]/g, '')); return isNaN(v) ? null : v; }
    parsePercentage(str) { if (!str) return null; const v = parseFloat(str.replace(/[^0-9.-]/g, '')); return isNaN(v) ? null : v; }
    isListView() { return !!document.querySelector('lightning-datatable, table[role="grid"]'); }
    isRecordDetail() { return !!document.querySelector('records-record-layout-item, [class*="recordLayout"]'); }
}

// ============= Object Extractors =============
class LeadsExtractor extends BaseExtractor {
    constructor() { super('Lead'); }
    async extract() {
        await this.waitForElement('table, lightning-datatable');
        const rows = document.querySelectorAll('table[role="grid"] tbody tr, lightning-datatable tbody tr');
        if (rows.length === 0) return this.extractDetail();

        const records = [];

        rows.forEach(row => {
            const record = {
                id: this.extractRecordIdFromElement(row) || this.generateId(),
                url: window.location.href,
                extractedAt: Date.now(),
                name: '', company: '', email: '', phone: '', status: '', leadSource: '', owner: ''
            };

            const cells = Array.from(row.querySelectorAll('td, th, [role="gridcell"]'));

            // 1. First, Map all clean texts from cells
            const cellData = cells.map(cell => {
                const label = (cell.getAttribute('data-label') || cell.getAttribute('title') || '').toLowerCase();
                const clone = cell.cloneNode(true);
                clone.querySelectorAll('.slds-assistive-text, .assistiveText, button').forEach(el => el.remove());
                let text = clone.textContent?.trim() || '';
                text = text.replace(/Edit\s+[A-Za-z\s]+$/g, '').trim();
                return { cell, label, text };
            });

            // 2. Extract by Label (Priority 1)
            cellData.forEach(({ cell, label, text }) => {
                if (label.includes('name')) {
                    const link = cell.querySelector('a');
                    record.name = link ? link.textContent.trim() : text;
                }
                else if (label.includes('company')) record.company = text;
                else if (label.includes('email')) record.email = text;
                else if (label.includes('phone')) record.phone = text;
                else if (label.includes('status')) record.status = text;
                else if (label.includes('source')) record.leadSource = text;
                else if (label.includes('owner') || label.includes('alias')) {
                    const link = cell.querySelector('a');
                    record.owner = link?.title || cell.querySelector('img')?.alt || text;
                }
            });

            // 3. Extraction Fallbacks (Priority 2 - Brute Force)
            if (!record.email) {
                const match = cellData.find(d => d.text.includes('@') && d.text.includes('.'));
                if (match) record.email = match.text;
            }

            if (!record.phone) {
                // Look for anything that looks like a phone number (digits and separators)
                const match = cellData.find(d => /[\d]{3,}/.test(d.text) && /^[\d\s\-\+\.\(\)]+$/.test(d.text) && !d.text.includes('@'));
                if (match) record.phone = match.text;
            }

            if (!record.leadSource) {
                // Match against common Salesforce Lead Source defaults
                const commonSources = ['Web', 'Phone Inquiry', 'Partner Referral', 'Purchased List', 'Other', 'Advertisement', 'Word of mouth', 'Trade Show', 'Employee Referral'];
                const match = cellData.find(d => commonSources.some(s => d.text.toLowerCase() === s.toLowerCase()));
                if (match) record.leadSource = match.text;
            }

            if (!record.status) {
                const commonStatuses = ['Open', 'New', 'Working', 'Contacted', 'Closed', 'Converted', 'Qualified', 'Unqualified'];
                const match = cellData.find(d => commonStatuses.some(s => d.text.includes(s)));
                if (match) record.status = match.text;
            }

            if (record.name) records.push(record);
        });

        return records;
    }
    extractDetail() {
        const record = {
            id: this.generateId(), name: document.querySelector('[class*="entityNameTitle"], .slds-page-header__title')?.textContent?.trim() || 'Unknown',
            company: '', email: '', phone: '', status: '', owner: '', url: window.location.href, extractedAt: Date.now()
        };
        return [record];
    }
}

class ContactsExtractor extends BaseExtractor {
    constructor() { super('Contact'); }
    async extract() {
        await this.waitForElement('table, lightning-datatable');
        const rows = document.querySelectorAll('table[role="grid"] tbody tr, lightning-datatable tbody tr');
        if (rows.length === 0) return [{ id: this.generateId(), name: document.querySelector('[class*="entityNameTitle"]')?.textContent?.trim() || 'Unknown', url: window.location.href, extractedAt: Date.now() }];
        const headerMap = this.getTableHeaders();
        const records = [];
        rows.forEach(row => {
            const name = row.querySelector('a[href*="/Contact/"], th a')?.textContent?.trim() || this.getCellValue(row, headerMap, 'name');
            if (!name) return;
            const accountLink = row.querySelector('a[href*="/Account/"]') || row.querySelector('a[href*="/001"]');
            records.push({
                id: this.extractRecordIdFromElement(row) || this.generateId(), name,
                email: this.getCellValue(row, headerMap, 'email'), phone: this.getCellValue(row, headerMap, 'phone'),
                accountName: accountLink ? accountLink.textContent.trim() : (this.getCellValue(row, headerMap, 'account name') || this.getCellValue(row, headerMap, 'account') || this.getCellValue(row, headerMap, 'company')),
                title: this.getCellValue(row, headerMap, 'title'),
                owner: this.getCellValue(row, headerMap, 'contact owner') || this.getCellValue(row, headerMap, 'owner'),
                mailingAddress: this.getCellValue(row, headerMap, 'mailing address') || this.getCellValue(row, headerMap, 'address'),
                url: window.location.href, extractedAt: Date.now()
            });
        });
        return records;
    }
}

class AccountsExtractor extends BaseExtractor {
    constructor() { super('Account'); }
    async extract() {
        await this.waitForElement('table, lightning-datatable');
        const rows = document.querySelectorAll('table[role="grid"] tbody tr, lightning-datatable tbody tr');
        if (rows.length === 0) return [{ id: this.generateId(), name: document.querySelector('[class*="entityNameTitle"]')?.textContent?.trim() || 'Unknown', url: window.location.href, extractedAt: Date.now() }];
        const headerMap = this.getTableHeaders();
        const records = [];
        rows.forEach(row => {
            const name = row.querySelector('a[href*="/Account/"], th a')?.textContent?.trim() || this.getCellValue(row, headerMap, 'account name');
            if (!name) return;
            records.push({
                id: this.extractRecordIdFromElement(row) || this.generateId(), name,
                website: this.getCellValue(row, headerMap, 'website'), phone: this.getCellValue(row, headerMap, 'phone'),
                industry: this.getCellValue(row, headerMap, 'industry'), type: this.getCellValue(row, headerMap, 'type'),
                owner: this.getCellValue(row, headerMap, 'account owner') || this.getCellValue(row, headerMap, 'owner'),
                annualRevenue: this.parseCurrency(this.getCellValue(row, headerMap, 'annual revenue')),
                url: window.location.href, extractedAt: Date.now()
            });
        });
        return records;
    }
}

class OpportunitiesExtractor extends BaseExtractor {
    constructor() { super('Opportunity'); }
    async extract() {
        await this.waitForElement('table, lightning-datatable, [class*="kanban"]');
        // Try Kanban first
        const kanbanCards = document.querySelectorAll('[class*="kanbanCard"], lst-kanban-card');
        if (kanbanCards.length > 0) return this.extractKanban(kanbanCards);

        const rows = document.querySelectorAll('table[role="grid"] tbody tr, lightning-datatable tbody tr');
        if (rows.length === 0) return [{ id: this.generateId(), name: document.querySelector('[class*="entityNameTitle"]')?.textContent?.trim() || 'Unknown', url: window.location.href, extractedAt: Date.now() }];
        const headerMap = this.getTableHeaders();
        const records = [];
        rows.forEach(row => {
            const name = row.querySelector('a[href*="/Opportunity/"], th a')?.textContent?.trim() || this.getCellValue(row, headerMap, 'opportunity name');
            if (!name) return;
            const accountLink = row.querySelector('a[href*="/Account/"]') || row.querySelector('a[href*="/001"]');
            records.push({
                id: this.extractRecordIdFromElement(row) || this.generateId(), name,
                amount: this.parseCurrency(this.getCellValue(row, headerMap, 'amount')),
                stage: this.getCellValue(row, headerMap, 'stage'),
                probability: this.parsePercentage(this.getCellValue(row, headerMap, 'probability')),
                closeDate: this.getCellValue(row, headerMap, 'close date'),
                forecastCategory: this.getCellValue(row, headerMap, 'forecast category'),
                owner: this.getCellValue(row, headerMap, 'opportunity owner') || this.getCellValue(row, headerMap, 'owner'),
                accountName: accountLink ? accountLink.textContent.trim() : (this.getCellValue(row, headerMap, 'account name') || this.getCellValue(row, headerMap, 'account')),
                url: window.location.href, extractedAt: Date.now()
            });
        });
        return records;
    }
    extractKanban(cards) {
        const records = [];
        cards.forEach(card => {
            const name = card.querySelector('a, [class*="name"]')?.textContent?.trim();
            if (!name) return;
            records.push({
                id: this.extractRecordIdFromElement(card) || this.generateId(), name,
                amount: this.parseCurrency(card.querySelector('[class*="amount"]')?.textContent),
                stage: card.closest('[class*="column"]')?.querySelector('[class*="header"], h2, h3')?.textContent?.trim() || '',
                url: window.location.href, extractedAt: Date.now()
            });
        });
        return records;
    }
}

class TasksExtractor extends BaseExtractor {
    constructor() { super('Task'); }
    async extract() {
        await this.waitForElement('table, lightning-datatable');
        const rows = document.querySelectorAll('table[role="grid"] tbody tr, lightning-datatable tbody tr');
        if (rows.length === 0) return [{ id: this.generateId(), subject: document.querySelector('[class*="entityNameTitle"]')?.textContent?.trim() || 'Unknown', url: window.location.href, extractedAt: Date.now() }];
        const headerMap = this.getTableHeaders();
        const records = [];
        rows.forEach(row => {
            const subject = row.querySelector('a[href*="/Task/"], th a')?.textContent?.trim() || this.getCellValue(row, headerMap, 'subject');
            if (!subject) return;
            records.push({
                id: this.extractRecordIdFromElement(row) || this.generateId(), subject,
                dueDate: this.getCellValue(row, headerMap, 'due date'), status: this.getCellValue(row, headerMap, 'status'),
                priority: this.getCellValue(row, headerMap, 'priority'),
                relatedTo: this.getCellValue(row, headerMap, 'related to') || this.getCellValue(row, headerMap, 'name'),
                assignee: this.getCellValue(row, headerMap, 'assigned to') || this.getCellValue(row, headerMap, 'owner'),
                url: window.location.href, extractedAt: Date.now()
            });
        });
        return records;
    }
}

const extractors = {
    [OBJECT_TYPES.LEAD]: new LeadsExtractor(),
    [OBJECT_TYPES.CONTACT]: new ContactsExtractor(),
    [OBJECT_TYPES.ACCOUNT]: new AccountsExtractor(),
    [OBJECT_TYPES.OPPORTUNITY]: new OpportunitiesExtractor(),
    [OBJECT_TYPES.TASK]: new TasksExtractor(),
};

// ============= Message Handler =============
async function extractCurrentObject() {
    const detection = detectCurrentObject();
    if (detection.objectType === OBJECT_TYPES.UNKNOWN) {
        throw new Error('Could not detect Salesforce object type. Please navigate to Leads, Contacts, Accounts, Opportunities, or Tasks.');
    }
    const extractor = extractors[detection.objectType];
    if (!extractor) throw new Error(`No extractor for ${detection.objectType}`);

    statusIndicator.showExtracting(detection.objectType, `Scanning ${detection.viewType}...`);
    try {
        const records = await extractor.extract();
        statusIndicator.showSuccess(detection.objectType, records.length);
        return { objectType: detection.objectType, viewType: detection.viewType, records, url: detection.url };
    } catch (error) {
        statusIndicator.showError(detection.objectType, error.message);
        throw error;
    }
}

function getPageInfo() {
    const detection = detectCurrentObject();
    return { objectType: detection.objectType, viewType: detection.viewType, url: window.location.href, title: document.title, isSalesforce: true };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const { type } = message;

    if (type === 'EXTRACT_DATA') {
        extractCurrentObject()
            .then(data => sendResponse({ success: true, data }))
            .catch(err => sendResponse({ success: false, error: err.message }));
        return true;
    }

    if (type === 'DETECT_OBJECT_TYPE' || type === 'GET_STATUS') {
        sendResponse({ success: true, data: getPageInfo() });
        return false;
    }

    return false;
});

console.log('Salesforce CRM Extractor: Content script loaded');
