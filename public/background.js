/**
 * Service Worker for Salesforce CRM Data Extractor (Bundled Version)
 */

// Storage initialization
const DEFAULT_STORAGE = {
    salesforce_data: {
        leads: [], contacts: [], accounts: [], opportunities: [], tasks: [],
        metadata: {
            lastSync: { leads: null, contacts: null, accounts: null, opportunities: null, tasks: null },
            totalRecords: { leads: 0, contacts: 0, accounts: 0, opportunities: 0, tasks: 0 }
        }
    }
};

const objectTypeMap = { 'Lead': 'leads', 'Contact': 'contacts', 'Account': 'accounts', 'Opportunity': 'opportunities', 'Task': 'tasks' };

chrome.runtime.onInstalled.addListener(async (details) => {
    console.log('Extension installed:', details.reason);
    const data = await chrome.storage.local.get('salesforce_data');
    if (!data.salesforce_data) {
        await chrome.storage.local.set(DEFAULT_STORAGE);
    }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const { type, payload } = message;

    if (type === 'EXTRACTION_COMPLETE') {
        handleExtractionComplete(payload).then(r => sendResponse({ success: true, data: r })).catch(e => sendResponse({ success: false, error: e.message }));
        return true;
    }

    if (type === 'GET_ALL_DATA') {
        chrome.storage.local.get('salesforce_data').then(d => sendResponse({ success: true, data: d.salesforce_data || DEFAULT_STORAGE.salesforce_data }));
        return true;
    }

    if (type === 'CLEAR_DATA') {
        chrome.storage.local.set(DEFAULT_STORAGE).then(() => sendResponse({ success: true }));
        return true;
    }

    return false;
});

async function handleExtractionComplete(payload) {
    const { objectType, records } = payload;
    const storageKey = objectTypeMap[objectType];
    if (!storageKey) throw new Error(`Unknown object type: ${objectType}`);

    const data = await chrome.storage.local.get('salesforce_data');
    const existingData = data.salesforce_data || DEFAULT_STORAGE.salesforce_data;

    // Deduplicate
    const recordMap = new Map();
    (existingData[storageKey] || []).forEach(r => recordMap.set(r.id, r));
    records.forEach(r => recordMap.set(r.id, { ...r, extractedAt: Date.now() }));

    existingData[storageKey] = Array.from(recordMap.values());
    existingData.metadata.lastSync[storageKey] = Date.now();
    existingData.metadata.totalRecords[storageKey] = existingData[storageKey].length;

    await chrome.storage.local.set({ salesforce_data: existingData });
    return { added: records.length, total: existingData[storageKey].length };
}

chrome.tabs.onActivated.addListener(async (activeInfo) => {
    try {
        const tab = await chrome.tabs.get(activeInfo.tabId);
        if (tab.url && (tab.url.includes('salesforce.com') || tab.url.includes('lightning.force.com'))) {
            chrome.tabs.sendMessage(activeInfo.tabId, { type: 'GET_STATUS' }).catch(() => { });
        }
    } catch (e) { }
});

console.log('Salesforce CRM Extractor: Service worker loaded');
