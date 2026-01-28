import React from 'react';
import DataTable from './DataTable';
import { formatRelativeTime, groupOpportunitiesByStage, getStageColorClass } from '../../utils/helpers';

function Dashboard({ records, objectType, lastSync, onDelete, searchQuery }) {
    if (records.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center py-12 px-4">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                </div>
                <h3 className="text-slate-600 font-medium mb-1">No {objectType} yet</h3>
                <p className="text-slate-400 text-sm text-center">
                    {searchQuery
                        ? `No results for "${searchQuery}"`
                        : `Navigate to Salesforce and click "Extract" to get started`
                    }
                </p>
            </div>
        );
    }

    // Special handling for opportunities - group by stage
    if (objectType === 'opportunities') {
        return (
            <OpportunitiesDashboard
                records={records}
                lastSync={lastSync}
                onDelete={onDelete}
            />
        );
    }

    return (
        <div className="flex-1 overflow-auto">
            {/* Stats bar */}
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
                <span>{records.length} record{records.length !== 1 ? 's' : ''}</span>
                <span>Last sync: {formatRelativeTime(lastSync)}</span>
            </div>

            <DataTable
                records={records}
                objectType={objectType}
                onDelete={onDelete}
            />
        </div>
    );
}

function OpportunitiesDashboard({ records, lastSync, onDelete }) {
    const grouped = groupOpportunitiesByStage(records);
    const stages = Object.entries(grouped).filter(([_, opps]) => opps.length > 0);

    // Calculate totals
    const totalAmount = records.reduce((sum, opp) => sum + (opp.amount || 0), 0);
    const avgProbability = records.length > 0
        ? records.reduce((sum, opp) => sum + (opp.probability || 0), 0) / records.length
        : 0;

    return (
        <div className="flex-1 overflow-auto">
            {/* Stats bar */}
            <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-blue-50 border-b border-slate-200">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span>{records.length} opportunities</span>
                    <span>Last sync: {formatRelativeTime(lastSync)}</span>
                </div>
                <div className="flex gap-4">
                    <div className="bg-white rounded-lg px-3 py-2 border border-slate-200 flex-1">
                        <div className="text-xs text-slate-500">Total Pipeline</div>
                        <div className="text-lg font-bold text-salesforce-blue">
                            ${totalAmount.toLocaleString()}
                        </div>
                    </div>
                    <div className="bg-white rounded-lg px-3 py-2 border border-slate-200 flex-1">
                        <div className="text-xs text-slate-500">Avg Probability</div>
                        <div className="text-lg font-bold text-green-600">
                            {avgProbability.toFixed(0)}%
                        </div>
                    </div>
                </div>
            </div>

            {/* Stages */}
            <div className="p-4 space-y-4">
                {stages.map(([stage, opportunities]) => (
                    <StageGroup
                        key={stage}
                        stage={stage}
                        opportunities={opportunities}
                        onDelete={onDelete}
                    />
                ))}
            </div>
        </div>
    );
}

function StageGroup({ stage, opportunities, onDelete }) {
    const [isExpanded, setIsExpanded] = React.useState(true);
    const stageTotal = opportunities.reduce((sum, opp) => sum + (opp.amount || 0), 0);
    const stageColorClass = getStageColorClass(stage);

    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors"
            >
                <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${stageColorClass}`}>
                        {stage}
                    </span>
                    <span className="text-sm text-slate-600">
                        {opportunities.length} opportunit{opportunities.length !== 1 ? 'ies' : 'y'}
                    </span>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-700">
                        ${stageTotal.toLocaleString()}
                    </span>
                    <svg
                        className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </div>
            </button>

            {isExpanded && (
                <div className="border-t border-slate-200">
                    {opportunities.map((opp) => (
                        <div
                            key={opp.id}
                            className="px-4 py-3 flex items-center justify-between hover:bg-slate-50 border-b border-slate-100 last:border-b-0"
                        >
                            <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-slate-800 truncate">{opp.name}</div>
                                <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                                    {opp.accountName && <span>{opp.accountName}</span>}
                                    {opp.closeDate && (
                                        <>
                                            <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                                            <span>Close: {opp.closeDate}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-4 ml-4">
                                {opp.probability !== null && (
                                    <div className="flex items-center gap-1">
                                        <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-green-500 rounded-full"
                                                style={{ width: `${opp.probability}%` }}
                                            />
                                        </div>
                                        <span className="text-xs text-slate-500 w-8">{opp.probability}%</span>
                                    </div>
                                )}
                                <span className="text-sm font-semibold text-slate-700 w-24 text-right">
                                    {opp.amount ? `$${opp.amount.toLocaleString()}` : '-'}
                                </span>
                                <button
                                    onClick={() => onDelete(opp.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                    title="Delete"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default Dashboard;
