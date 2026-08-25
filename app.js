// ==========================================
// 設定・状態管理
// ==========================================
let CONFIG = {};
let allQuestions = [];
let currentTab = 'basic';
let currentMode = null;
let currentLevel = null;
let currentQuestions = [];
let currentIndex = 0;
let correctCount = 0;
let categoryResults = {};
let answered = false;
let randomModalLevel = 'basic';

// ==========================================
// エラー状態管理
// ==========================================
let appError = false;

// ==========================================
// バリデーション関数
// ==========================================

/**
 * サブディレクトリ名バリデーション
 * 半角英小文字・半角数字・ハイフンのみ、1〜64文字
 * @param {string} name - 検証する名前
 * @returns {boolean} 有効なら true、無効なら false
 */
function validateSubdirectoryName(name) {
    return /^[a-z0-9\-]{1,64}$/.test(name);
}

/**
 * activeフィールドバリデーション
 * @param {object} obj - datasets.json から読み込んだオブジェクト
 * @returns {{ valid: boolean, message?: string }}
 */
function validateActiveField(obj) {
    // obj が object であること
    if (obj === null || typeof obj !== 'object') {
        return { valid: false, message: 'エラー: アクティブなデータセットが未指定です（オブジェクトが不正）' };
    }

    // obj.active が存在し、null/空文字でないこと
    if (!('active' in obj) || obj.active === null || obj.active === undefined || obj.active === '') {
        return { valid: false, message: 'エラー: アクティブなデータセットが未指定です' };
    }

    // obj.active が validateSubdirectoryName() を通過すること
    if (!validateSubdirectoryName(obj.active)) {
        return { valid: false, message: 'エラー: アクティブなデータセット名が命名規則に違反しています（半角英小文字・数字・ハイフンのみ、1〜64文字）' };
    }

    return { valid: true };
}

// ==========================================
// エラー表示・クイズ無効化
// ==========================================

/**
 * エラー表示関数
 * #app-subtitle にエラーメッセージを表示し、文字色を赤に変更する
 * @param {string} message - 表示するエラーメッセージ
 */
function showError(message) {
    document.getElementById('app-subtitle').textContent = message;
    document.getElementById('app-subtitle').style.color = '#ff5252';
    appError = true;
    disableQuiz();
}

/**
 * クイズ機能無効化関数
 * .mode-btn を全て disabled・opacity 0.5・pointerEvents none に設定する
 */
function disableQuiz() {
    document.querySelectorAll('.mode-btn').forEach(function(btn) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.style.pointerEvents = 'none';
    });
}

// ==========================================
// LocalStorage利用可否判定
// ==========================================

/**
 * LocalStorageが利用可能かどうかを判定する
 * @returns {boolean} 利用可能なら true、不可なら false
 */
function isLocalStorageAvailable() {
    try {
        var testKey = '__ls_test__';
        localStorage.setItem(testKey, '1');
        localStorage.removeItem(testKey);
        return true;
    } catch (e) {
        console.warn('LocalStorageが利用できません。学習記録の保存・復元は無効です。');
        return false;
    }
}

// ==========================================
// データ読み込みフロー（3段階fetch）
// ==========================================

/**
 * アプリ初期化関数
 * datasets/datasets.json → datasets/{active}/config.json → datasets/{active}/questions.json
 * の3段階でデータを取得し、正常時はUI反映を行う。
 * 各段階でHTTPエラー・JSON解析エラー・バリデーションエラーを個別にキャッチする。
 */
