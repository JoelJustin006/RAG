import { useState, useEffect, useMemo } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Search, X } from 'lucide-react'
import { getAuthToken } from '../services/api'

// Use a CDN worker to avoid Vite bundling issues with react-pdf
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
}

export default function PDFViewer({ fileUrl, pageNumber, onPageChange, highlightText = '', onClearHighlight }) {
    const [numPages, setNumPages] = useState(null)
    const [scale, setScale] = useState(1.0)
    const [searchText, setSearchText] = useState('')
    const [pageInput, setPageInput] = useState(String(pageNumber || 1))
    const [loadError, setLoadError] = useState(null)

    useEffect(() => {
        setPageInput(String(pageNumber || 1))
    }, [pageNumber])

    function onDocumentLoadSuccess({ numPages }) {
        setNumPages(numPages)
        setLoadError(null)
    }

    const highlightTerms = useMemo(() => {
        if (searchText.trim()) return [searchText.trim().toLowerCase()]
        if (!highlightText) return []
        const words = highlightText
            .replace(/[^\w\s-]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 5)
            .slice(0, 8)
            .map(w => w.toLowerCase())
        return [...new Set(words)]
    }, [searchText, highlightText])

    const textRenderer = ({ str }) => {
        const safe = escapeHtml(str)
        if (!str || highlightTerms.length === 0) return safe

        const lower = str.toLowerCase()
        const matched = highlightTerms.some(term => lower.includes(term))
        if (matched) {
            const cls = searchText.trim()
                ? 'bg-yellow-300 text-black rounded-sm px-0.5'
                : 'bg-indigo-200 text-indigo-950 rounded-sm px-0.5'
            return `<mark class="${cls}">${safe}</mark>`
        }
        return safe
    }

    const handlePageJump = (e) => {
        e.preventDefault()
        const parsed = parseInt(pageInput, 10)
        if (!Number.isNaN(parsed) && numPages) {
            onPageChange(Math.max(1, Math.min(numPages, parsed)))
        } else {
            setPageInput(String(pageNumber))
        }
    }

    const fileConfig = useMemo(() => {
        const token = getAuthToken()
        return token
            ? { url: fileUrl, httpHeaders: { Authorization: `Bearer ${token}` } }
            : fileUrl
    }, [fileUrl])

    return (
        <div className="flex flex-col h-full bg-zinc-100 dark:bg-zinc-900 rounded-lg overflow-hidden border border-slate-200 dark:border-zinc-800">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
                        disabled={pageNumber <= 1}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-50"
                        title="Previous page"
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <form onSubmit={handlePageJump} className="flex items-center gap-1.5 text-sm font-medium">
                        <span>Page</span>
                        <input
                            type="text"
                            value={pageInput}
                            onChange={(e) => setPageInput(e.target.value)}
                            onBlur={handlePageJump}
                            className="w-12 text-center py-0.5 border rounded dark:bg-zinc-900 dark:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            aria-label="Page number"
                        />
                        <span className="text-slate-500">of {numPages || '--'}</span>
                    </form>
                    <button
                        onClick={() => onPageChange(Math.min(numPages || pageNumber, pageNumber + 1))}
                        disabled={!numPages || pageNumber >= numPages}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-50"
                        title="Next page"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search in PDF..."
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            className="pl-8 pr-6 py-1 text-sm border rounded-md dark:bg-zinc-900 dark:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-36 sm:w-44"
                        />
                        <Search size={14} className="absolute left-2.5 top-2 text-slate-400" />
                        {searchText && (
                            <button
                                type="button"
                                onClick={() => setSearchText('')}
                                className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-600"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                    <div className="w-px h-6 bg-slate-200 dark:bg-zinc-800 mx-1"></div>
                    <button onClick={() => setScale(s => Math.max(0.5, +(s - 0.2).toFixed(1)))} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800" title="Zoom out">
                        <ZoomOut size={18} />
                    </button>
                    <span className="text-sm font-medium w-12 text-center">{Math.round(scale * 100)}%</span>
                    <button onClick={() => setScale(s => Math.min(2.0, +(s + 0.2).toFixed(1)))} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800" title="Zoom in">
                        <ZoomIn size={18} />
                    </button>
                </div>
            </div>

            {highlightText && !searchText && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-indigo-50 dark:bg-indigo-500/10 border-b border-indigo-200 dark:border-indigo-900 text-xs text-indigo-700 dark:text-indigo-300">
                    <span className="truncate">Highlighting cited text on Page {pageNumber}</span>
                    {onClearHighlight && (
                        <button onClick={onClearHighlight} className="ml-2 hover:underline shrink-0">
                            Clear
                        </button>
                    )}
                </div>
            )}

            {/* PDF Canvas */}
            <div className="flex-1 overflow-auto flex justify-center p-4">
                {loadError ? (
                    <div className="text-red-500 text-sm self-center">{loadError}</div>
                ) : (
                    <Document
                        file={fileConfig}
                        onLoadSuccess={onDocumentLoadSuccess}
                        onLoadError={(err) => setLoadError(err?.message || 'Failed to load PDF')}
                        className="shadow-lg"
                        loading={<div className="text-slate-500 animate-pulse">Loading PDF...</div>}
                    >
                        <Page
                            pageNumber={pageNumber}
                            scale={scale}
                            customTextRenderer={textRenderer}
                            className="bg-white"
                        />
                    </Document>
                )}
            </div>
        </div>
    )
}
