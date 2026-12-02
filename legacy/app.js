// ─── SUPABASE CONFIG ────────────────────────────────────────────────────────
const SUPABASE_URL = 'https://unneyljgvyjrnmqjaxis.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVubmV5bGpndnlqcm5tcWpheGlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNDI1NTAsImV4cCI6MjA5NTcxODU1MH0.1BMOso6EEd7igKxyum-O8zPjJxxqEQtizIM1UAfcUdY';

let supabase = null;
let currentUser = null;

// Global Error Handler to catch anything else
window.onerror = function (message, source, lineno, colno, error) {
  const errDesc = `Global Error: ${message}\nSource: ${source}\nLine: ${lineno}:${colno}\nStack: ${error ? error.stack : 'N/A'}`;
  console.error(errDesc);
  alert(errDesc);
  return false;
};

// ─── INIT SUPABASE ──────────────────────────────────────────────────────────
async function initSupabase() {
  if (SUPABASE_URL === 'YOUR_SUPABASE_URL') {
    showToast('❌ Configure Supabase keys in app.js first');
    document.getElementById('config-warning').style.display = 'block';
    return false;
  }

  // Load Supabase library via dynamic inline ES module
  const script = document.createElement('script');
  script.type = 'module';
  script.innerHTML = `
    import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.38.0/+esm';
    window.supabase = createClient('${SUPABASE_URL}', '${SUPABASE_KEY}', {
      auth: {
        persistSession: true,
        storageKey: 'calorie-tracker-auth',
        storage: window.localStorage,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      }
    });
    window.supabaseReady = true;
    initApp();
  `;
  document.head.appendChild(script);

  return true;
}

async function waitForSupabase() {
  let attempts = 0;
  while (!window.supabaseReady && attempts < 20) {
    await new Promise(r => setTimeout(r, 100));
    attempts++;
  }
  if (!window.supabaseReady) {
    showToast('Failed to load Supabase');
    return false;
  }
  supabase = window.supabase;
  return true;
}

// ─── AUTH ───────────────────────────────────────────────────────────────────
async function loginOrSignup() {
  if (!supabase) return;

  const email = prompt('Email:', 'your@email.com');
  if (!email) return;
  const password = prompt('Password:', 'password123');
  if (!password) return;

  try {
    let { data, error } = await supabase.auth.signInWithPassword({ email, password });
    
    if (error) {
      if (error.message.toLowerCase().includes('invalid') || error.message.toLowerCase().includes('not found')) {
        const signupRes = await supabase.auth.signUp({ email, password });
        if (signupRes.error) throw signupRes.error;
        showToast('✓ Registration initiated (check email if required)');
      } else {
        throw error;
      }
    } else {
      showToast('✓ Logged in successfully!');
    }
  } catch (err) {
    showToast('Auth error: ' + err.message);
  }
}

async function logout() {
  if (!supabase) return;
  await supabase.auth.signOut();
  showToast('Logged out');
}

// ─── DB SETUP & DIAGNOSTICS ──────────────────────────────────────────────────
async function createTables() {
  if (!currentUser) return;
  // Basic connectivity check - errors bubble up to initApp
  const checks = ['foods', 'logs', 'weights', 'templates', 'settings'];
  for (const t of checks) {
    const r = await supabase.from(t).select('id').limit(1);
    if (r.error) {
      console.error(`Table check failed for ${t}:`, r.error);
      showToast(`⚠️ DB error on ${t}: ${r.error.message}`);
    }
  }
}

// Run this from the browser console: runDiagnostic()
window.runDiagnostic = async function() {
  if (!currentUser || !supabase) {
    alert('Not logged in!');
    return;
  }
  const uid = currentUser.id;
  const results = [];
  results.push(`User: ${currentUser.email} (${uid})`);
  results.push(`Today: ${state.today}`);
  results.push('---');

  // Test reads
  for (const t of ['foods', 'logs', 'templates', 'weights', 'settings']) {
    const r = await supabase.from(t).select('id').eq('user_id', uid);
    if (r.error) results.push(`READ ${t}: ❌ ${r.error.message} (code: ${r.error.code})`);
    else results.push(`READ ${t}: ✅ ${r.data.length} rows`);
  }
  results.push('---');

  // Test insert on foods
  const testFood = { user_id: uid, name: '__DIAGNOSTIC_TEST__', unit: 'test', kcal: 0, protein: 0, carbs: 0, fat: 0, category: 'General' };
  const ins = await supabase.from('foods').insert([testFood]).select('id');
  if (ins.error) {
    results.push(`INSERT foods: ❌ ${ins.error.message} (code: ${ins.error.code})`);
  } else {
    results.push(`INSERT foods: ✅ OK (id: ${ins.data[0]?.id})`);
    // Clean up test row
    await supabase.from('foods').delete().eq('id', ins.data[0]?.id);
  }

  alert(results.join('\n'));
  console.log(results.join('\n'));
};

// ─── STATE ──────────────────────────────────────────────────────────────────
let state = {
  today: new Date().toISOString().slice(0, 10),
  foods: [],
  todayLogs: [],
  templates: [],
  weights: [],
  target: 3400,
  activePage: 'log',
  addFoodModal: { open: false, meal: null },
  foodFormModal: { open: false, editId: null },
  templateModal: { open: false, editId: null },
  water: 0,
  sleep: 0,
  lemonLunch: false,
  lemonDinner: false
};