async function init() {
    // Stage 1: datasets/datasets.json の取得
    let datasetsData;
    try {
        const res = await fetch('datasets/datasets.json');
        if (!res.ok) {
            showError('エラー: 定義ファイル（datasets/datasets.json）の取得に失敗しました');
            return;
        }
        try {
            datasetsData = await res.json();
        } catch (e) {
            showError('エラー: datasets/datasets.json のJSON解析に失敗しました');
            return;
        }
    } catch (e) {
        showError('エラー: 定義ファイル（datasets/datasets.json）の取得に失敗しました');
        return;
    }

    // activeフィールドのバリデーション
    const validation = validateActiveField(datasetsData);
    if (!validation.valid) {
        showError(validation.message);
        return;
    }

    const active = datasetsData.active;

    // Stage 2: datasets/{active}/config.json の取得
    const configPath = `datasets/${active}/config.json`;
    let configData;
    try {
        const res = await fetch(configPath);
        if (!res.ok) {
            showError(`エラー: ${configPath} が取得できません`);
            return;
        }
        try {
            configData = await res.json();
        } catch (e) {
            showError(`エラー: ${configPath} のJSON解析に失敗しました`);
            return;
        }
    } catch (e) {
        showError(`エラー: ${configPath} が取得できません`);
        return;
    }

    // Stage 3: datasets/{active}/questions.json の取得
    const questionsPath = `datasets/${active}/questions.json`;
    let questionsData;
    try {
        const res = await fetch(questionsPath);
        if (!res.ok) {
            showError(`エラー: ${questionsPath} が取得できません`);
            return;
        }
        try {
            questionsData = await res.json();
        } catch (e) {
            showError(`エラー: ${questionsPath} のJSON解析に失敗しました`);
            return;
        }
    } catch (e) {
        showError(`エラー: ${questionsPath} が取得できません`);
        return;
    }

    // 正常完了: データを反映
    CONFIG = configData;
    allQuestions = questionsData;
    applyConfig();
    updateStatsDisplay();
    updateWeakCounts();
}

// ==========================================
// 設定反映
// ==========================================
function applyConfig() {
    // タイトル
    document.getElementById('app-title').textContent = CONFIG.title || '問題集';
    document.getElementById('app-subtitle').textContent = CONFIG.subtitle || '';
    document.title = CONFIG.title || '問題集';

    // 模擬試験説明（公式試験と同一の問題ではないため、同等性は明示しない）
    const totalExamQ = Object.values(CONFIG.examDistribution || {}).reduce((a, b) => a + b, 0);
    document.getElementById('exam-mode-desc').textContent =
        `${totalExamQ}問・出題ジャンル別の配分で出題`;

    // テーマカラー
    if (CONFIG.theme) {
        const root = document.documentElement;
        root.style.setProperty('--theme-gradient',
            `linear-gradient(135deg, ${CONFIG.theme.gradientFrom} 0%, ${CONFIG.theme.gradientTo} 100%)`);
        root.style.setProperty('--theme-color', CONFIG.theme.gradientFrom);
        root.style.setProperty('--theme-shadow', CONFIG.theme.shadow);
    }
}

// ==========================================
// LocalStorage（appIdでキーを分離）
// ==========================================
function storageKey(suffix) { return `quiz_${CONFIG.appId}_${suffix}`; }

function getStats() {
    const stats = localStorage.getItem(storageKey('stats'));
    return stats ? JSON.parse(stats) : { basic: { total: 0, correct: 0 }, exam: { total: 0, correct: 0 }, exams: 0 };
}
function saveStats(stats) { localStorage.setItem(storageKey('stats'), JSON.stringify(stats)); }

function getWeakQuestions(level) {
    const weak = localStorage.getItem(storageKey('weak_' + level));
    return weak ? JSON.parse(weak) : [];
}
function saveWeakQuestions(level, weak) { localStorage.setItem(storageKey('weak_' + level), JSON.stringify(weak)); }

function addWeakQuestion(level, questionId) {
    let weak = getWeakQuestions(level);
    if (!weak.includes(questionId)) { weak.push(questionId); saveWeakQuestions(level, weak); }
}
function removeWeakQuestion(level, questionId) {
    let weak = getWeakQuestions(level);
    weak = weak.filter(id => id !== questionId);
    saveWeakQuestions(level, weak);
}

function resetStats() {
    if (confirm('学習記録をすべてリセットしますか？')) {
        localStorage.removeItem(storageKey('stats'));
        localStorage.removeItem(storageKey('weak_basic'));
        localStorage.removeItem(storageKey('weak_exam'));
        updateStatsDisplay();
        updateWeakCounts();
    }
}

// ==========================================
// 表示更新
// ==========================================
function updateStatsDisplay() {
    const stats = getStats();
    document.getElementById('stat-basic-total').textContent = stats.basic.total;
    document.getElementById('stat-basic-rate').textContent = stats.basic.total > 0
        ? Math.round(stats.basic.correct / stats.basic.total * 100) + '%' : '-%';
    document.getElementById('stat-exam-total').textContent = stats.exam.total;
    document.getElementById('stat-exam-rate').textContent = stats.exam.total > 0
        ? Math.round(stats.exam.correct / stats.exam.total * 100) + '%' : '-%';
    document.getElementById('stat-exams').textContent = stats.exams;
}

