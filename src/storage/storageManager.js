/**
 * Storage Manager for Salesforce CRM Data Extractor
 * Handles all chrome.storage.local operations with deduplication and race condition handling
 */

import { STORAGE_KEYS, OBJECT_TYPES, DEFAULT_STORAGE } from './schema.js';

// Simple mutex implementation for race condition handling
const locks = {};

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const acquireLock = async (key, timeout = 5000) => {
    const startTime = Date.now();
    while (locks[key]) {
        if (Date.now() - startTime > timeout) {
            throw new Error(`Lock acquisition timeout for key: ${key}`);
        }
        await delay(50);
    }
    locks[key] = true;
};

const releaseLock = (key) => {
    locks[key] = false;
};

/**
 * Storage Manager class
 */
class StorageManager {
    constructor() {
        this.initialized = false;
    }

    /**
     * Initialize storage with default values if empty
     */
    async initialize() {
        if (this.initialized) return;

        try {
            const data = await chrome.storage.local.get(STORAGE_KEYS.SALESFORCE_DATA);
            if (!data[STORAGE_KEYS.SALESFORCE_DATA]) {
                await chrome.storage.local.set(DEFAULT_STORAGE);
            }
            this.initialized = true;
        } catch (error) {
            console.error('Storage initialization error:', error);
            throw error;
        }
    }

    /**
     * Get all data from storage
     */
    async getAllData() {
        await this.initialize();
        const data = await chrome.storage.local.get(STORAGE_KEYS.SALESFORCE_DATA);
        return data[STORAGE_KEYS.SALESFORCE_DATA] || DEFAULT_STORAGE[STORAGE_KEYS.SALESFORCE_DATA];
    }

    /**
     * Get records for a specific object type
     */
    async getRecords(objectType) {
        if (!Object.values(OBJECT_TYPES).includes(objectType)) {
            throw new Error(`Invalid object type: ${objectType}`);
        }

        const data = await this.getAllData();
        return data[objectType] || [];
    }

    /**
     * Save records with deduplication
     */
    async saveRecords(objectType, newRecords) {
        if (!Object.values(OBJECT_TYPES).includes(objectType)) {
            throw new Error(`Invalid object type: ${objectType}`);
        }

        const lockKey = `save_${objectType}`;

        try {
            await acquireLock(lockKey);

            const data = await this.getAllData();
            const existingRecords = data[objectType] || [];

            // Deduplicate: update existing records or add new ones
            const recordMap = new Map();

            // Add existing records to map
            existingRecords.forEach(record => {
                recordMap.set(record.id, record);
            });

            // Update or add new records
            newRecords.forEach(record => {
                if (!record.id) {
                    // Generate ID if not present
                    record.id = this.generateId();
                }
                record.extractedAt = Date.now();
                recordMap.set(record.id, record);
            });

            // Convert back to array
            const updatedRecords = Array.from(recordMap.values());

            // Update storage
            data[objectType] = updatedRecords;
            data.metadata.lastSync[objectType] = Date.now();
            data.metadata.totalRecords[objectType] = updatedRecords.length;

            await chrome.storage.local.set({
                [STORAGE_KEYS.SALESFORCE_DATA]: data
            });

            return {
                success: true,
                added: newRecords.length,
                total: updatedRecords.length,
            };
        } catch (error) {
            console.error('Save records error:', error);
            throw error;
        } finally {
            releaseLock(lockKey);
        }
    }

    /**
     * Delete a single record
     */
    async deleteRecord(objectType, recordId) {
        if (!Object.values(OBJECT_TYPES).includes(objectType)) {
            throw new Error(`Invalid object type: ${objectType}`);
        }

        const lockKey = `delete_${objectType}`;

        try {
            await acquireLock(lockKey);

            const data = await this.getAllData();
            const records = data[objectType] || [];

            const index = records.findIndex(r => r.id === recordId);
            if (index === -1) {
                return { success: false, message: 'Record not found' };
            }

            records.splice(index, 1);
            data[objectType] = records;
            data.metadata.totalRecords[objectType] = records.length;

            await chrome.storage.local.set({
                [STORAGE_KEYS.SALESFORCE_DATA]: data
            });

            return { success: true };
        } catch (error) {
            console.error('Delete record error:', error);
            throw error;
        } finally {
            releaseLock(lockKey);
        }
    }