const DEFAULT_FOODS = [
  // Meal 1
  { name: 'Banana (medium)', unit: '1 whole (120g)', kcal: 116, protein: 1, carbs: 28, fat: 0, category: 'General' },
  { name: 'Whole wheat bread', unit: '3 slices (90g)', kcal: 216, protein: 9, carbs: 45, fat: 0, category: 'General' },
  { name: 'Peanut butter', unit: '2 tbsp (30g)', kcal: 172, protein: 7, carbs: 0, fat: 16, category: 'General' },
  { name: 'Full cream milk / curd (Meal 1)', unit: '1 cup (200ml)', kcal: 82, protein: 6, carbs: 10, fat: 2, category: 'General' },

  // Meal 2
  { name: 'Full cream milk (Meal 2)', unit: '250ml', kcal: 80, protein: 8, carbs: 12, fat: 0, category: 'General' },
  { name: 'Kellogg\'s oats', unit: '30g', kcal: 96, protein: 4, carbs: 20, fat: 0, category: 'General' },
  { name: 'Peanut butter (Meal 2)', unit: '40g', kcal: 225, protein: 9, carbs: 0, fat: 21, category: 'General' },
  { name: 'Banana (Meal 2)', unit: '100g', kcal: 96, protein: 1, carbs: 23, fat: 0, category: 'General' },
  { name: 'Dry chana (soaked)', unit: '30g', kcal: 88, protein: 7, carbs: 15, fat: 0, category: 'General' },
  { name: 'Kaju (cashews)', unit: '10 pcs (20g)', kcal: 84, protein: 3, carbs: 0, fat: 8, category: 'General' },
  { name: 'Peanuts', unit: '20g', kcal: 92, protein: 5, carbs: 0, fat: 8, category: 'General' },
  { name: 'Dates (khajoor)', unit: '2 pcs (24g)', kcal: 74, protein: 0.5, carbs: 18, fat: 0, category: 'General' },
  { name: 'Makhana', unit: '1 cup (20g)', kcal: 72, protein: 3, carbs: 15, fat: 0, category: 'General' },

  // Meal 3
  { name: 'Whole wheat chapati', unit: '3 chapatis (90g flour)', kcal: 276, protein: 9, carbs: 60, fat: 0, category: 'General' },
  { name: 'Dal (arhar/masoor/chana)', unit: '1.5 bowls cooked (225g)', kcal: 172, protein: 13, carbs: 30, fat: 0, category: 'General' },
  { name: 'Paneer (Lunch)', unit: '100g', kcal: 198, protein: 18, carbs: 0, fat: 14, category: 'General' },
  { name: 'Rajma / chole (Lunch)', unit: '150g legume', kcal: 198, protein: 18, carbs: 0, fat: 14, category: 'General' },
  { name: 'Seasonal sabzi', unit: '1 cup (100g)', kcal: 40, protein: 2, carbs: 8, fat: 0, category: 'General' },
  { name: 'Rice', unit: '1 katori cooked (150g)', kcal: 144, protein: 3, carbs: 33, fat: 0, category: 'General' },
  { name: 'Dahi / curd (Lunch)', unit: '1 cup (150g)', kcal: 52, protein: 7, carbs: 6, fat: 0, category: 'General' },

  // Meal 4
  { name: 'Soya chunks (soaked)', unit: '50g dry weight', kcal: 173, protein: 25, carbs: 16, fat: 1, category: 'General' },
  { name: 'Banana (Meal 4)', unit: '1 medium', kcal: 112, protein: 1, carbs: 27, fat: 0, category: 'General' },
  { name: 'Dates (Meal 4)', unit: '4 dates', kcal: 112, protein: 1, carbs: 27, fat: 0, category: 'General' },

  // Meal 5
  { name: 'Whole wheat chapati (Dinner)', unit: '3 chapatis (90g flour)', kcal: 276, protein: 9, carbs: 60, fat: 0, category: 'General' },
  { name: 'Rajma (Dinner)', unit: '1.5 bowls (225g cooked)', kcal: 184, protein: 13, carbs: 33, fat: 0, category: 'General' },
  { name: 'Chole (Dinner)', unit: '1.5 bowls (225g cooked)', kcal: 184, protein: 13, carbs: 33, fat: 0, category: 'General' },
  { name: 'Dal makhani (Dinner)', unit: '1.5 bowls (225g cooked)', kcal: 184, protein: 13, carbs: 33, fat: 0, category: 'General' },
  { name: 'Paneer bhurji', unit: '75g paneer', kcal: 155, protein: 14, carbs: 0, fat: 11, category: 'General' },
  { name: 'Soya curry', unit: '40g soya', kcal: 155, protein: 14, carbs: 0, fat: 11, category: 'General' },
  { name: 'Salad (cucumber + tomato + onion)', unit: '1 cup + lemon', kcal: 20, protein: 1, carbs: 4, fat: 0, category: 'General' },

  // Meal 6
  { name: 'Full cream milk (Meal 6)', unit: '250ml', kcal: 80, protein: 8, carbs: 12, fat: 0, category: 'General' },
  { name: 'Honey', unit: '1 tsp (7g)', kcal: 24, protein: 0, carbs: 6, fat: 0, category: 'General' },
  { name: 'Mixed seeds (no flaxseed)', unit: '1 tsp (5g)', kcal: 48, protein: 1, carbs: 2, fat: 4, category: 'General' }
];

const DEFAULT_TEMPLATES = [
  {
    name: 'Breakfast fuel',
    emoji: '🌅',
    meal: 'Breakfast',
    items: [
      { foodname: 'Banana (medium)', qty: 1 },
      { foodname: 'Whole wheat bread', qty: 1 },
      { foodname: 'Peanut butter', qty: 1 },
      { foodname: 'Full cream milk / curd (Meal 1)', qty: 1 }
    ]
  },
  {
    name: 'Bedtime shake',
    emoji: '🥛',
    meal: 'Bedtime',
    items: [
      { foodname: 'Full cream milk (Meal 6)', qty: 1 },
      { foodname: 'Honey', qty: 1 },
      { foodname: 'Mixed seeds (no flaxseed)', qty: 1 }
    ]
  }
];

