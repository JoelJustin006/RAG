import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import { generateQuiz } from '../services/api'
import { useAuth } from './AuthContext'
import { useToast } from '../components/ui/Toast'

export const QUIZ_JOB_STATES = {
    IDLE: 'IDLE',
    GENERATING: 'GENERATING',
    COMPLETED: 'COMPLETED',
    FAILED: 'FAILED',
}

const INITIAL_JOB = {
    id: null,
    documentId: '',
    documentName: '',
    difficulty: 'medium',
    numQuestions: 5,
    topic: '',
    status: QUIZ_JOB_STATES.IDLE,
    startedAt: null,
    completedAt: null,
    result: null,
    error: null,
}

const QuizJobContext = createContext(null)

export function QuizJobProvider({ children }) {
    const { isAuthenticated } = useAuth()
    const { notify } = useToast()

    const [job, setJob] = useState(INITIAL_JOB)
    const [answers, setAnswers] = useState({})
    const [submitted, setSubmitted] = useState(false)

    const inFlightRef = useRef(false)
    const lastParamsRef = useRef(null)
    const isAuthenticatedRef = useRef(isAuthenticated)

    useEffect(() => {
        isAuthenticatedRef.current = isAuthenticated
        if (!isAuthenticated) {
            inFlightRef.current = false
            lastParamsRef.current = null
            setJob(INITIAL_JOB)
            setAnswers({})
            setSubmitted(false)
        }
    }, [isAuthenticated])

    const startQuizGeneration = useCallback(async ({
        documentId,
        documentName = '',
        difficulty = 'medium',
        numQuestions = 5,
        topic = '',
    }) => {
        if (inFlightRef.current) {
            return null
        }
        if (!documentId) {
            setJob({
                ...INITIAL_JOB,
                status: QUIZ_JOB_STATES.FAILED,
                error: 'Please select an indexed document first.',
            })
            return null
        }

        const parsedDocId = parseInt(documentId, 10)
        const parsedNum = Math.max(1, Math.min(10, parseInt(numQuestions, 10) || 5))
        const trimmedTopic = (topic || '').trim()
        const jobId = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`

        inFlightRef.current = true
        lastParamsRef.current = {
            documentId: String(documentId),
            documentName,
            difficulty,
            numQuestions: parsedNum,
            topic: trimmedTopic,
        }

        setAnswers({})
        setSubmitted(false)
        setJob({
            id: jobId,
            documentId: String(documentId),
            documentName,
            difficulty,
            numQuestions: parsedNum,
            topic: trimmedTopic,
            status: QUIZ_JOB_STATES.GENERATING,
            startedAt: new Date().toISOString(),
            completedAt: null,
            result: null,
            error: null,
        })

        try {
            const data = await generateQuiz({
                document_id: parsedDocId,
                difficulty,
                num_questions: parsedNum,
                topic: trimmedTopic || null,
            })

            if (!isAuthenticatedRef.current) return null

            if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
                throw new Error('The AI model returned an empty quiz. Please try again.')
            }

            setJob((prev) => {
                if (prev.id !== jobId) return prev
                return {
                    ...prev,
                    documentName: data.document_name || prev.documentName,
                    status: QUIZ_JOB_STATES.COMPLETED,
                    completedAt: new Date().toISOString(),
                    result: data,
                    error: null,
                }
            })
            notify(`Quiz ready (${data.questions.length} questions).`, 'success')
            return data
        } catch (err) {
            if (!isAuthenticatedRef.current) return null

            let message = 'Quiz generation failed. Please try again.'
            if (!err.response) {
                if (err.code === 'ECONNABORTED') {
                    message = 'Quiz generation timed out. Try fewer questions or a narrower topic.'
                } else {
                    message = 'Unable to reach the backend server. Please check that it is running.'
                }
            } else if (err.response.status === 401) {
                message = 'Your session has expired. Please sign in again.'
            } else if (err.response.data?.error) {
                message = err.response.data.error
            } else if (err.message) {
                message = err.message
            }

            setJob((prev) => {
                if (prev.id !== jobId) return prev
                return {
                    ...prev,
                    status: QUIZ_JOB_STATES.FAILED,
                    completedAt: new Date().toISOString(),
                    result: null,
                    error: message,
                }
            })
            notify(message, 'error')
            return null
        } finally {
            inFlightRef.current = false
        }
    }, [notify])

    const retryQuizGeneration = useCallback(() => {
        if (inFlightRef.current || !lastParamsRef.current) return null
        return startQuizGeneration(lastParamsRef.current)
    }, [startQuizGeneration])

    return (
        <QuizJobContext.Provider
            value={{
                job,
                isGenerating: job.status === QUIZ_JOB_STATES.GENERATING,
                answers,
                setAnswers,
                submitted,
                setSubmitted,
                startQuizGeneration,
                retryQuizGeneration,
            }}
        >
            {children}
        </QuizJobContext.Provider>
    )
}

export const useQuizJob = () => useContext(QuizJobContext)
