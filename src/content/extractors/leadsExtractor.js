/**
 * Leads Extractor for Salesforce
 * Extracts: name, company, email, phone, lead source, lead status, lead owner
 */

import { BaseExtractor } from './baseExtractor.js';

export class LeadsExtractor extends BaseExtractor {
    constructor() {
        super('Lead');
    }

    /**
     * Extract leads from list view
     */
    async extractFromListView() {
        const records = [];

        // Wait for table to load
        await this.waitForElement('table, lightning-datatable, [class*="listView"]', 3000).catch(() => { });

        // Try multiple table selectors
        const tableSelectors = [
            'table[role="grid"] tbody tr',
            'lightning-datatable tbody tr',
            '[class*="listViewContent"] tr',
            'table.slds-table tbody tr',
        ];

        let rows = [];
        for (const selector of tableSelectors) {
            rows = document.querySelectorAll(selector);
            if (rows.length > 0) break;
        }

        if (rows.length === 0) {
            // Try alternative: individual record cards
            return this.extractFromCards();
        }

        const headerMap = this.getTableHeaders();

        // Debug: show headerMap and first row's cell values in alert
        if (rows.length > 0) {
            const firstRowCells = Array.from(rows[0].querySelectorAll('td, [role="gridcell"]')).map(c => c.textContent?.trim());
            alert('Lead ListView headerMap: ' + JSON.stringify(headerMap) + '\nFirst row cells: ' + JSON.stringify(firstRowCells));
        }

        // Helper for fuzzy header matching
        const getCellFuzzy = (row, headerMap, possibleNames) => {
            for (const name of possibleNames) {
                // Try exact
                let val = this.getCellValueByHeader(row, headerMap, name);
                if (val) return val;
                // Try partial match
                for (const key in headerMap) {
                    if (key.includes(name.toLowerCase())) {
                        val = this.getCellValueByHeader(row, headerMap, key);
                        if (val) return val;
                    }
                }
            }
            return '';
        };

        for (const row of rows) {
            try {
                const id = this.extractRecordIdFromElement(row) || this.generateId();

                // Get name - usually first column with a link
                const nameLink = row.querySelector('a[href*="/Lead/"], th a, td:first-child a');
                const name = nameLink?.textContent?.trim() ||
                    getCellFuzzy(row, headerMap, ['name', 'lead name']);

                if (!name) continue;

                // Debug: log row cells
                const cells = row.querySelectorAll('td, [role="gridcell"]');
                const cellVals = Array.from(cells).map(c => c.textContent?.trim());
                console.debug('Lead row cells:', cellVals);

                const record = {
                    id,
                    name,
                    company: getCellFuzzy(row, headerMap, ['company', 'company / account', 'account']),
                    email: getCellFuzzy(row, headerMap, ['email']),
                    phone: getCellFuzzy(row, headerMap, ['phone', 'mobile', 'phone number', 'work phone']),
                    leadSource: getCellFuzzy(row, headerMap, ['lead source', 'source', 'source type']),
                    leadStatus: getCellFuzzy(row, headerMap, ['lead status', 'status']),
                    owner: getCellFuzzy(row, headerMap, ['lead owner', 'owner']),
                    url: window.location.href,
                    extractedAt: Date.now(),
                };

                records.push(record);
            } catch (error) {
                console.warn('Error extracting lead row:', error);
            }
        }

        return records;
    }

    /**
     * Extract from card layout
     */
    async extractFromCards() {
        const records = [];
        const cards = document.querySelectorAll('[class*="recordCard"], [class*="listItem"]');

        for (const card of cards) {
            try {
                const id = this.extractRecordIdFromElement(card) || this.generateId();
                const nameEl = card.querySelector('a[href*="/Lead/"], [class*="primaryField"], h3');
                const name = nameEl?.textContent?.trim();

                if (!name) continue;

                // Try to get leadSource with more selectors
                let leadSource = this.getTextContent(card, '[class*="leadSource"]') || this.getTextContent(card, '[data-field="LeadSource"]');
                if (!leadSource) {
                    // Try to find by label
                    const labelEls = card.querySelectorAll('span, div, label');
                    for (const labelEl of labelEls) {
                        if (labelEl.textContent?.toLowerCase().includes('source')) {
                            // Try next sibling or parent
                            let val = labelEl.nextElementSibling?.textContent?.trim();
                            if (!val && labelEl.parentElement) {
                                val = labelEl.parentElement.querySelector('span:not([class*="label"])')?.textContent?.trim();
                            }
                            if (val) {
                                leadSource = val;
                                break;
                            }
                        }
                    }
                }

                records.push({
                    id,
                    name,
                    company: this.getTextContent(card, '[class*="company"]'),
                    email: this.getTextContent(card, '[class*="email"]'),
                    phone: this.getTextContent(card, '[class*="phone"]'),
                    leadSource,
                    leadStatus: this.getTextContent(card, '[class*="status"]'),
                    owner: this.getTextContent(card, '[class*="owner"]'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                });
            } catch (error) {
                console.warn('Error extracting lead card:', error);
            }
        }

        return records;
    }

    /**
     * Extract from record detail page
     */
    async extractFromRecordDetail() {
        const record = {
            id: this.extractRecordId() || this.generateId(),
            name: '',
            company: '',
            email: '',
            phone: '',
            leadSource: '',
            leadStatus: '',
            owner: '',
            url: window.location.href,
            extractedAt: Date.now(),
        };

        // Field label to property mapping
        const fieldMappings = {
            'name': 'name',
            'lead name': 'name',
            'company': 'company',
            'email': 'email',
            'phone': 'phone',
            'mobile': 'phone',
            'lead source': 'leadSource',
            'lead status': 'leadStatus',
            'status': 'leadStatus',
            'lead owner': 'owner',
            'owner': 'owner',
        };

        // Try to extract from record detail layout
        const fieldContainers = document.querySelectorAll(
            'records-record-layout-item, lightning-output-field, [class*="slds-form-element"]'
        );

        for (const container of fieldContainers) {
            const labelEl = container.querySelector(
                '[class*="label"], .slds-form-element__label, dt'
            );
            const valueEl = container.querySelector(
                '[class*="value"], lightning-formatted-text, lightning-formatted-email, lightning-formatted-phone, dd, [class*="outputField"]'
            );

            if (!labelEl || !valueEl) continue;

            const label = labelEl.textContent?.trim().toLowerCase();
            const value = valueEl.textContent?.trim();

            for (const [fieldLabel, propName] of Object.entries(fieldMappings)) {
                if (label?.includes(fieldLabel) && value) {
                    record[propName] = value;
                    break;
                }
            }
        }

        // Get name from page header if not found
        if (!record.name) {
            const headerName = document.querySelector(
                '[class*="entityNameTitle"], h1[class*="slds-page-header"], .slds-page-header__title'
            );
            record.name = headerName?.textContent?.trim() || 'Unknown Lead';
        }

        return [record];
    }

    /**
     * Extract record ID from URL
     */
    extractRecordId() {
        const url = window.location.href;
        const match = url.match(/\/Lead\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/r\/Lead\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/00Q([a-zA-Z0-9]{12,15})/i);
        return match ? match[1] || `00Q${match[1]}` : null;
    }
}

export default LeadsExtractor;