    /**
     * Delete multiple records
     */
    async deleteRecords(objectType, recordIds) {
        if (!Object.values(OBJECT_TYPES).includes(objectType)) {
            throw new Error(`Invalid object type: ${objectType}`);
        }

        const lockKey = `delete_${objectType}`;

        try {
            await acquireLock(lockKey);

            const data = await this.getAllData();
            const records = data[objectType] || [];

            const idsToDelete = new Set(recordIds);
            const filteredRecords = records.filter(r => !idsToDelete.has(r.id));

            data[objectType] = filteredRecords;
            data.metadata.totalRecords[objectType] = filteredRecords.length;

            await chrome.storage.local.set({
                [STORAGE_KEYS.SALESFORCE_DATA]: data
            });

            return {
                success: true,
                deleted: records.length - filteredRecords.length
            };
        } catch (error) {
            console.error('Delete records error:', error);
            throw error;
        } finally {
            releaseLock(lockKey);
        }
    }

    /**
     * Clear all records for an object type
     */
    async clearObjectType(objectType) {
        if (!Object.values(OBJECT_TYPES).includes(objectType)) {
            throw new Error(`Invalid object type: ${objectType}`);
        }

        const lockKey = `clear_${objectType}`;

        try {
            await acquireLock(lockKey);

            const data = await this.getAllData();
            data[objectType] = [];
            data.metadata.lastSync[objectType] = null;
            data.metadata.totalRecords[objectType] = 0;

            await chrome.storage.local.set({
                [STORAGE_KEYS.SALESFORCE_DATA]: data
            });

            return { success: true };
        } catch (error) {
            console.error('Clear object type error:', error);
            throw error;
        } finally {
            releaseLock(lockKey);
        }
    }

    /**
     * Clear all data
     */
    async clearAll() {
        try {
            await chrome.storage.local.set(DEFAULT_STORAGE);
            return { success: true };
        } catch (error) {
            console.error('Clear all error:', error);
            throw error;
        }
    }

    /**
     * Get metadata (last sync times, record counts)
     */
    async getMetadata() {
        const data = await this.getAllData();
        return data.metadata;
    }

    /**
     * Generate unique ID
     */
    generateId() {
        return `sf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Export data as JSON
     */
    async exportAsJSON() {
        const data = await this.getAllData();
        return JSON.stringify(data, null, 2);
    }

    /**
     * Export data as CSV for a specific object type
     */
    async exportAsCSV(objectType) {
        const records = await this.getRecords(objectType);

        if (records.length === 0) {
            return '';
        }

        // Get headers from first record
        const headers = Object.keys(records[0]);

        // Create CSV content
        const csvRows = [
            headers.join(','),
            ...records.map(record =>
                headers.map(header => {
                    const value = record[header];
                    // Escape quotes and wrap in quotes if contains comma
                    if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
                        return `"${value.replace(/"/g, '""')}"`;
                    }
                    return value ?? '';
                }).join(',')
            )
        ];

        return csvRows.join('\n');
    }

    /**
     * Listen for storage changes (for cross-tab sync)
     */
    onStorageChanged(callback) {
        chrome.storage.onChanged.addListener((changes, areaName) => {
            if (areaName === 'local' && changes[STORAGE_KEYS.SALESFORCE_DATA]) {
                callback(changes[STORAGE_KEYS.SALESFORCE_DATA].newValue);
            }
        });
    }
}

// Export singleton instance
export const storageManager = new StorageManager();
export default storageManager;