function updateWeakCounts() {
    document.getElementById('weak-count-basic').textContent = getWeakQuestions('basic').length;
    document.getElementById('weak-count-exam').textContent = getWeakQuestions('exam').length;
}

// ==========================================
// タブ切り替え
// ==========================================
function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    document.getElementById('tab-basic').style.display = tab === 'basic' ? 'flex' : 'none';
    document.getElementById('tab-exam').style.display = tab === 'exam' ? 'flex' : 'none';
}

// ==========================================
// モード開始
// ==========================================
function startExamMode() {
    if (appError) return;
    currentMode = 'exam-mode';
    currentLevel = 'exam';
    currentQuestions = [];
    categoryResults = {};

    const dist = CONFIG.examDistribution || {};
    for (const [category, count] of Object.entries(dist)) {
        const categoryQs = allQuestions.filter(q => q.category === category);
        const shuffled = shuffle([...categoryQs]);
        const selected = shuffled.slice(0, Math.min(count, shuffled.length));
        selected.forEach(q => {
            currentQuestions.push({ ...q.exam, id: q.id, category: q.category, explanation: q.explanation });
        });
        categoryResults[category] = { total: selected.length, correct: 0 };
    }

    currentQuestions = shuffle(currentQuestions);
    currentIndex = 0;
    correctCount = 0;
    showQuizScreen();
}

function showRandomModal(level) {
    randomModalLevel = level;
    document.getElementById('random-modal').classList.add('show');
}
function closeModal() { document.getElementById('random-modal').classList.remove('show'); }

function startRandomMode(count) {
    if (appError) return;
    closeModal();
    currentMode = 'random';
    currentLevel = randomModalLevel;
    categoryResults = {};

    let pool = allQuestions.map(q => ({
        ...q[currentLevel], id: q.id, category: q.category, explanation: q.explanation
    }));
    pool = shuffle(pool);

    if (count > 0) { currentQuestions = pool.slice(0, count); }
    else { currentQuestions = pool; }

    currentQuestions.forEach(q => {
        if (!categoryResults[q.category]) categoryResults[q.category] = { total: 0, correct: 0 };
        categoryResults[q.category].total++;
    });

    currentIndex = 0;
    correctCount = 0;
    showQuizScreen();
}

function startWeakMode(level) {
    if (appError) return;
    const weakIds = getWeakQuestions(level);
    if (weakIds.length === 0) {
        alert('苦手な問題はまだありません。\n問題を解いて間違えた問題が記録されます。');
        return;
    }

    currentMode = 'weak';
    currentLevel = level;
    categoryResults = {};

    currentQuestions = shuffle(weakIds.map(id => {
        const q = allQuestions.find(item => item.id === id);
        if (!q) return null;
        return { ...q[level], id: q.id, category: q.category, explanation: q.explanation };
    }).filter(q => q !== null));

    currentQuestions.forEach(q => {
        if (!categoryResults[q.category]) categoryResults[q.category] = { total: 0, correct: 0 };
        categoryResults[q.category].total++;
    });

    currentIndex = 0;
    correctCount = 0;
    showQuizScreen();
}

// ==========================================
// 問題表示
// ==========================================
function showQuizScreen() {
    document.getElementById('home-screen').style.display = 'none';
    document.getElementById('quiz-screen').style.display = 'block';
    document.getElementById('result-screen').style.display = 'none';
    showQuestion();
}

function showQuestion() {
    answered = false;
    const q = currentQuestions[currentIndex];

    // 選択肢を初回表示時に一度だけシャッフルし、正解位置を追従させる。
    // 元データが特定の位置に正解を固定していても、出題時にランダム化されるようにする。
    // 一度シャッフルした並びは保持し、同じ問題を再描画しても順序が変わらないようにする。
    if (!q.shuffledChoices) {
        const order = shuffle(q.choices.map((choice, i) => i));
        q.shuffledChoices = order.map(i => q.choices[i]);
        q.answer = order.indexOf(q.answer);
    }

    document.getElementById('progress-info').textContent = `${currentIndex + 1} / ${currentQuestions.length}`;
    document.getElementById('category-badge').textContent = q.category;
    document.getElementById('question-text').textContent = q.question;
    document.getElementById('explanation').style.display = 'none';
    document.getElementById('next-btn').style.display = 'none';

    const choicesEl = document.getElementById('choices');
    choicesEl.innerHTML = '';

    q.shuffledChoices.forEach((choice, i) => {
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.textContent = `${i + 1}. ${choice}`;
        btn.onclick = () => selectAnswer(i);
        choicesEl.appendChild(btn);
    });
}

