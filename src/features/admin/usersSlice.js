import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/axiosInstance';

export const fetchUsers = createAsyncThunk('admin/fetchUsers', async (role = '', { rejectWithValue }) => {
  try {
    return (await api.get(`/admin/users/${role ? `?role=${role}` : ''}`)).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در دریافت فهرست کاربران');
  }
});

export const fetchUserDetail = createAsyncThunk('admin/fetchUserDetail', async (userId, { rejectWithValue }) => {
  try {
    return (await api.get(`/admin/users/${userId}/`)).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در دریافت اطلاعات کاربر');
  }
});

export const fetchUserWorkerId = createAsyncThunk(
  'admin/fetchUserWorkerId',
  async (userId, { rejectWithValue }) => {
    try {
      return (await api.get(`/admin/users/${userId}/worker/`)).data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || error.response?.data?.detail || 'خطا در دریافت شناسه کارگر');
    }
  }
);

export const fetchUserWorkerDirect = createAsyncThunk(
  'admin/fetchUserWorkerDirect',
  async (userId, { rejectWithValue }) => {
    try {
      return (await api.get(`/admin/users/${userId}/worker-direct/`)).data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || error.response?.data?.detail || 'خطا در دریافت اطلاعات کارگر');
    }
  }
);

export const fetchUserLocationHistory = createAsyncThunk(
  'admin/fetchUserLocationHistory',
  async ({ userId, startDate, endDate }, { rejectWithValue }) => {
    try {
      const workerResponse = await api.get(`/admin/users/${userId}/worker/`);
      const workerId = workerResponse.data.worker_id;

      if (!workerId) {
        return rejectWithValue('شناسه کارگر یافت نشد');
      }

      const params = {};
      if (startDate) params.start = startDate;
      if (endDate) params.end = endDate;

      const historyResponse = await api.get(`/workers/${workerId}/history/`, { params });

      return {
        ...workerResponse.data,
        locations: historyResponse.data,
      };
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
        error.response?.data?.detail ||
        'خطا در دریافت تاریخچه موقعیت'
      );
    }
  }
);

export const updateUser = createAsyncThunk('admin/updateUser', async ({ userId, data }, { rejectWithValue }) => {
  try {
    return (await api.put(`/admin/users/${userId}/update/`, data)).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در بروزرسانی اطلاعات کاربر');
  }
});

