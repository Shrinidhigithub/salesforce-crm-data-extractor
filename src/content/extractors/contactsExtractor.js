/**
 * Contacts Extractor for Salesforce
 * Extracts: name, email, phone, account name, title, contact owner, mailing address
 */

import { BaseExtractor } from './baseExtractor.js';

export class ContactsExtractor extends BaseExtractor {
    constructor() {
        super('Contact');
    }

    /**
     * Extract contacts from list view
     */
    async extractFromListView() {
        const records = [];

        await this.waitForElement('table, lightning-datatable', 3000).catch(() => { });

        const tableSelectors = [
            'table[role="grid"] tbody tr',
            'lightning-datatable tbody tr',
            'table.slds-table tbody tr',
        ];

        let rows = [];
        for (const selector of tableSelectors) {
            rows = document.querySelectorAll(selector);
            if (rows.length > 0) break;
        }

        // Debug: show number of rows found
        console.log('Contact ListView: Found ' + rows.length + ' rows');

        if (rows.length === 0) {
            return this.extractFromCards();
        }

        const headerMap = this.getTableHeaders();

        // Debug: show headerMap and first row's cell values in console
        if (rows.length > 0) {
            const firstRowCells = Array.from(rows[0].querySelectorAll('td, [role="gridcell"]')).map(c => c.textContent?.trim());
            console.log('Contact ListView headerMap:', headerMap);
            console.log('First row cells:', firstRowCells);
        }

        // Fuzzy header matching helper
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

                const nameLink = row.querySelector('a[href*="/Contact/"], th a, td:first-child a');
                const name = nameLink?.textContent?.trim() ||
                    getCellFuzzy(row, headerMap, ['name', 'contact name']);

                if (!name) continue;

                const record = {
                    id,
                    name,
                    email: getCellFuzzy(row, headerMap, ['email']),
                    phone: getCellFuzzy(row, headerMap, ['phone', 'business phone', 'mobile']),
                    accountName: getCellFuzzy(row, headerMap, ['account name', 'account', 'account name']),
                    title: getCellFuzzy(row, headerMap, ['title']),
                    owner: getCellFuzzy(row, headerMap, ['contact owner', 'owner']),
                    mailingAddress: getCellFuzzy(row, headerMap, ['mailing address', 'mailing street', 'mailing city']),
                    url: window.location.href,
                    extractedAt: Date.now(),
                };

                records.push(record);
            } catch (error) {
                console.warn('Error extracting contact row:', error);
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
                const nameEl = card.querySelector('a[href*="/Contact/"], [class*="primaryField"], h3');
                const name = nameEl?.textContent?.trim();

                if (!name) continue;

                records.push({
                    id,
                    name,
                    email: this.getTextContent(card, '[class*="email"]'),
                    phone: this.getTextContent(card, '[class*="phone"]'),
                    accountName: this.getTextContent(card, '[class*="account"]'),
                    title: this.getTextContent(card, '[class*="title"]'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                });
            } catch (error) {
                console.warn('Error extracting contact card:', error);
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
            email: '',
            phone: '',
            accountName: '',
            title: '',
            owner: '',
            mailingAddress: '',
            url: window.location.href,
            extractedAt: Date.now(),
        };

        const fieldMappings = {
            'name': 'name',
            'contact name': 'name',
            'email': 'email',
            'phone': 'phone',
            'business phone': 'phone',
            'mobile': 'phone',
            'account name': 'accountName',
            'account': 'accountName',
            'title': 'title',
            'contact owner': 'owner',
            'owner': 'owner',
            'mailing address': 'mailingAddress',
            'mailing street': 'mailingAddress',
        };

        const fieldContainers = document.querySelectorAll(
            'records-record-layout-item, lightning-output-field, [class*="slds-form-element"]'
        );

        for (const container of fieldContainers) {
            const labelEl = container.querySelector('[class*="label"], .slds-form-element__label, dt');
            const valueEl = container.querySelector(
                '[class*="value"], lightning-formatted-text, lightning-formatted-email, lightning-formatted-phone, dd'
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

        if (!record.name) {
            const headerName = document.querySelector(
                '[class*="entityNameTitle"], h1[class*="slds-page-header"], .slds-page-header__title'
            );
            record.name = headerName?.textContent?.trim() || 'Unknown Contact';
        }

        return [record];
    }

    /**
     * Extract record ID from URL
     */
    extractRecordId() {
        const url = window.location.href;
        const match = url.match(/\/Contact\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/r\/Contact\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/003([a-zA-Z0-9]{12,15})/i);
        return match ? match[1] || `003${match[1]}` : null;
    }
}

export default ContactsExtractor;
