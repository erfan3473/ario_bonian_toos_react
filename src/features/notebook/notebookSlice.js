import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../api/axiosInstance';

const collectDescendantIds = (notebooks, rootId) => {
    const childrenMap = new Map();
    notebooks.forEach((nb) => {
        if (nb.parent !== null && nb.parent !== undefined) {
            const parentKey = String(nb.parent);
            if (!childrenMap.has(parentKey)) {
                childrenMap.set(parentKey, []);
            }
            childrenMap.get(parentKey).push(String(nb.id));
        }
    });

    const removed = new Set([String(rootId)]);
    const queue = [String(rootId)];

    while (queue.length > 0) {
        const current = queue.shift();
        const children = childrenMap.get(current) || [];
        children.forEach((childId) => {
            if (!removed.has(childId)) {
                removed.add(childId);
                queue.push(childId);
            }
        });
    }

    return removed;
};

export const fetchNotebooks = createAsyncThunk(
    'notebook/fetchNotebooks',
    async (_, { rejectWithValue }) => {
        try {
            const { data } = await axiosInstance.get('/notes/notebooks/');
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchNoteEntries = createAsyncThunk(
    'notebook/fetchNoteEntries',
    async (notebookId, { rejectWithValue, signal }) => {
        try {
            const { data } = await axiosInstance.get(
                `/notes/notebooks/${notebookId}/entries/`,
                { signal }
            );
            return data;
        } catch (error) {
            if (error.name === 'CanceledError' || error.code === 'ERR_CANCELED') {
                return rejectWithValue({ canceled: true });
            }
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const createNoteEntry = createAsyncThunk(
    'notebook/createNoteEntry',
    async ({ notebookId, formData }, { rejectWithValue }) => {
        try {
            const { data } = await axiosInstance.post(
                `/notes/notebooks/${notebookId}/entries/`,
                formData
            );
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const createNotebook = createAsyncThunk(
    'notebook/createNotebook',
    async (payload, { rejectWithValue }) => {
        try {
            const { data } = await axiosInstance.post('/notes/notebooks/', payload);
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const updateNotebook = createAsyncThunk(
    'notebook/updateNotebook',
    async ({ notebookId, data }, { rejectWithValue }) => {
        try {
            const response = await axiosInstance.put(
                `/notes/notebooks/${notebookId}/manage/`,
                data
            );
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const deleteNotebook = createAsyncThunk(
    'notebook/deleteNotebook',
    async (notebookId, { rejectWithValue }) => {
        try {
            await axiosInstance.delete(`/notes/notebooks/${notebookId}/manage/`);
            return notebookId;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const editNoteEntry = createAsyncThunk(
    'notebook/editNoteEntry',
    async ({ entryId, content }, { rejectWithValue }) => {
        try {
            const { data } = await axiosInstance.put(`/notes/entries/${entryId}/`, { content });
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const deleteNoteEntry = createAsyncThunk(
    'notebook/deleteNoteEntry',
    async (entryId, { rejectWithValue }) => {
        try {
            await axiosInstance.delete(`/notes/entries/${entryId}/`);
            return entryId;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

const notebookSlice = createSlice({
    name: 'notebook',
    initialState: {
        notebooks: [],
        currentEntries: [],
        entriesCache: {},
        activeNotebookId: null,
        loading: false,
        entriesLoading: false,
        entriesRequestId: null,
        error: null,
        entriesError: null
    },
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchNotebooks.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchNotebooks.fulfilled, (state, action) => {
                state.loading = false;
                state.notebooks = action.payload;
            })
            .addCase(fetchNotebooks.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            .addCase(fetchNoteEntries.pending, (state, action) => {
                const nbKey = String(action.meta.arg);
                const cached = state.entriesCache[nbKey];
                state.activeNotebookId = nbKey;
                state.entriesRequestId = action.meta.requestId;
                state.entriesError = null;
                state.currentEntries = cached || [];
                state.entriesLoading = !cached;
            })
            .addCase(fetchNoteEntries.fulfilled, (state, action) => {
                if (state.entriesRequestId !== action.meta.requestId) {
                    return;
                }
                const nbKey = String(action.meta.arg);
                state.entriesCache[nbKey] = action.payload;
                state.currentEntries = action.payload;
                state.entriesLoading = false;
            })
            .addCase(fetchNoteEntries.rejected, (state, action) => {
                if (
                    state.entriesRequestId !== action.meta.requestId ||
                    action.meta.aborted ||
                    action.payload?.canceled
                ) {
                    return;
                }
                state.entriesLoading = false;
                state.entriesError = action.payload;
            })
            .addCase(createNotebook.fulfilled, (state, action) => {
                if (!state.notebooks.some((nb) => nb.id === action.payload.id)) {
                    state.notebooks.unshift(action.payload);
                }
            })
            .addCase(updateNotebook.fulfilled, (state, action) => {
                const index = state.notebooks.findIndex((nb) => nb.id === action.payload.id);
                if (index !== -1) {
                    state.notebooks[index] = action.payload;
                }
            })
            .addCase(deleteNotebook.fulfilled, (state, action) => {
                const removedIds = collectDescendantIds(state.notebooks, action.payload);
                state.notebooks = state.notebooks.filter((nb) => !removedIds.has(String(nb.id)));
                removedIds.forEach((id) => {
                    delete state.entriesCache[id];
                });
                if (state.activeNotebookId && removedIds.has(state.activeNotebookId)) {
                    state.activeNotebookId = null;
                    state.currentEntries = [];
                    state.entriesLoading = false;
                    state.entriesRequestId = null;
                }
            })
            .addCase(createNoteEntry.fulfilled, (state, action) => {
                const entry = action.payload;
                const nbKey = String(entry.notebook ?? action.meta.arg.notebookId);
                if (state.activeNotebookId === nbKey) {
                    if (!state.currentEntries.some((e) => e.id === entry.id)) {
                        state.currentEntries.push(entry);
                    }
                    state.entriesCache[nbKey] = [...state.currentEntries];
                } else if (state.entriesCache[nbKey]) {
                    if (!state.entriesCache[nbKey].some((e) => e.id === entry.id)) {
                        state.entriesCache[nbKey].push(entry);
                    }
                }
                const nbIndex = state.notebooks.findIndex((nb) => String(nb.id) === nbKey);
                if (nbIndex !== -1) {
                    state.notebooks[nbIndex].updated_at = entry.created_at || new Date().toISOString();
                }
            })
            .addCase(editNoteEntry.fulfilled, (state, action) => {
                const updated = action.payload;
                const nbKey = String(updated.notebook);
                const currentIdx = state.currentEntries.findIndex((e) => e.id === updated.id);
                if (currentIdx !== -1) {
                    state.currentEntries[currentIdx] = updated;
                }
                if (state.entriesCache[nbKey]) {
                    const cacheIdx = state.entriesCache[nbKey].findIndex((e) => e.id === updated.id);
                    if (cacheIdx !== -1) {
                        state.entriesCache[nbKey][cacheIdx] = updated;
                    }
                }
            })
            .addCase(deleteNoteEntry.fulfilled, (state, action) => {
                const entryId = action.payload;
                state.currentEntries = state.currentEntries.filter((e) => e.id !== entryId);
                Object.keys(state.entriesCache).forEach((nbKey) => {
                    const list = state.entriesCache[nbKey];
                    if (list.some((e) => e.id === entryId)) {
                        state.entriesCache[nbKey] = list.filter((e) => e.id !== entryId);
                    }
                });
            });
    }
});

export default notebookSlice.reducer;