// Returns unchecked prefilled template items for the day
function getPrefilledLogsForDate(date, userId) {
  const defaults = [
    // Meal 1
    { meal: 'Breakfast', foodname: '[UNCHECKED] Banana (medium)', unit: '1 whole (120g)', qty: 1, kcal: 116, protein: 1, carbs: 28, fat: 0 },
    { meal: 'Breakfast', foodname: '[UNCHECKED] Whole wheat bread', unit: '3 slices (90g)', qty: 1, kcal: 216, protein: 9, carbs: 45, fat: 0 },
    { meal: 'Breakfast', foodname: '[UNCHECKED] Peanut butter', unit: '2 tbsp (30g)', qty: 1, kcal: 172, protein: 7, carbs: 0, fat: 16 },
    { meal: 'Breakfast', foodname: '[UNCHECKED] Full cream milk / curd (Meal 1)', unit: '1 cup (200ml)', qty: 1, kcal: 82, protein: 6, carbs: 10, fat: 2 },

    // Meal 2
    { meal: 'Shake', foodname: '[UNCHECKED] Full cream milk (Meal 2)', unit: '250ml', qty: 1, kcal: 80, protein: 8, carbs: 12, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Kellogg\'s oats', unit: '30g', qty: 1, kcal: 96, protein: 4, carbs: 20, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Peanut butter (Meal 2)', unit: '40g', qty: 1, kcal: 225, protein: 9, carbs: 0, fat: 21 },
    { meal: 'Shake', foodname: '[UNCHECKED] Banana (Meal 2)', unit: '100g', qty: 1, kcal: 96, protein: 1, carbs: 23, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Dry chana (soaked)', unit: '30g', qty: 1, kcal: 88, protein: 7, carbs: 15, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Kaju (cashews)', unit: '10 pcs (20g)', qty: 1, kcal: 84, protein: 3, carbs: 0, fat: 8 },
    { meal: 'Shake', foodname: '[UNCHECKED] Peanuts', unit: '20g', qty: 1, kcal: 92, protein: 5, carbs: 0, fat: 8 },
    { meal: 'Shake', foodname: '[UNCHECKED] Dates (khajoor)', unit: '2 pcs (24g)', qty: 1, kcal: 74, protein: 0.5, carbs: 18, fat: 0 },
    { meal: 'Shake', foodname: '[UNCHECKED] Makhana', unit: '1 cup (20g)', qty: 1, kcal: 72, protein: 3, carbs: 15, fat: 0 },

    // Meal 3
    { meal: 'Lunch', foodname: '[UNCHECKED] Whole wheat chapati', unit: '3 chapatis (90g flour)', qty: 1, kcal: 276, protein: 9, carbs: 60, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Dal (arhar/masoor/chana)', unit: '1.5 bowls cooked (225g)', qty: 1, kcal: 172, protein: 13, carbs: 30, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Paneer (Lunch)', unit: '100g', qty: 1, kcal: 198, protein: 18, carbs: 0, fat: 14 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Rajma / chole (Lunch)', unit: '150g legume', qty: 1, kcal: 198, protein: 18, carbs: 0, fat: 14 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Seasonal sabzi', unit: '1 cup (100g)', qty: 1, kcal: 40, protein: 2, carbs: 8, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Rice', unit: '1 katori cooked (150g)', qty: 1, kcal: 144, protein: 3, carbs: 33, fat: 0 },
    { meal: 'Lunch', foodname: '[UNCHECKED] Dahi / curd (Lunch)', unit: '1 cup (150g)', qty: 1, kcal: 52, protein: 7, carbs: 6, fat: 0 },

    // Meal 4
    { meal: 'Pre-workout', foodname: '[UNCHECKED] Soya chunks (soaked)', unit: '50g dry weight', qty: 1, kcal: 173, protein: 25, carbs: 16, fat: 1 },
    { meal: 'Pre-workout', foodname: '[UNCHECKED] Banana (Meal 4)', unit: '1 medium', qty: 1, kcal: 112, protein: 1, carbs: 27, fat: 0 },
    { meal: 'Pre-workout', foodname: '[UNCHECKED] Dates (Meal 4)', unit: '4 dates', qty: 1, kcal: 112, protein: 1, carbs: 27, fat: 0 },

    // Meal 5
    { meal: 'Dinner', foodname: '[UNCHECKED] Whole wheat chapati (Dinner)', unit: '3 chapatis (90g flour)', qty: 1, kcal: 276, protein: 9, carbs: 60, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Rajma (Dinner)', unit: '1.5 bowls (225g cooked)', qty: 1, kcal: 184, protein: 13, carbs: 33, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Chole (Dinner)', unit: '1.5 bowls (225g cooked)', qty: 1, kcal: 184, protein: 13, carbs: 33, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Dal makhani (Dinner)', unit: '1.5 bowls (225g cooked)', qty: 1, kcal: 184, protein: 13, carbs: 33, fat: 0 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Paneer bhurji', unit: '75g paneer', qty: 1, kcal: 155, protein: 14, carbs: 0, fat: 11 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Soya curry', unit: '40g soya', qty: 1, kcal: 155, protein: 14, carbs: 0, fat: 11 },
    { meal: 'Dinner', foodname: '[UNCHECKED] Salad (cucumber + tomato + onion)', unit: '1 cup + lemon', qty: 1, kcal: 20, protein: 1, carbs: 4, fat: 0 },

    // Meal 6
    { meal: 'Bedtime', foodname: '[UNCHECKED] Full cream milk (Meal 6)', unit: '250ml', qty: 1, kcal: 80, protein: 8, carbs: 12, fat: 0 },
    { meal: 'Bedtime', foodname: '[UNCHECKED] Honey', unit: '1 tsp (7g)', qty: 1, kcal: 24, protein: 0, carbs: 6, fat: 0 },
    { meal: 'Bedtime', foodname: '[UNCHECKED] Mixed seeds (no flaxseed)', unit: '1 tsp (5g)', qty: 1, kcal: 48, protein: 1, carbs: 2, fat: 4 }
  ];

  return defaults.map(d => ({
    user_id: userId,
    date: date,
    meal: d.meal,
    foodname: d.foodname,
    unit: d.unit,
    qty: d.qty,
    kcal: d.kcal,
    protein: d.protein,
    carbs: d.carbs,
    fat: d.fat
  }));
}

// ─── LOAD / SYNC ────────────────────────────────────────────────────────────
async function loadAll() {
  if (!currentUser || !supabase) return;

  try {
    // ── Foods ──
    let { data: foods, error } = await supabase
      .from('foods')
      .select('*')
      .eq('user_id', currentUser.id);
    if (error) throw error;

    if (!foods || foods.length === 0) {
      console.log('Seeding default foods...');
      let seedErrors = [];
      for (const f of DEFAULT_FOODS) {
        const { error: insErr } = await supabase
          .from('foods')
          .insert([{ ...f, user_id: currentUser.id }]);
        if (insErr) seedErrors.push(`${f.name}: ${insErr.message}`);
      }
      if (seedErrors.length > 0) {
        console.error('Food seed errors:', seedErrors);
        showToast('⚠️ Some foods failed to seed: ' + seedErrors[0]);
      }
      // Re-fetch from DB so we have real IDs
      const { data: seededFoods, error: reFetchErr } = await supabase
        .from('foods')
        .select('*')
        .eq('user_id', currentUser.id);
      if (reFetchErr) throw reFetchErr;
      foods = seededFoods || [];
    }
    state.foods = foods;

    // ── Templates ──
    let { data: templates, error: tempErr } = await supabase
      .from('templates')
      .select('*')
      .eq('user_id', currentUser.id);
    if (tempErr) throw tempErr;

    if (!templates || templates.length === 0) {
      console.log('Seeding default templates...');
      for (const t of DEFAULT_TEMPLATES) {
        const { error: tInsErr } = await supabase
          .from('templates')
          .insert([{ ...t, user_id: currentUser.id }]);
        if (tInsErr) console.error('Template seed error:', tInsErr);
      }
      // Re-fetch
      const { data: seededTpl, error: tReFetchErr } = await supabase
        .from('templates')
        .select('*')
        .eq('user_id', currentUser.id);
      if (tReFetchErr) throw tReFetchErr;
      templates = seededTpl || [];
    }
    state.templates = templates || [];

    // ── Today's logs ──
    let { data: allLogs, error: logsErr } = await supabase
      .from('logs')
      .select('*')
      .eq('user_id', currentUser.id)
      .eq('date', state.today);
    if (logsErr) throw logsErr;

    if (!allLogs || allLogs.length === 0) {
      console.log('Inserting prefilled logs for', state.today);
      const prefilled = getPrefilledLogsForDate(state.today, currentUser.id);
      const { error: insErr } = await supabase
        .from('logs')
        .insert(prefilled);
      if (insErr) {
        console.error('Error inserting prefilled logs:', insErr);
        showToast('⚠️ Could not prefill logs: ' + insErr.message);
      }
      // Re-fetch
      const { data: seededLogs, error: lReFetchErr } = await supabase
        .from('logs')
        .select('*')
        .eq('user_id', currentUser.id)
        .eq('date', state.today);
      if (lReFetchErr) throw lReFetchErr;
      allLogs = seededLogs || [];
    }
    state.todayLogs = allLogs || [];

    // ── Weights ──
    const { data: weights, error: weightsErr } = await supabase
      .from('weights')
      .select('*')
      .eq('user_id', currentUser.id)
      .order('date', { ascending: false });
    if (weightsErr) throw weightsErr;
    state.weights = weights || [];

    // ── Settings ──
    const { data: settings, error: settingsErr } = await supabase
      .from('settings')
      .select('*')
      .eq('user_id', currentUser.id);
    if (settingsErr) throw settingsErr;

    // Reset to defaults first
    state.target = 3400;
    state.water = 0;
    state.sleep = 0;
    state.lemonLunch = false;
    state.lemonDinner = false;

    if (settings) {
      const waterKey = 'water:' + state.today;
      const sleepKey = 'sleep:' + state.today;
      const lemonLunchKey = 'lemon-lunch:' + state.today;
      const lemonDinnerKey = 'lemon-dinner:' + state.today;
      for (const s of settings) {
        if (s.key === 'calorieTarget') state.target = s.value;
        if (s.key === waterKey) state.water = s.value;
        if (s.key === sleepKey) state.sleep = s.value;
        if (s.key === lemonLunchKey) state.lemonLunch = s.value === 1;
        if (s.key === lemonDinnerKey) state.lemonDinner = s.value === 1;
      }
    }

  } catch (err) {
    console.error('loadAll caught error:', err);
    showToast('Load error: ' + err.message);
  }
}

async function renderAll() {
  try {
    updateNavDate();
    renderLogPage();
    renderFoodsPage();
    renderTemplatesPage();
    renderProgressPage();
  } catch (err) {
    console.error("renderAll caught error:", err);
    alert("renderAll error: " + err.message + "\nStack: " + err.stack);
  }
}

function updateNavDate() {
  const d = new Date(state.today);
  document.getElementById('nav-date').textContent =
    d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' });
}

// ─── MACROS CALC ────────────────────────────────────────────────────────────
function calcMacros(logs) {
  return logs.reduce((acc, log) => {
    acc.kcal += (log.kcal || 0) * log.qty;
    acc.protein += (log.protein || 0) * log.qty;
    acc.carbs += (log.carbs || 0) * log.qty;
    acc.fat += (log.fat || 0) * log.qty;
    return acc;
  }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

function round1(n) { return Math.round(n * 10) / 10; }

// ─── LOG PAGE ───────────────────────────────────────────────────────────────
const MEALS = [
  { id: 'Breakfast', label: 'Breakfast (7:00 am)', emoji: '🌅' },
  { id: 'Shake', label: 'Protein Shake (10:30 am)', emoji: '🥤' },
  { id: 'Lunch', label: 'Lunch (1:30 pm)', emoji: '🍱' },
  { id: 'Pre-workout', label: 'Pre-workout snack (4:30 pm)', emoji: '⚡' },
  { id: 'Dinner', label: 'Dinner (8:00 pm)', emoji: '🌙' },
  { id: 'Bedtime', label: 'Bedtime (9:30 pm)', emoji: '😴' },
];

function renderLogPage() {
  try {
    // Only calculate macros for TICKED logs (doesn't start with "[UNCHECKED] ")
    const tickedLogs = state.todayLogs.filter(l => l.foodname && !l.foodname.startsWith('[UNCHECKED] '));
    const macros = calcMacros(tickedLogs);
    
    const diff = macros.kcal - state.target;
    const pct = Math.min((macros.kcal / state.target) * 100, 100);

    document.getElementById('sum-kcal').textContent = Math.round(macros.kcal);
    document.getElementById('sum-p').textContent = round1(macros.protein) + 'g';
    document.getElementById('sum-c').textContent = round1(macros.carbs) + 'g';
    document.getElementById('sum-f').textContent = round1(macros.fat) + 'g';
    document.getElementById('progress-fill').style.width = pct + '%';

    const surplusValEl = document.getElementById('surplus-val');
    if (diff >= 0) {
      surplusValEl.textContent = '+' + Math.round(diff) + ' kcal (Surplus)';
      surplusValEl.className = 'surplus-val over';
    } else {
      surplusValEl.textContent = '-' + Math.round(Math.abs(diff)) + ' kcal (Deficit)';
      surplusValEl.className = 'surplus-val under';
    }

    document.getElementById('surplus-label').textContent = `${Math.round(macros.kcal)} / ${state.target} kcal`;

    // Macro progress visuals
    const pctP = Math.min((macros.protein / 140) * 100, 100);
    document.getElementById('progress-bar-p').style.width = pctP + '%';
    document.getElementById('macro-vals-p').textContent = `${round1(macros.protein)} / 140g`;

    const pctC = Math.min((macros.carbs / 420) * 100, 100);
    document.getElementById('progress-bar-c').style.width = pctC + '%';
    document.getElementById('macro-vals-c').textContent = `${round1(macros.carbs)} / 420g`;

    const pctF = Math.min((macros.fat / 95) * 100, 100);
    document.getElementById('progress-bar-f').style.width = pctF + '%';
    document.getElementById('macro-vals-f').textContent = `${round1(macros.fat)} / 95g`;

    // Habits widgets
    document.getElementById('water-display').textContent = (state.water / 1000).toFixed(2) + ' L';
    renderWaterCups();

    document.getElementById('sleep-display').textContent = state.sleep.toFixed(1) + ' hrs';
    const sleepStatusEl = document.getElementById('sleep-status');
    if (state.sleep >= 8) {
      sleepStatusEl.innerHTML = '✅ <span style="color:var(--green)">Recovery target met! Muscle building active.</span>';
    } else {
      sleepStatusEl.innerHTML = `⚠️ Target: 8.0 hours minimum (logged ${state.sleep}h). Muscle built during sleep!`;
    }

    document.getElementById('lemon-lunch').checked = state.lemonLunch;
    document.getElementById('lemon-dinner').checked = state.lemonDinner;

    // Soy Warning Banner Update
    updateSoyWarning(state.todayLogs);

    const container = document.getElementById('meal-groups');
    container.innerHTML = '';

    // Template chips
    const chipRow = document.createElement('div');
    chipRow.className = 'template-row';
    
    if (state.templates) {
      for (const t of state.templates) {
        const chip = document.createElement('button');
        chip.className = 'template-chip';
        chip.textContent = t.emoji + ' ' + t.name;
        chip.onclick = () => applyTemplate(t);
        chipRow.appendChild(chip);
      }
    }
    container.appendChild(chipRow);

    // Meal sections
    for (const meal of MEALS) {
      const logs = state.todayLogs.filter(l => l.meal === meal.id);
      const mealTickedLogs = logs.filter(l => l.foodname && !l.foodname.startsWith('[UNCHECKED] '));
      const mMacros = calcMacros(mealTickedLogs);

      const group = document.createElement('div');
      group.className = 'meal-group' + (logs.length > 0 ? ' open' : '');
      group.dataset.meal = meal.id;

      group.innerHTML = `
        <div class="meal-group-header">
          <div class="meal-group-name">
            <span class="meal-emoji">${meal.emoji}</span> ${meal.label}
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            ${mealTickedLogs.length > 0 ? `<span class="meal-group-kcal">${Math.round(mMacros.kcal)} kcal</span>` : ''}
            <span class="meal-group-chevron">▼</span>
          </div>
        </div>
        <div class="meal-group-body">
          <div class="food-rows-list" data-meal="${meal.id}"></div>
          <button class="add-food-btn" data-meal="${meal.id}">+ Add custom food</button>
        </div>
      `;

      group.querySelector('.meal-group-header').onclick = () => {
        group.classList.toggle('open');
      };

      group.querySelector('.add-food-btn').onclick = (e) => {
        e.stopPropagation();
        openAddFoodModal(meal.id);
      };

      container.appendChild(group);

      const rowList = group.querySelector('.food-rows-list');
      for (const log of logs) {
        rowList.appendChild(buildFoodRow(log));
      }

      // Add info alerts next to Shake and Bedtime meals
      if (meal.id === 'Shake') {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'shake-info-alert';
        alertDiv.innerHTML = '🦷 <strong>Enamel care:</strong> Wait 30 mins after shake before brushing. Rinse with water immediately. Add milk/curd after to buffer acid.';
        group.querySelector('.meal-group-body').appendChild(alertDiv);
      }
      if (meal.id === 'Bedtime') {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'shake-info-alert';
        alertDiv.style.borderColor = 'rgba(255, 159, 10, 0.2)';
        alertDiv.style.background = 'rgba(255, 159, 10, 0.05)';
        alertDiv.innerHTML = '🚫 <strong>Anti-estrogen:</strong> Mixed seeds must not contain flaxseed (phytoestrogens worsen gyno). Haldi + black pepper is anti-inflammatory.';
        group.querySelector('.meal-group-body').appendChild(alertDiv);
      }
    }
  } catch (err) {
    console.error("renderLogPage error:", err);
    alert("renderLogPage error: " + err.message + "\nStack: " + err.stack);
    throw err;
  }
}

function buildFoodRow(log) {
  const div = document.createElement('div');
  const isTicked = log.foodname && !log.foodname.startsWith('[UNCHECKED] ');
  const displayName = log.foodname ? log.foodname.replace('[UNCHECKED] ', '') : 'Unknown Food';

  div.className = 'food-row' + (isTicked ? ' ticked' : ' unticked');
  div.dataset.logId = log.id;

  const totalKcal = Math.round((log.kcal || 0) * log.qty);
  div.innerHTML = `
    <div class="food-row-check">
      <input type="checkbox" id="check-${log.id}" ${isTicked ? 'checked' : ''}>
    </div>
    <div class="food-row-info">
      <div class="food-row-name">${displayName}</div>
      <div class="food-row-macros">P:${round1((log.protein||0)*log.qty)}g · C:${round1((log.carbs||0)*log.qty)}g · F:${round1((log.fat||0)*log.qty)}g · <span style="color:var(--text2)">${log.unit}</span></div>
    </div>
    <div class="food-row-qty">
      <button class="qty-btn" data-action="dec" data-id="${log.id}">−</button>
      <input class="qty-input" type="number" value="${log.qty}" min="0" step="0.1" data-id="${log.id}">
      <button class="qty-btn" data-action="inc" data-id="${log.id}">+</button>
    </div>
    <div class="food-row-kcal">${totalKcal}</div>
    <button class="food-row-del" data-id="${log.id}">✕</button>
  `;

  // Toggle checkbox event
  div.querySelector('.food-row-check input').onchange = async (e) => {
    await toggleLogTicked(log.id, log.foodname, e.target.checked);
  };

  // Quantity updates
  div.querySelector('.qty-input').oninput = async (e) => {
    const val = parseFloat(e.target.value) || 0;
    await updateLogQty(log.id, val);
  };
  div.querySelector('[data-action="dec"]').onclick = async () => {
    const newQty = Math.max(0, round1(log.qty - 0.5));
    await updateLogQty(log.id, newQty);
  };
  div.querySelector('[data-action="inc"]').onclick = async () => {
    const newQty = round1(log.qty + 0.5);
    await updateLogQty(log.id, newQty);
  };
  div.querySelector('.food-row-del').onclick = async () => {
    if (!confirm('Delete?')) return;
    await supabase.from('logs').delete().eq('id', log.id);
    await loadAll();
    renderLogPage();
    showToast('Removed');
  };

  return div;
}

async function toggleLogTicked(id, currentFoodname, ticked) {
  let newFoodname = currentFoodname || '';
  if (ticked && newFoodname.startsWith('[UNCHECKED] ')) {
    newFoodname = newFoodname.replace('[UNCHECKED] ', '');
  } else if (!ticked && !newFoodname.startsWith('[UNCHECKED] ')) {
    newFoodname = '[UNCHECKED] ' + newFoodname;
  }
  
  if (newFoodname !== currentFoodname) {
    try {
      await supabase.from('logs').update({ foodname: newFoodname }).eq('id', id);
      await loadAll();
      renderLogPage();
    } catch (err) {
      showToast('Error updating status: ' + err.message);
    }
  }
}

async function updateLogQty(id, qty) {
  await supabase.from('logs').update({ qty }).eq('id', id);
  await loadAll();
  renderLogPage();
}

async function applyTemplate(template) {
  let added = 0;
  for (const item of template.items) {
    const searchName = item.foodname.replace('[UNCHECKED] ', '');
    const food = state.foods.find(f => f.name === searchName);
    if (!food) continue;
    
    await supabase.from('logs').insert([{
      user_id: currentUser.id,
      date: state.today,
      meal: template.meal,
      foodname: food.name,
      unit: food.unit,
      qty: item.qty,
      kcal: food.kcal,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
    }]);
    added++;
  }
  await loadAll();
  renderLogPage();
  showToast(`✓ ${template.name} added (${added} items)`);
}

// ─── SOY CALCULATIONS ────────────────────────────────────────────────────────
function updateSoyWarning(logs) {
  const tickedLogs = logs.filter(l => l.foodname && !l.foodname.startsWith('[UNCHECKED] '));
  let totalSoyGrams = 0;
  for (const log of tickedLogs) {
    const nameAndUnit = ((log.foodname || '') + ' ' + (log.unit || '')).toLowerCase();
    if (nameAndUnit.includes('soya') || nameAndUnit.includes('soy')) {
      const match = nameAndUnit.match(/(\d+)\s*g/);
      if (match) {
        totalSoyGrams += parseFloat(match[1]) * log.qty;
      }
    }
  }

  const warningEl = document.getElementById('soy-warning');
  const warningTextEl = document.getElementById('soy-warning-text');
  if (totalSoyGrams > 50) {
    warningEl.className = 'warning-banner';
    warningEl.style.display = 'flex';
    warningTextEl.innerHTML = `Logged: <strong>${Math.round(totalSoyGrams)}g</strong> (Max: 50g/day to avoid gyno/estrogen spikes). Remove soy items to fit under limit!`;
  } else if (totalSoyGrams > 0) {
    warningEl.className = 'warning-banner green';
    warningEl.style.display = 'flex';
    warningTextEl.innerHTML = `Logged: <strong>${Math.round(totalSoyGrams)}g / 50g</strong> (Safe soy levels maintained ✓).`;
  } else {
    warningEl.style.display = 'none';
  }
}

// ─── HABITS FUNCTIONS ────────────────────────────────────────────────────────
function renderWaterCups() {
  const container = document.getElementById('water-cups');
  container.innerHTML = '';
  const totalCups = 14;
  const currentCups = Math.min(totalCups, Math.floor(state.water / 250));
  
  for (let i = 1; i <= totalCups; i++) {
    const cup = document.createElement('div');
    cup.className = 'water-cup' + (i <= currentCups ? ' filled' : '');
    cup.textContent = '🥛';
    cup.onclick = async () => {
      const targetVolume = i * 250;
      let newVolume = 0;
      if (state.water >= targetVolume) {
        newVolume = Math.max(0, targetVolume - 250);
      } else {
        newVolume = targetVolume;
      }
      await updateWater(newVolume);
    };
    container.appendChild(cup);
  }
}

async function updateWater(vol) {
  state.water = vol;
  document.getElementById('water-display').textContent = (vol / 1000).toFixed(2) + ' L';
  renderWaterCups();
  await saveSetting('water:' + state.today, vol);
}

async function adjustWater(delta) {
  const newVol = Math.max(0, state.water + delta);
  await updateWater(newVol);
}

async function updateSleep(hours) {
  state.sleep = Math.max(0, hours);
  document.getElementById('sleep-display').textContent = state.sleep.toFixed(1) + ' hrs';
  
  const statusEl = document.getElementById('sleep-status');
  if (state.sleep >= 8) {
    statusEl.innerHTML = '✅ <span style="color:var(--green)">Recovery target met! Muscle building active.</span>';
  } else {
    statusEl.innerHTML = `⚠️ Target: 8.0 hours minimum (logged ${state.sleep}h). Muscle built during sleep!`;
  }
  await saveSetting('sleep:' + state.today, state.sleep);
}

async function adjustSleep(delta) {
  const newSleep = Math.max(0, state.sleep + delta);
  await updateSleep(newSleep);
}

async function toggleLemon(meal, checked) {
  const key = `lemon-${meal}:${state.today}`;
  const val = checked ? 1 : 0;
  if (meal === 'lunch') state.lemonLunch = checked;
  if (meal === 'dinner') state.lemonDinner = checked;
  await saveSetting(key, val);
  showToast(`✓ Lemon for ${meal} updated`);
}

async function saveSetting(key, value) {
  if (!currentUser || !supabase) return;
  try {
    const { data: existing, error } = await supabase
      .from('settings')
      .select('id')
      .eq('user_id', currentUser.id)
      .eq('key', key)
      .maybeSingle();
    
    if (error) throw error;

    if (existing) {
      await supabase.from('settings').update({ value }).eq('id', existing.id);
    } else {
      await supabase.from('settings').insert([{ user_id: currentUser.id, key, value }]);
    }
  } catch (err) {
    showToast('Error saving: ' + err.message);
  }
}

// ─── FOODS PAGE ──────────────────────────────────────────────────────────────
function renderFoodsPage() {
  const container = document.getElementById('foods-list');
  container.innerHTML = '';
  if (state.foods.length === 0) {
    container.innerHTML = '<div class="empty"><div class="empty-icon">🥦</div>No foods yet</div>';
    return;
  }
  for (const food of state.foods) {
    container.appendChild(buildFoodLibItem(food));
  }
}

function buildFoodLibItem(food) {
  const div = document.createElement('div');
  div.className = 'food-lib-item';
  div.innerHTML = `
    <div class="food-lib-info">
      <div class="food-lib-name">${food.name}</div>
      <div class="food-lib-unit">${food.unit}</div>
      <div class="food-lib-macros">
        <span class="macro-badge kcal">${food.kcal} kcal</span>
        <span class="macro-badge p">P ${food.protein}g</span>
        <span class="macro-badge c">C ${food.carbs}g</span>
        <span class="macro-badge f">F ${food.fat}g</span>
        <span class="macro-badge cat">${food.category || 'General'}</span>
      </div>
    </div>
    <div class="food-lib-actions">
      <button class="icon-btn" onclick="openEditFoodModal(${food.id})">✏️</button>
      <button class="icon-btn del" onclick="deleteFood(${food.id})">🗑</button>
    </div>
  `;
  return div;
}

async function deleteFood(id) {
  if (!confirm('Delete?')) return;
  await supabase.from('foods').delete().eq('id', id);
  await loadAll();
  renderFoodsPage();
  showToast('Deleted');
}

function openAddFoodForm() {
  state.foodFormModal = { open: true, editId: null };
  document.getElementById('food-form-title').textContent = 'Add New Food';
  document.getElementById('food-form').reset();
  document.getElementById('ff-general').checked = true;
  toggleFormCategory(true);
  openModal('food-form-modal');
}

async function openEditFoodModal(id) {
  const food = state.foods.find(f => f.id === id);
  if (!food) return;
  state.foodFormModal = { open: true, editId: id };
  document.getElementById('food-form-title').textContent = 'Edit Food';
  document.getElementById('ff-name').value = food.name;
  document.getElementById('ff-unit').value = food.unit;
  document.getElementById('ff-kcal').value = food.kcal;
  document.getElementById('ff-protein').value = food.protein;
  document.getElementById('ff-carbs').value = food.carbs;
  document.getElementById('ff-fat').value = food.fat;
  
  const isGeneral = food.category === 'General' || !['Breakfast', 'Shake', 'Lunch', 'Pre-workout', 'Dinner', 'Bedtime'].includes(food.category);
  document.getElementById('ff-general').checked = isGeneral;
  toggleFormCategory(isGeneral);
  if (!isGeneral) {
    document.getElementById('ff-cat').value = food.category || 'Breakfast';
  }
  openModal('food-form-modal');
}

async function saveFoodForm() {
  const name = document.getElementById('ff-name').value.trim();
  const unit = document.getElementById('ff-unit').value.trim();
  const kcal = parseFloat(document.getElementById('ff-kcal').value) || 0;
  const protein = parseFloat(document.getElementById('ff-protein').value) || 0;
  const carbs = parseFloat(document.getElementById('ff-carbs').value) || 0;
  const fat = parseFloat(document.getElementById('ff-fat').value) || 0;
  
  const isGeneral = document.getElementById('ff-general').checked;
  const category = isGeneral ? 'General' : document.getElementById('ff-cat').value;

  if (!name || !unit) { showToast('Name and unit required'); return; }

  try {
    if (state.foodFormModal.editId) {
      await supabase.from('foods').update({ name, unit, kcal, protein, carbs, fat, category }).eq('id', state.foodFormModal.editId);
      showToast('Updated ✓');
    } else {
      await supabase.from('foods').insert([{ user_id: currentUser.id, name, unit, kcal, protein, carbs, fat, category }]);
      showToast('Food added ✓');
    }
    await loadAll();
    renderFoodsPage();
    closeModal('food-form-modal');
  } catch (err) {
    showToast('Error: ' + err.message);
  }
}

// ─── TEMPLATES PAGE ──────────────────────────────────────────────────────────
function renderTemplatesPage() {
  const container = document.getElementById('templates-list');
  container.innerHTML = '';
  for (const t of state.templates) {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.marginBottom = '12px';
    const itemsList = (t.items || []).map(i => {
      const displayName = i.foodname ? i.foodname.replace('[UNCHECKED] ', '') : 'Unknown Food';
      return `<div style="font-size:11px;color:var(--text2);padding:2px 0">${displayName} × ${i.qty}</div>`;
    }).join('');
    
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div>
          <div style="font-family:var(--font-display);font-size:15px;font-weight:700">${t.emoji} ${t.name}</div>
          <div style="font-size:10px;color:var(--text3);margin-top:2px">Meal: ${t.meal}</div>
        </div>
        <div style="display:flex;gap:6px">
          <button class="icon-btn" onclick="openEditTemplateModal(${t.id})">✏️</button>
          <button class="icon-btn del" onclick="deleteTemplate(${t.id})">🗑</button>
        </div>
      </div>
      <div style="border-top:1px solid var(--border);padding-top:8px">${itemsList}</div>
      <button onclick="applyTemplate(state.templates.find(x=>x.id===${t.id}))" style="width:100%;margin-top:10px;padding:8px;background:var(--green-dim);border:1px solid var(--green);color:var(--green);border-radius:6px;cursor:pointer;font-family:var(--font-display);font-size:12px;font-weight:600">▶ Log Today</button>
    `;
    container.appendChild(card);
  }
}

async function deleteTemplate(id) {
  if (!confirm('Delete?')) return;
  await supabase.from('templates').delete().eq('id', id);
  await loadAll();
  renderTemplatesPage();
  renderLogPage();
  showToast('Deleted');
}

function openAddFoodModal(meal) {
  state.addFoodModal = { open: true, meal };
  document.getElementById('add-modal-title').textContent = 'Add to ' + meal;
  document.getElementById('add-food-search').value = '';
  renderSearchResults('');
  openModal('add-food-modal');
}

function renderSearchResults(query) {
  const list = document.getElementById('search-results');
  list.innerHTML = '';
  const q = query.toLowerCase();
  
  const mealId = state.addFoodModal.meal;
  const defaultFoodGroups = ['Protein', 'Carbs', 'Dairy', 'Fruits', 'Vegetables', 'Legumes', 'Nuts', 'Fats', 'Other'];
  
  const results = state.foods.filter(f => {
    const matchesName = f.name.toLowerCase().includes(q);
    if (!matchesName) return false;
    
    const cat = f.category || 'General';
    return cat === 'General' || cat === mealId || defaultFoodGroups.includes(cat);
  });

  if (results.length === 0) {
    list.innerHTML = '<div class="empty"><div class="empty-icon">🔍</div>No matching foods found</div>';
    return;
  }

  for (const food of results) {
    const div = document.createElement('div');
    div.className = 'search-result';
    div.innerHTML = `
      <div style="flex:1">
        <div class="search-result-name">${food.name}</div>
        <div class="search-result-unit">${food.unit} · ${food.kcal} kcal · P:${food.protein}g</div>
      </div>
      <button class="btn-secondary" style="padding:6px 12px;border-radius:6px;border:1px solid var(--border2);background:var(--bg3);color:var(--text);font-family:var(--font-display);font-size:12px;font-weight:600;cursor:pointer">Add</button>
    `;
    div.querySelector('button').onclick = async () => {
      await supabase.from('logs').insert([{
        user_id: currentUser.id,
        date: state.today,
        meal: state.addFoodModal.meal,
        foodname: food.name,
        unit: food.unit,
        qty: 1,
        kcal: food.kcal,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
      }]);
      await loadAll();
      renderLogPage();
      closeModal('add-food-modal');
      showToast('✓ Added: ' + food.name);
    };
    list.appendChild(div);
  }
}

// ─── PROGRESS PAGE ───────────────────────────────────────────────────────────
async function renderProgressPage() {
  const wList = document.getElementById('weight-list');
  wList.innerHTML = '';
  if (state.weights.length === 0) {
    wList.innerHTML = '<div class="empty"><div class="empty-icon">⚖️</div>No weight logged yet</div>';
  } else {
    for (let i = 0; i < Math.min(state.weights.length, 10); i++) {
      const w = state.weights[i];
      const prev = state.weights[i + 1];
      const diff = prev ? w.weight - prev.weight : null;
      const div = document.createElement('div');
      div.className = 'weight-entry';
      div.innerHTML = `
        <div>
          <div class="weight-val">${w.weight}<span> kg</span></div>
          <div class="weight-date">${new Date(w.date).toLocaleDateString('en-IN')}</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          ${diff !== null ? `<span class="${diff >= 0 ? 'weight-diff-pos' : 'weight-diff-neg'}">${diff >= 0 ? '+' : ''}${round1(diff)} kg</span>` : ''}
          <button class="icon-btn del" onclick="deleteWeight(${w.id})" style="width:26px;height:26px">✕</button>
        </div>
      `;
      wList.appendChild(div);
    }
  }

  const current = state.weights.length > 0 ? state.weights[0].weight : 66.4;
  const start = state.weights.length > 0 ? state.weights[state.weights.length - 1].weight : 66.4;
  const gained = round1(current - start);
  const target = 75;
  const pct = Math.max(0, Math.min(100, Math.round((current - start) / (target - start) * 100)));

  document.getElementById('stat-current').textContent = current + ' kg';
  document.getElementById('stat-gained').textContent = (gained >= 0 ? '+' : '') + gained + ' kg';
  document.getElementById('stat-goal').textContent = target + ' kg';
  document.getElementById('stat-pct').textContent = pct + '%';

  const allLogs = await supabase.from('logs').select('*').eq('user_id', currentUser.id);
  const allDates = [...new Set((allLogs.data || []).map(l => l.date))].sort((a, b) => b.localeCompare(a)).slice(0, 7);
  const histList = document.getElementById('history-list');
  histList.innerHTML = '';
  for (const date of allDates) {
    const dayLogs = (allLogs.data || []).filter(l => l.date === date);
    const tickedDayLogs = dayLogs.filter(l => l.foodname && !l.foodname.startsWith('[UNCHECKED] '));
    const m = calcMacros(tickedDayLogs);
    const div = document.createElement('div');
    div.className = 'history-day';
    const d = new Date(date);
    const label = date === state.today ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    const surp = Math.round(m.kcal - state.target);
    div.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <div class="history-date">${label}</div>
        <div style="font-size:12px;font-weight:600;color:${surp >= 0 ? 'var(--green)' : 'var(--text2)'}">
          ${surp >= 0 ? '+' : ''}${surp} kcal
        </div>
      </div>
      <div class="history-macros">
        <span class="macro-badge kcal">${Math.round(m.kcal)} kcal</span>
        <span class="macro-badge p">P ${round1(m.protein)}g</span>
        <span class="macro-badge c">C ${round1(m.carbs)}g</span>
        <span class="macro-badge f">F ${round1(m.fat)}g</span>
      </div>
    `;
    histList.appendChild(div);
  }
}

async function logWeight() {
  const val = parseFloat(document.getElementById('weight-input').value);
  if (!val || val < 30 || val > 200) { showToast('Valid weight required'); return; }
  await supabase.from('weights').insert([{ user_id: currentUser.id, date: state.today, weight: val }]);
  document.getElementById('weight-input').value = '';
  await loadAll();
  renderProgressPage();
  showToast('Weight logged ✓');
}

async function deleteWeight(id) {
  await supabase.from('weights').delete().eq('id', id);
  await loadAll();
  renderProgressPage();
}

async function saveTarget() {
  const val = parseInt(document.getElementById('target-input').value) || 3400;
  state.target = val;
  try {
    const { data: existing, error } = await supabase
      .from('settings')
      .select('id')
      .eq('user_id', currentUser.id)
      .eq('key', 'calorieTarget')
      .maybeSingle();
    
    if (error) throw error;

    if (existing) {
      const { error: updateErr } = await supabase
        .from('settings')
        .update({ value: val })
        .eq('id', existing.id);
      if (updateErr) throw updateErr;
    } else {
      const { error: insertErr } = await supabase
        .from('settings')
        .insert([{ user_id: currentUser.id, key: 'calorieTarget', value: val }]);
      if (insertErr) throw insertErr;
    }
    renderLogPage();
    renderProgressPage();
    showToast('Target updated ✓');
  } catch (err) {
    showToast('Error saving target: ' + err.message);
  }
}

// ─── MODALS ──────────────────────────────────────────────────────────────────
function openModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
    document.body.style.overflow = '';
  }
});

// ─── TABS ────────────────────────────────────────────────────────────────────
function switchTab(page) {
  state.activePage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  document.querySelector(`[data-tab="${page}"]`).classList.add('active');
  if (page === 'progress') renderProgressPage();
}

// ─── INIT ────────────────────────────────────────────────────────────
async function handleLoggedIn(user) {
  currentUser = user;
  document.getElementById('auth-status').textContent = `Logged in: ${user.email}`;
  document.getElementById('auth-btn').textContent = 'Logout';
  try {
    await createTables();
    await loadAll();
    renderAll();
  } catch (err) {
    console.error('handleLoggedIn error:', err);
    showToast('Load error: ' + err.message);
  }
}

function handleLoggedOut() {
  currentUser = null;
  document.getElementById('auth-status').textContent = 'Not logged in';
  document.getElementById('auth-btn').textContent = 'Login';
  state.foods = [];
  state.todayLogs = [];
  state.templates = [];
  renderAll();
}

async function initApp() {
  try {
    const ready = await waitForSupabase();
    if (!ready) return;

    // 1. Explicitly check for existing session (handles page reload)
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      console.log('Restored session for:', session.user.email);
      await handleLoggedIn(session.user);
    } else {
      console.log('No existing session found.');
      handleLoggedOut();
    }

    // 2. Listen for future auth changes (login, logout, token refresh)
    supabase.auth.onAuthStateChange(async (event, newSession) => {
      console.log('Auth event:', event, !!newSession);
      // Skip INITIAL_SESSION since we already handled it above via getSession()
      if (event === 'INITIAL_SESSION') return;
      if (newSession) {
        await handleLoggedIn(newSession.user);
      } else {
        handleLoggedOut();
      }
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  } catch (err) {
    console.error('initApp error:', err);
    showToast('App init error: ' + err.message);
  }
}

// Start
initSupabase();

// ─── TOAST ───────────────────────────────────────────────────────────────────
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ─── DATE NAV ────────────────────────────────────────────────────────────────
async function changeDate(delta) {
  const d = new Date(state.today);
  d.setDate(d.getDate() + delta);
  state.today = d.toISOString().slice(0, 10);
  await loadAll();
  renderAll();
}