function selectAnswer(selectedIndex) {
    if (answered) return;
    answered = true;

    const q = currentQuestions[currentIndex];
    const isCorrect = selectedIndex === q.answer;
    const buttons = document.querySelectorAll('.choice-btn');

    const stats = getStats();
    stats[currentLevel].total++;
    if (isCorrect) {
        stats[currentLevel].correct++;
        correctCount++;
        categoryResults[q.category].correct++;
        if (currentMode === 'weak') removeWeakQuestion(currentLevel, q.id);
    } else {
        addWeakQuestion(currentLevel, q.id);
    }
    saveStats(stats);

    buttons.forEach((btn, i) => {
        btn.disabled = true;
        if (i === q.answer) btn.classList.add('correct');
        else if (i === selectedIndex && !isCorrect) btn.classList.add('incorrect');
    });

    document.getElementById('explanation').style.display = 'block';
    document.getElementById('explanation-text').textContent = q.explanation;

    const nextBtn = document.getElementById('next-btn');
    nextBtn.style.display = 'block';
    nextBtn.textContent = currentIndex < currentQuestions.length - 1 ? '次の問題' : '結果を見る';
}

function nextQuestion() {
    currentIndex++;
    if (currentIndex < currentQuestions.length) {
        showQuestion();
        window.scrollTo(0, 0);
    } else {
        showResult();
    }
}

// ==========================================
// 結果表示
// ==========================================
function showResult() {
    if (currentMode === 'exam-mode') {
        const stats = getStats();
        stats.exams++;
        saveStats(stats);
    }

    document.getElementById('quiz-screen').style.display = 'none';
    document.getElementById('result-screen').style.display = 'block';

    const total = currentQuestions.length;
    const rate = Math.round(correctCount / total * 100);
    const passRate = CONFIG.passRate || 60;

    document.getElementById('result-score').innerHTML = `${correctCount}<span> / ${total}</span>`;
    document.getElementById('result-detail').textContent = `正解率: ${rate}%`;

    const passEl = document.getElementById('result-pass');
    if (rate >= passRate) {
        passEl.textContent = '🎉 合格ライン達成！';
        passEl.className = 'result-pass pass';
    } else {
        passEl.textContent = '📚 もう少し頑張りましょう';
        passEl.className = 'result-pass fail';
    }

    const categoryResultsEl = document.getElementById('category-results');
    categoryResultsEl.innerHTML = '';
    for (const [category, result] of Object.entries(categoryResults)) {
        const catRate = result.total > 0 ? Math.round(result.correct / result.total * 100) : 0;
        const color = catRate >= passRate ? '#4caf50' : '#ff5252';
        categoryResultsEl.innerHTML += `
            <div class="category-result-item">
                <span>${category}</span>
                <div style="display:flex;align-items:center;gap:8px;">
                    <span>${result.correct}/${result.total}</span>
                    <div class="bar-wrapper">
                        <div class="bar-fill" style="width:${catRate}%;background:${color};"></div>
                    </div>
                </div>
            </div>`;
    }

    updateStatsDisplay();
    updateWeakCounts();
}

// ==========================================
// ナビゲーション
// ==========================================
function goHome() {
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('quiz-screen').style.display = 'none';
    document.getElementById('result-screen').style.display = 'none';
    updateStatsDisplay();
    updateWeakCounts();
    window.scrollTo(0, 0);
}

function retryMode() {
    if (currentMode === 'exam-mode') startExamMode();
    else if (currentMode === 'random') startRandomMode(currentQuestions.length);
    else if (currentMode === 'weak') startWeakMode(currentLevel);
}

// ==========================================
// ユーティリティ
// ==========================================
function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// ==========================================
// 起動
// ==========================================
init();
