import React from 'react';

function TabNavigation({ tabs, activeTab, onTabChange, recordCounts }) {
    return (
        <div className="flex border-b border-slate-200 bg-white overflow-x-auto">
            {tabs.map((tab) => {
                const count = recordCounts[tab.objectType] || 0;
                const isActive = activeTab === tab.id;

                return (
                    <button
                        key={tab.id}
                        onClick={() => onTabChange(tab.id)}
                        className={`
              relative flex items-center gap-2 px-4 py-3 text-sm font-medium
              transition-all duration-200 whitespace-nowrap
              ${isActive
                                ? 'text-salesforce-blue border-b-2 border-salesforce-blue bg-blue-50/50'
                                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                            }
            `}
                    >
                        {tab.label}
                        {count > 0 && (
                            <span className={`
                px-2 py-0.5 rounded-full text-xs font-semibold
                ${isActive
                                    ? 'bg-salesforce-blue text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }
              `}>
                                {count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

export default TabNavigation;
