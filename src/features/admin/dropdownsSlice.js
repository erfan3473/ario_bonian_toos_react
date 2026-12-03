import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/axiosInstance';

const extractErrorMessage = (error, fallback) => {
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

export const fetchPositions = createAsyncThunk(
  'admin/fetchPositions',
  async (_, { rejectWithValue }) => {
    try {
      return (await api.get('/admin/dropdowns/positions/')).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در دریافت سمت‌های سازمانی'));
    }
  }
);

export const fetchSkillLevels = createAsyncThunk(
  'admin/fetchSkillLevels',
  async (_, { rejectWithValue }) => {
    try {
      return (await api.get('/admin/dropdowns/skill-levels/')).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در دریافت سطوح مهارت'));
    }
  }
);

export const fetchEmploymentTypes = createAsyncThunk(
  'admin/fetchEmploymentTypes',
  async (_, { rejectWithValue }) => {
    try {
      return (await api.get('/admin/dropdowns/employment-types/')).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در دریافت انواع استخدام'));
    }
  }
);

export const fetchLeaveTypes = createAsyncThunk(
  'admin/fetchLeaveTypes',
  async (_, { rejectWithValue }) => {
    try {
      return (await api.get('/admin/dropdowns/leave-types/')).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در دریافت انواع مرخصی'));
    }
  }
);

export const fetchDropdowns = createAsyncThunk(
  'admin/fetchDropdowns',
  async (_, { rejectWithValue, dispatch }) => {
    try {
      await Promise.all([
        dispatch(fetchPositions()).unwrap(),
        dispatch(fetchSkillLevels()).unwrap(),
        dispatch(fetchEmploymentTypes()).unwrap(),
        dispatch(fetchLeaveTypes()).unwrap(),
      ]);
      return { success: true };
    } catch (error) {
      return rejectWithValue(
        typeof error === 'string' ? error : 'خطا در بارگذاری اطلاعات پایه سامانه'
      );
    }
  }
);

export const createEmploymentType = createAsyncThunk(
  'admin/createEmploymentType',
  async (data, { rejectWithValue }) => {
    try {
      return (await api.post('/admin/employment-types/', data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ایجاد نوع استخدام'));
    }
  }
);

export const updateEmploymentType = createAsyncThunk(
  'admin/updateEmploymentType',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      return (await api.put(`/admin/employment-types/${id}/`, data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ویرایش نوع استخدام'));
    }
  }
);

export const deleteEmploymentType = createAsyncThunk(
  'admin/deleteEmploymentType',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/admin/employment-types/${id}/delete/`);
      return id;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در غیرفعال‌سازی نوع استخدام'));
    }
  }
);

export const createPosition = createAsyncThunk(
  'admin/createPosition',
  async (data, { rejectWithValue }) => {
    try {
      return (await api.post('/admin/positions/', data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ایجاد سمت سازمانی'));
    }
  }
);

export const updatePosition = createAsyncThunk(
  'admin/updatePosition',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      return (await api.put(`/admin/positions/${id}/`, data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ویرایش سمت سازمانی'));
    }
  }
);

export const deletePosition = createAsyncThunk(
  'admin/deletePosition',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/admin/positions/${id}/delete/`);
      return id;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در غیرفعال‌سازی سمت سازمانی'));
    }
  }
);

export const createSkillLevel = createAsyncThunk(
  'admin/createSkillLevel',
  async (data, { rejectWithValue }) => {
    try {
      return (await api.post('/admin/skill-levels/', data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ایجاد سطح مهارت'));
    }
  }
);

export const updateSkillLevel = createAsyncThunk(
  'admin/updateSkillLevel',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      return (await api.put(`/admin/skill-levels/${id}/`, data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ویرایش سطح مهارت'));
    }
  }
);

export const deleteSkillLevel = createAsyncThunk(
  'admin/deleteSkillLevel',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/admin/skill-levels/${id}/delete/`);
      return id;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در حذف سطح مهارت'));
    }
  }
);

export const createLeaveType = createAsyncThunk(
  'admin/createLeaveType',
  async (data, { rejectWithValue }) => {
    try {
      return (await api.post('/admin/leave-types/', data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ایجاد نوع مرخصی'));
    }
  }
);

export const updateLeaveType = createAsyncThunk(
  'admin/updateLeaveType',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      return (await api.put(`/admin/leave-types/${id}/`, data)).data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در ویرایش نوع مرخصی'));
    }
  }
);

export const deleteLeaveType = createAsyncThunk(
  'admin/deleteLeaveType',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/admin/leave-types/${id}/delete/`);
      return id;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'خطا در غیرفعال‌سازی نوع مرخصی'));
    }
  }
);

const initialState = {
  positions: [],
  skillLevels: [],
  employmentTypes: [],
  leaveTypes: [],
  loading: false,
  error: null,
  updateStatus: {
    loading: false,
    success: false,
    error: null,
    actionType: null,
    domain: null,
  },
};