export const deleteUser = createAsyncThunk('admin/deleteUser', async (userId, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/users/${userId}/delete/`);
    return userId;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در حذف کاربر');
  }
});

export const updateEmployee = createAsyncThunk('admin/updateEmployee', async ({ employeeId, data }, { rejectWithValue }) => {
  try {
    return (await api.put(`/admin/employees/${employeeId}/`, data)).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || 'خطا در ثبت اطلاعات پرسنلی');
  }
});

export const createBeneficiaryCard = createAsyncThunk(
  'admin/createBeneficiaryCard',
  async ({ employeeId, data }, { rejectWithValue }) => {
    try {
      return (await api.post(`/admin/employees/${employeeId}/beneficiary-cards/`, data)).data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || 'خطا در ثبت کارت ذی‌نفع');
    }
  }
);

export const updateBeneficiaryCard = createAsyncThunk(
  'admin/updateBeneficiaryCard',
  async ({ cardId, data }, { rejectWithValue }) => {
    try {
      return (await api.put(`/admin/beneficiary-cards/${cardId}/`, data)).data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || 'خطا در ویرایش کارت ذی‌نفع');
    }
  }
);

export const deleteBeneficiaryCard = createAsyncThunk(
  'admin/deleteBeneficiaryCard',
  async (cardId, { rejectWithValue }) => {
    try {
      await api.delete(`/admin/beneficiary-cards/${cardId}/`);
      return cardId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.detail || 'خطا در حذف کارت ذی‌نفع');
    }
  }
);

export const sendAdminFreeSms = createAsyncThunk('admin/sendFreeSms', async ({ phone_number, text }, { rejectWithValue }) => {
  try {
    return (await api.post('/admin/send-sms/', { phone_number, text })).data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.detail || error.message);
  }
});

const initialState = {
  list: [],
  selectedUser: null,
  workerInfo: null,
  loading: { list: false, userDetail: false, workerInfo: false },
  error: { list: null, userDetail: null },
  updateStatus: { loading: false, success: false, error: null, actionType: null },
};

const usersSlice = createSlice({
  name: 'adminUsers',
  initialState,
  reducers: {
    resetUpdateStatus: (state) => {
      state.updateStatus = { loading: false, success: false, error: null, actionType: null };
    },
    clearSelectedUser: (state) => {
      state.selectedUser = null;
    },
    clearWorkerInfo: (state) => {
      state.workerInfo = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => {
        state.loading.list = true;
        state.error.list = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.loading.list = false;
        state.error.list = null;
        state.list = action.payload;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading.list = false;
        state.error.list = action.payload || 'خطا در دریافت فهرست کاربران';
      })

      .addCase(fetchUserDetail.pending, (state) => {
        state.loading.userDetail = true;
        state.error.userDetail = null;
      })
      .addCase(fetchUserDetail.fulfilled, (state, action) => {
        state.loading.userDetail = false;
        state.error.userDetail = null;
        state.selectedUser = action.payload;
      })
      .addCase(fetchUserDetail.rejected, (state, action) => {
        state.loading.userDetail = false;
        state.error.userDetail = action.payload || 'خطا در دریافت اطلاعات کاربر';
      })

      .addCase(updateUser.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'updateUser' };
      })
      .addCase(updateUser.fulfilled, (state, action) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'updateUser' };
        const index = state.list.findIndex((u) => u.id === action.payload.id);
        if (index !== -1) state.list[index] = action.payload;
        if (state.selectedUser?.id === action.payload.id) state.selectedUser = action.payload;
      })
      .addCase(updateUser.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'updateUser' };
      })

      .addCase(deleteUser.fulfilled, (state, action) => {
        state.list = state.list.filter((u) => u.id !== action.payload);
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'deleteUser' };
      })

      .addCase(updateEmployee.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'updateEmployee' };
      })
      .addCase(updateEmployee.fulfilled, (state, action) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'updateEmployee' };
        const updatedEmployee = action.payload;
        if (state.selectedUser?.employee_details?.id === updatedEmployee.id) {
          state.selectedUser.employee_details = {
            ...state.selectedUser.employee_details,
            ...updatedEmployee,
          };
        }
        const listIndex = state.list.findIndex(
          (u) => u.employee_details?.id === updatedEmployee.id
        );
        if (listIndex !== -1) {
          state.list[listIndex].employee_details = {
            ...state.list[listIndex].employee_details,
            ...updatedEmployee,
          };
        }
      })
      .addCase(updateEmployee.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'updateEmployee' };
      })

      .addCase(createBeneficiaryCard.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'createCard' };
      })
      .addCase(createBeneficiaryCard.fulfilled, (state, action) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'createCard' };
        if (state.selectedUser?.employee_details) {
          if (!state.selectedUser.employee_details.beneficiary_cards) {
            state.selectedUser.employee_details.beneficiary_cards = [];
          }
          state.selectedUser.employee_details.beneficiary_cards.unshift(action.payload);
        }
      })
      .addCase(createBeneficiaryCard.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'createCard' };
      })

      .addCase(updateBeneficiaryCard.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'updateCard' };
      })
      .addCase(updateBeneficiaryCard.fulfilled, (state, action) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'updateCard' };
        if (state.selectedUser?.employee_details?.beneficiary_cards) {
          const idx = state.selectedUser.employee_details.beneficiary_cards.findIndex(
            (c) => c.id === action.payload.id
          );
          if (idx !== -1) {
            state.selectedUser.employee_details.beneficiary_cards[idx] = action.payload;
          }
        }
      })
      .addCase(updateBeneficiaryCard.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'updateCard' };
      })

      .addCase(deleteBeneficiaryCard.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'deleteCard' };
      })
      .addCase(deleteBeneficiaryCard.fulfilled, (state, action) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'deleteCard' };
        if (state.selectedUser?.employee_details?.beneficiary_cards) {
          state.selectedUser.employee_details.beneficiary_cards =
            state.selectedUser.employee_details.beneficiary_cards.filter(
              (c) => c.id !== action.payload
            );
        }
      })
      .addCase(deleteBeneficiaryCard.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'deleteCard' };
      })

      .addCase(sendAdminFreeSms.pending, (state) => {
        state.updateStatus = { loading: true, success: false, error: null, actionType: 'sms' };
      })
      .addCase(sendAdminFreeSms.fulfilled, (state) => {
        state.updateStatus = { loading: false, success: true, error: null, actionType: 'sms' };
      })
      .addCase(sendAdminFreeSms.rejected, (state, action) => {
        state.updateStatus = { loading: false, success: false, error: action.payload, actionType: 'sms' };
      })

      .addCase('admin/createContract/fulfilled', (state, action) => {
        if (state.selectedUser?.employee_details?.id === action.payload.employee) {
          if (!state.selectedUser.employee_details.contracts) {
            state.selectedUser.employee_details.contracts = [];
          }
          state.selectedUser.employee_details.contracts.unshift(action.payload);
          if (action.payload.is_active) {
            state.selectedUser.employee_details.active_contract = action.payload;
          }
        }
      })
      .addCase('admin/updateContract/fulfilled', (state, action) => {
        if (state.selectedUser?.employee_details?.contracts) {
          const index = state.selectedUser.employee_details.contracts.findIndex(
            (c) => c.id === action.payload.id
          );
          if (index !== -1) {
            state.selectedUser.employee_details.contracts[index] = action.payload;
          }
          const activeOne = state.selectedUser.employee_details.contracts.find((c) => c.is_active);
          state.selectedUser.employee_details.active_contract = activeOne || null;
        }
      })
      .addCase('admin/deleteContract/fulfilled', (state, action) => {
        if (state.selectedUser?.employee_details?.contracts) {
          const index = state.selectedUser.employee_details.contracts.findIndex(
            (c) => c.id === action.payload.id
          );
          if (index !== -1) {
            state.selectedUser.employee_details.contracts[index] = {
              ...state.selectedUser.employee_details.contracts[index],
              ...action.payload,
              is_active: false,
            };
          }
          const activeOne = state.selectedUser.employee_details.contracts.find((c) => c.is_active);
          state.selectedUser.employee_details.active_contract = activeOne || null;
        }
      })

      .addCase(fetchUserWorkerId.pending, (state) => {
        state.loading.workerInfo = true;
      })
      .addCase(fetchUserWorkerId.fulfilled, (state, action) => {
        state.loading.workerInfo = false;
        state.workerInfo = action.payload;
      })
      .addCase(fetchUserWorkerId.rejected, (state) => {
        state.loading.workerInfo = false;
        state.workerInfo = null;
      })

      .addCase(fetchUserWorkerDirect.pending, (state) => {
        state.loading.workerInfo = true;
      })
      .addCase(fetchUserWorkerDirect.fulfilled, (state, action) => {
        state.loading.workerInfo = false;
        state.workerInfo = action.payload;
      })
      .addCase(fetchUserWorkerDirect.rejected, (state) => {
        state.loading.workerInfo = false;
        state.workerInfo = null;
      })

      .addCase(fetchUserLocationHistory.pending, (state) => {
        state.loading.workerInfo = true;
      })
      .addCase(fetchUserLocationHistory.fulfilled, (state, action) => {
        state.loading.workerInfo = false;
        state.workerInfo = action.payload;
      })
      .addCase(fetchUserLocationHistory.rejected, (state) => {
        state.loading.workerInfo = false;
        state.workerInfo = null;
      });
  },
});

export const { resetUpdateStatus, clearSelectedUser, clearWorkerInfo } = usersSlice.actions;

export default usersSlice.reducer;