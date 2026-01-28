/**
 * Accounts Extractor for Salesforce
 * Extracts: account name, website, phone, industry, type, account owner, annual revenue
 */

import { BaseExtractor } from './baseExtractor.js';

export class AccountsExtractor extends BaseExtractor {
    constructor() {
        super('Account');
    }

    /**
     * Extract accounts from list view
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

        if (rows.length === 0) {
            return this.extractFromCards();
        }

        const headerMap = this.getTableHeaders();

        for (const row of rows) {
            try {
                const id = this.extractRecordIdFromElement(row) || this.generateId();

                const nameLink = row.querySelector('a[href*="/Account/"], th a, td:first-child a');
                const name = nameLink?.textContent?.trim() ||
                    this.getCellValueByHeader(row, headerMap, 'account name') ||
                    this.getCellValueByHeader(row, headerMap, 'name');

                if (!name) continue;

                const revenueStr = this.getCellValueByHeader(row, headerMap, 'annual revenue') ||
                    this.getCellValueByHeader(row, headerMap, 'revenue');

                const record = {
                    id,
                    name,
                    website: this.getCellValueByHeader(row, headerMap, 'website'),
                    phone: this.getCellValueByHeader(row, headerMap, 'phone') ||
                        this.getCellValueByHeader(row, headerMap, 'account phone'),
                    industry: this.getCellValueByHeader(row, headerMap, 'industry'),
                    type: this.getCellValueByHeader(row, headerMap, 'type') ||
                        this.getCellValueByHeader(row, headerMap, 'account type'),
                    owner: this.getCellValueByHeader(row, headerMap, 'account owner') ||
                        this.getCellValueByHeader(row, headerMap, 'owner'),
                    annualRevenue: this.parseCurrency(revenueStr),
                    url: window.location.href,
                    extractedAt: Date.now(),
                };

                records.push(record);
            } catch (error) {
                console.warn('Error extracting account row:', error);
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
                const nameEl = card.querySelector('a[href*="/Account/"], [class*="primaryField"], h3');
                const name = nameEl?.textContent?.trim();

                if (!name) continue;

                records.push({
                    id,
                    name,
                    website: this.getTextContent(card, '[class*="website"]'),
                    phone: this.getTextContent(card, '[class*="phone"]'),
                    industry: this.getTextContent(card, '[class*="industry"]'),
                    type: this.getTextContent(card, '[class*="type"]'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                });
            } catch (error) {
                console.warn('Error extracting account card:', error);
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
            website: '',
            phone: '',
            industry: '',
            type: '',
            owner: '',
            annualRevenue: null,
            url: window.location.href,
            extractedAt: Date.now(),
        };

        const fieldMappings = {
            'account name': 'name',
            'name': 'name',
            'website': 'website',
            'phone': 'phone',
            'account phone': 'phone',
            'industry': 'industry',
            'type': 'type',
            'account type': 'type',
            'account owner': 'owner',
            'owner': 'owner',
            'annual revenue': 'annualRevenue',
            'revenue': 'annualRevenue',
        };

        const fieldContainers = document.querySelectorAll(
            'records-record-layout-item, lightning-output-field, [class*="slds-form-element"]'
        );

        for (const container of fieldContainers) {
            const labelEl = container.querySelector('[class*="label"], .slds-form-element__label, dt');
            const valueEl = container.querySelector(
                '[class*="value"], lightning-formatted-text, lightning-formatted-url, lightning-formatted-phone, dd'
            );

            if (!labelEl || !valueEl) continue;

            const label = labelEl.textContent?.trim().toLowerCase();
            const value = valueEl.textContent?.trim();

            for (const [fieldLabel, propName] of Object.entries(fieldMappings)) {
                if (label?.includes(fieldLabel) && value) {
                    if (propName === 'annualRevenue') {
                        record[propName] = this.parseCurrency(value);
                    } else {
                        record[propName] = value;
                    }
                    break;
                }
            }
        }

        if (!record.name) {
            const headerName = document.querySelector(
                '[class*="entityNameTitle"], h1[class*="slds-page-header"], .slds-page-header__title'
            );
            record.name = headerName?.textContent?.trim() || 'Unknown Account';
        }

        return [record];
    }

    /**
     * Extract record ID from URL
     */
    extractRecordId() {
        const url = window.location.href;
        const match = url.match(/\/Account\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/r\/Account\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/001([a-zA-Z0-9]{12,15})/i);
        return match ? match[1] || `001${match[1]}` : null;
    }
}

export default AccountsExtractor;
