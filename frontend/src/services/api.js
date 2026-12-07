import axios from 'axios'
import { buildApiUrl } from '../config/api'

const TOKEN_KEY = 'rag_access_token'

export function getAuthToken() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null
}

export function setAuthToken(token, remember = true) {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
    if (remember) {
        localStorage.setItem(TOKEN_KEY, token)
    } else {
        sessionStorage.setItem(TOKEN_KEY, token)
    }
}

export function clearAuthToken() {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
}

const api = axios.create({
    baseURL: buildApiUrl('/api'),
    timeout: 300000, // 5 minutes for LLM requests
})

api.interceptors.request.use((config) => {
    const token = getAuthToken()
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const isPasswordVerificationError = error.response?.data?.error === 'Current password is incorrect.'
        if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login') && !isPasswordVerificationError) {
            clearAuthToken()
            window.dispatchEvent(new CustomEvent('rag-auth-expired'))
        }
        return Promise.reject(error)
    }
)

// --- Auth ---
export async function registerUser(payload) { const { data } = await api.post('/auth/register', payload); return data; }
export async function loginUser(payload) { const { data } = await api.post('/auth/login', payload); return data; }
export async function logoutUser() { const { data } = await api.post('/auth/logout'); return data; }
export async function getCurrentUser() { const { data } = await api.get('/auth/me'); return data; }

// --- Health Checks & Dashboard ---
export async function getHealth() { const { data } = await api.get('/health'); return data; }
export async function getDbHealth() { const { data } = await api.get('/health/db'); return data; }
export async function getSystemHealth() { const { data } = await api.get('/health/system'); return data; }
export async function getDashboardSummary() { const { data } = await api.get('/dashboard/summary'); return data; }

// --- Documents ---
export async function getDocuments() { const { data } = await api.get('/documents'); return data; }
export async function getDocument(id) { const { data } = await api.get(`/documents/${id}`); return data; }
export async function getDocumentChunks(id) { const { data } = await api.get(`/documents/${id}/chunks`); return data; }

export async function uploadDocument(file, onProgress) {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await api.post('/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (p) => onProgress && onProgress(Math.round((p.loaded * 100) / p.total))
    })
    return data
}

export async function deleteDocument(id) { await api.delete(`/documents/${id}`) }
export async function retryDocument(id) { await api.post(`/documents/${id}/retry`) }
export async function reprocessDocument(id) { await api.post(`/documents/${id}/reprocess`) }

// --- Collections ---
export async function getCollections() { const { data } = await api.get('/collections'); return data; }
export async function createCollection(payload) { const { data } = await api.post('/collections', payload); return data; }
export async function getCollection(id, q = '') {
    const params = q ? { q } : {};
    const { data } = await api.get(`/collections/${id}`, { params });
    return data;
}
export async function renameCollection(id, name, description) {
    const { data } = await api.patch(`/collections/${id}`, { name, description });
    return data;
}
export async function deleteCollection(id) { await api.delete(`/collections/${id}`) }
export async function addDocumentsToCollection(collectionId, documentIds) {
    const { data } = await api.post(`/collections/${collectionId}/documents`, { document_ids: documentIds });
    return data;
}
export async function removeDocumentFromCollection(collectionId, docId) {
    await api.delete(`/collections/${collectionId}/documents/${docId}`);
}

// --- Semantic & Keyword Search ---
export async function searchKnowledgeBase(params) {
    const { data } = await api.post('/search', params);
    return data;
}

// --- AI Tools ---
export async function getSourcePreview(documentId, topic) {
    const { data } = await api.get('/tools/source-preview', {
        params: { document_id: documentId, ...(topic ? { topic } : {}) },
    });
    return data;
}
export async function summarizeDocument(payload) { const { data } = await api.post('/tools/summarize', payload); return data; }
export async function generateQuiz(payload) { const { data } = await api.post('/tools/quiz', payload); return data; }
export async function generateFlashcards(payload) { const { data } = await api.post('/tools/flashcards', payload); return data; }
export async function studyAssist(payload) { const { data } = await api.post('/tools/study', payload); return data; }
export async function compareDocuments(payload) { const { data } = await api.post('/tools/compare', payload); return data; }

