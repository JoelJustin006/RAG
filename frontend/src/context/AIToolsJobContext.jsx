import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import {
    summarizeDocument,
    generateQuiz,
    generateFlashcards,
    studyAssist,
    compareDocuments,
} from '../services/api'
import { useAuth } from './AuthContext'
import { useToast } from '../components/ui/Toast'

export const JOB_STATUS = {
    IDLE: 'IDLE',
    GENERATING: 'GENERATING',
    COMPLETED: 'COMPLETED',
    FAILED: 'FAILED',
}

function makeEmptyJob(feature) {
    return {
        id: null,
        feature,
        documentIds: [],
        params: {},
        status: JOB_STATUS.IDLE,
        startedAt: null,
        completedAt: null,
        result: null,
        error: null,
    }
}

const INITIAL_JOBS = {
    summarizer: makeEmptyJob('summarizer'),
    quiz: makeEmptyJob('quiz'),
    flashcards: makeEmptyJob('flashcards'),
    study: makeEmptyJob('study'),
    compare: makeEmptyJob('compare'),
}

const INITIAL_QUIZ_UI = { answers: {}, submitted: false }
const INITIAL_FLASHCARDS_UI = { index: 0, revealed: false, reviewed: [] }
const INITIAL_STUDY_UI = { action: 'explain', askedQuestion: '', userAnswer: '' }

const AIToolsJobContext = createContext(null)

function formatJobError(err, fallbackMsg) {
    if (!err?.response) {
        if (err?.code === 'ECONNABORTED') {
            return 'Generation timed out. Try a smaller scope or fewer items.'
        }
        return 'Unable to reach the backend server. Please check that it is running.'
    }
    if (err.response.status === 401) {
        return 'Your session has expired. Please sign in again.'
    }
    return err.response.data?.error || err.message || fallbackMsg
}

