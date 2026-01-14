import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

/**
 * Utility: Get ISO date string for N days ago
 */
function getPastDateISO(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().split('T')[0];
}

/**
 * Utility: Write scraped data into a CSV file
 */
function writeToCSV(data, fileName) {
  const filePath = path.join(__dirname, fileName);
  const csvContent = data.map(row => row.join(',')).join('\n');
  fs.writeFileSync(filePath, csvContent, 'utf8');
  console.log(`✅ Data written to ${filePath}`);
}

/**
 * Utility: Scrape the nth table on the page
 */
async function scrapeNthTable(page, nth) {
  const table = page.locator('table').nth(nth);
  await expect(table).toBeVisible({ timeout: 10000 });
  const rows = table.locator('tbody tr');
  const rowCount = await rows.count();

  if (rowCount === 0) {
    throw new Error(`⚠️ Table #${nth} found but contains no rows`);
  }

  const scrapedData = [];
  for (let i = 0; i < rowCount; i++) {
    const cells = await rows.nth(i).locator('td').allTextContents();
    scrapedData.push(cells.slice(0, 4)); // Low, High, Last, Weight Avg
  }
  return scrapedData;
}

/**
 * Test: Scrape EPEX SPOT Market Results for a specific date
 */
test('Scrape EPEX SPOT Market Results (nth table)', async ({ page }) => {
  const date = getPastDateISO(1); // yesterday
  const url = `https://www.epexspot.com/en/market-results?market_area=GB&delivery_date=${date}&modality=Continuous&data_mode=table&product=30`;

  console.log(`🔗 Navigating to: ${url}`);
  await page.goto(url, { waitUntil: 'domcontentloaded' });

  // Detect "No market data available"
  const noDataMessage = page.locator('text=No market data available');
  if (await noDataMessage.isVisible({ timeout: 2000 })) {
    throw new Error(`⚠️ No data available for ${date}`);
  }

  // Scrape from the first table (nth = 0)
  const scrapedData = await scrapeNthTable(page, 0);
  console.log(`✅ Data scraped for ${date}`);

  // Write results to CSV
  writeToCSV([['Low', 'High', 'Last', 'Weight Avg'], ...scrapedData], `market_results_${date}.csv`);

  // Basic assertion to ensure data was scraped
  expect(scrapedData.length).toBeGreaterThan(0);
});