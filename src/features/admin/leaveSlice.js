import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/axiosInstance';

export const fetchEmployeeLeaveSummary = createAsyncThunk(
  'admin/fetchEmployeeLeaveSummary',
  async ({ employeeId, year }, { rejectWithValue }) => {
    try {
      const query = year ? `?year=${year}` : '';
      return (await api.get(`/admin/employees/${employeeId}/leave-summary/${query}`)).data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || 'خطا در دریافت اطلاعات مرخصی');
    }
  }
);

export const fetchLeaveRequests = createAsyncThunk(
  'admin/fetchLeaveRequests',
  async (status = '', { rejectWithValue }) => {
    try {
      return (await api.get(`/admin/leave-requests/${status ? `?status=${status}` : ''}`)).data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || 'خطا در دریافت فهرست درخواست‌های مرخصی');
    }
  }
);

export const approveLeaveRequest = createAsyncThunk(
  'admin/approveLeaveRequest',
  async (requestId, { rejectWithValue }) => {
    try {
      await api.post(`/admin/leave-requests/${requestId}/approve/`);
      return requestId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || 'خطا در تأیید درخواست مرخصی');
    }
  }
);

export const rejectLeaveRequest = createAsyncThunk(
  'admin/rejectLeaveRequest',
  async ({ requestId, reason }, { rejectWithValue }) => {
    try {
      await api.post(`/admin/leave-requests/${requestId}/reject/`, { reason });
      return requestId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || 'خطا در رد درخواست مرخصی');
    }
  }
);

const leaveSlice = createSlice({
  name: 'adminLeave',
  initialState: {
    leaveRequests: [],
    leaveSummary: null,
    loading: { requests: false, summary: false },
    error: { requests: null, summary: null },
    updateStatus: { loading: false, success: false, error: null, actionType: null },
  },
  reducers: {
    clearLeaveSummary: (state) => {
      state.leaveSummary = null;
      state.error.summary = null;
    },
    resetLeaveUpdateStatus: (state) => {
      state.updateStatus = { loading: false, success: false, error: null, actionType: null };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEmployeeLeaveSummary.pending, (state) => {
        state.loading.summary = true;
        state.error.summary = null;
      })
      .addCase(fetchEmployeeLeaveSummary.fulfilled, (state, action) => {
        state.loading.summary = false;
        state.error.summary = null;
        state.leaveSummary = action.payload;
      })
      .addCase(fetchEmployeeLeaveSummary.rejected, (state, action) => {
        state.loading.summary = false;
        state.error.summary = action.payload || 'خطا در دریافت اطلاعات مرخصی';
      })

      .addCase(fetchLeaveRequests.pending, (state) => {
        state.loading.requests = true;
        state.error.requests = null;
      })
      .addCase(fetchLeaveRequests.fulfilled, (state, action) => {
        state.loading.requests = false;
        state.error.requests = null;
        state.leaveRequests = action.payload;
      })
      .addCase(fetchLeaveRequests.rejected, (state, action) => {
        state.loading.requests = false;
        state.error.requests = action.payload || 'خطا در دریافت درخواست‌های مرخصی';
      })

      .addCase(approveLeaveRequest.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'approve' };
      })
      .addCase(approveLeaveRequest.fulfilled, (state, action) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'approve' };
        state.leaveRequests = state.leaveRequests.filter((r) => r.id !== action.payload);
        if (state.leaveSummary?.pending_requests) {
          state.leaveSummary.pending_requests = state.leaveSummary.pending_requests.filter(
            (r) => r.id !== action.payload
          );
        }
      })
      .addCase(approveLeaveRequest.rejected, (state, action) => {
        state.updateStatus = {
          loading: false,
          success: false,
          error: action.payload || 'خطا در تأیید درخواست',
          actionType: 'approve',
        };
      })

      .addCase(rejectLeaveRequest.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'reject' };
      })
      .addCase(rejectLeaveRequest.fulfilled, (state, action) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'reject' };
        state.leaveRequests = state.leaveRequests.filter((r) => r.id !== action.payload);
        if (state.leaveSummary?.pending_requests) {
          state.leaveSummary.pending_requests = state.leaveSummary.pending_requests.filter(
            (r) => r.id !== action.payload
          );
        }
      })
      .addCase(rejectLeaveRequest.rejected, (state, action) => {
        state.updateStatus = {
          loading: false,
          success: false,
          error: action.payload || 'خطا در رد درخواست',
          actionType: 'reject',
        };
      });
  },
});

export const { clearLeaveSummary, resetLeaveUpdateStatus } = leaveSlice.actions;
export default leaveSlice.reducer;