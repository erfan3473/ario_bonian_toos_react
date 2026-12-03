import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../api/axiosInstance';

const extractProjectError = (error, fallback = 'خطا در ارتباط با سرور') => {
  const data = error?.response?.data;
  if (!data) return error?.message || fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  if (typeof data === 'object') {
    const messages = Object.values(data).flat();
    if (messages.length > 0) return messages.join(' | ');
  }
  return fallback;
};

export const fetchProjects = createAsyncThunk(
  'projects/fetchProjects',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.get('/projects/');
      return data;
    } catch (error) {
      if (error.response?.status === 404) return [];
      return rejectWithValue(extractProjectError(error, 'خطا در دریافت فهرست پروژه‌ها'));
    }
  }
);

export const fetchProjectDetail = createAsyncThunk(
  'projects/fetchProjectDetail',
  async (projectId, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.get(`/projects/${projectId}/detail/`);
      return data;
    } catch (error) {
      return rejectWithValue(extractProjectError(error, 'خطا در دریافت جزئیات پروژه'));
    }
  }
);

export const fetchProjectGeofence = createAsyncThunk(
  'projects/fetchProjectGeofence',
  async (projectId, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.get(`/projects/${projectId}/geofence/`);
      return data;
    } catch (error) {
      return rejectWithValue(extractProjectError(error, 'خطا در دریافت محدوده جغرافیایی پروژه'));
    }
  }
);

export const updateProjectGeofence = createAsyncThunk(
  'projects/updateProjectGeofence',
  async ({ projectId, coordinates }, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.patch(`/projects/${projectId}/geofence/`, {
        boundary_coordinates: coordinates,
      });
      return data;
    } catch (error) {
      return rejectWithValue(extractProjectError(error, 'خطا در ثبت محدوده جغرافیایی'));
    }
  }
);

export const createProject = createAsyncThunk(
  'projects/createProject',
  async (projectData, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.post('/projects/create/', projectData);
      return data;
    } catch (error) {
      return rejectWithValue(extractProjectError(error, 'خطا در ایجاد پروژه جدید'));
    }
  }
);

export const updateProject = createAsyncThunk(
  'projects/updateProject',
  async ({ projectId, projectData }, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.patch(`/projects/${projectId}/detail/`, projectData);
      return data;
    } catch (error) {
      return rejectWithValue(extractProjectError(error, 'خطا در بروزرسانی پروژه'));
    }
  }
);

export const deleteProject = createAsyncThunk(
  'projects/deleteProject',
  async (projectId, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/projects/${projectId}/detail/`);
      return projectId;
    } catch (error) {
      return rejectWithValue(extractProjectError(error, 'خطا در غیرفعال‌سازی پروژه'));
    }
  }
);

const projectSlice = createSlice({
  name: 'projects',
  initialState: {
    list: [],
    loading: false,
    error: null,
    mutationLoading: false,
    mutationError: null,
    mutationSuccess: false,

    selectedProject: {
      data: null,
      loading: false,
      error: null,
    },

    geofence: {
      data: null,
      loading: false,
      error: null,
    },

    selectedProjectId: null,
  },

  reducers: {
    setSelectedProject: (state, action) => {
      state.selectedProjectId = action.payload;
    },

    clearSelectedProject: (state) => {
      state.selectedProject.data = null;
      state.selectedProject.error = null;
    },

    clearGeofence: (state) => {
      state.geofence.data = null;
      state.geofence.error = null;
    },

    clearError: (state) => {
      state.error = null;
      state.mutationError = null;
      state.mutationSuccess = false;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(fetchProjectDetail.pending, (state) => {
        state.selectedProject.loading = true;
        state.selectedProject.error = null;
      })
      .addCase(fetchProjectDetail.fulfilled, (state, action) => {
        state.selectedProject.loading = false;
        state.selectedProject.data = action.payload;
      })
      .addCase(fetchProjectDetail.rejected, (state, action) => {
        state.selectedProject.loading = false;
        state.selectedProject.error = action.payload;
      })

      .addCase(fetchProjectGeofence.pending, (state) => {
        state.geofence.loading = true;
        state.geofence.error = null;
      })
      .addCase(fetchProjectGeofence.fulfilled, (state, action) => {
        state.geofence.loading = false;
        state.geofence.data = action.payload;
      })
      .addCase(fetchProjectGeofence.rejected, (state, action) => {
        state.geofence.loading = false;
        state.geofence.error = action.payload;
      })

      .addCase(updateProjectGeofence.fulfilled, (state, action) => {
        state.geofence.data = action.payload;
        const coords = action.payload?.boundary_coordinates || [];
        const index = state.list.findIndex((p) => Number(p.id) === Number(action.payload?.id));
        if (index !== -1) {
          state.list[index] = {
            ...state.list[index],
            has_geofence: coords.length > 0,
            boundary_coordinates: coords,
          };
        }
      })

      .addCase(createProject.pending, (state) => {
        state.mutationLoading = true;
        state.mutationError = null;
        state.mutationSuccess = false;
      })
      .addCase(createProject.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.mutationSuccess = true;
        state.list.unshift({
          ...action.payload,
          member_count: action.payload.member_count ?? 0,
          has_geofence: Boolean(action.payload.has_geofence),
          boundary_coordinates: action.payload.boundary_coordinates || [],
        });
      })
      .addCase(createProject.rejected, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = action.payload;
      })

      .addCase(updateProject.pending, (state) => {
        state.mutationLoading = true;
        state.mutationError = null;
        state.mutationSuccess = false;
      })
      .addCase(updateProject.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.mutationSuccess = true;
        const index = state.list.findIndex((p) => Number(p.id) === Number(action.payload.id));
        if (index !== -1) {
          state.list[index] = {
            ...state.list[index],
            ...action.payload,
          };
        }
        if (state.selectedProject.data?.id === action.payload.id) {
          state.selectedProject.data = action.payload;
        }
      })
      .addCase(updateProject.rejected, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = action.payload;
      })

      .addCase(deleteProject.pending, (state) => {
        state.mutationLoading = true;
        state.mutationError = null;
      })
      .addCase(deleteProject.fulfilled, (state, action) => {
        state.mutationLoading = false;
        const index = state.list.findIndex((p) => Number(p.id) === Number(action.payload));
        if (index !== -1) {
          state.list[index].is_active = false;
        }
        if (state.selectedProject.data?.id === action.payload) {
          state.selectedProject.data.is_active = false;
        }
      })
      .addCase(deleteProject.rejected, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = action.payload;
      });
  },
});

export const {
  setSelectedProject,
  clearSelectedProject,
  clearGeofence,
  clearError,
} = projectSlice.actions;

export default projectSlice.reducer;