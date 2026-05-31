// Usage: node seed_db.js YOUR_EMAIL YOUR_PASSWORD
// Example: node seed_db.js hello@gmail.com mypassword123

const SUPABASE_URL = 'https://unneyljgvyjrnmqjaxis.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVubmV5bGpndnlqcm5tcWpheGlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNDI1NTAsImV4cCI6MjA5NTcxODU1MH0.1BMOso6EEd7igKxyum-O8zPjJxxqEQtizIM1UAfcUdY';

const [,, email, password] = process.argv;
if (!email || !password) {
  console.error('Usage: node seed_db.js YOUR_EMAIL YOUR_PASSWORD');
  process.exit(1);
}

async function apiFetch(path, method = 'GET', body = null, token = ANON_KEY) {
  const headers = {
    'apikey': ANON_KEY,
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  if (method !== 'GET') headers['Prefer'] = 'return=representation';
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${SUPABASE_URL}/rest/v1${path}`, opts);
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: text }; }
}

const DEFAULT_FOODS = [
  { name: 'Banana (medium)', unit: '1 whole (120g)', kcal: 116, protein: 1, carbs: 28, fat: 0, category: 'General' },
  { name: 'Whole wheat bread', unit: '3 slices (90g)', kcal: 216, protein: 9, carbs: 45, fat: 0, category: 'General' },
  { name: 'Peanut butter', unit: '2 tbsp (30g)', kcal: 172, protein: 7, carbs: 0, fat: 16, category: 'General' },
  { name: 'Full cream milk / curd (Meal 1)', unit: '1 cup (200ml)', kcal: 82, protein: 6, carbs: 10, fat: 2, category: 'General' },
  { name: 'Full cream milk (Meal 2)', unit: '250ml', kcal: 80, protein: 8, carbs: 12, fat: 0, category: 'General' },
  { name: "Kellogg's oats", unit: '30g', kcal: 96, protein: 4, carbs: 20, fat: 0, category: 'General' },
  { name: 'Peanut butter (Meal 2)', unit: '40g', kcal: 225, protein: 9, carbs: 0, fat: 21, category: 'General' },
  { name: 'Banana (Meal 2)', unit: '100g', kcal: 96, protein: 1, carbs: 23, fat: 0, category: 'General' },
  { name: 'Dry chana (soaked)', unit: '30g', kcal: 88, protein: 7, carbs: 15, fat: 0, category: 'General' },
  { name: 'Kaju (cashews)', unit: '10 pcs (20g)', kcal: 84, protein: 3, carbs: 0, fat: 8, category: 'General' },
  { name: 'Peanuts', unit: '20g', kcal: 92, protein: 5, carbs: 0, fat: 8, category: 'General' },
  { name: 'Dates (khajoor)', unit: '2 pcs (24g)', kcal: 74, protein: 0.5, carbs: 18, fat: 0, category: 'General' },
  { name: 'Makhana', unit: '1 cup (20g)', kcal: 72, protein: 3, carbs: 15, fat: 0, category: 'General' },
  { name: 'Whole wheat chapati', unit: '3 chapatis (90g flour)', kcal: 276, protein: 9, carbs: 60, fat: 0, category: 'General' },
  { name: 'Dal (arhar/masoor/chana)', unit: '1.5 bowls cooked (225g)', kcal: 172, protein: 13, carbs: 30, fat: 0, category: 'General' },
  { name: 'Paneer (Lunch)', unit: '100g', kcal: 198, protein: 18, carbs: 0, fat: 14, category: 'General' },
  { name: 'Rajma / chole (Lunch)', unit: '150g legume', kcal: 198, protein: 18, carbs: 0, fat: 14, category: 'General' },
  { name: 'Seasonal sabzi', unit: '1 cup (100g)', kcal: 40, protein: 2, carbs: 8, fat: 0, category: 'General' },
  { name: 'Rice', unit: '1 katori cooked (150g)', kcal: 144, protein: 3, carbs: 33, fat: 0, category: 'General' },
  { name: 'Dahi / curd (Lunch)', unit: '1 cup (150g)', kcal: 52, protein: 7, carbs: 6, fat: 0, category: 'General' },
  { name: 'Soya chunks (soaked)', unit: '50g dry weight', kcal: 173, protein: 25, carbs: 16, fat: 1, category: 'General' },
  { name: 'Banana (Meal 4)', unit: '1 medium', kcal: 112, protein: 1, carbs: 27, fat: 0, category: 'General' },
  { name: 'Dates (Meal 4)', unit: '4 dates', kcal: 112, protein: 1, carbs: 27, fat: 0, category: 'General' },
  { name: 'Whole wheat chapati (Dinner)', unit: '3 chapatis (90g flour)', kcal: 276, protein: 9, carbs: 60, fat: 0, category: 'General' },
  { name: 'Rajma (Dinner)', unit: '1.5 bowls (225g cooked)', kcal: 184, protein: 13, carbs: 33, fat: 0, category: 'General' },
  { name: 'Chole (Dinner)', unit: '1.5 bowls (225g cooked)', kcal: 184, protein: 13, carbs: 33, fat: 0, category: 'General' },
  { name: 'Dal makhani (Dinner)', unit: '1.5 bowls (225g cooked)', kcal: 184, protein: 13, carbs: 33, fat: 0, category: 'General' },
  { name: 'Paneer bhurji', unit: '75g paneer', kcal: 155, protein: 14, carbs: 0, fat: 11, category: 'General' },
  { name: 'Soya curry', unit: '40g soya', kcal: 155, protein: 14, carbs: 0, fat: 11, category: 'General' },
  { name: 'Salad (cucumber + tomato + onion)', unit: '1 cup + lemon', kcal: 20, protein: 1, carbs: 4, fat: 0, category: 'General' },
  { name: 'Full cream milk (Meal 6)', unit: '250ml', kcal: 80, protein: 8, carbs: 12, fat: 0, category: 'General' },
  { name: 'Honey', unit: '1 tsp (7g)', kcal: 24, protein: 0, carbs: 6, fat: 0, category: 'General' },
  { name: 'Mixed seeds (no flaxseed)', unit: '1 tsp (5g)', kcal: 48, protein: 1, carbs: 2, fat: 4, category: 'General' },
];

const today = new Date().toISOString().slice(0, 10);

function getPrefilledLogs(userId) {
  const defs = [
    { meal: 'Breakfast', foodname: '[UNCHECKED] Banana (medium)', unit: '1 whole (120g)', qty: 1, kcal: 116, protein: 1, carbs: 28, fat: 0 },
    { meal: 'Breakfast', foodname: '[UNCHECKED] Whole wheat bread', unit: '3 slices (90g)', qty: 1, kcal: 216, protein: 9, carbs: 45, fat: 0 },
    { meal: 'Breakfast', foodname: '[UNCHECKED] Peanut butter', unit: '2 tbsp (30g)', qty: 1, kcal: 172, protein: 7, carbs: 0, fat: 16 },
    { meal: 'Breakfast', foodname: '[UNCHECKED] Full cream milk / curd (Meal 1)', unit: '1 cup (200ml)', qty: 1, kcal: 82, protein: 6, carbs: 10, fat: 2 },
    { meal: 'Shake', foodname: '[UNCHECKED] Full cream milk (Meal 2)', unit: '250ml', qty: 1, kcal: 80, protein: 8, carbs: 12, fat: 0 },
    { meal: 'Shake', foodname: "[UNCHECKED] Kellogg's oats", unit: '30g', qty: 1, kcal: 96, protein: 4, carbs: 20, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Peanut butter (Meal 2)', unit: '40g', qty: 1, kcal: 225, protein: 9, carbs: 0, fat: 21 },
    { meal: 'Shake', foodname: '[UNCHECKED] Banana (Meal 2)', unit: '100g', qty: 1, kcal: 96, protein: 1, carbs: 23, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Dry chana (soaked)', unit: '30g', qty: 1, kcal: 88, protein: 7, carbs: 15, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Kaju (cashews)', unit: '10 pcs (20g)', qty: 1, kcal: 84, protein: 3, carbs: 0, fat: 8 },
    { meal: 'Shake', foodname: '[UNCHECKED] Peanuts', unit: '20g', qty: 1, kcal: 92, protein: 5, carbs: 0, fat: 8 },
    { meal: 'Shake', foodname: '[UNCHECKED] Dates (khajoor)', unit: '2 pcs (24g)', qty: 1, kcal: 74, protein: 0.5, carbs: 18, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Makhana', unit: '1 cup (20g)', qty: 1, kcal: 72, protein: 3, carbs: 15, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Whole wheat chapati', unit: '3 chapatis (90g flour)', qty: 1, kcal: 276, protein: 9, carbs: 60, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Dal (arhar/masoor/chana)', unit: '1.5 bowls cooked (225g)', qty: 1, kcal: 172, protein: 13, carbs: 30, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Paneer (Lunch)', unit: '100g', qty: 1, kcal: 198, protein: 18, carbs: 0, fat: 14 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Rajma / chole (Lunch)', unit: '150g legume', qty: 1, kcal: 198, protein: 18, carbs: 0, fat: 14 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Seasonal sabzi', unit: '1 cup (100g)', qty: 1, kcal: 40, protein: 2, carbs: 8, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Rice', unit: '1 katori cooked (150g)', qty: 1, kcal: 144, protein: 3, carbs: 33, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Dahi / curd (Lunch)', unit: '1 cup (150g)', qty: 1, kcal: 52, protein: 7, carbs: 6, fat: 0 },
    { meal: 'Pre-workout', foodname: '[UNCHECKED] Soya chunks (soaked)', unit: '50g dry weight', qty: 1, kcal: 173, protein: 25, carbs: 16, fat: 1 },
    { meal: 'Pre-workout', foodname: '[UNCHECKED] Banana (Meal 4)', unit: '1 medium', qty: 1, kcal: 112, protein: 1, carbs: 27, fat: 0 },
    { meal: 'Pre-workout', foodname: '[UNCHECKED] Dates (Meal 4)', unit: '4 dates', qty: 1, kcal: 112, protein: 1, carbs: 27, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Whole wheat chapati (Dinner)', unit: '3 chapatis (90g flour)', qty: 1, kcal: 276, protein: 9, carbs: 60, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Rajma (Dinner)', unit: '1.5 bowls (225g cooked)', qty: 1, kcal: 184, protein: 13, carbs: 33, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Chole (Dinner)', unit: '1.5 bowls (225g cooked)', qty: 1, kcal: 184, protein: 13, carbs: 33, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Dal makhani (Dinner)', unit: '1.5 bowls (225g cooked)', qty: 1, kcal: 184, protein: 13, carbs: 33, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Paneer bhurji', unit: '75g paneer', qty: 1, kcal: 155, protein: 14, carbs: 0, fat: 11 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Soya curry', unit: '40g soya', qty: 1, kcal: 155, protein: 14, carbs: 0, fat: 11 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Salad (cucumber + tomato + onion)', unit: '1 cup + lemon', qty: 1, kcal: 20, protein: 1, carbs: 4, fat: 0 },
    { meal: 'Bedtime', foodname: '[UNCHECKED] Full cream milk (Meal 6)', unit: '250ml', qty: 1, kcal: 80, protein: 8, carbs: 12, fat: 0 },
    { meal: 'Bedtime', foodname: '[UNCHECKED] Honey', unit: '1 tsp (7g)', qty: 1, kcal: 24, protein: 0, carbs: 6, fat: 0 },
    { meal: 'Bedtime', foodname: '[UNCHECKED] Mixed seeds (no flaxseed)', unit: '1 tsp (5g)', qty: 1, kcal: 48, protein: 1, carbs: 2, fat: 4 },
  ];
  return defs.map(d => ({ ...d, user_id: userId, date: today }));
}

async function run() {
  console.log(`\nLogging in as: ${email}`);
  const loginRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'apikey': ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const loginData = await loginRes.json();
  
  if (!loginData.access_token) {
    console.error('Login failed:', JSON.stringify(loginData));
    process.exit(1);
  }
  
  const token = loginData.access_token;
  const userId = loginData.user.id;
  console.log(`✅ Logged in! User ID: ${userId}`);

  async function dbGet(path) { return apiFetch(path, 'GET', null, token); }
  async function dbPost(path, body) { return apiFetch(path, 'POST', body, token); }
  async function dbDelete(path) { return apiFetch(path, 'DELETE', null, token); }

  // ── Foods ──
  console.log('\n--- Foods ---');
  const existingFoods = await dbGet(`/foods?select=id&user_id=eq.${userId}`);
  console.log(`Existing: ${Array.isArray(existingFoods.data) ? existingFoods.data.length : '?'}`);
  
  if (Array.isArray(existingFoods.data) && existingFoods.data.length === 0) {
    let ok = 0, fail = 0;
    for (const f of DEFAULT_FOODS) {
      const r = await dbPost('/foods', { ...f, user_id: userId });
      if (r.status === 201) { ok++; process.stdout.write('.'); }
      else { fail++; console.log(`\n  ❌ ${f.name}: ${JSON.stringify(r.data)}`); }
    }
    console.log(`\n  Inserted: ${ok}, Failed: ${fail}`);
  } else {
    console.log('  ⏭ Already seeded, skipping.');
  }

  // ── Today's logs ──
  console.log('\n--- Today logs (' + today + ') ---');
  const existingLogs = await dbGet(`/logs?select=id&user_id=eq.${userId}&date=eq.${today}`);
  console.log(`Existing: ${Array.isArray(existingLogs.data) ? existingLogs.data.length : '?'}`);
  
  if (Array.isArray(existingLogs.data) && existingLogs.data.length === 0) {
    const rows = getPrefilledLogs(userId);
    const r = await dbPost('/logs', rows);
    if (r.status === 201) console.log(`  ✅ Inserted ${rows.length} prefilled rows.`);
    else console.log(`  ❌ Error: ${JSON.stringify(r.data)}`);
  } else {
    console.log('  ⏭ Logs already exist, skipping.');
  }

  // ── Templates ──
  console.log('\n--- Templates ---');
  const existingTpl = await dbGet(`/templates?select=id&user_id=eq.${userId}`);
  console.log(`Existing: ${Array.isArray(existingTpl.data) ? existingTpl.data.length : '?'}`);
  
  if (Array.isArray(existingTpl.data) && existingTpl.data.length === 0) {
    const templates = [
      { user_id: userId, name: 'Breakfast fuel', emoji: '🌅', meal: 'Breakfast', items: [{ foodname: 'Banana (medium)', qty: 1 }, { foodname: 'Whole wheat bread', qty: 1 }, { foodname: 'Peanut butter', qty: 1 }, { foodname: 'Full cream milk / curd (Meal 1)', qty: 1 }] },
      { user_id: userId, name: 'Bedtime shake', emoji: '🥛', meal: 'Bedtime', items: [{ foodname: 'Full cream milk (Meal 6)', qty: 1 }, { foodname: 'Honey', qty: 1 }, { foodname: 'Mixed seeds (no flaxseed)', qty: 1 }] }
    ];
    for (const t of templates) {
      const r = await dbPost('/templates', t);
      if (r.status === 201) console.log(`  ✅ ${t.name}`);
      else console.log(`  ❌ ${t.name}: ${JSON.stringify(r.data)}`);
    }
  } else {
    console.log('  ⏭ Already seeded, skipping.');
  }

  // ── Verification ──
  console.log('\n=== Final count ===');
  const fCount = await dbGet(`/foods?select=id&user_id=eq.${userId}`);
  const lCount = await dbGet(`/logs?select=id&user_id=eq.${userId}&date=eq.${today}`);
  const tCount = await dbGet(`/templates?select=id&user_id=eq.${userId}`);
  console.log(`Foods: ${Array.isArray(fCount.data) ? fCount.data.length : '?'}`);
  console.log(`Logs today: ${Array.isArray(lCount.data) ? lCount.data.length : '?'}`);
  console.log(`Templates: ${Array.isArray(tCount.data) ? tCount.data.length : '?'}`);
  console.log('\n✅ Done! Refresh the app in your browser now.');
}

run().catch(err => { console.error('Fatal:', err); process.exit(1); });