const dropdownsSlice = createSlice({
  name: 'adminDropdowns',
  initialState,
  reducers: {
    resetDropdownUpdateStatus: (state) => {
      state.updateStatus = {
        loading: false,
        success: false,
        error: null,
        actionType: null,
        domain: null,
      };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDropdowns.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDropdowns.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(fetchDropdowns.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'خطا در بارگذاری داده‌های پایه';
      })

      .addCase(fetchPositions.fulfilled, (state, action) => {
        state.positions = action.payload;
      })
      .addCase(fetchSkillLevels.fulfilled, (state, action) => {
        state.skillLevels = action.payload;
      })
      .addCase(fetchEmploymentTypes.fulfilled, (state, action) => {
        state.employmentTypes = action.payload;
      })
      .addCase(fetchLeaveTypes.fulfilled, (state, action) => {
        state.leaveTypes = action.payload;
      })

      .addCase(createEmploymentType.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'create', domain: 'employmentType' };
      })
      .addCase(createEmploymentType.fulfilled, (state, action) => {
        state.employmentTypes.push(action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'create', domain: 'employmentType' };
      })
      .addCase(createEmploymentType.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'create', domain: 'employmentType' };
      })

      .addCase(updateEmploymentType.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'update', domain: 'employmentType' };
      })
      .addCase(updateEmploymentType.fulfilled, (state, action) => {
        const i = state.employmentTypes.findIndex((e) => e.id === action.payload.id);
        if (i !== -1) state.employmentTypes[i] = action.payload;
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'update', domain: 'employmentType' };
      })
      .addCase(updateEmploymentType.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'update', domain: 'employmentType' };
      })

      .addCase(deleteEmploymentType.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'delete', domain: 'employmentType' };
      })
      .addCase(deleteEmploymentType.fulfilled, (state, action) => {
        state.employmentTypes = state.employmentTypes.filter((e) => e.id !== action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'delete', domain: 'employmentType' };
      })
      .addCase(deleteEmploymentType.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'delete', domain: 'employmentType' };
      })

      .addCase(createPosition.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'create', domain: 'position' };
      })
      .addCase(createPosition.fulfilled, (state, action) => {
        state.positions.push(action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'create', domain: 'position' };
      })
      .addCase(createPosition.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'create', domain: 'position' };
      })

      .addCase(updatePosition.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'update', domain: 'position' };
      })
      .addCase(updatePosition.fulfilled, (state, action) => {
        const i = state.positions.findIndex((p) => p.id === action.payload.id);
        if (i !== -1) state.positions[i] = action.payload;
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'update', domain: 'position' };
      })
      .addCase(updatePosition.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'update', domain: 'position' };
      })

      .addCase(deletePosition.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'delete', domain: 'position' };
      })
      .addCase(deletePosition.fulfilled, (state, action) => {
        state.positions = state.positions.filter((p) => p.id !== action.payload);
        state.positions = state.positions.map((pos) => ({
          ...pos,
          parent_positions: Array.isArray(pos.parent_positions)
            ? pos.parent_positions.filter((pid) => pid !== action.payload)
            : [],
        }));
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'delete', domain: 'position' };
      })
      .addCase(deletePosition.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'delete', domain: 'position' };
      })

      .addCase(createSkillLevel.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'create', domain: 'skillLevel' };
      })
      .addCase(createSkillLevel.fulfilled, (state, action) => {
        state.skillLevels.push(action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'create', domain: 'skillLevel' };
      })
      .addCase(createSkillLevel.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'create', domain: 'skillLevel' };
      })

      .addCase(updateSkillLevel.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'update', domain: 'skillLevel' };
      })
      .addCase(updateSkillLevel.fulfilled, (state, action) => {
        const i = state.skillLevels.findIndex((s) => s.id === action.payload.id);
        if (i !== -1) state.skillLevels[i] = action.payload;
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'update', domain: 'skillLevel' };
      })
      .addCase(updateSkillLevel.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'update', domain: 'skillLevel' };
      })

      .addCase(deleteSkillLevel.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'delete', domain: 'skillLevel' };
      })
      .addCase(deleteSkillLevel.fulfilled, (state, action) => {
        state.skillLevels = state.skillLevels.filter((s) => s.id !== action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'delete', domain: 'skillLevel' };
      })
      .addCase(deleteSkillLevel.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'delete', domain: 'skillLevel' };
      })

      .addCase(createLeaveType.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'create', domain: 'leaveType' };
      })
      .addCase(createLeaveType.fulfilled, (state, action) => {
        state.leaveTypes.push(action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'create', domain: 'leaveType' };
      })
      .addCase(createLeaveType.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'create', domain: 'leaveType' };
      })

      .addCase(updateLeaveType.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'update', domain: 'leaveType' };
      })
      .addCase(updateLeaveType.fulfilled, (state, action) => {
        const i = state.leaveTypes.findIndex((l) => l.id === action.payload.id);
        if (i !== -1) state.leaveTypes[i] = action.payload;
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'update', domain: 'leaveType' };
      })
      .addCase(updateLeaveType.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'update', domain: 'leaveType' };
      })

      .addCase(deleteLeaveType.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'delete', domain: 'leaveType' };
      })
      .addCase(deleteLeaveType.fulfilled, (state, action) => {
        state.leaveTypes = state.leaveTypes.filter((l) => l.id !== action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'delete', domain: 'leaveType' };
      })
      .addCase(deleteLeaveType.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'delete', domain: 'leaveType' };
      });
  },
});

export const { resetDropdownUpdateStatus } = dropdownsSlice.actions;
export default dropdownsSlice.reducer;