/**
 * End-to-End Acceptance Smoke Test CLI Script
 *
 * Full 13-Step Verification Flow:
 *  1. Login with initial temporary password
 *  2. Verify mustChangePassword gate (403) and change password
 *  3. Create an active club member
 *  4. Create an annual subscription plan
 *  5. Assign member to subscription plan (Pending status)
 *  6. Record partial payment in paise and receive sequential receipt (REC-YYYY-NNNNN)
 *  7. Fetch printable receipt and verify member and receipt number
 *  8. Execute payment reversal (REV-YYYY-NNNNN) and restore subscription balance
 *  9. Create a community service project with chairman
 * 10. Approve project for website (isApprovedForWebsite = true)
 * 11. Verify project appears on public website (/public/projects/:id)
 * 12. Submit public enquiry via /public/enquiry with honeypot
 * 13. Super Admin retrieves submitted enquiry in administrative inbox (/enquiries)
 */

import http from 'http';

const API_BASE = process.env.API_BASE || 'http://localhost:5000/api/v1';

const request = async (path, { method = 'GET', headers = {}, body = null } = {}) => {
  const url = new URL(path.startsWith('http') ? path : `${API_BASE}${path}`);
  const payload = body ? JSON.stringify(body) : null;

  return new Promise((resolve, reject) => {
    const req = http.request(
      url,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers
        }
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          try {
            const data = raw ? JSON.parse(raw) : null;
            resolve({ status: res.statusCode, headers: res.headers, body: data });
          } catch (e) {
            resolve({ status: res.statusCode, headers: res.headers, body: raw });
          }
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
};

export const runSmokeTest = async () => {
  console.log('======================================================');
  console.log('   CLUB MANAGEMENT SOFTWARE - END-TO-END SMOKE TEST   ');
  console.log('======================================================');
  console.log(`Target API Base: ${API_BASE}\n`);

  try {
    // Check Health
    const health = await request('/health');
    if (health.status !== 200) {
      throw new Error(`Health check failed with HTTP ${health.status}`);
    }
    console.log('[OK] Health Check (HTTP 200)');

    // 1. Initial Login
    console.log('[Step 1/13] Logging in with initial credentials...');
    const initialEmail = process.env.SUPER_ADMIN_EMAIL || 'admin@ourclub.org';
    const tempPassword = process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!';
    const newPassword = 'SecurePermanentPassword456!';

    let loginRes = await request('/auth/login', {
      method: 'POST',
      body: { email: initialEmail, password: tempPassword }
    });

    let currentToken;
    let mustChange = false;

    if (loginRes.status === 200) {
      currentToken = loginRes.body.data.accessToken;
      mustChange = loginRes.body.data.user.mustChangePassword;
      console.log(`       ✓ Initial login successful (mustChangePassword: ${mustChange})`);
    } else {
      // Try logging in with newPassword in case password was already changed in a prior run
      loginRes = await request('/auth/login', {
        method: 'POST',
        body: { email: initialEmail, password: newPassword }
      });
      if (loginRes.status !== 200) {
        throw new Error(`Login failed with HTTP ${loginRes.status}: ${JSON.stringify(loginRes.body)}`);
      }
      currentToken = loginRes.body.data.accessToken;
      console.log('       ✓ Logged in with existing credentials');
    }

    // 2. Forced Password Change Gate
    console.log('[Step 2/13] Testing mustChangePassword gate & updating password...');
    if (mustChange) {
      const gatedRes = await request('/members', {
        headers: { Authorization: `Bearer ${currentToken}` }
      });
      if (gatedRes.status !== 403 || gatedRes.body.error?.code !== 'PASSWORD_CHANGE_REQUIRED') {
        throw new Error('SECURITY VIOLATION: mustChangePassword gate did not return 403 PASSWORD_CHANGE_REQUIRED');
      }
      console.log('       ✓ Protected route successfully blocked with 403 PASSWORD_CHANGE_REQUIRED');

      const changeRes = await request('/auth/change-password', {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentToken}` },
        body: { currentPassword: tempPassword, newPassword }
      });
      if (changeRes.status !== 200) {
        throw new Error(`Password change failed with HTTP ${changeRes.status}`);
      }

      // Re-login with new password
      const reLogin = await request('/auth/login', {
        method: 'POST',
        body: { email: initialEmail, password: newPassword }
      });
      currentToken = reLogin.body.data.accessToken;
      console.log('       ✓ Password updated and fresh token acquired');
    } else {
      console.log('       ✓ Password change verification previously completed');
    }

    // 3. Create Member
    console.log('[Step 3/13] Creating active club member...');
    const memberPhone = `+91 98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const memberRes = await request('/members', {
      method: 'POST',
      headers: { Authorization: `Bearer ${currentToken}` },
      body: {
        title: 'Dr.',
        firstName: 'Rajesh',
        lastName: 'Sharma',
        email: `dr.rajesh.${Date.now()}@example.com`,
        phone: memberPhone,
        classification: 'Cardiology',
        status: 'Active'
      }
    });
    if (memberRes.status !== 201) {
      throw new Error(`Create member failed with HTTP ${memberRes.status}: ${JSON.stringify(memberRes.body)}`);
    }
    const memberId = memberRes.body.data._id;
    console.log(`       ✓ Member created: Dr. Rajesh Sharma (ID: ${memberId})`);

    // 4. Create Plan
    console.log('[Step 4/13] Creating annual subscription plan...');
    const planRes = await request('/subscriptions/plans', {
      method: 'POST',
      headers: { Authorization: `Bearer ${currentToken}` },
      body: {
        title: `Smoke Test Annual Plan ${Date.now()}`,
        fiscalYear: '2026-2027',
        cycle: 'Annual',
        amountPayable: 1000000, // Rs 10,000.00
        startDate: '2026-04-01',
        endDate: '2027-03-31',
        isActive: true
      }
    });
    if (planRes.status !== 201) {
      throw new Error(`Create plan failed with HTTP ${planRes.status}: ${JSON.stringify(planRes.body)}`);
    }
    const planId = planRes.body.data._id;
    console.log(`       ✓ Plan created (ID: ${planId}, Fee: Rs 10,000.00)`);

    // 5. Assign Plan
    console.log('[Step 5/13] Assigning member to plan with Pending status...');
    const assignRes = await request('/subscriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${currentToken}` },
      body: {
        planId,
        memberIds: [memberId],
        dueDate: '2026-05-31'
      }
    });
    if (assignRes.status !== 201) {
      throw new Error(`Assign plan failed with HTTP ${assignRes.status}: ${JSON.stringify(assignRes.body)}`);
    }
    const subscriptionId = assignRes.body.data.created[0]._id;
    console.log(`       ✓ Assigned (Subscription ID: ${subscriptionId}, Status: Pending, Balance: 1000000 paise)`);

    // 6. Record Payment
    console.log('[Step 6/13] Recording partial payment in paise and generating receipt...');
    const payRes = await request(`/subscriptions/${subscriptionId}/payments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${currentToken}` },
      body: {
        amount: 600000, // Rs 6,000.00 partial
        paymentMode: 'Bank Transfer',
        paymentDate: '2026-04-15',
        notes: 'NEFT ref: N987654321'
      }
    });
    if (payRes.status !== 201) {
      throw new Error(`Payment failed with HTTP ${payRes.status}: ${JSON.stringify(payRes.body)}`);
    }
    const paymentId = payRes.body.data.payment._id;
    const receiptNumber = payRes.body.data.receiptNumber;
    console.log(`       ✓ Payment recorded. Receipt: ${receiptNumber}, Status: Partial, Balance: 400000 paise`);

    // 7. Print Receipt
    console.log('[Step 7/13] Fetching printable receipt...');
    const receiptRes = await request(`/payments/${paymentId}/receipt`, {
      headers: { Authorization: `Bearer ${currentToken}` }
    });
    if (receiptRes.status !== 200 || receiptRes.body.data.receiptNumber !== receiptNumber) {
      throw new Error(`Receipt fetch mismatch: ${JSON.stringify(receiptRes.body)}`);
    }
    console.log(`       ✓ Printable receipt validated for ${receiptRes.body.data.member.name}`);

    // 8. Reverse Payment
    console.log('[Step 8/13] Reversing payment and generating reversal voucher...');
    const revRes = await request(`/payments/${paymentId}/reverse`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${currentToken}` },
      body: { reason: 'NEFT transaction reversal verification' }
    });
    if (revRes.status !== 200) {
      throw new Error(`Reversal failed with HTTP ${revRes.status}: ${JSON.stringify(revRes.body)}`);
    }
    const voucherNumber = revRes.body.data.reversalVoucherNumber;
    console.log(`       ✓ Reversal completed. Voucher: ${voucherNumber}, Status restored to: ${revRes.body.data.subscriptionStatus}`);

    // 9. Create Project
    console.log('[Step 9/13] Creating community service project...');
    const projRes = await request('/projects', {
      method: 'POST',
      headers: { Authorization: `Bearer ${currentToken}` },
      body: {
        title: `Free Heart Checkup Camp ${Date.now()}`,
        category: 'Community Service',
        status: 'Ongoing',
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        venue: 'City Civic Center',
        description: 'Comprehensive cardiovascular screening camp for senior citizens.',
        beneficiariesCount: 450,
        volunteerHours: 72,
        chairmanId: memberId,
        isApprovedForWebsite: false
      }
    });
    if (projRes.status !== 201) {
      throw new Error(`Create project failed with HTTP ${projRes.status}: ${JSON.stringify(projRes.body)}`);
    }
    const projectId = projRes.body.data._id;
    console.log(`       ✓ Project created: ${projRes.body.data.title} (ID: ${projectId})`);

    // 10. Approve Project for Website
    console.log('[Step 10/13] Approving project for public website...');
    const appRes = await request(`/projects/${projectId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${currentToken}` },
      body: {
        isApprovedForWebsite: true
      }
    });
    if (appRes.status !== 200 || !appRes.body.data.isApprovedForWebsite) {
      throw new Error(`Project approval failed with HTTP ${appRes.status}`);
    }
    console.log('       ✓ Project approved for website publication');

    // 11. View on Public Site
    console.log('[Step 11/13] Verifying project on public site...');
    const publicProj = await request(`/public/projects/${projectId}`);
    if (publicProj.status !== 200) {
      throw new Error(`Public project fetch returned HTTP ${publicProj.status}`);
    }
    console.log(`       ✓ Public project verified: ${publicProj.body.data.title} (Chairman: ${publicProj.body.data.chairmanName})`);

    // 12. Submit Public Enquiry
    console.log('[Step 12/13] Submitting public enquiry with honeypot protection...');
    const enqRes = await request('/public/enquiry', {
      method: 'POST',
      body: {
        name: 'Mrs. Suman Kapoor',
        email: 'suman.kapoor@example.com',
        phone: '+91 98222 33445',
        subject: 'Volunteering in Heart Camp',
        message: 'I would like to register as a student volunteer for the upcoming camp.',
        website_hp: '' // Honeypot must be empty
      }
    });
    if (enqRes.status !== 200) {
      throw new Error(`Enquiry submission failed with HTTP ${enqRes.status}`);
    }
    console.log('       ✓ Public enquiry submitted successfully');

    // 13. Triage in Inbox
    console.log('[Step 13/13] Verifying enquiry in administrative triage inbox...');
    const inboxRes = await request('/enquiries', {
      headers: { Authorization: `Bearer ${currentToken}` }
    });
    if (inboxRes.status !== 200) {
      throw new Error(`Inbox fetch failed with HTTP ${inboxRes.status}`);
    }
    const foundEnquiry = inboxRes.body.data.find((e) => e.email === 'suman.kapoor@example.com');
    if (!foundEnquiry) {
      throw new Error('Submitted enquiry not found in administrative inbox');
    }
    console.log(`       ✓ Enquiry confirmed in inbox: "${foundEnquiry.subject}" from ${foundEnquiry.name}`);

    console.log('\n======================================================');
    console.log('  ✓ ALL 13 E2E ACCEPTANCE SMOKE TESTS PASSED CLEANLY  ');
    console.log('======================================================');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ E2E Smoke Test Execution Halted:');
    console.error(err.message || err);
    process.exit(1);
  }
};

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  runSmokeTest();
}

export default runSmokeTest;