// --- Settings ---
export async function getSettings() { const { data } = await api.get('/settings'); return data; }
export async function updateSettings(payload) { const { data } = await api.patch('/settings', payload); return data; }
export async function updateAccount(payload) { const { data } = await api.patch('/settings/account', payload); return data; }
export async function changePassword(payload) { const { data } = await api.post('/settings/account/password', payload); return data; }
export async function deleteAccount(payload) { const { data } = await api.delete('/settings/account', { data: payload }); return data; }
export async function testOllamaConnection(ollamaUrl) { const { data } = await api.post('/settings/ollama/test', { ollama_url: ollamaUrl }); return data; }

// --- Chat History Management ---
export async function getChats() { const { data } = await api.get('/chats'); return data; }
export async function getChatHistory(id) { const { data } = await api.get(`/chats/${id}`); return data; }
export async function renameChat(id, title) { const { data } = await api.patch(`/chats/${id}`, { title }); return data; }
export async function deleteChat(id) { await api.delete(`/chats/${id}`) }
export async function deleteAllChats() { await api.delete('/chats') }
export async function truncateChatMessages(id, fromIndex) { const { data } = await api.post(`/chats/${id}/truncate`, { from_index: fromIndex }); return data; }

// --- SSE Streaming Chat ---
// We use fetch() instead of axios here because axios doesn't natively support Server-Sent Events properly.
export async function streamChatMessage(query, chatId, documentId, onMeta, onToken, onError, signal, onAbort, collectionId = null) {
    try {
        const token = getAuthToken();
        const headers = { 'Content-Type': 'application/json' };
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        const response = await fetch(buildApiUrl('/api/chat'), {
            method: 'POST',
            headers,
            body: JSON.stringify({ query, chat_id: chatId, document_id: documentId, collection_id: collectionId }),
            signal,
        });

        if (response.status === 401) {
            clearAuthToken();
            window.dispatchEvent(new CustomEvent('rag-auth-expired'));
            throw new Error('Session expired. Please log in again.');
        }

        if (!response.ok) {
            let errMsg = `HTTP error! status: ${response.status}`;
            try {
                const errJson = await response.json();
                errMsg = errJson.error || errJson.detail || errMsg;
            } catch {
                // ignore JSON parse failure on non-JSON error body
            }
            throw new Error(errMsg);
        }

        if (!response.body) {
            throw new Error('Streaming response body is unavailable.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let receivedDone = false;
        let receivedError = false;

        const processEvents = (raw) => {
            const events = raw.split('\n\n');
            buffer = events.pop() || '';
            for (const event of events) {
                const lines = event.split('\n');
                for (const line of lines) {
                    if (!line.startsWith('data: ')) continue;
                    const payload = line.slice(6).trim();
                    if (!payload) continue;
                    const data = JSON.parse(payload);
                    if (data.type === 'meta') onMeta(data);
                    else if (data.type === 'token') onToken(data.content);
                    else if (data.type === 'error') {
                        receivedError = true;
                        onError(data.content);
                    } else if (data.type === 'done') {
                        receivedDone = true;
                    }
                }
            }
        };

        while (true) {
            const { value, done } = await reader.read();
            if (done) {
                buffer += decoder.decode();
                if (buffer.trim()) {
                    processEvents(buffer + '\n\n');
                }
                break;
            }
            buffer += decoder.decode(value, { stream: true });
            processEvents(buffer);
        }

        if (!receivedDone && !receivedError) {
            onError('Stream ended unexpectedly before completion.');
        }
    } catch (error) {
        if (error.name === 'AbortError') {
            if (onAbort) onAbort();
            return;
        }
        onError(error.message || 'Connection failed.');
    }
}

export default api