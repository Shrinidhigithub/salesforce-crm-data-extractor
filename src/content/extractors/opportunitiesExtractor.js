/**
 * Opportunities Extractor for Salesforce
 * Extracts: opportunity name, amount, stage, probability, close date, forecast category, owner, account
 */

import { BaseExtractor } from './baseExtractor.js';

export class OpportunitiesExtractor extends BaseExtractor {
    constructor() {
        super('Opportunity');
    }

    /**
     * Extract opportunities from list view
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

                const nameLink = row.querySelector('a[href*="/Opportunity/"], th a, td:first-child a');
                const name = nameLink?.textContent?.trim() ||
                    this.getCellValueByHeader(row, headerMap, 'opportunity name') ||
                    this.getCellValueByHeader(row, headerMap, 'name');

                if (!name) continue;

                const amountStr = this.getCellValueByHeader(row, headerMap, 'amount');
                const probStr = this.getCellValueByHeader(row, headerMap, 'probability') ||
                    this.getCellValueByHeader(row, headerMap, 'probability (%)');

                const record = {
                    id,
                    name,
                    amount: this.parseCurrency(amountStr),
                    stage: this.getCellValueByHeader(row, headerMap, 'stage') ||
                        this.getCellValueByHeader(row, headerMap, 'opportunity stage'),
                    probability: this.parsePercentage(probStr),
                    closeDate: this.getCellValueByHeader(row, headerMap, 'close date'),
                    forecastCategory: this.getCellValueByHeader(row, headerMap, 'forecast category'),
                    owner: this.getCellValueByHeader(row, headerMap, 'opportunity owner') ||
                        this.getCellValueByHeader(row, headerMap, 'owner'),
                    associatedAccount: this.getCellValueByHeader(row, headerMap, 'account name') ||
                        this.getCellValueByHeader(row, headerMap, 'account'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                };

                records.push(record);
            } catch (error) {
                console.warn('Error extracting opportunity row:', error);
            }
        }

        return records;
    }

    /**
     * Extract from Kanban view
     */
    async extractFromKanban() {
        const records = [];

        // Kanban card selectors
        const cardSelectors = [
            'lst-kanban-card',
            '[class*="kanbanCard"]',
            '[class*="opportunityKanban"] [class*="card"]',
            '[class*="pipelineCard"]',
        ];

        let cards = [];
        for (const selector of cardSelectors) {
            cards = document.querySelectorAll(selector);
            if (cards.length > 0) break;
        }

        // Get stage from column headers
        const stageColumns = document.querySelectorAll('[class*="kanbanColumn"], [class*="pipelineColumn"]');
        const stageMap = new Map();

        stageColumns.forEach(column => {
            const headerEl = column.querySelector('[class*="header"], [class*="title"], h2, h3');
            const stageName = headerEl?.textContent?.trim();
            if (stageName) {
                const columnCards = column.querySelectorAll('[class*="card"], [class*="pill"]');
                columnCards.forEach(card => {
                    stageMap.set(card, stageName);
                });
            }
        });

        for (const card of cards) {
            try {
                const id = this.extractRecordIdFromElement(card) || this.generateId();

                const nameEl = card.querySelector('a[href*="/Opportunity/"], [class*="name"], [class*="title"]');
                const name = nameEl?.textContent?.trim();

                if (!name) continue;

                const amountEl = card.querySelector('[class*="amount"], [class*="value"]');
                const amountStr = amountEl?.textContent?.trim();

                const probEl = card.querySelector('[class*="probability"]');
                const probStr = probEl?.textContent?.trim();

                const record = {
                    id,
                    name,
                    amount: this.parseCurrency(amountStr),
                    stage: stageMap.get(card) || this.getTextContent(card, '[class*="stage"]'),
                    probability: this.parsePercentage(probStr),
                    closeDate: this.getTextContent(card, '[class*="date"]'),
                    accountName: this.getTextContent(card, '[class*="account"]'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                };

                records.push(record);
            } catch (error) {
                console.warn('Error extracting kanban card:', error);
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
                const nameEl = card.querySelector('a[href*="/Opportunity/"], [class*="primaryField"], h3');
                const name = nameEl?.textContent?.trim();

                if (!name) continue;

                records.push({
                    id,
                    name,
                    amount: this.parseCurrency(this.getTextContent(card, '[class*="amount"]')),
                    stage: this.getTextContent(card, '[class*="stage"]'),
                    accountName: this.getTextContent(card, '[class*="account"]'),
                    url: window.location.href,
                    extractedAt: Date.now(),
                });
            } catch (error) {
                console.warn('Error extracting opportunity card:', error);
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
            amount: null,
            stage: '',
            probability: null,
            closeDate: '',
            forecastCategory: '',
            owner: '',
            accountName: '',
            url: window.location.href,
            extractedAt: Date.now(),
        };

        const fieldMappings = {
            'opportunity name': 'name',
            'name': 'name',
            'amount': 'amount',
            'stage': 'stage',
            'opportunity stage': 'stage',
            'probability': 'probability',
            'probability (%)': 'probability',
            'close date': 'closeDate',
            'forecast category': 'forecastCategory',
            'opportunity owner': 'owner',
            'owner': 'owner',
            'account name': 'accountName',
            'account': 'accountName',
        };

        const fieldContainers = document.querySelectorAll(
            'records-record-layout-item, lightning-output-field, [class*="slds-form-element"]'
        );

        for (const container of fieldContainers) {
            const labelEl = container.querySelector('[class*="label"], .slds-form-element__label, dt');
            const valueEl = container.querySelector(
                '[class*="value"], lightning-formatted-text, lightning-formatted-number, dd'
            );

            if (!labelEl || !valueEl) continue;

            const label = labelEl.textContent?.trim().toLowerCase();
            const value = valueEl.textContent?.trim();

            for (const [fieldLabel, propName] of Object.entries(fieldMappings)) {
                if (label?.includes(fieldLabel) && value) {
                    if (propName === 'amount') {
                        record[propName] = this.parseCurrency(value);
                    } else if (propName === 'probability') {
                        record[propName] = this.parsePercentage(value);
                    } else {
                        record[propName] = value;
                    }
                    break;
                }
            }
        }

        // Try to get stage from path indicator
        if (!record.stage) {
            const pathStage = document.querySelector(
                '.slds-path__item.slds-is-current [class*="title"], [class*="currentStage"]'
            );
            record.stage = pathStage?.textContent?.trim() || '';
        }

        if (!record.name) {
            const headerName = document.querySelector(
                '[class*="entityNameTitle"], h1[class*="slds-page-header"], .slds-page-header__title'
            );
            record.name = headerName?.textContent?.trim() || 'Unknown Opportunity';
        }

        return [record];
    }

    /**
     * Override main extraction to include Kanban
     */
    async extract() {
        try {
            if (this.isKanbanView()) {
                return await this.extractFromKanban();
            } else if (this.isListView()) {
                return await this.extractFromListView();
            } else if (this.isRecordDetailView()) {
                return await this.extractFromRecordDetail();
            }

            return await this.extractFromListView();
        } catch (error) {
            console.error('Opportunity extraction error:', error);
            throw error;
        }
    }

    /**
     * Extract record ID from URL
     */
    extractRecordId() {
        const url = window.location.href;
        const match = url.match(/\/Opportunity\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/r\/Opportunity\/([a-zA-Z0-9]{15,18})/i) ||
            url.match(/\/006([a-zA-Z0-9]{12,15})/i);
        return match ? match[1] || `006${match[1]}` : null;
    }
}

export default OpportunitiesExtractor;
