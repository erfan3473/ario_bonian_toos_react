import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/axiosInstance';

export const fetchContracts = createAsyncThunk('admin/fetchContracts', async (_, { rejectWithValue }) => {
  try {
    return (await api.get('/admin/contracts/')).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در دریافت فهرست قراردادها');
  }
});

export const createContract = createAsyncThunk('admin/createContract', async (data, { rejectWithValue }) => {
  try {
    return (await api.post('/admin/contracts/', data)).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در ثبت قرارداد جدید');
  }
});

export const updateContract = createAsyncThunk('admin/updateContract', async ({ contractId, data }, { rejectWithValue }) => {
  try {
    return (await api.put(`/admin/contracts/${contractId}/`, data)).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در ویرایش قرارداد');
  }
});

export const deleteContract = createAsyncThunk('admin/deleteContract', async (contractId, { rejectWithValue }) => {
  try {
    const response = await api.delete(`/admin/contracts/${contractId}/`);
    return response.data && response.data.id ? response.data : { id: contractId, is_active: false };
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در غیرفعال‌سازی قرارداد');
  }
});

const contractsSlice = createSlice({
  name: 'adminContracts',
  initialState: {
    list: [],
    loading: false,
    updateStatus: { loading: false, success: false, error: null, actionType: null },
  },
  reducers: {
    resetContractUpdateStatus: (state) => {
      state.updateStatus = { loading: false, success: false, error: null, actionType: null };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchContracts.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchContracts.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchContracts.rejected, (state) => {
        state.loading = false;
      })

      .addCase(createContract.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'create' };
      })
      .addCase(createContract.fulfilled, (state, action) => {
        state.list.unshift(action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'create' };
      })
      .addCase(createContract.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'create' };
      })

      .addCase(updateContract.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'update' };
      })
      .addCase(updateContract.fulfilled, (state, action) => {
        const index = state.list.findIndex((c) => c.id === action.payload.id);
        if (index !== -1) state.list[index] = action.payload;
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'update' };
      })
      .addCase(updateContract.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'update' };
      })

      .addCase(deleteContract.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'deactivate' };
      })
      .addCase(deleteContract.fulfilled, (state, action) => {
        const index = state.list.findIndex((c) => c.id === action.payload.id);
        if (index !== -1) {
          state.list[index] = { ...state.list[index], ...action.payload, is_active: false };
        }
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'deactivate' };
      })
      .addCase(deleteContract.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'deactivate' };
      });
  },
});

export const { resetContractUpdateStatus } = contractsSlice.actions;
export default contractsSlice.reducer;