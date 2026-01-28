import React, { useState, useEffect, useCallback } from 'react';
import TabNavigation from './components/TabNavigation';
import Dashboard from './components/Dashboard';
import SearchFilter from './components/SearchFilter';
import ExportButton from './components/ExportButton';
import { OBJECT_TYPES } from '../storage/schema';

const TABS = [
    { id: 'leads', label: 'Leads', objectType: OBJECT_TYPES.LEADS },
    { id: 'contacts', label: 'Contacts', objectType: OBJECT_TYPES.CONTACTS },
    { id: 'accounts', label: 'Accounts', objectType: OBJECT_TYPES.ACCOUNTS },
    { id: 'opportunities', label: 'Opportunities', objectType: OBJECT_TYPES.OPPORTUNITIES },
    { id: 'tasks', label: 'Tasks', objectType: OBJECT_TYPES.TASKS },
];

function App() {
    const [activeTab, setActiveTab] = useState('leads');
    const [data, setData] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isExtracting, setIsExtracting] = useState(false);
    const [pageInfo, setPageInfo] = useState(null);
    const [error, setError] = useState(null);

    // Load data from storage
    const loadData = useCallback(async () => {
        try {
            const result = await chrome.storage.local.get('salesforce_data');
            setData(result.salesforce_data || {
                leads: [],
                contacts: [],
                accounts: [],
                opportunities: [],
                tasks: [],
                metadata: { lastSync: {}, totalRecords: {} }
            });
            setIsLoading(false);
        } catch (err) {
            console.error('Error loading data:', err);
            setError('Failed to load data');
            setIsLoading(false);
        }
    }, []);

    // Get current page info from active tab
    const getPageInfo = useCallback(async () => {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab && (tab.url?.includes('salesforce.com') || tab.url?.includes('lightning.force.com'))) {
                const response = await chrome.tabs.sendMessage(tab.id, {
                    type: 'DETECT_OBJECT_TYPE'
                });
                if (response?.success) {
                    setPageInfo(response.data);
                }
            } else {
                setPageInfo(null);
            }
        } catch (err) {
            console.log('Could not get page info:', err);
            setPageInfo(null);
        }
    }, []);

    // Initial load
    useEffect(() => {
        loadData();
        getPageInfo();

        // Force refresh check
        const interval = setInterval(loadData, 1000);
        return () => clearInterval(interval);
    }, [loadData, getPageInfo]);

    // Listen for storage changes
    useEffect(() => {
        const handleStorageChange = (changes, areaName) => {
            if (areaName === 'local' && changes.salesforce_data) {
                setData(changes.salesforce_data.newValue);
            }
        };

        chrome.storage.onChanged.addListener(handleStorageChange);
        return () => chrome.storage.onChanged.removeListener(handleStorageChange);
    }, []);

    // Extract data from current page
    const handleExtract = async () => {
        setIsExtracting(true);
        setError(null);

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            if (!tab) {
                throw new Error('No active tab found');
            }

            if (!tab.url?.includes('salesforce.com') && !tab.url?.includes('lightning.force.com')) {
                throw new Error('Please navigate to a Salesforce page first');
            }

            // Send extract message to content script
            const response = await chrome.tabs.sendMessage(tab.id, {
                type: 'EXTRACT_DATA'
            });

            if (!response?.success) {
                throw new Error(response?.error || 'Extraction failed');
            }

            const { objectType, records } = response.data;

            // Map object type to storage key
            const objectTypeMap = {
                'Lead': 'leads',
                'Contact': 'contacts',
                'Account': 'accounts',
                'Opportunity': 'opportunities',
                'Task': 'tasks',
            };

            const storageKey = objectTypeMap[objectType];
            if (!storageKey) {
                throw new Error(`Unknown object type: ${objectType}`);
            }

            // Save to storage
            const currentData = await chrome.storage.local.get('salesforce_data');
            const existingData = currentData.salesforce_data || {
                leads: [],
                contacts: [],
                accounts: [],
                opportunities: [],
                tasks: [],
                metadata: { lastSync: {}, totalRecords: {} }
            };

            // Deduplicate records
            const existingRecords = existingData[storageKey] || [];
            const recordMap = new Map();
            existingRecords.forEach(r => recordMap.set(r.id, r));
            records.forEach(r => recordMap.set(r.id, { ...r, extractedAt: Date.now() }));

            existingData[storageKey] = Array.from(recordMap.values());
            existingData.metadata.lastSync[storageKey] = Date.now();
            existingData.metadata.totalRecords[storageKey] = existingData[storageKey].length;

            await chrome.storage.local.set({ salesforce_data: existingData });

            // Switch to the extracted object's tab
            setActiveTab(storageKey);

            // Refresh data
            await loadData();

        } catch (err) {
            console.error('Extraction error:', err);
            setError(err.message);
        } finally {
            setIsExtracting(false);
        }
    };

    // Delete a record
    const handleDelete = async (objectType, recordId) => {
        try {
            const currentData = await chrome.storage.local.get('salesforce_data');
            const existingData = currentData.salesforce_data;

            if (existingData && existingData[objectType]) {
                existingData[objectType] = existingData[objectType].filter(r => r.id !== recordId);
                existingData.metadata.totalRecords[objectType] = existingData[objectType].length;
                await chrome.storage.local.set({ salesforce_data: existingData });
                await loadData();
            }
        } catch (err) {
            console.error('Delete error:', err);
            setError('Failed to delete record');
        }
    };

    // Clear all data for an object type
    const handleClearAll = async (objectType) => {
        if (!confirm(`Are you sure you want to delete all ${objectType}?`)) {
            return;
        }

        try {
            const currentData = await chrome.storage.local.get('salesforce_data');
            const existingData = currentData.salesforce_data;

            if (existingData) {
                existingData[objectType] = [];
                existingData.metadata.lastSync[objectType] = null;
                existingData.metadata.totalRecords[objectType] = 0;
                await chrome.storage.local.set({ salesforce_data: existingData });
                await loadData();
            }
        } catch (err) {
            console.error('Clear error:', err);
            setError('Failed to clear data');
        }
    };

    // Get current tab's records
    const currentTab = TABS.find(t => t.id === activeTab);
    const currentRecords = data?.[activeTab] || [];
    const lastSync = data?.metadata?.lastSync?.[activeTab];

    // Filter records by search query
    const filteredRecords = searchQuery
        ? currentRecords.filter(record =>
            Object.values(record).some(value =>
                String(value).toLowerCase().includes(searchQuery.toLowerCase())
            )
        )
        : currentRecords;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <div className="min-h-[500px] flex flex-col bg-gradient-to-br from-slate-50 to-slate-100">
            {/* Header */}
            <header className="bg-gradient-to-r from-salesforce-blue to-salesforce-lightBlue p-4 shadow-lg">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                            </svg>
                        </div>
                        <div>
                            <h1 className="text-white font-bold text-lg">Salesforce Extractor</h1>
                            <p className="text-white/70 text-xs">CRM Data Manager</p>
                        </div>
                    </div>

                    <button
                        onClick={handleExtract}
                        disabled={isExtracting || !pageInfo}
                        className={`
              flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm
              transition-all duration-200 shadow-md
              ${isExtracting || !pageInfo
                                ? 'bg-white/20 text-white/50 cursor-not-allowed'
                                : 'bg-white text-salesforce-blue hover:bg-opacity-90 hover:shadow-lg active:scale-95'
                            }
            `}
                    >
                        {isExtracting ? (
                            <>
                                <div className="w-4 h-4 border-2 border-salesforce-blue/30 border-t-salesforce-blue rounded-full animate-spin"></div>
                                Extracting...
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                                Extract
                            </>
                        )}
                    </button>
                </div>

                {pageInfo && (
                    <div className="mt-3 px-3 py-2 bg-white/10 rounded-lg text-white/80 text-xs">
                        <span className="font-medium">Detected:</span> {pageInfo.objectType} ({pageInfo.viewType})
                    </div>
                )}

                {!pageInfo && (
                    <div className="mt-3 px-3 py-2 bg-yellow-500/20 rounded-lg text-yellow-100 text-xs">
                        Navigate to a Salesforce page to extract data
                    </div>
                )}
            </header>

            {/* Error message */}
            {error && (
                <div className="mx-4 mt-3 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex items-center justify-between">
                    <span>{error}</span>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            )}

            {/* Tabs */}
            <TabNavigation
                tabs={TABS}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                recordCounts={data?.metadata?.totalRecords || {}}
            />

            {/* Search and Actions */}
            <div className="px-4 py-3 flex items-center gap-3 border-b border-slate-200">
                <SearchFilter
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={`Search ${currentTab?.label}...`}
                />
                <ExportButton
                    data={currentRecords}
                    objectType={activeTab}
                    disabled={currentRecords.length === 0}
                />
                {currentRecords.length > 0 && (
                    <button
                        onClick={() => handleClearAll(activeTab)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Clear all"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </button>
                )}
            </div>

            {/* Dashboard Content */}
            <Dashboard
                records={filteredRecords}
                objectType={activeTab}
                lastSync={lastSync}
                onDelete={(recordId) => handleDelete(activeTab, recordId)}
                searchQuery={searchQuery}
            />
        </div>
    );
}

export default App;