export function AIToolsJobProvider({ children }) {
    const { isAuthenticated } = useAuth()
    const { notify } = useToast()

    const [activeToolTab, setActiveToolTab] = useState('summarizer')
    const [jobs, setJobs] = useState(INITIAL_JOBS)
    const [quizUi, setQuizUi] = useState(INITIAL_QUIZ_UI)
    const [flashcardsUi, setFlashcardsUi] = useState(INITIAL_FLASHCARDS_UI)
    const [studyUi, setStudyUi] = useState(INITIAL_STUDY_UI)

    const inFlightRef = useRef({
        summarizer: false,
        quiz: false,
        flashcards: false,
        study: false,
        compare: false,
    })
    const lastPayloadRef = useRef({})
    const isAuthenticatedRef = useRef(isAuthenticated)

    useEffect(() => {
        isAuthenticatedRef.current = isAuthenticated
        if (!isAuthenticated) {
            inFlightRef.current = {
                summarizer: false,
                quiz: false,
                flashcards: false,
                study: false,
                compare: false,
            }
            lastPayloadRef.current = {}
            setJobs(INITIAL_JOBS)
            setQuizUi(INITIAL_QUIZ_UI)
            setFlashcardsUi(INITIAL_FLASHCARDS_UI)
            setStudyUi(INITIAL_STUDY_UI)
            setActiveToolTab('summarizer')
        }
    }, [isAuthenticated])

    const runJob = useCallback(async (feature, { documentIds, params, executor, validate, successLabel }) => {
        if (inFlightRef.current[feature]) {
            return null
        }

        const jobId = `${feature}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        inFlightRef.current[feature] = true
        lastPayloadRef.current[feature] = { documentIds, params, executor, validate, successLabel }

        if (feature === 'quiz') setQuizUi(INITIAL_QUIZ_UI)
        if (feature === 'flashcards') setFlashcardsUi(INITIAL_FLASHCARDS_UI)

        setJobs((prev) => ({
            ...prev,
            [feature]: {
                id: jobId,
                feature,
                documentIds,
                params,
                status: JOB_STATUS.GENERATING,
                startedAt: new Date().toISOString(),
                completedAt: null,
                result: null,
                error: null,
            },
        }))

        try {
            const data = await executor()
            if (!isAuthenticatedRef.current) return null
            if (validate) validate(data)

            setJobs((prev) => {
                if (prev[feature]?.id !== jobId) return prev
                return {
                    ...prev,
                    [feature]: {
                        ...prev[feature],
                        status: JOB_STATUS.COMPLETED,
                        completedAt: new Date().toISOString(),
                        result: data,
                        error: null,
                    },
                }
            })

            if (feature === 'study' && params?.action === 'ask_me' && !params?.evalAnswer) {
                setStudyUi((prev) => ({
                    ...prev,
                    action: 'ask_me',
                    askedQuestion: data.content || '',
                    userAnswer: '',
                }))
            }

            if (successLabel) notify(successLabel(data), 'success')
            return data
        } catch (err) {
            if (!isAuthenticatedRef.current) return null
            const message = formatJobError(err, `${feature} generation failed. Please try again.`)

            setJobs((prev) => {
                if (prev[feature]?.id !== jobId) return prev
                return {
                    ...prev,
                    [feature]: {
                        ...prev[feature],
                        status: JOB_STATUS.FAILED,
                        completedAt: new Date().toISOString(),
                        result: null,
                        error: message,
                    },
                }
            })
            notify(message, 'error')
            return null
        } finally {
            inFlightRef.current[feature] = false
        }
    }, [notify])

    const startSummarizer = useCallback((payload) => {
        return runJob('summarizer', {
            documentIds: [String(payload.document_id)],
            params: payload,
            executor: () => summarizeDocument(payload),
            validate: (d) => {
                if (!d || !d.summary) throw new Error('The AI model returned an empty summary.')
            },
            successLabel: () => 'Summary ready.',
        })
    }, [runJob])

    const startQuiz = useCallback((payload) => {
        return runJob('quiz', {
            documentIds: [String(payload.document_id)],
            params: payload,
            executor: () => generateQuiz(payload),
            validate: (d) => {
                if (!d || !Array.isArray(d.questions) || d.questions.length === 0) {
                    throw new Error('The AI model returned an empty quiz. Please try again.')
                }
            },
            successLabel: (d) => `Quiz ready (${d.questions.length} questions).`,
        })
    }, [runJob])

    const startFlashcards = useCallback((payload) => {
        return runJob('flashcards', {
            documentIds: [String(payload.document_id)],
            params: payload,
            executor: () => generateFlashcards(payload),
            validate: (d) => {
                if (!d || !Array.isArray(d.flashcards) || d.flashcards.length === 0) {
                    throw new Error('The AI model returned no flashcards. Please try again.')
                }
            },
            successLabel: (d) => `Flashcards ready (${d.flashcards.length} cards).`,
        })
    }, [runJob])

    const startStudy = useCallback((payload, meta = {}) => {
        return runJob('study', {
            documentIds: [String(payload.document_id)],
            params: { ...payload, evalAnswer: Boolean(meta.evalAnswer) },
            executor: () => studyAssist(payload),
            validate: (d) => {
                if (!d || !d.content) throw new Error('The AI model returned an empty study response.')
            },
            successLabel: () => 'Study material ready.',
        })
    }, [runJob])

    const startCompare = useCallback((payload) => {
        return runJob('compare', {
            documentIds: [String(payload.document_id_1), String(payload.document_id_2)],
            params: payload,
            executor: () => compareDocuments(payload),
            validate: (d) => {
                if (!d || !d.comparison) throw new Error('The AI model returned an empty comparison.')
            },
            successLabel: () => 'Document comparison ready.',
        })
    }, [runJob])

    const retryJob = useCallback((feature) => {
        const last = lastPayloadRef.current[feature]
        if (!last || inFlightRef.current[feature]) return null
        return runJob(feature, last)
    }, [runJob])

    return (
        <AIToolsJobContext.Provider
            value={{
                activeToolTab,
                setActiveToolTab,
                jobs,
                quizUi,
                setQuizUi,
                flashcardsUi,
                setFlashcardsUi,
                studyUi,
                setStudyUi,
                startSummarizer,
                startQuiz,
                startFlashcards,
                startStudy,
                startCompare,
                retryJob,
            }}
        >
            {children}
        </AIToolsJobContext.Provider>
    )
}

export const useAIToolsJobs = () => useContext(AIToolsJobContext)
