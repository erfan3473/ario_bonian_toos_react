import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/axiosInstance';

export const fetchFeatureIcons = createAsyncThunk(
  'mapRoutes/fetchFeatureIcons',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/routes/feature-icons/');
      return data.results ? data.results : data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchRouteTemplates = createAsyncThunk(
  'mapRoutes/fetchRouteTemplates',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/routes/route-templates/', { params });
      return data.results ? data.results : data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const createRouteTemplate = createAsyncThunk(
  'mapRoutes/createRouteTemplate',
  async (templateData, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/routes/route-templates/', templateData);
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const deleteRouteTemplate = createAsyncThunk(
  'mapRoutes/deleteRouteTemplate',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/routes/route-templates/${id}/`);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const extractRouteFromHistory = createAsyncThunk(
  'mapRoutes/extractRouteFromHistory',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/routes/route-templates/extract-from-history/', payload);
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || error.response?.data || error.message);
    }
  }
);

export const fetchProjectFeatures = createAsyncThunk(
  'mapRoutes/fetchProjectFeatures',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/routes/project-features/');
      return data.results ? data.results : data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const createProjectFeature = createAsyncThunk(
  'mapRoutes/createProjectFeature',
  async (featureData, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/routes/project-features/', featureData);
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const deleteProjectFeature = createAsyncThunk(
  'mapRoutes/deleteProjectFeature',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/routes/project-features/${id}/`);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchSubordinateWorkers = createAsyncThunk(
  'mapRoutes/fetchSubordinateWorkers',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/routes/subordinate-workers/');
      return data.results ? data.results : data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchRouteAssignments = createAsyncThunk(
  'mapRoutes/fetchRouteAssignments',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/routes/route-assignments/', { params });
      return data.results ? data.results : data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const createRouteAssignment = createAsyncThunk(
  'mapRoutes/createRouteAssignment',
  async (assignmentData, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/routes/route-assignments/', assignmentData);
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const bulkCreateRouteAssignments = createAsyncThunk(
  'mapRoutes/bulkCreateRouteAssignments',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/routes/route-assignments/bulk-assign/', payload);
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || error.response?.data || error.message);
    }
  }
);

export const deleteRouteAssignment = createAsyncThunk(
  'mapRoutes/deleteRouteAssignment',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/routes/route-assignments/${id}/`);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

const initialState = {
  featureIcons: [],
  routeTemplates: [],
  projectFeatures: [],
  subordinateWorkers: [],
  routeAssignments: [],
  extractedPreview: null,
  loading: {
    fetch: false,
    action: false,
  },
  error: null,
};

const mapRoutesSlice = createSlice({
  name: 'mapRoutes',
  initialState,
  reducers: {
    clearMapRoutesError: (state) => {
      state.error = null;
    },
    clearExtractedPreview: (state) => {
      state.extractedPreview = null;
    },
    resetMapRoutesState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFeatureIcons.pending, (state) => {
        state.loading.fetch = true;
        state.error = null;
      })
      .addCase(fetchFeatureIcons.fulfilled, (state, action) => {
        state.loading.fetch = false;
        state.featureIcons = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchFeatureIcons.rejected, (state, action) => {
        state.loading.fetch = false;
        state.error = action.payload;
      })

      .addCase(fetchRouteTemplates.pending, (state) => {
        state.loading.fetch = true;
        state.error = null;
      })
      .addCase(fetchRouteTemplates.fulfilled, (state, action) => {
        state.loading.fetch = false;
        state.routeTemplates = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchRouteTemplates.rejected, (state, action) => {
        state.loading.fetch = false;
        state.error = action.payload;
      })

      .addCase(createRouteTemplate.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(createRouteTemplate.fulfilled, (state, action) => {
        state.loading.action = false;
        state.routeTemplates.unshift(action.payload);
      })
      .addCase(createRouteTemplate.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      })

      .addCase(deleteRouteTemplate.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(deleteRouteTemplate.fulfilled, (state, action) => {
        state.loading.action = false;
        state.routeTemplates = state.routeTemplates.filter((t) => t.id !== action.payload);
        state.routeAssignments = state.routeAssignments.filter((a) => a.template !== action.payload);
      })
      .addCase(deleteRouteTemplate.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      })

      .addCase(extractRouteFromHistory.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(extractRouteFromHistory.fulfilled, (state, action) => {
        state.loading.action = false;
        state.extractedPreview = action.payload;
      })
      .addCase(extractRouteFromHistory.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      })

      .addCase(fetchProjectFeatures.pending, (state) => {
        state.loading.fetch = true;
        state.error = null;
      })
      .addCase(fetchProjectFeatures.fulfilled, (state, action) => {
        state.loading.fetch = false;
        state.projectFeatures = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchProjectFeatures.rejected, (state, action) => {
        state.loading.fetch = false;
        state.error = action.payload;
      })

      .addCase(createProjectFeature.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(createProjectFeature.fulfilled, (state, action) => {
        state.loading.action = false;
        state.projectFeatures.push(action.payload);
      })
      .addCase(createProjectFeature.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      })

      .addCase(deleteProjectFeature.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(deleteProjectFeature.fulfilled, (state, action) => {
        state.loading.action = false;
        state.projectFeatures = state.projectFeatures.filter((f) => f.id !== action.payload);
      })
      .addCase(deleteProjectFeature.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      })

      .addCase(fetchSubordinateWorkers.fulfilled, (state, action) => {
        state.subordinateWorkers = Array.isArray(action.payload) ? action.payload : [];
      })

      .addCase(fetchRouteAssignments.pending, (state) => {
        state.loading.fetch = true;
        state.error = null;
      })
      .addCase(fetchRouteAssignments.fulfilled, (state, action) => {
        state.loading.fetch = false;
        state.routeAssignments = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchRouteAssignments.rejected, (state, action) => {
        state.loading.fetch = false;
        state.error = action.payload;
      })

      .addCase(createRouteAssignment.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(createRouteAssignment.fulfilled, (state, action) => {
        state.loading.action = false;
        state.routeAssignments.unshift(action.payload);
      })
      .addCase(createRouteAssignment.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      })

      .addCase(bulkCreateRouteAssignments.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(bulkCreateRouteAssignments.fulfilled, (state) => {
        state.loading.action = false;
      })
      .addCase(bulkCreateRouteAssignments.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      })

      .addCase(deleteRouteAssignment.pending, (state) => {
        state.loading.action = true;
        state.error = null;
      })
      .addCase(deleteRouteAssignment.fulfilled, (state, action) => {
        state.loading.action = false;
        state.routeAssignments = state.routeAssignments.filter((a) => a.id !== action.payload);
      })
      .addCase(deleteRouteAssignment.rejected, (state, action) => {
        state.loading.action = false;
        state.error = action.payload;
      });
  },
});

export const {
  clearMapRoutesError,
  clearExtractedPreview,
  resetMapRoutesState,
} = mapRoutesSlice.actions;
export default mapRoutesSlice.reducer;