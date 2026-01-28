/**
 * Service Worker for Salesforce CRM Data Extractor
 * Handles background operations and message routing
 */

import { MESSAGE_TYPES } from '../utils/messaging.js';
import { storageManager } from '../storage/storageManager.js';
import { OBJECT_TYPES } from '../storage/schema.js';

// Map object type names to storage keys
const objectTypeToStorageKey = {
    'Lead': OBJECT_TYPES.LEADS,
    'Contact': OBJECT_TYPES.CONTACTS,
    'Account': OBJECT_TYPES.ACCOUNTS,
    'Opportunity': OBJECT_TYPES.OPPORTUNITIES,
    'Task': OBJECT_TYPES.TASKS,
};

/**
 * Handle messages from content scripts and popup
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const { type, payload } = message;

    handleMessage(type, payload, sender)
        .then(response => sendResponse({ success: true, data: response }))
        .catch(error => sendResponse({ success: false, error: error.message }));

    return true; // Keep channel open for async response
});

/**
 * Process messages
 */
async function handleMessage(type, payload, sender) {
    switch (type) {
        case MESSAGE_TYPES.CONTENT_SCRIPT_READY:
            console.log('Content script ready:', payload);
            return { acknowledged: true };

        case MESSAGE_TYPES.STATUS_UPDATE:
            console.log('Status update:', payload);
            return { acknowledged: true };

        case MESSAGE_TYPES.EXTRACTION_COMPLETE:
            return await handleExtractionComplete(payload);

        case MESSAGE_TYPES.GET_ALL_DATA:
            return await storageManager.getAllData();

        case MESSAGE_TYPES.GET_RECORDS:
            return await storageManager.getRecords(payload.objectType);

        case MESSAGE_TYPES.SAVE_RECORDS:
            return await storageManager.saveRecords(payload.objectType, payload.records);

        case MESSAGE_TYPES.DELETE_RECORD:
            return await storageManager.deleteRecord(payload.objectType, payload.recordId);

        case MESSAGE_TYPES.CLEAR_DATA:
            if (payload?.objectType) {
                return await storageManager.clearObjectType(payload.objectType);
            }
            return await storageManager.clearAll();

        default:
            console.log('Unknown message type:', type);
            return null;
    }
}

/**
 * Handle extraction complete message
 */
async function handleExtractionComplete(payload) {
    const { objectType, records } = payload;

    const storageKey = objectTypeToStorageKey[objectType];
    if (!storageKey) {
        throw new Error(`Unknown object type: ${objectType}`);
    }

    const result = await storageManager.saveRecords(storageKey, records);

    // Notify all tabs about the update
    chrome.tabs.query({}, (tabs) => {
        tabs.forEach(tab => {
            chrome.tabs.sendMessage(tab.id, {
                type: MESSAGE_TYPES.STATUS_UPDATE,
                payload: { objectType, recordCount: result.total },
            }).catch(() => { });
        });
    });

    return result;
}

/**
 * Handle extension installation
 */
chrome.runtime.onInstalled.addListener(async (details) => {
    console.log('Extension installed:', details.reason);

    // Initialize storage
    await storageManager.initialize();

    if (details.reason === 'install') {
        console.log('First time install - storage initialized');
    }
});

/**
 * Handle tab activation - detect Salesforce pages
 */
chrome.tabs.onActivated.addListener(async (activeInfo) => {
    try {
        const tab = await chrome.tabs.get(activeInfo.tabId);

        if (tab.url && (
            tab.url.includes('salesforce.com') ||
            tab.url.includes('lightning.force.com')
        )) {
            // Inject content script if not already present
            chrome.tabs.sendMessage(activeInfo.tabId, {
                type: MESSAGE_TYPES.GET_STATUS,
            }).catch(() => {
                // Content script not present, inject it
                chrome.scripting.executeScript({
                    target: { tabId: activeInfo.tabId },
                    files: ['src/content/contentScript.js'],
                }).catch(err => console.log('Could not inject content script:', err));
            });
        }
    } catch (error) {
        // Tab might have been closed
    }
});

/**
 * Listen for storage changes and sync across tabs
 */
chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.salesforce_data) {
        // Broadcast to all tabs
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach(tab => {
                chrome.tabs.sendMessage(tab.id, {
                    type: MESSAGE_TYPES.STATUS_UPDATE,
                    payload: { dataUpdated: true },
                }).catch(() => { });
            });
        });
    }
});

console.log('Salesforce CRM Extractor: Service worker loaded');
