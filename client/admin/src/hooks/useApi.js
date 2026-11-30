import { useQuery, useMutation } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext.jsx';
import { normalizeApiError } from '../services/api.js';

/**
 * Standardized query wrapper on top of TanStack Query with automated error toast handling.
 */
export const useApiQuery = (queryKey, queryFn, options = {}) => {
  const { showError } = useToast();
  const { showErrorToast = true, ...restOptions } = options;

  return useQuery({
    queryKey,
    queryFn: async (context) => {
      try {
        return await queryFn(context);
      } catch (err) {
        const normalized = normalizeApiError(err);
        if (showErrorToast) {
          showError(normalized.message, normalized.code !== 'UNKNOWN_ERROR' ? normalized.code : 'Request Failed');
        }
        throw normalized;
      }
    },
    ...restOptions
  });
};

/**
 * Standardized mutation wrapper on top of TanStack Query with automated error & success toasts.
 */
export const useApiMutation = (mutationFn, options = {}) => {
  const { showSuccess, showError } = useToast();
  const {
    showErrorToast = true,
    successMessage,
    onSuccess,
    onError,
    ...restOptions
  } = options;

  return useMutation({
    mutationFn: async (variables) => {
      try {
        return await mutationFn(variables);
      } catch (err) {
        throw normalizeApiError(err);
      }
    },
    onSuccess: (data, variables, context) => {
      if (successMessage) {
        const msg = typeof successMessage === 'function' ? successMessage(data) : successMessage;
        showSuccess(msg);
      }
      if (onSuccess) {
        onSuccess(data, variables, context);
      }
    },
    onError: (err, variables, context) => {
      const normalized = normalizeApiError(err);
      if (showErrorToast) {
        showError(normalized.message, normalized.code !== 'UNKNOWN_ERROR' ? normalized.code : 'Action Failed');
      }
      if (onError) {
        onError(normalized, variables, context);
      }
    },
    ...restOptions
  });
};
