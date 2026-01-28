/**
 * Tasks Extractor for Salesforce
 * Extracts: subject, due date, status, priority, related to, assigned to
 */

import { BaseExtractor } from './baseExtractor.js';

export class TasksExtractor extends BaseExtractor {
    constructor() {
        super('Task');
    }

    /**
     * Extract tasks from list view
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

                const subjectLink = row.querySelector('a[href*="/Task/"], th a, td:first-child a');
                const subject = subjectLink?.textContent?.trim() ||
                    this.getCellValueByHeader(row, headerMap, 'subject');

                if (!subject) continue;

                const relatedTo = this.getCellValueByHeader(row, headerMap, 'related to') ||
                    this.getCellValueByHeader(row, headerMap, 'name') ||
                    this.getCellValueByHeader(row, headerMap, 'related');

                const record = {
                    id,
                    subject,
                    dueDate: this.getCellValueByHeader(row, headerMap, 'due date') ||
                        this.getCellValueByHeader(row, headerMap, 'date'),
                    status: this.getCellValueByHeader(row, headerMap, 'status'),
                    priority: this.getCellValueByHeader(row, headerMap, 'priority'),
                    relatedTo,
                    relatedToType: this.detectRelatedToType(relatedTo),
                    assignee: this.getCellValueByHeader(row, headerMap, 'assigned to') ||
                        this.getCellValueByHeader(row, headerMap, 'owner'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                };

                records.push(record);
            } catch (error) {
                console.warn('Error extracting task row:', error);
            }
        }

        return records;
    }

    /**
     * Detect related to type from record link
     */
    detectRelatedToType(relatedTo) {
        if (!relatedTo) return 'Unknown';

        // Check if there's a link we can inspect
        const relatedLinks = document.querySelectorAll('a[href*="/r/"]');
        for (const link of relatedLinks) {
            if (link.textContent?.trim() === relatedTo) {
                const href = link.getAttribute('href') || '';
                if (href.includes('/Opportunity/') || href.includes('/006')) return 'Opportunity';
                if (href.includes('/Account/') || href.includes('/001')) return 'Account';
                if (href.includes('/Contact/') || href.includes('/003')) return 'Contact';
                if (href.includes('/Lead/') || href.includes('/00Q')) return 'Lead';
            }
        }

        return 'Unknown';
    }

    /**
     * Extract from card layout
     */
    async extractFromCards() {
        const records = [];
        const cards = document.querySelectorAll('[class*="recordCard"], [class*="listItem"], [class*="taskItem"]');

        for (const card of cards) {
            try {
                const id = this.extractRecordIdFromElement(card) || this.generateId();
                const subjectEl = card.querySelector('a[href*="/Task/"], [class*="primaryField"], [class*="subject"], h3');
                const subject = subjectEl?.textContent?.trim();

                if (!subject) continue;

                records.push({
                    id,
                    subject,
                    dueDate: this.getTextContent(card, '[class*="date"], [class*="due"]'),
                    status: this.getTextContent(card, '[class*="status"]'),
                    priority: this.getTextContent(card, '[class*="priority"]'),
                    relatedTo: this.getTextContent(card, '[class*="related"]'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                });
            } catch (error) {
                console.warn('Error extracting task card:', error);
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
            subject: '',
            dueDate: '',
            status: '',
            priority: '',
            relatedTo: '',
            relatedToType: '',
            assignee: '',
            url: window.location.href,
            extractedAt: Date.now(),
        };

        const fieldMappings = {
            'subject': 'subject',
            'due date': 'dueDate',
            'status': 'status',
            'priority': 'priority',
            'related to': 'relatedTo',
            'name': 'relatedTo',
            'assigned to': 'assignee',
            'owner': 'assignee',
        };

        const fieldContainers = document.querySelectorAll(
            'records-record-layout-item, lightning-output-field, [class*="slds-form-element"]'
        );

        for (const container of fieldContainers) {
            const labelEl = container.querySelector('[class*="label"], .slds-form-element__label, dt');
            const valueEl = container.querySelector(
                '[class*="value"], lightning-formatted-text, dd'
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

        if (!record.subject) {
            const headerSubject = document.querySelector(
                '[class*="entityNameTitle"], h1[class*="slds-page-header"], .slds-page-header__title'
            );
            record.subject = headerSubject?.textContent?.trim() || 'Unknown Task';
        }

        record.relatedToType = this.detectRelatedToType(record.relatedTo);

        return [record];
    }

    /**
     * Extract record ID from URL
     */
    extractRecordId() {
        const url = window.location.href;
        const match = url.match(/\/Task\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/r\/Task\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/00T([a-zA-Z0-9]{12,15})/i);
        return match ? match[1] || `00T${match[1]}` : null;
    }
}

export default TasksExtractor;
