// HTMLの要素を取得
const apiKeyInput = document.getElementById('apiKey');
const saveKeyBtn = document.getElementById('saveKeyBtn');
const keyStatus = document.getElementById('keyStatus');
const audioFile = document.getElementById('audioFile');
const submitBtn = document.getElementById('submitBtn');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('errorMessage');
const resultSection = document.getElementById('resultSection');

// 画面読み込み時に保存されたAPIキーがあれば復元
window.addEventListener('DOMContentLoaded', () => {
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey) {
        apiKeyInput.value = savedKey;
        keyStatus.textContent = "保存済み";
    }
});

// APIキーを保存する処理
saveKeyBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    if (key) {
        localStorage.setItem('gemini_api_key', key);
        keyStatus.textContent = "保存しました！";
        keyStatus.style.color = "#10b981";
    } else {
        keyStatus.textContent = "キーを入力してください";
        keyStatus.style.color = "#ef4444";
    }
});

// 音声ファイルをBase64（文字列）に変換する関数
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const base64String = reader.result.split(',')[1];
            resolve(base64String);
        };
        reader.onerror = error => reject(error);
    });
}

// エラー時に待機する関数（指定したミリ秒だけ処理を一時停止する）
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// 実行ボタンの処理
submitBtn.addEventListener('click', async () => {
    errorMessage.classList.add('hidden');
    resultSection.classList.add('hidden');
    errorMessage.textContent = "";

    const key = localStorage.getItem('gemini_api_key');
    if (!key) {
        showError("APIキーが設定されていません。");
        return;
    }

    if (audioFile.files.length === 0) {
        showError("音声ファイルを選択してください。");
        return;
    }

    loading.classList.remove('hidden');
    loading.textContent = "処理中...（1〜2分かかります）";
    submitBtn.disabled = true;

    try {
        const file = audioFile.files[0];
        const base64Data = await fileToBase64(file);
        const mimeType = file.type || 'audio/mp3';

        // ★通信先URL：最新の gemini-2.5-flash に設定！
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`;

        // ★最強プロンプト：文字起こしと要約を一度に両方出力させる
        const prompt =
            "与えられた音声ファイルから、以下の3つを作成してください。\n\n" +
            "【1. 文字起こし】\n" +
            "タイムスタンプなどは省き、話している内容をそのまま正確に全文テキスト化してください。\n\n" +
            "【2. 要約と要点】\n" +
            "・文字起こしをベースに、3行程度で全体を要約してください。\n" +
            "・重要なポイントを3〜5個の箇庭書き（要点）で抽出してください。\n\n" +
            "出力は、後からプログラムで分割できるように、必ず上記の【1. 文字起こし】と【2. 要約と要点】という見出しを明確に分けて出力してください。";

        const requestBody = {
            contents: [{
                parts: [
                    { text: prompt },
                    { inline_data: { mime_type: mimeType, data: base64Data } }
                ]
            }]
        };

        // --- リトライ処理（最大3回挑戦する） ---
        const maxRetries = 3;
        let response;

        for (let i = 0; i < maxRetries; i++) {
            try {
                response = await fetch(apiUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(requestBody)
                });

                if (response.ok) {
                    break; // 通信成功したらループを抜け出す
                }

                const errorData = await response.json();
                console.warn(`${i + 1}回目の通信失敗:`, errorData);

                if (i < maxRetries - 1) {
                    loading.textContent = `通信エラー（${i + 1}回目）。5秒後に再試行します...`;
                    await sleep(5000);
                } else {
                    throw new Error(errorData.error.message || "API通信エラーが発生しました");
                }
            } catch (fetchError) {
                if (i === maxRetries - 1) throw fetchError;
                loading.textContent = `ネットワークエラー。5秒後に再試行します...`;
                await sleep(5000);
            }
        }
        // --- リトライ処理ここまで ---

        // 成功時のデータ処理
        const data = await response.json();
        const fullResult = data.candidates[0].content.parts[0].text;

        // 生成されたテキストを見出しベースで「文字起こし」と「要約・要点」に自動分割
        let transcriptText = fullResult;
        let summaryText = "（自動分割に失敗しました。文字起こし欄をご確認ください）";

        if (fullResult.includes("【2. 要約と要点】")) {
            const parts = fullResult.split("【2. 要約と要点】");
            transcriptText = parts[0].replace("【1. 文字起こし】", "").trim();
            summaryText = parts[1].trim();
        }

        // 画面のそれぞれの箱へ出力
        document.getElementById('transcriptOutput').textContent = transcriptText;
        document.getElementById('summaryOutput').textContent = summaryText;

        loading.classList.add('hidden');
        submitBtn.disabled = false;
        resultSection.classList.remove('hidden');

    } catch (error) {
        console.error(error);
        showError("処理に失敗しました: " + error.message);
        loading.classList.add('hidden');
        submitBtn.disabled = false;
    }
});

// エラー表示関数
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

// コピー機能
document.getElementById('copyTranscriptBtn').addEventListener('click', () => {
    const text = document.getElementById('transcriptOutput').innerText;
    navigator.clipboard.writeText(text).then(() => alert('文字起こしをコピーしました'));
});
document.getElementById('copySummaryBtn').addEventListener('click', () => {
    const text = document.getElementById('summaryOutput').innerText;
    navigator.clipboard.writeText(text).then(() => alert('要約・要点をコピーしました'));
});
