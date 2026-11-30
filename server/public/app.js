document.addEventListener('DOMContentLoaded', () => {
  const consoleOutput = document.getElementById('console-output');
  const consoleStatus = document.getElementById('console-status');
  const consoleEndpoint = document.getElementById('console-endpoint');

  const displayResponse = (endpoint, status, data, timeMs) => {
    consoleEndpoint.textContent = endpoint;
    consoleStatus.textContent = `Status: ${status} | Latency: ${timeMs}ms`;
    consoleStatus.style.color = status === 200 ? '#34d399' : '#f87171';
    consoleOutput.textContent = JSON.stringify(data, null, 2);
  };

  const executeApiCall = async (endpoint, options = {}) => {
    const startTime = performance.now();
    try {
      consoleOutput.textContent = 'Executing request...';
      const res = await fetch(endpoint, options);
      const data = await res.json();
      const timeMs = Math.round(performance.now() - startTime);
      displayResponse(endpoint, res.status, data, timeMs);
    } catch (err) {
      const timeMs = Math.round(performance.now() - startTime);
      displayResponse(endpoint, 'ERROR', { message: err.message }, timeMs);
    }
  };

  // Button Listeners
  document.getElementById('btn-health')?.addEventListener('click', () => {
    executeApiCall('/api/v1/health');
  });

  document.getElementById('btn-settings')?.addEventListener('click', () => {
    executeApiCall('/public/settings');
  });

  document.getElementById('btn-workflow')?.addEventListener('click', () => {
    executeApiCall('/public/workflow');
  });

  document.getElementById('btn-error-test')?.addEventListener('click', () => {
    executeApiCall('/api/v1/non-existent-endpoint');
  });

  // Load initial workflow data to populate dynamic metrics
  const loadInitialData = async () => {
    try {
      const res = await fetch('/public/workflow');
      if (res.ok) {
        const body = await res.json();
        if (body.data) {
          const { club, counters } = body.data;
          const clubNameEl = document.getElementById('club-name');
          const receiptPrevEl = document.getElementById('receipt-preview');
          const fiscalYearEl = document.getElementById('fiscal-year');

          if (clubNameEl && club?.name) clubNameEl.textContent = club.name;
          if (receiptPrevEl && counters?.nextReceiptPreview) receiptPrevEl.textContent = counters.nextReceiptPreview;
          if (fiscalYearEl && club?.fiscalYearLabel) fiscalYearEl.textContent = `FY ${club.fiscalYearLabel}`;
        }
      }
    } catch (err) {
      console.warn('Initial workflow data fetch skipped:', err.message);
    }
  };

  loadInitialData();
});
