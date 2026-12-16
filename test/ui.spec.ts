import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
});

test('dashboard renders recent activity from the CAP fixtures', async ({ page }) => {
  await expect(page.getByText('Nina Monteiro', { exact: true })).toBeVisible();
});

test('dashboard and mobile navigation fit the viewport', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 990 });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath('desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('mobile.png'), fullPage: true });
  await expect(page.getByRole('button', { name: 'Toggle navigation' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Students' }).click();
  await expect(page.getByLabel('Search students')).toBeVisible();
});

test('create, find, edit and delete a student', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Students' }).click();
  await page.getByRole('button', { name: 'Add student' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('First name').fill('Lyra');
  await dialog.getByLabel('Last name').fill('Meyer');
  await dialog.getByLabel('Email').fill('lyra.meyer@example.com');
  await dialog.getByLabel('University').fill('Heidelberg University');
  await dialog.getByLabel('Degree').fill('BSc Computer Science');
  await dialog.getByLabel('Skills').fill('C++, Python');
  await dialog.getByRole('button', { name: 'Create student' }).click();
  await expect(dialog).toBeHidden();

  await page.getByLabel('Search students').fill('lyra');
  await expect(page.getByRole('button', { name: 'Lyra Meyer', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Lyra Meyer' }).click();
  await dialog.getByLabel('Last name').fill('Wagner');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  const updated = page.getByRole('button', { name: 'Lyra Wagner', exact: true });
  await expect(updated).toBeVisible();
  await page.getByRole('button', { name: 'Delete Lyra Wagner' }).click();
  await dialog.getByRole('button', { name: 'Delete student' }).click();
  await expect(dialog).toBeHidden();
  await expect(updated).toHaveCount(0);
});

test('filter programs and inspect the skills required for AI Engineering', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Programs' }).click();
  const cloud = page.getByRole('button', { name: 'View details for Cloud Foundations' });
  await expect(cloud).toBeVisible();
  await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Data & AI' });
  await page.getByRole('combobox', { name: 'Availability' }).selectOption('available');
  await expect(cloud).toHaveCount(0);
  await page.getByRole('button', { name: 'View details for AI Engineering' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(/machine learning/i);
  await expect(dialog.getByRole('button', { name: 'Enroll student' })).toBeEnabled();
});

test('enroll a student, approve the request and complete the program', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Enrollments' }).click();
  await page.getByRole('button', { name: 'New enrollment' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Student' }).selectOption({ label: 'Maya Silva' });
  await dialog.getByRole('combobox', { name: 'Program' }).selectOption({ label: 'AI Engineering' });
  await dialog.getByRole('button', { name: 'Enroll student' }).click();
  const row = page.getByRole('row').filter({ hasText: 'Maya Silva' });
  await expect(row).toContainText('AI Engineering');
  await expect(row).toContainText(/pending/i);
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect(row).toContainText(/approved/i);
  await row.getByRole('button', { name: 'Complete' }).click();
  await expect(row).toContainText(/completed/i);
});

test('assistant compares both a profile and manually entered skills', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Program Assistant' }).click();
  await page.getByRole('combobox', { name: 'Student' }).selectOption({ label: 'Clara Voss' });
  await page.getByRole('button', { name: 'Find programs' }).click();
  const ai = page.getByRole('article').filter({ hasText: 'AI Engineering' });
  await expect(ai).toContainText('67% coverage');
  await expect(ai).toContainText('machine learning');
  await page.getByRole('button', { name: 'Enter skills' }).click();
  await page.getByLabel('Skills (comma-separated)').fill("Python, C++, C++, R&D, O'Brien");
  await page.getByRole('button', { name: 'Find programs' }).click();
  await expect(ai).toContainText('33% coverage');
  await expect(page.getByRole('article').filter({ hasText: 'Systems Programming' })).toContainText(
    '33% coverage',
  );
});

test('a pending request can be rejected and found through the status filter', async ({ page }) => {
  await page.getByRole('link', { name: /Pending approvals/ }).click();
  const status = page.getByLabel('Status', { exact: true });
  await expect(status).toHaveValue('PENDING');
  const row = page.getByRole('row').filter({ hasText: 'Nina Monteiro' });
  await row.getByRole('button', { name: 'Reject' }).click();
  await row.getByRole('button', { name: 'Confirm rejection' }).click();
  await expect(row).toHaveCount(0);
  await status.selectOption('REJECTED');
  await expect(row).toContainText('Rejected');
});

test('a profile shows the linked program and protects enrollment history', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Students' }).click();
  await page.getByLabel('Search students').fill('C++');
  await page.getByRole('button', { name: 'Clara Voss', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Systems Programming');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Delete Clara Voss' }).click();
  await expect(dialog).toContainText('enrollment history');
  await expect(dialog.getByRole('button', { name: 'Delete student' })).toHaveCount(0);
});

test('a failed CAP request displays an error and retry loads actual data', async ({ page }) => {
  await page.route('**/odata/v4/talent/Students?*', (route) => route.abort(), { times: 1 });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Unable to load workspace');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
});
